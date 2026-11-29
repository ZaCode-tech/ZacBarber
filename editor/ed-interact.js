// Toque/mouse na cena: selecionar e arrastar, pincel e unir.
import * as THREE from 'three';
import { S, snap, isLocked } from './ed-state.js';
import { renderer, camera, controls, group, drawMarks } from './ed-scene.js';
import * as Brush from './ed-brush.js';
import { addJoint, groupOf, shiftGroup } from './ed-joints.js';

const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
const down = new Set();
let drag = null, brushing = false;
const el = renderer.domElement;

function setPtr(e) { const r = el.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera); }
const pick = () => { const h = ray.intersectObjects(group.children, false)[0]; return h ? h.object.userData.i : -1; };

// pincel/unir: 1 dedo/botão esquerdo trabalha na peça; 2 dedos/botão direito giram a câmera
export function applyMode() {
  const sel = S.mode === 'select';
  controls.mouseButtons = sel ? { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN } : { LEFT: -1, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches = sel ? { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN } : { ONE: -1, TWO: THREE.TOUCH.DOLLY_ROTATE };
  S.joinFirst = null; drawMarks();
}

el.addEventListener('pointerdown', (e) => {
  down.add(e.pointerId);
  if (down.size > 1) { Brush.cancel(); brushing = false; drag = null; controls.enabled = true; return; }
  if (e.button === 2) return;
  setPtr(e);
  if (S.mode === 'brush') {
    if (S.gravity) return S.api.toast('Desligue a gravidade para desenhar.');
    const v = Brush.hitPlane(ray); if (v) { Brush.begin(v); brushing = true; }
    return;
  }
  const i = pick();
  if (S.mode === 'join') {
    if (i < 0) return;
    const P = S.project.parts;
    if (!S.joinFirst) { S.joinFirst = P[i].id; drawMarks(); S.api.toast(`1ª peça: ${P[i].n}. Toque na 2ª peça para unir.`); }
    else { const a = P.findIndex((q) => q.id === S.joinFirst); S.joinFirst = null; addJoint(a, i, S.joinKind === 'auto' ? undefined : S.joinKind); }
    return;
  }
  if (i < 0) return;
  S.sel = i; S.api.rebuild();
  if (S.gravity) return;
  const idx = groupOf(i);
  if (idx.some((k) => isLocked(k))) { S.api.toast('Peça travada: destrave para mover.'); return; }
  const q = S.project.parts[i];
  plane.constant = -q.y / 100;
  ray.ray.intersectPlane(plane, hit);
  drag = { i, sx: hit.x, sz: hit.z, last: [q.x, q.z], moved: false, before: snap() };
  controls.enabled = false;
});

window.addEventListener('pointermove', (e) => {
  if (brushing) { setPtr(e); const v = Brush.hitPlane(ray); if (v) Brush.extend(v); return; }
  if (!drag) return;
  setPtr(e);
  if (!ray.ray.intersectPlane(plane, hit)) return;
  const q = S.project.parts[drag.i];
  const nx = Math.round(q.x + (hit.x - drag.sx) * 100 - 0), nz = Math.round(q.z + (hit.z - drag.sz) * 100 - 0);
  const dx = nx - q.x, dz = nz - q.z;
  if (!dx && !dz) return;
  drag.sx += dx / 100; drag.sz += dz / 100; drag.moved = true;
  shiftGroup(drag.i, dx, 0, dz);                          // move o móvel unido junto
  groupOf(drag.i).forEach((k) => { const m = group.children[k], p = S.project.parts[k]; m.position.set(p.x / 100, p.y / 100, p.z / 100); });
  drawMarks();
});

function release(e) {
  down.delete(e.pointerId);
  if (brushing) { brushing = false; Brush.end(); }
  if (drag && drag.moved) { S.undo.push(drag.before); S.redo.length = 0; S.api.ui(); }
  drag = null; controls.enabled = true;
}
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
el.addEventListener('contextmenu', (e) => e.preventDefault());
