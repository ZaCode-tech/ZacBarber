import * as THREE from 'three';
import { S } from './core-state.js';
import { camera, controls, furnitureRoot } from './core-scene.js';
import { clearHardwareMarks } from '../mode/mode-hardware.js';
import { ledStripMat, partMaterials } from './core-materials.js';
import { clearDimensionLines3D } from '../mode/mode-detail.js';








export function formatCmAndM(cmVal) {
  const cmRounded = Math.round(cmVal * 10) / 10;
  const mStr = (cmRounded / 100).toFixed(2).replace('.', ',');
  const cmStr = Number.isInteger(cmRounded) ? `${cmRounded}` : cmRounded.toFixed(1).replace('.', ',');
  return `${cmStr} cm (${mStr} m)`;
}

export function formatDimsShort(dimsCm) {
  const f = (n) => {
    const r = Math.round(n * 10) / 10;
    return Number.isInteger(r) ? `${r}` : r.toFixed(1).replace('.', ',');
  };
  return `${f(dimsCm.w)} × ${f(dimsCm.h)} × ${f(dimsCm.d)} cm`;
}

export function registerPart(obj, explodeOffset, meta = {}) {
  const partInfo = {
    id: `part_${S.animatedParts.length + 1}`,
    obj,
    name: meta.name || `Peça ${S.animatedParts.length + 1}`,
    dimsCm: meta.dimsCm || null,
    paintable: meta.paintable !== false,
    paintedColorName: null,
    paintedBucketId: null,
    targetPos: obj.position.clone(),
    explodeOffset: new THREE.Vector3(explodeOffset.x, explodeOffset.y, explodeOffset.z),
    targetRot: obj.rotation.clone(),
    explodeRot: meta.explodeRot || { x: 0, y: 0, z: 0 },
    openable: null,
    calloutEl: null
  };

  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (partInfo.paintable && !child.userData.nonPaintable) {
        child.userData.partRef = partInfo;
      }
    }
  });

  S.animatedParts.push(partInfo);
  if (partInfo.paintable) {
    S.paintableParts.push(partInfo);
  }
  furnitureRoot.add(obj);
  return partInfo;
}

export function registerOpenable(partInfo, config) {
  const openableData = {
    partInfo,
    obj: partInfo.obj,
    closedOffset: new THREE.Vector3(0, 0, 0),
    openOffset: config.openOffset || new THREE.Vector3(0, 0, 0),
    closedRotY: 0,
    openRotY: config.openRotY || 0,
    openRotX: config.openRotX || 0,
    currentProgress: 0,
    targetProgress: 0
  };
  partInfo.openable = openableData;

  partInfo.obj.traverse((child) => {
    if (child.isMesh) {
      child.userData.openableRef = openableData;
    }
  });

  S.interactiveOpenables.push(openableData);
}

export function clearFurniture() {
  clearHardwareMarks();

  while (furnitureRoot.children.length > 0) {
    furnitureRoot.remove(furnitureRoot.children[0]);
  }
  partMaterials.forEach((m) => {
    if (m.map) m.map.dispose();
    if (m.bumpMap) m.bumpMap.dispose();
    m.dispose();
  });
  partMaterials.length = 0;

  S.animatedParts = [];
  S.paintableParts = [];
  S.interactiveOpenables = [];
  S.hoveredPaintPart = null;
  S.ledLight = null;
  S.hasLedFeature = false;
  ledStripMat.emissiveIntensity = 0;

  const dimOverlay = document.getElementById('dimensionOverlay');
  if (dimOverlay) dimOverlay.innerHTML = '';
  clearDimensionLines3D();
}

export function frameCameraToModel(widthUnits, heightUnits) {
  const centerY = heightUnits * 0.5;
  const maxDim = Math.max(widthUnits, heightUnits * 1.15);
  const dist = THREE.MathUtils.clamp(maxDim * 1.78, 2.35, 5.6);

  controls.target.set(0, centerY, 0);
  camera.position.set(dist * 0.72, centerY + dist * 0.42, dist * 0.88);
  controls.update();
}
