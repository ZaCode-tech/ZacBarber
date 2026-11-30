import { FINISHES, createWoodTexturesFromConfig } from '../data/shared.js';
import * as THREE from 'three';
import { S } from './core-state.js';



/* ==========================================================================
   3. MATERIAIS POR PEÇA (PARA PERMITIR PINTURA INDIVIDUAL)
   ========================================================================== */

export const partMaterials = [];

export function applyGrainRotation(tex, rotateGrain) {
  if (!tex) return;
  if (rotateGrain) {
    tex.center.set(0.5, 0.5);
    tex.rotation = Math.PI / 2;
  } else {
    tex.center.set(0.5, 0.5);
    tex.rotation = 0;
  }
  tex.needsUpdate = true;
}

export function createPartWoodMaterial(rotateGrain = false, customCfg = null) {
  const cfg = customCfg || FINISHES[S.currentFinish] || Object.values(FINISHES)[0];
  const { map, bumpMap } = createWoodTexturesFromConfig(cfg);
  applyGrainRotation(map, rotateGrain);
  applyGrainRotation(bumpMap, rotateGrain);

  const mat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.008,
    roughness: cfg.roughness,
    metalness: cfg.metalness
  });
  mat.userData.rotateGrain = rotateGrain;
  mat.userData.customPaintName = customCfg ? customCfg.short : null;
  partMaterials.push(mat);
  return mat;
}

export function createStonePartMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xefe7da,
    roughness: 0.22,
    metalness: 0.04
  });
  mat.userData.isStone = true;
  mat.userData.rotateGrain = true;
  mat.userData.customPaintName = null;
  partMaterials.push(mat);
  return mat;
}

export const inoxMat = new THREE.MeshStandardMaterial({
  color: 0xd8dde2,
  roughness: 0.22,
  metalness: 0.88
});

export const chromeMat = new THREE.MeshStandardMaterial({
  color: 0xe6e8ea,
  roughness: 0.16,
  metalness: 0.92
});

export const cavityMat = new THREE.MeshStandardMaterial({
  color: 0x231711,
  roughness: 0.8
});

export const ledStripMat = new THREE.MeshStandardMaterial({
  color: 0xffd27d,
  emissive: 0xffaa2b,
  emissiveIntensity: 0.0,
  roughness: 0.2
});

export const metalMat = new THREE.MeshStandardMaterial({
  color: 0x1c1d20,
  roughness: 0.45,
  metalness: 0.8
});
