import * as THREE from 'three';
import { boxGeo } from '../data/shared.js';
import { chromeMat } from './core-materials.js';
import { scene } from './core-scene.js';



/* ==========================================================================
   4. PINCEL 3D INTERATIVO & GOTAS DE TINTA (MODO PINTOR)
   ========================================================================== */
export const brush3D = new THREE.Group();
brush3D.visible = false;

const handleMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(0.011, 0.016, 0.19, 16),
  new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.45 })
);
handleMesh.position.y = 0.16;
brush3D.add(handleMesh);

const ferruleMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(0.018, 0.016, 0.032, 16),
  chromeMat
);
ferruleMesh.position.y = 0.055;
brush3D.add(ferruleMesh);

export const bristleMat = new THREE.MeshStandardMaterial({
  color: 0x8fa37b,
  roughness: 0.6
});
const bristleMesh = new THREE.Mesh(
  boxGeo(0.044, 0.048, 0.016),
  bristleMat
);
bristleMesh.position.y = 0.024;
brush3D.add(bristleMesh);

brush3D.rotation.z = -0.45;
brush3D.rotation.x = 0.35;
scene.add(brush3D);


export const paintSplashes = [];
const splashGeo = new THREE.SphereGeometry(0.012, 8, 8);

export function spawnPaintSplash(point, hexColor) {
  const splashMat = new THREE.MeshBasicMaterial({ color: hexColor });
  for (let i = 0; i < 8; i++) {
    const drop = new THREE.Mesh(splashGeo, splashMat);
    drop.position.copy(point);
    const vel = new THREE.Vector3(
      (Math.random() - 0.5) * 0.9,
      0.25 + Math.random() * 0.65,
      (Math.random() - 0.5) * 0.9
    );
    scene.add(drop);
    paintSplashes.push({ mesh: drop, mat: splashMat, vel, life: 0.45 });
  }
}
