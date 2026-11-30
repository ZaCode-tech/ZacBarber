import * as THREE from 'three';
import { S } from '../core/core-state.js';
import { camera, container, controls, dimensionLinesGroup, furnitureRoot, renderer } from '../core/core-scene.js';
import { brush3D } from '../core/core-paint3d.js';
import { applyPaintToPart, paintAllPartsWithActiveBucket, resetAllPaintedParts, setHoveredPaintPart } from '../mode/mode-painter.js';
import { setHardwareVisible } from '../mode/mode-hardware.js';
import { applyFinish, assemblyStatus, doorsBtn, doorsBtnText, explodeRange, runCreator, triggerFullAssembly, updateStepChips } from './app-engine.js';
import { ledStripMat } from '../core/core-materials.js';



/* ==========================================================================
   10. EVENTOS DOS MODOS: PINTOR, DETALHADO & RAYCASTING NA CENA
   ========================================================================== */
const painterModeBtn = document.getElementById('painterModeBtn');
export const detailModeBtn = document.getElementById('detailModeBtn');
const painterPanel = document.getElementById('painterPanel');
const detailPanel = document.getElementById('detailPanel');
export const painterTooltip = document.getElementById('painterTooltip');
const stageHint = document.getElementById('stageHint');

if (painterModeBtn) {
  painterModeBtn.addEventListener('click', () => {
    S.painterModeActive = !S.painterModeActive;
    painterModeBtn.classList.toggle('active', S.painterModeActive);
    painterModeBtn.setAttribute('aria-pressed', String(S.painterModeActive));
    if (painterPanel) painterPanel.classList.toggle('hidden', !S.painterModeActive);
    container.classList.toggle('painter-cursor', S.painterModeActive);

    if (!S.painterModeActive) {
      brush3D.visible = false;
      if (painterTooltip) painterTooltip.classList.add('hidden');
      setHoveredPaintPart(null);
      if (stageHint) stageHint.textContent = 'Arraste para girar. Toque na porta para abrir.';
    } else if (stageHint) {
      stageHint.textContent = 'Modo Pintor: clique nas portas ou paredes para pintar';
    }
  });
}

if (detailModeBtn) {
  detailModeBtn.addEventListener('click', () => {
    S.detailModeActive = !S.detailModeActive;
    detailModeBtn.classList.toggle('active', S.detailModeActive);
    detailModeBtn.setAttribute('aria-pressed', String(S.detailModeActive));
    if (detailPanel) detailPanel.classList.toggle('hidden', !S.detailModeActive);

    dimensionLinesGroup.visible = S.detailModeActive;
    setHardwareVisible(S.detailModeActive);
    const dimOverlay = document.getElementById('dimensionOverlay');
    if (dimOverlay) dimOverlay.classList.toggle('hidden', !S.detailModeActive);

    S.isAutoBuilding = false;
    if (S.detailModeActive) {
      S.targetAssembly = 0.28;
      if (explodeRange) explodeRange.value = 72;
      if (assemblyStatus) assemblyStatus.textContent = 'Expandido (cm / m)';
      updateStepChips(0.35);
    } else {
      S.targetAssembly = 1;
      if (explodeRange) explodeRange.value = 0;
      if (assemblyStatus) assemblyStatus.textContent = 'Montado';
      updateStepChips(1);
    }
  });
}

const toolBrushBtn = document.getElementById('toolBrushBtn');
const toolRollerBtn = document.getElementById('toolRollerBtn');
const clearPaintBtn = document.getElementById('clearPaintBtn');

if (toolBrushBtn) {
  toolBrushBtn.addEventListener('click', () => {
    S.activePainterTool = 'brush';
    toolBrushBtn.classList.add('active');
    if (toolRollerBtn) toolRollerBtn.classList.remove('active');
  });
}

if (toolRollerBtn) {
  toolRollerBtn.addEventListener('click', () => {
    S.activePainterTool = 'roller';
    toolRollerBtn.classList.add('active');
    if (toolBrushBtn) toolBrushBtn.classList.remove('active');
    paintAllPartsWithActiveBucket();
  });
}

if (clearPaintBtn) {
  clearPaintBtn.addEventListener('click', resetAllPaintedParts);
}

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();


