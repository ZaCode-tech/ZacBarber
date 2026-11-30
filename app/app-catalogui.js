import { CATALOG, thumbSvg, specFromItem } from '../data/catalog.js';
import { S } from '../core/core-state.js';
import { customPromptEl } from './app-events.js';
import { buildFromSpec } from './app-engine.js';



/* ==========================================================================
   13. CATÁLOGO ESTRUTURAL (miniaturas SVG; renderiza aos poucos)
   ========================================================================== */
const catGrid = document.getElementById('catalogGrid');
const catMore = document.getElementById('catalogMore');
const catCount = document.getElementById('catalogCount');
const catById = new Map(CATALOG.map((it) => [it.id, it]));
const norm = (v) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();




function renderCatalog() {
  if (!catGrid) return;
  const q = norm(S.catQuery);
  const list = CATALOG.filter(
    (it) => (S.catFamily === 'all' || it.fam === S.catFamily) && (!q || norm(`${it.name} ${it.famName}`).includes(q))
  );
  if (catCount) catCount.textContent = `${list.length.toLocaleString('pt-BR')} modelos`;
  catGrid.innerHTML = list
    .slice(0, S.catShown)
    .map(
      (it) => `
    <article class="cat-card">
      ${thumbSvg(it)}
      <span class="cat-tag fam-${it.fam}">${it.famName}</span>
      <strong>${it.name}</strong>
      <small>${it.w} × ${it.h} × ${it.d} cm, código ${it.id}</small>
      <button type="button" class="text-action" data-id="${it.id}">Montar no 3D</button>
    </article>`
    )
    .join('');
  if (catMore) catMore.style.display = list.length > S.catShown ? '' : 'none';
}

if (catGrid) {
  catGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-id]');
    if (!btn) return;
    const it = catById.get(btn.dataset.id);
    if (!it) return;
    if (customPromptEl) customPromptEl.value = it.name;
    buildFromSpec(specFromItem(it));
    const inicio = document.getElementById('inicio');
    if (inicio) inicio.scrollIntoView({ behavior: 'smooth' });
  });
}

if (catMore) {
  catMore.addEventListener('click', () => {
    S.catShown += 24;
    renderCatalog();
  });
}

const catSearch = document.getElementById('catalogSearch');
if (catSearch) {
  catSearch.addEventListener('input', (e) => {
    S.catQuery = e.target.value;
    S.catShown = 24;
    renderCatalog();
  });
}

document.querySelectorAll('.cat-filter').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.cat-filter').forEach((x) => x.classList.toggle('active', x === b));
    S.catFamily = b.dataset.fam;
    S.catShown = 24;
    renderCatalog();
  });
});

renderCatalog();
