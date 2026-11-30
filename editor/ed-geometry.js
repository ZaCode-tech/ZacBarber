// Caixa envolvente (AABB) de uma peça, considerando cilindro e rotação. Usada por gravidade, uniões e pincel.
import * as THREE from 'three';
import { rotRad } from '../data/shared.js';

export function aabb(q) {
  let hx = q.w / 2, hy = q.h / 2, hz = (q.s === 'c' ? q.w : q.d) / 2;
  if (q.r && (q.r[0] || q.r[1] || q.r[2])) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotRad(q.r))).elements;
    const a = (i) => Math.abs(m[i]);
    [hx, hy, hz] = [a(0) * hx + a(4) * hy + a(8) * hz, a(1) * hx + a(5) * hy + a(9) * hz, a(2) * hx + a(6) * hy + a(10) * hz];
  }
  return { minx: q.x - hx, maxx: q.x + hx, miny: q.y - hy, maxy: q.y + hy, minz: q.z - hz, maxz: q.z + hz };
}

export const overlapXZ = (a, b) => Math.min(a.maxx, b.maxx) - Math.max(a.minx, b.minx) > 0.2 && Math.min(a.maxz, b.maxz) - Math.max(a.minz, b.minz) > 0.2;

// Contato entre duas peças: centro da região de encosto e comprimento (cm). null se não se tocam.
export function contact(qa, qb, tol = 0.6) {
  const A = aabb(qa), B = aabb(qb);
  const ov = [Math.min(A.maxx, B.maxx) - Math.max(A.minx, B.minx), Math.min(A.maxy, B.maxy) - Math.max(A.miny, B.miny), Math.min(A.maxz, B.maxz) - Math.max(A.minz, B.minz)];
  const mn = Math.min(...ov), mx = Math.max(...ov);
  // encosto de face/aresta ou penetração rasa (até 2,5 cm, ex.: puxador na porta)
  if (mn < -tol || mn > 2.5 || mx <= 0.1) return null;
  const mid = (a0, a1, b0, b1) => (Math.max(a0, b0) + Math.min(a1, b1)) / 2;
  return { x: mid(A.minx, A.maxx, B.minx, B.maxx), y: mid(A.miny, A.maxy, B.miny, B.maxy), z: mid(A.minz, A.maxz, B.minz, B.maxz), len: mx };
}