function updatePointerNDC(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  const w = Math.max(rect.width, 1);
  const h = Math.max(rect.height, 1);
  pointerNDC.x = ((clientX - rect.left) / w) * 2 - 1;
  pointerNDC.y = -((clientY - rect.top) / h) * 2 + 1;
  return {
    localX: clientX - rect.left,
    localY: clientY - rect.top
  };
}

function raycastFurniture(clientX, clientY) {
  const local = updatePointerNDC(clientX, clientY);
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(furnitureRoot.children, true);
  return { hits, local };
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  S.pointerDownPos = { x: e.clientX, y: e.clientY };

  if (S.painterModeActive) {
    const { hits } = raycastFurniture(e.clientX, e.clientY);
    const hitWithPart = hits.find((h) => h.object.userData && h.object.userData.partRef);
    if (hitWithPart) {
      S.isBrushingStroke = true;
      controls.enabled = false;
      applyPaintToPart(hitWithPart.object.userData.partRef, S.activePaintBucket, hitWithPart.point);
    }
  }
});

renderer.domElement.addEventListener('pointermove', (e) => {
  if (!S.painterModeActive) return;

  const { hits, local } = raycastFurniture(e.clientX, e.clientY);
  const hitWithPart = hits.find((h) => h.object.userData && h.object.userData.partRef);

  if (hitWithPart) {
    const partRef = hitWithPart.object.userData.partRef;
    setHoveredPaintPart(partRef);

    brush3D.visible = true;
    brush3D.position.copy(hitWithPart.point).add(new THREE.Vector3(0.02, 0.03, 0.04));

    if (painterTooltip) {
      painterTooltip.classList.remove('hidden');
      painterTooltip.style.left = `${local.localX}px`;
      painterTooltip.style.top = `${local.localY}px`;
      painterTooltip.textContent = `Pintar ${partRef.name} (${S.activePaintBucket.short})`;
    }

    if (S.isBrushingStroke) {
      applyPaintToPart(partRef, S.activePaintBucket, hitWithPart.point);
    }
  } else {
    setHoveredPaintPart(null);
    brush3D.visible = false;
    if (painterTooltip) painterTooltip.classList.add('hidden');
  }
});

window.addEventListener('pointerup', (e) => {
  if (S.isBrushingStroke) {
    S.isBrushingStroke = false;
    controls.enabled = true;
    return;
  }

  if (!S.painterModeActive) {
    const distMoved = Math.hypot(e.clientX - S.pointerDownPos.x, e.clientY - S.pointerDownPos.y);
    if (distMoved < 6) {
      const { hits } = raycastFurniture(e.clientX, e.clientY);
      const hitOpenable = hits.find((h) => h.object.userData && h.object.userData.openableRef);
      if (hitOpenable) {
        const ref = hitOpenable.object.userData.openableRef;
        if (S.assemblyProgress < 0.95) {
          S.isAutoBuilding = false;
          S.targetAssembly = 1;
          S.assemblyProgress = 1;
          if (explodeRange) explodeRange.value = 0;
        }
        ref.targetProgress = ref.targetProgress > 0.5 ? 0 : 1;
        const anyOpen = S.interactiveOpenables.some((item) => item.targetProgress > 0.5);
        S.doorsOpen = anyOpen;
        if (!S.hasLedFeature && doorsBtnText) {
          doorsBtnText.textContent = anyOpen ? 'Fechar portas' : 'Abrir portas';
        }
      }
    }
  }
});

export function toggleDoorsOrLedAction() {
  if (S.hasLedFeature) {
    const isBright = ledStripMat.emissiveIntensity > 1.2;
    ledStripMat.emissiveIntensity = isBright ? 0.35 : 2.2;
    if (S.ledLight) S.ledLight.intensity = isBright ? 0.4 : 2.4;
    if (doorsBtnText) doorsBtnText.textContent = isBright ? 'Acender LED' : 'Suavizar LED';
    return;
  }

  if (S.targetAssembly < 0.95 || S.assemblyProgress < 0.95) {
    S.isAutoBuilding = false;
    S.targetAssembly = 1;
    S.assemblyProgress = 1;
    if (explodeRange) explodeRange.value = 0;
    if (assemblyStatus) assemblyStatus.textContent = 'Montado';
    if (S.detailModeActive) {
      S.detailModeActive = false;
      if (detailModeBtn) detailModeBtn.classList.remove('active');
      if (detailPanel) detailPanel.classList.add('hidden');
      dimensionLinesGroup.visible = false;
      setHardwareVisible(false);
      const dimOverlay = document.getElementById('dimensionOverlay');
      if (dimOverlay) dimOverlay.classList.add('hidden');
    }
  }

  S.doorsOpen = !S.doorsOpen;
  S.interactiveOpenables.forEach((item) => {
    item.targetProgress = S.doorsOpen ? 1 : 0;
  });
  if (doorsBtnText) {
    doorsBtnText.textContent = S.doorsOpen ? 'Fechar portas' : 'Abrir portas';
  }
}

