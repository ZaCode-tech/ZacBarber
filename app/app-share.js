import { initARAnd360 } from '../ar-and-360.js';
import * as THREE from 'three';
import { FINISHES } from '../data/shared.js';
import { computeBOM, countScrews } from '../data/bom.js';
import { S } from '../core/core-state.js';
import { camera, controls, dimensionLinesGroup, furnitureRoot, plinth, renderer, scene } from '../core/core-scene.js';
import { woodDust } from '../core/core-dust.js';
import { painterTooltip, toggleDoorsOrLedAction } from './app-events.js';
import { brush3D } from '../core/core-paint3d.js';
import { setHoveredPaintPart } from '../mode/mode-painter.js';
import { assemblyStatus, explodeRange, syncPartsTransformsImmediate } from './app-engine.js';
import { setHardwareVisible } from '../mode/mode-hardware.js';
import { animate, clock } from './app-loop.js';

/* ==========================================================================
   12. CÂMERA EM TAMANHO REAL (AR), IMAGEM 360° INTERATIVA & FORMULÁRIO
   ========================================================================== */
const arAnd360 = initARAnd360({
  THREE,
  scene,
  camera,
  renderer,
  controls,
  furnitureRoot,
  plinth,
  woodDust,
  dimensionLinesGroup,
  getCurrentSpec: () => S.currentSpec,
  getCurrentFinish: () => S.currentFinish,
  getAnimatedParts: () => S.animatedParts,
  getFinishLabel: () => (FINISHES[S.currentFinish] ? FINISHES[S.currentFinish].labelSelect : S.currentFinish),
  toggleDoorsOrLed: toggleDoorsOrLedAction,
  onBeforeCapture: () => {
    S.isAROr360Active = true;
    brush3D.visible = false;
    woodDust.visible = false;
    if (painterTooltip) painterTooltip.classList.add('hidden');
    setHoveredPaintPart(null);

    if (S.isAutoBuilding || S.assemblyProgress < 0.99) {
      S.isAutoBuilding = false;
      S.assemblyProgress = 1;
      S.targetAssembly = 1;
      if (explodeRange) explodeRange.value = 0;
      if (assemblyStatus) assemblyStatus.textContent = 'Montado';
    }
    syncPartsTransformsImmediate();

    const dimOverlay = document.getElementById('dimensionOverlay');
    if (dimOverlay) dimOverlay.classList.add('hidden');
    dimensionLinesGroup.visible = false;
    setHardwareVisible(false);

    renderer.render(scene, camera);

    if (!S.rafId) {
      clock.getDelta();
      animate();
    }
  },
  onAfterCapture: () => {
    S.isAROr360Active = false;
    woodDust.visible = true;
    const dimOverlay = document.getElementById('dimensionOverlay');
    if (dimOverlay) dimOverlay.classList.toggle('hidden', !S.detailModeActive);
    dimensionLinesGroup.visible = S.detailModeActive;
    setHardwareVisible(S.detailModeActive);

    renderer.render(scene, camera);

    if (!S.rafId) {
      clock.getDelta();
      animate();
    }
  }
});

const arCameraBtn = document.getElementById('arCameraBtn');
if (arCameraBtn) {
  arCameraBtn.addEventListener('click', () => {
    arAnd360.openARMode();
  });
}

const stageSave360Btn = document.getElementById('stageSave360Btn');
if (stageSave360Btn) {
  stageSave360Btn.addEventListener('click', () => {
    arAnd360.open360Studio();
  });
}

const saveImageBtn = document.getElementById('saveImageBtn');
if (saveImageBtn) {
  saveImageBtn.addEventListener('click', () => {
    arAnd360.open360Studio();
  });
}

const menuToggle = document.getElementById('menuToggle');
const mobileDrawer = document.getElementById('mobileDrawer');

if (menuToggle && mobileDrawer) {
  menuToggle.addEventListener('click', () => {
    mobileDrawer.classList.toggle('open');
  });
}

document.querySelectorAll('.mobile-link').forEach((link) => {
  link.addEventListener('click', () => {
    if (mobileDrawer) mobileDrawer.classList.remove('open');
  });
});

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  },
  { threshold: 0.12 }
);

document.querySelectorAll('.reveal-up').forEach((el) => observer.observe(el));

const quoteForm = document.getElementById('quoteForm');
const formFeedback = document.getElementById('formFeedback');

const WHATS_NUMBER = '5521982814880';

function encodeProject() {
  if (!S.currentSpec) return '';
  if (S.currentSpec.category === 'custom') {
    return (
      'c=' +
      encodeURIComponent(S.currentSpec.displayTitle) +
      '~' +
      (S.currentSpec.parts || [])
        .map((q) => [q.t, encodeURIComponent(q.n), q.w, q.h, q.d, q.x, q.y, q.z, q.c, q.s || '', q.r ? q.r.join('.') : '', q.acc || ''].join('_'))
        .join('~')
    );
  }
  const paints = [];
  S.animatedParts.forEach((p, i) => {
    if (p.paintedBucketId) paints.push([i, p.paintedBucketId]);
  });
  return encodeURIComponent(JSON.stringify({ s: S.currentSpec, f: S.currentFinish, p: paints }));
}

function buildWhatsMessage(name, notes) {
  const sp = S.currentSpec || { displayTitle: 'Móvel Sob Medida', wCm: 120, hCm: 85, dCm: 56 };
  const bom = computeBOM(sp, S.animatedParts);
  const paints =
    S.animatedParts
      .filter((p) => p.paintedColorName)
      .map((p) => `${p.name}: ${p.paintedColorName}`)
      .join('; ') || 'sem pintura personalizada';
  const ep = encodeProject();
  const link = `${location.href.split('#')[0]}#${ep.startsWith('c=') ? ep : 'p=' + ep}`;
  const finishCfg = FINISHES[S.currentFinish] || Object.values(FINISHES)[0];

  return [
    '*Pedido de móvel — ZacFurniture*',
    `Cliente: ${name}`,
    `Móvel: ${sp.displayTitle} — ${sp.wCm} × ${sp.hCm} × ${sp.dCm} cm`,
    `Código: ${sp.catalogId || 'sob medida'}`,
    `Acabamento: ${finishCfg ? finishCfg.labelSelect : S.currentFinish}`,
    `Pintura: ${paints}`,
    notes ? `Observações: ${notes}` : '',
    '',
    `*Ferragens (${countScrews(bom)} parafusos/pinos):*`,
    ...bom.map((b) => `• ${b.qty}× ${b.item}`),
    '',
    `Ver o projeto 3D exato (abre com medidas e ferragens): ${link}`
  ]
    .filter((l, idx, arr) => l !== '' || arr[idx - 1] !== '')
    .join('\n');
}

if (quoteForm) {
  quoteForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameEl = document.getElementById('clientName');
    const notesEl = document.getElementById('projectNotes');
    const name = nameEl ? nameEl.value.trim() : '';
    const notes = notesEl ? notesEl.value.trim() : '';
    const url = `https://wa.me/${WHATS_NUMBER}?text=${encodeURIComponent(buildWhatsMessage(name, notes))}`;
    window.open(url, '_blank', 'noopener');
    if (formFeedback) {
      formFeedback.textContent = `Obrigado, ${name}! Abrindo o WhatsApp com o projeto exato do seu móvel.`;
    }
  });
}
