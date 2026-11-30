import { FINISHES, createWoodTexturesFromConfig } from '../data/shared.js';
import * as THREE from 'three';
import { S } from '../core/core-state.js';
import { syncViewportSize } from '../core/core-scene.js';
import { buildProceduralBookshelf, buildProceduralCabinet, buildProceduralKitchen, buildProceduralSinkCabinet, buildProceduralSlatted, buildProceduralWardrobe } from '../build/build-cabinets.js';
import { buildChest, buildMetalon } from '../build/build-metalon.js';
import { buildModular } from '../build/build-modular.js';
import { buildCustom } from '../build/build-custom.js';
import { setupDetailedBlueprint } from '../mode/mode-detail.js';
import { addHardware } from '../mode/mode-hardware.js';
import { formatCmAndM, frameCameraToModel } from '../core/core-registry.js';
import { updatePaintedSummary } from '../mode/mode-painter.js';
import { parseFurnitureRequest } from '../build/build-parser.js';
import { applyGrainRotation, partMaterials } from '../core/core-materials.js';

/* ==========================================================================
   9. MOTOR DE ANIMAÇÃO, RAYCASTING & CONTROLES DA INTERFACE
   ========================================================================== */
export const explodeRange = document.getElementById('explodeRange');
export const assemblyStatus = document.getElementById('assemblyStatus');
export const doorsBtn = document.getElementById('doorsBtn');
export const doorsBtnText = document.getElementById('doorsBtnText');
const finishLabel = document.getElementById('currentFinishLabel');
const generatedSpecsEl = document.getElementById('generatedSpecs');

function easeOutBack(x) {
  const c1 = 1.35;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function buildFromSpec(spec) {
  S.currentSpec = spec;
  S.doorsOpen = false;

  if (spec.suggestedFinish && FINISHES[spec.suggestedFinish]) {
    applyFinish(spec.suggestedFinish);
    document.querySelectorAll('.swatch-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.finish === spec.suggestedFinish);
    });
  }

  if (spec.category === 'armario_pia') buildProceduralSinkCabinet(spec);
  if (spec.category === 'guarda_roupa') buildProceduralWardrobe(spec);
  if (spec.category === 'armario_cozinha') buildProceduralKitchen(spec);
  if (spec.category === 'balcao_ripado') buildProceduralSlatted(spec);
  if (spec.category === 'estante') buildProceduralBookshelf(spec);
  if (spec.category === 'armario') buildProceduralCabinet(spec);
  if (spec.category === 'metalon') buildMetalon(spec);
  if (spec.category === 'comoda') buildChest(spec);
  if (spec.category === 'modular') buildModular(spec);
  if (spec.category === 'custom') buildCustom(spec);

  setupDetailedBlueprint(spec);
  addHardware(spec);

  if (doorsBtnText) {
    doorsBtnText.textContent = S.hasLedFeature ? 'Acender LED' : 'Abrir portas';
  }
  if (doorsBtn) {
    doorsBtn.style.display = spec.category === 'metalon' && !spec.drawer ? 'none' : '';
  }

  syncViewportSize();
  frameCameraToModel(spec.wCm / 100, spec.hCm / 100);

  const originTag =
    (spec.isAutoImagined ? '. Medidas sugeridas pelo site' : '') +
    (spec.fallback ? '. Não identifiquei o tipo de móvel: use o Modo Editor para personalizar' : '');

  const doorsInfo =
    spec.category === 'balcao_ripado'
      ? `Ripado + LED ${(spec.opts && spec.opts.led) || 'quente'}${spec.opts && spec.opts.divider ? ` + ${spec.opts.divider} divisória(s)` : ''}${spec.opts && spec.opts.backShelves ? ` + ${spec.opts.backShelves} prateleiras atrás (gire o 3D)` : ''}`
      : spec.category === 'estante'
        ? 'Nichos sob medida'
        : spec.category === 'modular' || spec.category === 'custom'
          ? `${S.animatedParts.length} peças`
          : spec.category === 'metalon'
            ? 'Estrutura Metalon 30×30'
            : spec.category === 'comoda'
              ? `${spec.levels} gavetas`
              : `${spec.doorCount} portas`;

  if (generatedSpecsEl) {
    generatedSpecsEl.innerHTML = `Projeto ativo: <strong>${spec.displayTitle}</strong>, ${formatCmAndM(spec.wCm)} × ${formatCmAndM(spec.hCm)}, ${doorsInfo}${originTag}`;
  }

  const projectTypeInput = document.getElementById('projectType');
  if (projectTypeInput) {
    projectTypeInput.value = `${spec.displayTitle} (${spec.wCm} × ${spec.hCm} × ${spec.dCm} cm)`;
  }
  updatePaintedSummary();

  if (S.detailModeActive) {
    S.isAutoBuilding = false;
    S.targetAssembly = 0.28;
    if (explodeRange) explodeRange.value = 72;
    if (assemblyStatus) assemblyStatus.textContent = 'Modo Detalhado';
  } else {
    triggerFullAssembly();
  }
}

