// Painel do editor: ferramentas, peça selecionada, biblioteca, acessórios, cores, uniões e lista de peças.
import { FINISHES, PAINT_BUCKETS, isAcc } from '../data/shared.js';
import { ACC, ACC_CATS } from '../data/accessories.js';
import { S, r1, uid, norm, change, commit, ensureIds, isLocked, snap } from './ed-state.js';
import { rebuild, drawMarks, resize } from './ed-scene.js';
import { applyMode } from './ed-interact.js';
import { LIB, LIB_CATS, searchLib, searchModels, makeFurniture, FURN } from './ed-library.js';
import { CONN, autoJoin, clearJoints, removeJoint, groupOf, shiftGroup, jointSummary } from './ed-joints.js';
import { startGravity, stopGravity } from './ed-physics.js';

const $ = (id) => document.getElementById(id);
let toastT = 0;
export function toast(msg) { const t = $('edToast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }
S.api.toast = toast; S.api.rebuild = rebuild; S.api.ui = ui;

/* ---------- peças-base para adicionar ---------- */
const BASE = {
  lateral: ['Lateral', 'painel', 'Parede Lateral', 2.2, 80, 50], base: ['Base', 'painel', 'Base Inferior', 80, 2.2, 50], tampo: ['Tampo', 'painel', 'Tampo Superior', 80, 2.2, 50],
  travessa: ['Travessa fixa', 'painel', 'Travessa Fixa', 76, 2.2, 48], prateleira: ['Prateleira', 'painel', 'Prateleira', 76, 2.2, 46], divisoria: ['Divisória', 'painel', 'Divisória', 2.2, 76, 48],
  porta: ['Porta', 'porta', 'Porta', 40, 76, 2.2], gaveta: ['Gaveta', 'gaveta', 'Gaveta', 40, 16, 46], ripado: ['Painel ripado', 'ripado', 'Painel Ripado', 60, 80, 2.2],
  fundo: ['Fundo', 'painel', 'Fundo', 80, 80, 0.6], tubo: ['Tubo metalon', 'tubo', 'Tubo Metalon', 3, 80, 3], pe: ['Pé', 'pe', 'Pés', 4, 10, 4]
};
$('addGrid').innerHTML = Object.entries(BASE).map(([k, v]) => `<button class="ed-chip" data-base="${k}">+ ${v[0]}</button>`).join('');

function insert(part) {
  const sel = S.project.parts[S.sel];
  change(() => {
    S.project.parts.push({ id: uid(), x: 0, y: part.h / 2, z: 0, ...part, c: part.c === 'wood' ? S.color : part.c });
    S.sel = S.project.parts.length - 1;
  });
  if (sel) toast(`${part.n} adicionada. Arraste ou use as setas para posicionar.`);
}
$('addGrid').addEventListener('click', (e) => {
  const b = BASE[e.target.dataset.base]; if (!b) return;
  const n = S.project.parts.filter((p) => p.n.startsWith(b[2])).length + 1;
  insert({ t: b[1], n: `${b[2]} ${n}`, w: b[3], h: b[4], d: b[5], c: b[1] === 'tubo' ? 'metal' : S.color });
});

/* ---------- biblioteca de peças de todos os móveis ---------- */
let libQ = '', libCat = 'all';
$('libCat').innerHTML = '<option value="all">Todas as categorias</option>' + Object.entries(LIB_CATS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
function renderLib() {
  const list = searchLib(libQ, libCat);
  $('libCount').textContent = `${list.length} de ${LIB.length}`;
  $('libList').innerHTML = list.slice(0, 80).map((e) => `<button class="ed-item" data-lib="${LIB.indexOf(e)}">${e.n} <small>${e.w}×${e.h}×${e.d} cm, ${e.from.length} móvel(is)</small></button>`).join('') + (list.length > 80 ? '<p class="ed-note">Refine a busca para ver as demais.</p>' : '');
}
$('libSearch').addEventListener('input', (e) => { libQ = e.target.value; renderLib(); });
$('libCat').addEventListener('change', (e) => { libCat = e.target.value; renderLib(); });
$('libList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-lib]'); if (!b) return;
  const en = LIB[+b.dataset.lib];
  const n = S.project.parts.filter((p) => p.n.startsWith(en.n)).length + 1;
  insert({ t: en.t, n: `${en.n} ${n}`, w: en.w, h: en.h, d: en.d, c: en.c, ...(en.s ? { s: en.s } : {}), ...(en.r ? { r: en.r } : {}) });
  if (S.mode === 'brush') { S.brushTpl = { ...S.project.parts[S.sel] }; ui(); }
});

/* ---------- móveis prontos (carrega as peças do móvel inteiro) ---------- */
let modQ = '';
function renderMod() {
  const list = searchModels(modQ);
  $('modList').innerHTML = list.map((f) => `<button class="ed-item" data-mod="${f.id}">${f.id}. ${f.name} <small>${f.W}×${f.H}×${f.D} cm</small></button>`).join('');
}
$('modSearch').addEventListener('input', (e) => { modQ = e.target.value; renderMod(); });
$('modList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-mod]'); if (!b) return;
  const f = FURN[+b.dataset.mod - 1], spec = makeFurniture(f, f.W, f.H, f.D);
  change(() => { S.project = { name: f.name, finish: S.project.finish, joints: [], parts: spec.parts }; ensureIds(); S.sel = -1; });
  toast(`${f.name} carregado (${spec.parts.length} peças). Dá para desfazer.`);
});

