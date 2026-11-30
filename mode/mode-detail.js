import * as THREE from 'three';
import { computeBOM, countScrews } from '../data/bom.js';
import { S } from '../core/core-state.js';
import { camera, container, dimensionLinesGroup } from '../core/core-scene.js';
import { formatCmAndM, formatDimsShort } from '../core/core-registry.js';



/* ==========================================================================
   6. MODO DETALHADO (LINHAS DE COTA 3D + MEDIDAS EM CM E M)
   ========================================================================== */



export function clearDimensionLines3D() {
  while (dimensionLinesGroup.children.length > 0) {
    const child = dimensionLinesGroup.children[0];
    if (child.geometry) child.geometry.dispose();
    if (child.material) child.material.dispose();
    dimensionLinesGroup.remove(child);
  }
  S.overallDimAnchors = [];
}

function addDimensionRuler3D(pStart, pEnd, labelText) {
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xc9a266,
    transparent: true,
    opacity: 0.9
  });

  const points = [pStart, pEnd];
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const line = new THREE.Line(geo, lineMat);
  dimensionLinesGroup.add(line);

  [pStart, pEnd].forEach((pt) => {
    const tickGeo = new THREE.SphereGeometry(0.018, 10, 10);
    const tickMat = new THREE.MeshBasicMaterial({ color: 0xf3eee5 });
    const tick = new THREE.Mesh(tickGeo, tickMat);
    tick.position.copy(pt);
    dimensionLinesGroup.add(tick);
  });

  const mid = new THREE.Vector3().addVectors(pStart, pEnd).multiplyScalar(0.5);
  const el = document.createElement('div');
  el.className = 'dim-callout overall';
  el.textContent = labelText;
  const dimOverlay = document.getElementById('dimensionOverlay');
  if (dimOverlay) dimOverlay.appendChild(el);

  S.overallDimAnchors.push({ pos: mid, el });
}

export function setupDetailedBlueprint(spec) {
  clearDimensionLines3D();
  const dimOverlay = document.getElementById('dimensionOverlay');
  if (dimOverlay) dimOverlay.innerHTML = '';

  const w = spec.wCm / 100;
  const h = spec.hCm / 100;
  const d = spec.dCm / 100;
  const margin = 0.24;

  addDimensionRuler3D(
    new THREE.Vector3(-w / 2, 0.03, d / 2 + margin),
    new THREE.Vector3(w / 2, 0.03, d / 2 + margin),
    `Largura: ${formatCmAndM(spec.wCm)}`
  );

  addDimensionRuler3D(
    new THREE.Vector3(w / 2 + margin, 0, d / 2 + 0.05),
    new THREE.Vector3(w / 2 + margin, h, d / 2 + 0.05),
    `Altura: ${formatCmAndM(spec.hCm)}`
  );

  addDimensionRuler3D(
    new THREE.Vector3(-w / 2 - margin, 0.03, -d / 2),
    new THREE.Vector3(-w / 2 - margin, 0.03, d / 2),
    `Profund.: ${formatCmAndM(spec.dCm)}`
  );

  const summaryList = document.getElementById('detailSummaryList');
  if (summaryList) summaryList.innerHTML = '';

  const totalBadge = document.getElementById('detailTotalBadge');
  if (totalBadge) {
    totalBadge.textContent = `${formatCmAndM(spec.wCm)} × ${formatCmAndM(spec.hCm)} × ${formatCmAndM(spec.dCm)}`;
  }

  S.animatedParts.forEach((part) => {
    if (!part.dimsCm) return;
    const dimsStr = formatDimsShort(part.dimsCm);
    const widthM = (part.dimsCm.w / 100).toFixed(2).replace('.', ',');
    const heightM = (part.dimsCm.h / 100).toFixed(2).replace('.', ',');

    if (summaryList) {
      const item = document.createElement('div');
      item.className = 'detail-part-item';
      item.innerHTML = `<strong>${part.name}</strong><span>${dimsStr} (${widthM}m × ${heightM}m)</span>`;
      summaryList.appendChild(item);
    }

    if (dimOverlay) {
      const tag = document.createElement('div');
      tag.className = 'dim-callout';
      tag.innerHTML = `${part.name}<small>${dimsStr}</small>`;
      dimOverlay.appendChild(tag);
      part.calloutEl = tag;
    }
  });

  renderBOM(spec);
  dimensionLinesGroup.visible = S.detailModeActive;
  if (dimOverlay) dimOverlay.classList.toggle('hidden', !S.detailModeActive);
}

function renderBOM(spec) {
  const el = document.getElementById('bomBox');
  if (!el) return;
  const bom = computeBOM(spec, S.animatedParts);
  el.innerHTML =
    `<div class="bom-head"><strong>Ferragens e parafusos</strong><span>${countScrews(bom)} parafusos/pinos no total</span></div>` +
    bom.map((b) => `<div class="bom-row"><b>${b.qty}×</b><span>${b.item}${b.note ? `<small>${b.note}</small>` : ''}</span></div>`).join('');
}

export function updateDetailedCalloutsProjection() {
  if (!S.detailModeActive) return;
  const width = container.clientWidth;
  const height = container.clientHeight;
  if (width === 0 || height === 0) return;

  const tempVec = new THREE.Vector3();
  const box = new THREE.Box3();

  S.overallDimAnchors.forEach((anchor) => {
    tempVec.copy(anchor.pos).project(camera);
    if (tempVec.z > 1) {
      anchor.el.style.display = 'none';
      return;
    }
    anchor.el.style.display = 'block';
    const x = (tempVec.x * 0.5 + 0.5) * width;
    const y = (-tempVec.y * 0.5 + 0.5) * height;
    anchor.el.style.left = `${x}px`;
    anchor.el.style.top = `${y}px`;
  });

  S.animatedParts.forEach((part) => {
    if (!part.calloutEl) return;
    box.setFromObject(part.obj);
    box.getCenter(tempVec);
    tempVec.project(camera);

    if (tempVec.z > 1) {
      part.calloutEl.style.display = 'none';
      return;
    }
    part.calloutEl.style.display = 'block';
    const x = (tempVec.x * 0.5 + 0.5) * width;
    const y = (-tempVec.y * 0.5 + 0.5) * height;
    part.calloutEl.style.left = `${x}px`;
    part.calloutEl.style.top = `${y}px`;
  });
}