if (doorsBtn) {
  doorsBtn.addEventListener('click', toggleDoorsOrLedAction);
}

const generateFurnitureBtn = document.getElementById('generateFurnitureBtn');
if (generateFurnitureBtn) {
  generateFurnitureBtn.addEventListener('click', () => runCreator());
}

export const customPromptEl = document.getElementById('customPrompt');
if (customPromptEl) {
  customPromptEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      runCreator();
    }
  });
}

function clearManualDimInputs() {
  const wEl = document.getElementById('dimWidth');
  const hEl = document.getElementById('dimHeight');
  const dEl = document.getElementById('dimDepth');
  if (wEl) wEl.value = '';
  if (hEl) hEl.value = '';
  if (dEl) dEl.value = '';
}

document.querySelectorAll('.idea-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const idea = chip.dataset.idea;
    if (customPromptEl) customPromptEl.value = idea;
    clearManualDimInputs();
    runCreator(idea);
  });
});

const SURPRISE_PROMPTS = [
  'Quero criar um armário de pia de 130cm com cuba inox, 2 portas e gaveteiro',
  'Quero criar um guarda-roupa de 210cm por 220cm com 4 portas, cabideiro e maleiro',
  'Quero criar um armário de cozinha de 200cm completo com aéreo e gavetas',
  'Quero criar um balcão ripado de 180cm com iluminação LED quente',
  'Quero criar uma estante de 140cm por 190cm com nichos para sala',
  'Quero criar um armário multiuso de 110cm por 175cm com 2 portas e prateleiras'
];


const surpriseBtn = document.getElementById('surpriseFurnitureBtn');
if (surpriseBtn) {
  surpriseBtn.addEventListener('click', () => {
    const chosen = SURPRISE_PROMPTS[S.surpriseIndex % SURPRISE_PROMPTS.length];
    S.surpriseIndex += 1;
    if (customPromptEl) customPromptEl.value = chosen;
    clearManualDimInputs();
    runCreator(chosen);
  });
}

document.querySelectorAll('.work-card[data-preset-prompt]').forEach((card) => {
  card.addEventListener('click', () => {
    const preset = card.dataset.presetPrompt;
    if (customPromptEl) customPromptEl.value = preset;
    clearManualDimInputs();
    runCreator(preset);
    const inicio = document.getElementById('inicio');
    if (inicio) inicio.scrollIntoView({ behavior: 'smooth' });
  });
});

document.querySelectorAll('.swatch-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.swatch-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    applyFinish(btn.dataset.finish);
  });
});

const replayBtn = document.getElementById('replayBtn');
if (replayBtn) replayBtn.addEventListener('click', triggerFullAssembly);

const animateBuildBtn = document.getElementById('animateBuildBtn');
if (animateBuildBtn) animateBuildBtn.addEventListener('click', triggerFullAssembly);

document.querySelectorAll('.step-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const stage = Number(chip.dataset.stage);
    S.isAutoBuilding = false;
    S.targetAssembly = stage;
    if (explodeRange) explodeRange.value = Math.round((1 - stage) * 100);
    if (assemblyStatus) assemblyStatus.textContent = stage < 1 ? 'Estrutura' : 'Montado';
    updateStepChips(stage);
  });
});

if (explodeRange) {
  explodeRange.addEventListener('input', (e) => {
    S.isAutoBuilding = false;
    const explodeRatio = Number(e.target.value) / 100;
    S.targetAssembly = 1 - explodeRatio;
    if (assemblyStatus) {
      assemblyStatus.textContent = explodeRatio > 0.05 ? 'Vista explodida' : 'Montado';
    }
  });
}