/* ---------- acessórios 1–115 ---------- */
let accQ = '', accCat = 'all';
$('accCat').innerHTML = '<option value="all">Todas as categorias</option>' + Object.entries(ACC_CATS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
function renderAcc() {
  const list = ACC.filter((a) => (accCat === 'all' || a.cat === accCat) && (!accQ || norm(a.n).includes(norm(accQ))));
  $('accCount').textContent = list.length;
  $('accList').innerHTML = list.map((a) => `<button class="ed-item" data-acc="${a.id}">${a.id}. ${a.n} <small>${a.w}×${a.h}×${a.d}</small></button>`).join('');
}
$('accSearch').addEventListener('input', (e) => { accQ = e.target.value; renderAcc(); });
$('accCat').addEventListener('change', (e) => { accCat = e.target.value; renderAcc(); });
$('accList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-acc]'); if (!b) return;
  const a = ACC[+b.dataset.acc - 1], base = S.project.parts[S.sel];
  change(() => {
    S.project.parts.push({ id: uid(), t: 'acc', acc: a.id, n: a.n, w: a.w, h: a.h, d: a.d, x: base ? base.x : 0, y: base ? base.y : a.h / 2, z: base ? base.z + base.d / 2 + a.d / 2 : 0, c: a.c, ...(a.s === 'c' ? { s: 'c' } : {}), ...(a.r ? { r: a.r } : {}) });
    S.sel = S.project.parts.length - 1;
  });
});

/* ---------- ferramentas: modos, trava, gravidade ---------- */
document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
  S.mode = b.dataset.mode;
  if (S.mode === 'brush' && S.sel >= 0 && !S.brushTpl) S.brushTpl = { ...S.project.parts[S.sel] };
  applyMode(); ui();
  toast(S.mode === 'brush' ? 'Pincel: passe o dedo (ou arraste) para riscar uma peça. Dois dedos giram a câmera.' : S.mode === 'join' ? 'Unir: toque em duas peças para uni-las.' : 'Selecionar e mover peças.');
}));
$('lockBtn').addEventListener('click', () => {
  if (S.sel < 0) return toast('Selecione uma peça para travar.');
  change(() => { const q = S.project.parts[S.sel]; q.lk = !q.lk; });
  toast(S.project.parts[S.sel].lk ? 'Peça travada: não se move ao tocar.' : 'Peça destravada.');
});
$('lockAllBtn').addEventListener('click', () => { const all = S.project.parts.every((q) => q.lk); change(() => S.project.parts.forEach((q) => { q.lk = !all; })); });
$('jointsToggle').addEventListener('click', () => { S.showJoints = !S.showJoints; drawMarks(); ui(); });

$('gravBtn').addEventListener('click', () => {
  S.gravity = !S.gravity;
  if (S.gravity) {
    const r = startGravity();
    const parts = [];
    if (r.fell.length) parts.push(`${r.fell.length} peça(s) caíram: ${[...new Set(r.fell)].slice(0, 6).join(', ')}${r.fell.length > 6 ? '…' : ''}.`);
    if (r.unstable.length) parts.push(`Conjunto instável (tombaria): ${r.unstable.map((g) => g.slice(0, 3).join(' + ')).join(' | ')}.`);
    $('simInfo').textContent = parts.length ? `${parts.join(' ')} Una as peças com parafusos e trave a base para corrigir.` : 'Estável: nenhuma peça caiu e o centro de massa está apoiado.';
    $('simInfo').className = `ed-note ${parts.length ? 'bad' : 'good'}`;
    drawMarks();
  } else { stopGravity(); $('simInfo').textContent = ''; }
  ui();
});

