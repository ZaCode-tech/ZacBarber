// Pincel de desenho: o traço vira uma tábua (ou a peça escolhida) já corrigida para ficar reta.
import * as THREE from 'three';
import { S, r1, uid, change } from './ed-state.js';
import { aabb } from './ed-geometry.js';
import { scene } from './ed-scene.js';

const PLANES = { front: [0, 1, 'z'], side: [2, 1, 'x'], top: [0, 2, 'y'] };   // eixos do plano [u, v, normal]
const AX = ['x', 'y', 'z'];
let pts = [], line = null;

export function planeObj() {
  const p = S.planePos / 100;
  return new THREE.Plane(S.plane === 'front' ? new THREE.Vector3(0, 0, 1) : S.plane === 'side' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), -p);
}
export function hitPlane(ray) { const v = new THREE.Vector3(); return ray.ray.intersectPlane(planeObj(), v) ? v : null; }

export function begin(v) { pts = [v.clone()]; if (line) scene.remove(line); line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xc86d51, depthTest: false })); line.renderOrder = 20; scene.add(line); }
export function extend(v) { pts.push(v.clone()); line.geometry.setFromPoints(pts); }

// coordenadas de borda das peças existentes: ímã para as pontas da linha
function magnets(axis) {
  const out = [];
  S.project.parts.forEach((q) => { const b = aabb(q); out.push(b['min' + AX[axis]], b['max' + AX[axis]]); });
  return out;
}
const snapTo = (val, axis) => { const m = magnets(axis).reduce((best, c) => (Math.abs(c - val) < Math.abs(best - val) ? c : best), Infinity); return Math.abs(m - val) <= 2.5 ? m : Math.round(val); };

export function end() {
  if (line) { scene.remove(line); line.geometry.dispose(); line = null; }
  const stroke = pts; pts = [];
  if (stroke.length < 2) return;
  const [ui, vi, ni] = PLANES[S.plane];
  const A = stroke[0].toArray(), Z = stroke[stroke.length - 1].toArray();
  const a = [A[ui] * 100, A[vi] * 100], b = [Z[ui] * 100, Z[vi] * 100];
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 4) { S.api.toast('Traço curto demais. Desenhe uma linha maior.'); return; }

  // peça do pincel: a selecionada/escolhida (espessura = menor medida, largura = a do meio) ou uma tábua 2,2 × 30
  const tpl = S.brushTpl || { n: 'Tábua', t: 'painel', w: 2.2, h: 30, d: 30, c: S.color };
  const cyl = tpl.s === 'c';
  const dims = [tpl.w, tpl.h, cyl ? tpl.w : tpl.d].sort((m, n) => m - n);
  const thick = cyl ? tpl.w : dims[0], wide = cyl ? tpl.w : dims[1], flat = S.plane === 'top';

  // CORREÇÃO DO TRAÇO: horizontal/vertical se estiver perto; senão trava de 15 em 15 graus (cilindro só em 90°)
  let ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  const q90 = Math.round(ang / 90) * 90;
  ang = cyl || Math.abs(ang - q90) <= 20 ? q90 : Math.round(ang / 15) * 15;
  const axis = Math.abs(ang % 180) === 0 ? 0 : Math.abs(ang % 180) === 90 ? 1 : -1;   // 0 = horizontal, 1 = vertical, -1 = inclinado
  let p0, p1;
  const len0 = Math.hypot(b[0] - a[0], b[1] - a[1]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, rad = (ang * Math.PI) / 180;
  if (axis === 0) { const y = snapTo(cy, vi); p0 = [snapTo(Math.min(a[0], b[0]), ui), y]; p1 = [snapTo(Math.max(a[0], b[0]), ui), y]; }
  else if (axis === 1) { const x = snapTo(cx, ui); p0 = [x, snapTo(Math.min(a[1], b[1]), vi)]; p1 = [x, snapTo(Math.max(a[1], b[1]), vi)]; }
  else { p0 = [cx - (Math.cos(rad) * len0) / 2, cy - (Math.sin(rad) * len0) / 2]; p1 = [cx + (Math.cos(rad) * len0) / 2, cy + (Math.sin(rad) * len0) / 2]; }
  const len = Math.round(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]));
  if (len < 2) return;
  const mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];

  // posição do centro e medidas (indexadas por eixo 0=x 1=y 2=z)
  const pos = [0, 0, 0], size = [0, 0, 0];
  pos[ui] = mid[0]; pos[vi] = mid[1]; pos[ni] = S.planePos + (flat ? thick / 2 : 0);
  const along = axis === 1 ? vi : ui, perp = along === ui ? vi : ui;
  size[along] = len; size[perp] = flat ? wide : thick; size[ni] = flat ? thick : wide;
  let r = null;
  if (axis < 0) r = S.plane === 'front' ? [0, 0, ang] : S.plane === 'side' ? [-ang, 0, 0] : [0, -ang, 0];
  const base = tpl.n.replace(/\s*\d+$/, '');
  const nm = `${base} ${S.project.parts.filter((q) => q.n.startsWith(base)).length + 1}`;
  const part = { id: uid(), t: tpl.t, n: nm, c: tpl.c, x: r1(pos[0]), y: r1(pos[1]), z: r1(pos[2]), w: r1(size[0]), h: r1(size[1]), d: r1(size[2]) };
  if (r) part.r = r;
  if (cyl) {   // cilindro: diâmetro = espessura, comprimento ao longo do traço
    Object.assign(part, { s: 'c', w: thick, h: len, d: thick });
    if (axis === 0) part.r = S.plane === 'front' || (S.plane === 'top' && ui === 0) ? [0, 0, 90] : [90, 0, 0];
    delete part.dummy;
  }
  change(() => { S.project.parts.push(part); S.sel = S.project.parts.length - 1; });
  S.api.toast(`${nm}: ${len} cm, ${axis === 0 ? 'horizontal' : axis === 1 ? 'vertical' : `inclinada ${ang}°`}. Linha corrigida.`);
}
export const cancel = () => { if (line) { scene.remove(line); line.geometry.dispose(); line = null; } pts = []; };
export const brushActive = () => pts.length > 0;
