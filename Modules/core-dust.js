import * as THREE from 'three';
import { scene } from './core-scene.js';



/* ==========================================================================
   8. PARTÍCULAS SUTIS DE PÓ DE MADEIRA DOURADO NA LUZ
   ========================================================================== */
const dustCount = 55;
const dustGeo = new THREE.BufferGeometry();
const dustPositions = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i++) {
  dustPositions[i * 3] = (Math.random() - 0.5) * 2.6;
  dustPositions[i * 3 + 1] = 0.1 + Math.random() * 1.8;
  dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 2.2;
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));

const dustMat = new THREE.PointsMaterial({
  color: 0xc9a266,
  size: 0.014,
  transparent: true,
  opacity: 0.32
});
export const woodDust = new THREE.Points(dustGeo, dustMat);
scene.add(woodDust);