/* ---------- pincel ---------- */
$('planeSel').addEventListener('change', (e) => { S.plane = e.target.value; const q = S.project.parts[S.sel]; if (q) S.planePos = S.plane === 'front' ? q.z : S.plane === 'side' ? q.x : q.y + q.h / 2; $('planePos').value = S.planePos; drawMarks(); });
$('planePos').addEventListener('change', (e) => { S.planePos = parseFloat(e.target.value) || 0; drawMarks(); });
$('brushUseSel').addEventListener('click', () => { if (S.sel < 0) return toast('Selecione uma peça para usar no pincel.'); S.brushTpl = { ...S.project.parts[S.sel] }; ui(); toast(`Pincel agora desenha: ${S.brushTpl.n.replace(/\s*\d+$/, '')}.`); });
$('brushReset').addEventListener('click', () => { S.brushTpl = null; ui(); });

/* ---------- uniões ---------- */
$('joinKind').innerHTML = '<option value="auto">Automática (pelo tipo de peça)</option>' + Object.entries(CONN).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
$('joinKind').addEventListener('change', (e) => { S.joinKind = e.target.value; });
$('autoJointBtn').addEventListener('click', autoJoin);
$('clearJointsBtn').addEventListener('click', () => { if (S.project.joints.length) clearJoints(); });
$('jointList').addEventListener('click', (e) => { const b = e.target.closest('[data-rj]'); if (b) removeJoint(b.dataset.rj); });

/* ---------- peça selecionada ---------- */
const field = (lab, k, q) => `<div class="ed-field"><label>${lab}</label><div class="ed-step"><button data-k="${k}" data-s="-1" aria-label="diminuir ${lab}">−</button><input type="number" step="0.1" data-k="${k}" value="${q ? r1(q[k]) : ''}" /><button data-k="${k}" data-s="1" aria-label="aumentar ${lab}">+</button></div></div>`;
function guard(i) { if (isLocked(i)) { toast('Peça travada: destrave para alterar.'); return false; } return true; }
function setField(k, val) {
  const i = S.sel, q = S.project.parts[i]; if (!q || !guard(i)) return;
  if (['x', 'y', 'z'].includes(k)) {
    const idx = groupOf(i); if (idx.some((m) => isLocked(m))) return toast('Há peça travada neste conjunto.');
    change(() => { shiftGroup(i, k === 'x' ? val - q.x : 0, k === 'y' ? val - q.y : 0, k === 'z' ? val - q.z : 0); });
  } else change(() => { q[k] = Math.max(0.5, r1(val)); });
}
$('stepSel').addEventListener('change', (e) => { S.step = +e.target.value; });
document.querySelector('.ed-panel').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-s]');
  if (b && S.sel >= 0) { const q = S.project.parts[S.sel]; setField(b.dataset.k, r1(q[b.dataset.k] + S.step * +b.dataset.s)); return; }
  const sw = e.target.closest('[data-c]');
  if (sw) {
    S.color = sw.dataset.c;
    const q = S.project.parts[S.sel];
    if (q && !isAcc(q.c) && q.c !== 'metal' && guard(S.sel)) change(() => { q.c = S.color; }); else ui();
  }
  const li = e.target.closest('[data-i]'); if (li) { S.sel = +li.dataset.i; if (S.mode === 'brush') S.brushTpl = { ...S.project.parts[S.sel] }; rebuild(); }
});
document.querySelector('.ed-panel').addEventListener('change', (e) => { const k = e.target.dataset.k; if (k && S.sel >= 0) setField(k, parseFloat(e.target.value) || 0); });
$('selName').addEventListener('change', (e) => { if (S.sel >= 0 && guard(S.sel)) change(() => { S.project.parts[S.sel].n = e.target.value; }); });
$('projName').addEventListener('change', (e) => { S.project.name = e.target.value || 'Meu móvel'; });
$('dupBtn').addEventListener('click', () => { if (S.sel >= 0) change(() => { const q = { ...S.project.parts[S.sel], id: uid(), lk: false }; q.n += ' (cópia)'; q.x += 5; S.project.parts.push(q); S.sel = S.project.parts.length - 1; }); });
$('delBtn').addEventListener('click', () => { if (S.sel >= 0 && guard(S.sel)) change(() => { const id = S.project.parts[S.sel].id; S.project.parts.splice(S.sel, 1); S.project.joints = S.project.joints.filter((j) => j.a !== id && j.b !== id); S.sel = -1; }); });
$('paintAllBtn').addEventListener('click', () => change(() => { S.project.parts.forEach((q) => { if (q.c !== 'metal' && q.c !== 'stone' && !isAcc(q.c) && !q.lk) q.c = S.color; }); }));

