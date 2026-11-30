import { PAINT_BUCKETS, createWoodTexturesFromConfig } from '../data/shared.js';
import { S } from '../core/core-state.js';
import { bristleMat, spawnPaintSplash } from '../core/core-paint3d.js';
import { applyGrainRotation } from '../core/core-materials.js';
import { applyFinish } from '../app/app-engine.js';



/* ==========================================================================
   7. MODO PINTOR (BALDE DE TINTA + PINCEL + PINTAR PORTAS E PAREDES)
   ========================================================================== */


 // 'brush' | 'roller'



export function initPaintBucketsUI() {
  const row = document.getElementById('paintBucketsRow');
  if (!row) return;
  row.innerHTML = '';

  PAINT_BUCKETS.forEach((bucket, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `bucket-swatch-btn ${idx === 0 ? 'active' : ''}`;
    btn.innerHTML = `
      <span class="bucket-color-dot" style="background:${bucket.baseColor};"></span>
      <span>${bucket.short}</span>
    `;
    btn.addEventListener('click', () => {
      selectPaintBucket(bucket, btn);
    });
    row.appendChild(btn);
  });

  updateActiveBucketVisuals();
}

function selectPaintBucket(bucket, btnEl) {
  S.activePaintBucket = bucket;
  document.querySelectorAll('.bucket-swatch-btn').forEach((b) => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');
  updateActiveBucketVisuals();

  if (S.activePainterTool === 'roller') {
    paintAllPartsWithActiveBucket();
  }
}

function updateActiveBucketVisuals() {
  const icon = document.getElementById('activeBucketIcon');
  const nameEl = document.getElementById('activePaintName');
  if (icon) {
    icon.style.backgroundColor = S.activePaintBucket.baseColor;
    icon.style.color =
      S.activePaintBucket.id === 'naval_white' || S.activePaintBucket.id === 'oat_paint' ? '#1D130E' : '#F4F2ED';
  }
  if (nameEl) {
    nameEl.textContent = S.activePaintBucket.name;
  }
  bristleMat.color.set(S.activePaintBucket.baseColor);
}

export function applyPaintToPart(partInfo, bucketCfg, hitPoint = null) {
  if (!partInfo || !partInfo.paintable) return;

  partInfo.obj.traverse((child) => {
    if (child.isMesh && !child.userData.nonPaintable && child.material) {
      const mat = child.material;
      const { map, bumpMap } = createWoodTexturesFromConfig(bucketCfg);
      applyGrainRotation(map, Boolean(mat.userData.rotateGrain));
      applyGrainRotation(bumpMap, Boolean(mat.userData.rotateGrain));

      if (mat.map) mat.map.dispose();
      if (mat.bumpMap) mat.bumpMap.dispose();
      mat.map = map;
      mat.bumpMap = bumpMap;
      mat.roughness = bucketCfg.roughness;
      mat.metalness = bucketCfg.metalness;
      if (mat.emissive) mat.emissive.setHex(0x000000);
      mat.needsUpdate = true;
    }
  });

  partInfo.paintedColorName = bucketCfg.short;
  partInfo.paintedBucketId = bucketCfg.id;
  S.brushSweepTimer = 0.28;

  if (hitPoint) {
    spawnPaintSplash(hitPoint, bucketCfg.baseColor);
  }

  updatePaintedSummary();
}

export function paintAllPartsWithActiveBucket() {
  S.paintableParts.forEach((part) => {
    applyPaintToPart(part, S.activePaintBucket);
  });
}

export function resetAllPaintedParts() {
  applyFinish(S.currentFinish);
  S.paintableParts.forEach((p) => {
    p.paintedColorName = null;
    p.paintedBucketId = null;
  });
  updatePaintedSummary();
}

export function updatePaintedSummary() {
  const painted = S.paintableParts.filter((p) => p.paintedColorName);
  const statusEl = document.getElementById('paintedStatusText');
  const notesInput = document.getElementById('projectNotes');

  if (statusEl) {
    if (painted.length === 0) {
      statusEl.textContent = 'Clique ou passe o pincel sobre cada porta, parede lateral, gaveta ou tampo para pintar.';
    } else {
      const summary = painted.map((p) => `${p.name}: ${p.paintedColorName}`).join('; ');
      statusEl.textContent = `Pintado: ${summary}`;
    }
  }

  if (S.currentSpec && notesInput) {
    const baseSpecText = `Modelo: ${S.currentSpec.displayTitle} | Medidas: ${S.currentSpec.wCm}cm (L) × ${S.currentSpec.hCm}cm (A) × ${S.currentSpec.dCm}cm (P).`;
    const paintText =
      painted.length > 0
        ? ` Pintura personalizada: ${painted.map((p) => `${p.name} (${p.paintedColorName})`).join(', ')}.`
        : '';
    notesInput.value = baseSpecText + paintText;
  }
}

export function setHoveredPaintPart(partInfo) {
  if (S.hoveredPaintPart && S.hoveredPaintPart !== partInfo) {
    S.hoveredPaintPart.obj.traverse((child) => {
      if (child.isMesh && child.material && child.material.emissive && !child.userData.nonPaintable) {
        child.material.emissive.setHex(0x000000);
      }
    });
  }
  S.hoveredPaintPart = partInfo;
  if (S.hoveredPaintPart) {
    S.hoveredPaintPart.obj.traverse((child) => {
      if (child.isMesh && child.material && child.material.emissive && !child.userData.nonPaintable) {
        child.material.emissive.setHex(0x2a2418);
      }
    });
  }
}