export function runCreator(overridePrompt = null) {
  const promptInput = document.getElementById('customPrompt');
  const textToUse = overridePrompt !== null ? overridePrompt : (promptInput ? promptInput.value : '');

  const dimW = document.getElementById('dimWidth');
  const dimH = document.getElementById('dimHeight');
  const dimD = document.getElementById('dimDepth');

  const manualDims = {
    w: dimW ? parseFloat(dimW.value) : NaN,
    h: dimH ? parseFloat(dimH.value) : NaN,
    d: dimD ? parseFloat(dimD.value) : NaN
  };

  const spec = parseFurnitureRequest(textToUse, manualDims);
  buildFromSpec(spec);

  if (typeof window.zfFocusStage3D === 'function') {
    window.zfFocusStage3D(`${spec.displayTitle} criado em 3D`);
  }
}

export function triggerFullAssembly() {
  S.assemblyProgress = 0;
  S.targetAssembly = 1;
  S.isAutoBuilding = true;
  if (explodeRange) explodeRange.value = 0;
  if (assemblyStatus) assemblyStatus.textContent = 'Montando...';
  updateStepChips(1);
}

export function updateStepChips(stageVal) {
  document.querySelectorAll('.step-chip').forEach((chip) => {
    chip.classList.toggle('active', Number(chip.dataset.stage) === stageVal);
  });
}

export function applyFinish(finishKey) {
  const cfg = FINISHES[finishKey];
  if (!cfg) return;
  S.currentFinish = finishKey;
  if (finishLabel) finishLabel.textContent = cfg.name;

  const finishSelect = document.getElementById('finishChoice');
  if (finishSelect) {
    finishSelect.value = cfg.labelSelect;
  }

  partMaterials.forEach((mat) => {
    if (mat.userData.isStone) return;
    const { map, bumpMap } = createWoodTexturesFromConfig(cfg);
    applyGrainRotation(map, Boolean(mat.userData.rotateGrain));
    applyGrainRotation(bumpMap, Boolean(mat.userData.rotateGrain));

    if (mat.map) mat.map.dispose();
    if (mat.bumpMap) mat.bumpMap.dispose();
    mat.map = map;
    mat.bumpMap = bumpMap;
    mat.roughness = cfg.roughness;
    mat.metalness = cfg.metalness;
    mat.needsUpdate = true;
  });
}

export function syncPartsTransformsImmediate() {
  const totalParts = S.animatedParts.length;
  S.animatedParts.forEach((part, idx) => {
    const startWindow = (idx / Math.max(totalParts, 1)) * 0.45;
    const localRaw = THREE.MathUtils.clamp(
      (S.assemblyProgress - startWindow) / (1 - startWindow),
      0,
      1
    );
    const eased = easeOutBack(localRaw);
    const inv = 1 - eased;

    let px = part.targetPos.x + part.explodeOffset.x * inv;
    let py = part.targetPos.y + part.explodeOffset.y * inv;
    let pz = part.targetPos.z + part.explodeOffset.z * inv;

    let rx = part.targetRot.x + part.explodeRot.x * inv;
    let ry = part.targetRot.y + part.explodeRot.y * inv;
    let rz = part.targetRot.z + part.explodeRot.z * inv;

    if (part.openable && S.assemblyProgress > 0.85) {
      const op = part.openable.currentProgress;
      px += part.openable.openOffset.x * op;
      py += part.openable.openOffset.y * op;
      pz += part.openable.openOffset.z * op;
      ry += part.openable.openRotY * op;
      rx += part.openable.openRotX * op;
    }

    part.obj.position.set(px, py, pz);
    part.obj.rotation.set(rx, ry, rz);
  });
}