$('undoBtn').addEventListener('click', () => { if (S.gravity || !S.undo.length) return; S.redo.push(snap()); S.project = JSON.parse(S.undo.pop()); S.sel = -1; rebuild(); });
$('redoBtn').addEventListener('click', () => { if (S.gravity || !S.redo.length) return; S.undo.push(snap()); S.project = JSON.parse(S.redo.pop()); S.sel = -1; rebuild(); });
$('saveBtn').addEventListener('click', () => { if (S.gravity) { S.gravity = false; stopGravity(); } localStorage.setItem('zf_project', JSON.stringify(S.project)); location.href = 'index.html#edit'; });
let pq = '';
$('partSearch').addEventListener('input', (e) => { pq = norm(e.target.value); ui(); });

/* ---------- redesenho do painel ---------- */
const SW = () => [...Object.entries(FINISHES).map(([id, f]) => [id, f.baseColor, f.name]), ...PAINT_BUCKETS.map((b) => [b.id, b.baseColor, b.name]), ['metal', '#2a2b2e', 'Metalon preto'], ['stone', '#efe7da', 'Pedra clara']];
export function ui() {
  const ps = S.project.parts, q = ps[S.sel];
  $('projName').value = S.project.name;
  const W = ps.length ? Math.max(...ps.map((p) => p.x + p.w / 2)) - Math.min(...ps.map((p) => p.x - p.w / 2)) : 0;
  const H = ps.length ? Math.max(...ps.map((p) => p.y + p.h / 2)) : 0;
  const D = ps.length ? Math.max(...ps.map((p) => p.z + p.d / 2)) - Math.min(...ps.map((p) => p.z - p.d / 2)) : 0;
  $('projDims').textContent = `Tamanho total: ${r1(W)} × ${r1(H)} × ${r1(D)} cm (L × A × P)`;
  $('partCount').textContent = ps.length;
  $('partList').innerHTML = ps.map((p, i) => ({ p, i })).filter(({ p }) => !pq || norm(p.n).includes(pq)).map(({ p, i }) => `<button class="ed-item ${i === S.sel ? 'on' : ''}" data-i="${i}">${p.n}${p.lk ? ' <b class="ed-tag">travada</b>' : ''} <small>${r1(p.w)}×${r1(p.h)}×${r1(p.d)}</small></button>`).join('');
  $('selCard').classList.toggle('dim', !q);
  $('selName').value = q ? q.n : '';
  $('sizeFields').innerHTML = field('Largura', 'w', q) + field('Altura', 'h', q) + field('Profund.', 'd', q);
  $('posFields').innerHTML = field('Posição X', 'x', q) + field('Altura Y', 'y', q) + field('Posição Z', 'z', q);
  $('colors').innerHTML = SW().map(([id, c, n]) => `<button class="ed-sw ${id === S.color ? 'on' : ''}" style="background:${c}" data-c="${id}" title="${n}" aria-label="${n}"></button>`).join('');
  document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === S.mode));
  $('lockBtn').classList.toggle('on', Boolean(q && q.lk)); $('lockBtn').textContent = q && q.lk ? 'Destravar peça' : 'Travar peça';
  $('gravBtn').classList.toggle('on', S.gravity); $('gravBtn').textContent = S.gravity ? 'Gravidade: ligada (desligar)' : 'Testar gravidade';
  $('jointsToggle').textContent = S.showJoints ? 'Ocultar uniões' : 'Mostrar uniões';
  $('brushCard').classList.toggle('dim', S.mode !== 'brush');
  $('brushTplName').textContent = S.brushTpl ? `${S.brushTpl.n.replace(/\s*\d+$/, '')} (${r1(S.brushTpl.w)}×${r1(S.brushTpl.h)}×${r1(S.brushTpl.d)} cm)` : 'Tábua 2,2 × 30 cm';
  $('planeSel').value = S.plane; $('planePos').value = S.planePos;
  const js = S.project.joints;
  $('jointCount').textContent = js.length;
  $('jointList').innerHTML = (jointSummary().map((t) => `<p class="ed-note">${t}</p>`).join('')) + js.slice(0, 40).map((j) => {
    const a = ps.find((p) => p.id === j.a), b = ps.find((p) => p.id === j.b);
    return a && b ? `<div class="ed-item row"><span>${a.n} + ${b.n} <small>${j.n}× ${CONN[j.k]}</small></span><button class="ed-x" data-rj="${j.id}" aria-label="remover união">remover</button></div>` : '';
  }).join('');
}
renderLib(); renderMod(); renderAcc();
