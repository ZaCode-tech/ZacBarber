// Uniões entre peças: parafusos, cavilhas, dobradiças, corrediças, cantoneiras e pés.
import { S, uid, r1, change } from './ed-state.js';
import { contact } from './ed-geometry.js';

export const CONN = {
  conf: 'Parafuso Confirmat 7 × 60 mm',
  cav: 'Cavilha de madeira 8 × 30 mm + cola',
  par: 'Parafuso 4,0 × 40 mm',
  cant: 'Cantoneira + parafuso 4,0 × 25 mm',
  dob: 'Dobradiça de caneco 35 mm',
  cor: 'Corrediça telescópica (par)',
  ped: 'Parafuso M8 × 30 mm com bucha de garra (pé)'
};

// quantidade padrão de cada ferragem conforme o tipo e o tamanho do encosto
function qty(kind, a, b, len) {
  if (kind === 'dob') { const h = Math.max(a.t === 'porta' ? a.h : 0, b.t === 'porta' ? b.h : 0); return h <= 100 ? 2 : h <= 160 ? 3 : h <= 200 ? 4 : 5; }
  if (kind === 'cor' || kind === 'ped') return 1;
  return Math.max(2, Math.ceil(len / 25));
}

// escolhe a ferragem certa para o par de peças
export function suggestKind(a, b) {
  const t = [a.t, b.t];
  if (t.includes('porta')) return 'dob';
  if (t.includes('gaveta')) return 'cor';
  if ([a.n, b.n].some((n) => /^(Pé|Perna|Pés)/.test(n))) return 'ped';
  return 'conf';
}

export function hasJoint(ida, idb) { return S.project.joints.some((j) => (j.a === ida && j.b === idb) || (j.a === idb && j.b === ida)); }

function makeJoint(a, b, kind) {
  const c = contact(a, b) || { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, len: 30 };
  return { id: uid(), a: a.id, b: b.id, k: kind, n: qty(kind, a, b, c.len), x: r1(c.x), y: r1(c.y), z: r1(c.z) };
}

export function addJoint(ia, ib, kind) {
  const P = S.project.parts;
  if (ia === ib || !P[ia] || !P[ib]) return;
  if (hasJoint(P[ia].id, P[ib].id)) { S.api.toast('Essas peças já estão unidas.'); return; }
  change(() => { S.project.joints.push(makeJoint(P[ia], P[ib], kind || suggestKind(P[ia], P[ib]))); });
  S.api.toast(`União criada: ${CONN[kind || suggestKind(P[ia], P[ib])]}.`);
}

export function removeJoint(id) { change(() => { S.project.joints = S.project.joints.filter((j) => j.id !== id); }); }

// une automaticamente todas as peças que se encostam
export function autoJoin() {
  const P = S.project.parts; let made = 0;
  change(() => {
    for (let i = 0; i < P.length; i++) for (let k = i + 1; k < P.length; k++) {
      if (hasJoint(P[i].id, P[k].id) || !contact(P[i], P[k])) continue;
      S.project.joints.push(makeJoint(P[i], P[k], suggestKind(P[i], P[k]))); made++;
    }
  });
  S.api.toast(made ? `${made} uniões criadas automaticamente.` : 'Nenhuma peça encostando para unir.');
}

export function clearJoints() { change(() => { S.project.joints = []; }); }

export const jointSummary = () => {
  const g = {};
  const P = S.project.parts, drawers = new Set();
  S.project.joints.forEach((jt) => {
    if (jt.k === 'cor') { const d = [P.find((q) => q.id === jt.a), P.find((q) => q.id === jt.b)].find((q) => q && q.t === 'gaveta'); drawers.add(d ? d.id : jt.id); return; }
    g[jt.k] = (g[jt.k] || 0) + jt.n;
  });
  if (drawers.size) g.cor = drawers.size;
  return Object.entries(g).map(([k, n]) => `${n}× ${CONN[k]}`);
};

// peças ligadas entre si por uniões (mesmo conjunto): mover uma move todas
export function groupOf(i) {
  const P = S.project.parts, seen = new Set([P[i].id]), queue = [P[i].id];
  while (queue.length) {
    const id = queue.pop();
    S.project.joints.forEach((j) => { const o = j.a === id ? j.b : j.b === id ? j.a : null; if (o && !seen.has(o)) { seen.add(o); queue.push(o); } });
  }
  return P.map((q, k) => (seen.has(q.id) ? k : -1)).filter((k) => k >= 0);
}
export function shiftGroup(i, dx, dy, dz) {
  const idx = groupOf(i), ids = new Set(idx.map((k) => S.project.parts[k].id));
  idx.forEach((k) => { const q = S.project.parts[k]; q.x = r1(q.x + dx); q.y = r1(q.y + dy); q.z = r1(q.z + dz); });
  S.project.joints.forEach((jt) => { if (ids.has(jt.a) && ids.has(jt.b)) { jt.x = r1(jt.x + dx); jt.y = r1(jt.y + dy); jt.z = r1(jt.z + dz); } });
}
