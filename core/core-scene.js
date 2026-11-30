import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ==========================================================================
   2. CENA 3D, ILUMINAÇÃO DE ESTÚDIO E CONTROLES DE CÂMERA
   ========================================================================== */
const IS_MOBILE = matchMedia('(max-width: 820px)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
export const container = document.getElementById('canvasContainer');
export const scene = new THREE.Scene();

function getStageDimensions() {
  const rect = container ? container.getBoundingClientRect() : null;
  const w = Math.max(Math.round((rect && rect.width) || (container && container.clientWidth) || 320), 1);
  const h = Math.max(Math.round((rect && rect.height) || (container && container.clientHeight) || 360), 1);
  return { w, h };
}

const initialDims = getStageDimensions();

export const camera = new THREE.PerspectiveCamera(
  38,
  initialDims.w / initialDims.h,
  0.1,
  50
);
camera.position.set(2.35, 1.55, 2.85);

export const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, IS_MOBILE ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

// Garante que nenhum redimensionamento externo estique o canvas para fora da caixa .stage-viewport
const rawSetSize = renderer.setSize.bind(renderer);
export function syncViewportSize() {
  const { w, h } = getStageDimensions();
  rawSetSize(w, h, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

renderer.setSize = (w, h, updateStyle) => {
  if (document.body.classList.contains('ar-active')) {
    rawSetSize(w, h, updateStyle);
    return;
  }
  syncViewportSize();
};

syncViewportSize();
if (container) {
  container.appendChild(renderer.domElement);
  new ResizeObserver(() => syncViewportSize()).observe(container);
}
window.addEventListener('resize', syncViewportSize, { passive: true });
requestAnimationFrame(syncViewportSize);

const pmremGenerator = new THREE.PMREMGenerator(renderer);
const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.7;

export const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 1.1;
controls.maxDistance = 7.5;
controls.maxPolarAngle = Math.PI * 0.49;
controls.target.set(0, 0.46, 0);

const hemiLight = new THREE.HemisphereLight(0xfff5e8, 0x8a7560, 0.8);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfff1de, 1.85);
keyLight.position.set(3.4, 5.2, 3.6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(IS_MOBILE ? 1024 : 2048, IS_MOBILE ? 1024 : 2048);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 16;
keyLight.shadow.camera.left = -2.8;
keyLight.shadow.camera.right = 2.8;
keyLight.shadow.camera.top = 3.2;
keyLight.shadow.camera.bottom = -1.5;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xffd9c2, 0.55);
rimLight.position.set(-3.0, 2.5, -2.5);
scene.add(rimLight);

const shadowFloor = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 14),
  new THREE.ShadowMaterial({ opacity: 0.34 })
);
shadowFloor.rotation.x = -Math.PI / 2;
shadowFloor.position.y = 0;
shadowFloor.receiveShadow = true;
scene.add(shadowFloor);

const plinthGeo = new THREE.CylinderGeometry(1.55, 1.6, 0.025, 64);
const plinthMat = new THREE.MeshStandardMaterial({
  color: 0x2a2621,
  roughness: 0.85,
  metalness: 0.05
});
export const plinth = new THREE.Mesh(plinthGeo, plinthMat);
plinth.position.y = -0.013;
plinth.receiveShadow = true;
scene.add(plinth);

/* ==========================================================================
   5. CONSTRUTORES PROCEDURAIS DE MÓVEIS + REGISTRO DE PEÇAS E MEDIDAS
   ========================================================================== */
export const furnitureRoot = new THREE.Group();
scene.add(furnitureRoot);

export const dimensionLinesGroup = new THREE.Group();
scene.add(dimensionLinesGroup);
