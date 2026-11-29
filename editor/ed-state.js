// Estado compartilhado do Modo Editor (todas as peças em centímetros; x/z centrados, y = altura do centro da peça)
export const S = {
  project: { name: 'Meu móvel', finish: 'espresso', parts: [], joints: [] },
  sel: -1, color: 'espresso', step: 1,
  mode: 'select',            // select | brush | join
  gravity: false, showJoints: true,
  plane: 'front', planePos: 0, brushTpl: null, joinFirst: null, joinKind: 'conf',
  undo: [], redo: [],
  api: {}                    // funções registradas pelos módulos (rebuild, ui, toast...) para evitar import circular
};
export const r1 = (v) => Math.round(v * 10) / 10;
export const uid = () => Math.random().toString(36).slice(2, 8);
export const snap = () => JSON.stringify(S.project);
export const norm = (v) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function ensureIds() {
  S.project.parts.forEach((q) => { if (!q.id) q.id = uid(); });
  S.project.joints = S.project.joints || [];
}

export function defaultProject(finish = 'espresso') {
  const mk = (n, w, h, d, x, y, z) => ({ id: uid(), t: 'painel', n, w, h, d, x, y, z, c: finish });
  return { name: 'Caixa simples', finish, joints: [], parts: [mk('Parede Lateral Esquerda', 2.2, 80, 50, -39, 40, 0), mk('Parede Lateral Direita', 2.2, 80, 50, 39, 40, 0), mk('Base Inferior', 76, 2.2, 50, 0, 1.1, 0), mk('Tampo Superior', 80, 2.2, 50, 0, 81.1, 0)] };
}

export function load() {
  try {
    const s = JSON.parse(localStorage.getItem('zf_project') || 'null');
    if (s && s.parts && s.parts.length) S.project = { finish: 'espresso', joints: [], ...s };
  } catch (e) { /* sem projeto salvo */ }
  if (!S.project.parts.length) S.project = defaultProject();
  S.color = S.project.finish || 'espresso';
  ensureIds();
}

export function commit() { S.undo.push(snap()); if (S.undo.length > 80) S.undo.shift(); S.redo.length = 0; }

// Toda edição passa por aqui: guarda o histórico, aplica e redesenha. Bloqueada durante o teste de gravidade.
export function change(fn) {
  if (S.gravity) { S.api.toast('Desligue a gravidade para editar.'); return false; }
  commit(); fn(); S.api.rebuild(); return true;
}
export const isLocked = (i) => Boolean(S.project.parts[i] && S.project.parts[i].lk);
