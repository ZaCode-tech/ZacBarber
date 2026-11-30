// Biblioteca com TODAS as peças de TODOS os móveis (gerada das receitas dos 110 móveis) + lista de móveis prontos.
import { FURN, makeFurniture } from '../data/furniture.js';
import { norm } from './ed-state.js';

const baseName = (n) => n.replace(/\s*\(\d+ ripas\)/, '').replace(/\s+(Esquerda|Direita)\b/, '').replace(/(\s+\d+(\.\d+)?)+$/, '').replace(/\s+\(cópia\)$/, '').trim();
export const LIB_CATS = { est: 'Painéis e estrutura', fre: 'Portas e gavetas', pes: 'Pés e pernas', rip: 'Ripas e réguas', met: 'Tubos e metal', est2: 'Estofados e colchões', out: 'Outras' };
function catOf(q, n) {
  if (q.t === 'porta' || q.t === 'gaveta' || /^(Porta|Gaveta|Aba|Grade de prote)/.test(n)) return 'fre';
  if (/^(Pé|Perna|Pés|Coluna|Poste|Pilar|Cavalete)/.test(n)) return 'pes';
  if (q.t === 'ripado' || /Rip|Régua|Caibro|Grade$/.test(n)) return 'rip';
  if (q.t === 'tubo' || q.c === 'metal') return 'met';
  if (q.c === 'fabric' || /Colchão|Assento|Encosto/.test(n)) return 'est2';
  if (/^(Parede|Base|Tampo|Travessa|Prateleira|Fundo|Divisória|Rodapé|Painel|Lateral|Viga|Nicho|Cabeceira|Estrado)/.test(n)) return 'est';
  return 'out';
}

const map = new Map();
FURN.forEach((f) => {
  makeFurniture(f, f.W, f.H, f.D).parts.forEach((q) => {
    if (q.t === 'acc') return;
    const n = baseName(q.n), key = `${n}|${q.t}|${q.s || 'b'}`;
    if (!map.has(key)) map.set(key, { n, t: q.t, w: q.w, h: q.h, d: q.d, c: q.c, ...(q.s ? { s: q.s } : {}), ...(q.r ? { r: q.r } : {}), cat: catOf(q, n), from: [] });
    const e = map.get(key); if (!e.from.includes(f.name)) e.from.push(f.name);
  });
});
export const LIB = [...map.values()].sort((a, b) => a.n.localeCompare(b.n, 'pt'));

export function searchLib(query, cat) {
  const q = norm(query);
  return LIB.filter((e) => (cat === 'all' || e.cat === cat) && (!q || norm(e.n).includes(q) || e.from.some((f) => norm(f).includes(q))));
}
export function searchModels(query) { const q = norm(query); return FURN.filter((f) => !q || norm(f.name).includes(q)); }
export { FURN, makeFurniture };
