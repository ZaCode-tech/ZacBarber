// Cena 3D do editor: renderer, câmera, luzes, materiais e redesenho das peças.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FINISHES, PAINT_BUCKETS, createWoodTexturesFromConfig, accMaterial, isAcc, partGeometry, rotRad } from '../data/shared.js';
import { S } from './ed-state.js';

export const stage = document.getElementById('edStage');
export const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

export const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.7;
export const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 60);
camera.position.set(1.8, 1.5, 2.8);
export const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.target.set(0, 0.45, 0);

scene.add(new THREE.HemisphereLight(0xfff5e8, 0x8a7560, 0.8));
const key = new THREE.DirectionalLight(0xfff1de, 1.8);
key.position.set(2.5, 4, 3); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
scene.add(key);
const floor = new THREE.Mesh(new THREE.CircleGeometry(3.2, 64), new THREE.MeshStandardMaterial({ color: 0xe4dac8, roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const grid = new THREE.GridHelper(6, 60, 0xc86d51, 0xd7ccb8); grid.position.y = 0.001; scene.add(grid);

export const group = new THREE.Group(); scene.add(group);           // peças (os n primeiros filhos = peças, na ordem do projeto)
export const marks = new THREE.Group(); scene.add(marks);           // uniões, seleção, plano do pincel
const metalMat = new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.45, metalness: 0.8 });
const stoneMat = new THREE.MeshStandardMaterial({ color: 0xefe7da, roughness: 0.3 });
const jointMat = new THREE.MeshBasicMaterial({ color: 0xc86d51, depthTest: false });
const lockMat = new THREE.LineBasicMaterial({ color: 0x3d5245 });
const matCache = new Map();

export function cfgFor(c) { return FINISHES[c] || PAINT_BUCKETS.find((b) => b.id === c) || FINISHES[S.project.finish] || FINISHES.espresso; }
export function matFor(c, rotate) {
  if (c === 'metal') return metalMat;
  if (isAcc(c)) return accMaterial(c);
  if (c === 'stone') return stoneMat;
  const k = `${c}|${rotate}`;
  if (!matCache.has(k)) {
    const cfg = cfgFor(c), { map, bumpMap } = createWoodTexturesFromConfig(cfg);
    if (rotate) { map.center.set(0.5, 0.5); map.rotation = Math.PI / 2; bumpMap.center.set(0.5, 0.5); bumpMap.rotation = Math.PI / 2; }
    matCache.set(k, new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 0.008, roughness: cfg.roughness, metalness: cfg.metalness }));
  }
  return matCache.get(k);
}

let outline = null, planeMesh = null;
const clear = (g) => { while (g.children.length) { const c = g.children[0]; g.remove(c); if (c.geometry) c.geometry.dispose(); } };

export function rebuild() {
  clear(group);
  S.project.parts.forEach((q, i) => {
    const m = new THREE.Mesh(partGeometry(q), matFor(q.c, q.h < q.w && q.h < q.d));
    m.position.set(q.x / 100, q.y / 100, q.z / 100);
    if (q.r) m.rotation.set(...rotRad(q.r));
    m.castShadow = m.receiveShadow = !/^glass/.test(q.c);
    m.userData.i = i;
    if (q.lk) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), lockMat));   // peça travada: contorno verde-musgo
    group.add(m);
  });
  drawMarks();
  S.api.ui();
}

export function drawMarks() {
  clear(marks); outline = null; planeMesh = null;
  const P = S.project.parts;
  [S.sel, P.findIndex((q) => q.id === S.joinFirst)].forEach((i, k) => {
    if (i >= 0 && group.children[i]) marks.add(new THREE.BoxHelper(group.children[i], k ? 0x3d5245 : 0xc86d51));
  });
  if (S.showJoints && !S.gravity) S.project.joints.forEach((j) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 10), jointMat); s.position.set(j.x / 100, j.y / 100, j.z / 100); s.renderOrder = 10; marks.add(s); });
  if (S.mode === 'brush') {
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: 0xc86d51, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false }));
    const p = S.planePos / 100;
    if (S.plane === 'front') pm.position.set(0, 1.2, p); else if (S.plane === 'side') { pm.rotation.y = Math.PI / 2; pm.position.set(p, 1.2, 0); } else { pm.rotation.x = Math.PI / 2; pm.position.set(0, p, 0); }
    marks.add(pm); planeMesh = pm;
  }
}

export function resize() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h); camera.aspect = w / Math.max(h, 1); camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(stage);

const ticks = [];
export const onTick = (fn) => ticks.push(fn);
(function loop(now) { requestAnimationFrame(loop); if (document.hidden) return; ticks.forEach((f) => f(now)); controls.update(); renderer.render(scene, camera); })(0);
