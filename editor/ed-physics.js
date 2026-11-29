// Teste de gravidade: peças soltas caem; peças unidas por parafuso/dobradiça caem juntas; peças travadas são o apoio fixo.
import { S } from './ed-state.js';
import { aabb, overlapXZ } from './ed-geometry.js';
import { group, onTick } from './ed-scene.js';

export function simulate() {
  const P = S.project.parts, n = P.length, id2i = new Map(P.map((q, i) => [q.id, i]));
  const par = [...Array(n).keys()], find = (a) => (par[a] === a ? a : (par[a] = find(par[a])));
  S.project.joints.forEach((j) => { const a = id2i.get(j.a), b = id2i.get(j.b); if (a != null && b != null) par[find(a)] = find(b); });
  const groups = new Map();
  P.forEach((q, i) => { const g = find(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(i); });
  const B = P.map(aabb), dy = Array(n).fill(0);
  const fixed = new Set([...groups].filter(([, m]) => m.some((i) => P[i].lk)).map(([g]) => g));

  for (let it = 0; it < 80; it++) {
    let moved = false;
    [...groups].filter(([g]) => !fixed.has(g)).sort((a, b) => Math.min(...a[1].map((i) => B[i].miny)) - Math.min(...b[1].map((i) => B[i].miny))).forEach(([, m]) => {
      const set = new Set(m); let drop = Infinity;
      m.forEach((i) => {
        drop = Math.min(drop, B[i].miny);
        P.forEach((_, k) => { if (!set.has(k) && B[k].maxy <= B[i].miny + 0.05 && overlapXZ(B[i], B[k])) drop = Math.min(drop, B[i].miny - B[k].maxy); });
      });
      if (drop > 0.05 && Number.isFinite(drop)) { m.forEach((i) => { B[i].miny -= drop; B[i].maxy -= drop; dy[i] += drop; }); moved = true; }
    });
    if (!moved) break;
  }

  // estabilidade: o centro de massa do conjunto precisa ficar sobre a área de apoio
  const unstable = [];
  groups.forEach((m, g) => {
    if (fixed.has(g)) return;
    let vol = 0, cx = 0, cz = 0;
    m.forEach((i) => { const v = P[i].w * P[i].h * (P[i].s === 'c' ? P[i].w : P[i].d); vol += v; cx += v * P[i].x; cz += v * P[i].z; });
    cx /= vol; cz /= vol;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    m.forEach((i) => {
      const onFloor = B[i].miny <= 0.3;
      const rests = onFloor || P.some((_, k) => !m.includes(k) && Math.abs(B[k].maxy - B[i].miny) <= 0.3 && overlapXZ(B[i], B[k]));
      if (!rests) return;
      x0 = Math.min(x0, B[i].minx); x1 = Math.max(x1, B[i].maxx); z0 = Math.min(z0, B[i].minz); z1 = Math.max(z1, B[i].maxz);
    });
    if (Number.isFinite(x0) && (cx < x0 || cx > x1 || cz < z0 || cz > z1)) unstable.push(m.map((i) => P[i].n));
  });
  const fell = P.map((q, i) => (dy[i] > 0.5 ? q.n : null)).filter(Boolean);
  return { dy, fell, unstable };
}

// animação da queda (somente visual; o projeto não muda)
let sim = null;
export function startGravity() {
  const res = simulate();
  sim = { dy: res.dy, t0: performance.now() };
  return res;
}
export function stopGravity() { sim = null; S.api.rebuild(); }
onTick((now) => {
  if (!sim) return;
  const t = Math.min(1, (performance.now() - sim.t0) / 900), e = t * t;
  S.project.parts.forEach((q, i) => { const m = group.children[i]; if (m) m.position.y = (q.y - sim.dy[i] * e) / 100; });
});
