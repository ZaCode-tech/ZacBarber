// Interface do site: menu lateral, atalhos ativos e rolagem até o 3D depois de criar um móvel.
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// menu lateral (o botão abre/fecha em app-share.js; aqui ficam fechar, fundo, Esc e acessibilidade)
const drawer = $('mobileDrawer'), toggle = $('menuToggle'), backdrop = $('drawerBackdrop');
if (drawer && toggle && backdrop) {
  const sync = () => {
    const open = drawer.classList.contains('open');
    toggle.setAttribute('aria-expanded', String(open));
    backdrop.classList.toggle('on', open);
    document.body.classList.toggle('no-scroll', open);
  };
  new MutationObserver(sync).observe(drawer, { attributes: true, attributeFilter: ['class'] });
  const close = () => drawer.classList.remove('open');
  $('drawerClose').addEventListener('click', close);
  backdrop.addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  sync();
}

// "Vista estúdio" volta ao modo normal; fica ativa quando nenhum outro modo está ligado
const quick = $('quickViewModeBtn'), detailBtn = $('detailModeBtn'), painterBtn = $('painterModeBtn');
if (quick && detailBtn && painterBtn) {
  const refresh = () => {
    const none = !detailBtn.classList.contains('active') && !painterBtn.classList.contains('active');
    quick.classList.toggle('active', none);
    quick.setAttribute('aria-pressed', String(none));
  };
  [detailBtn, painterBtn].forEach((b) => new MutationObserver(refresh).observe(b, { attributes: true, attributeFilter: ['class'] }));
  quick.addEventListener('click', () => { [detailBtn, painterBtn].forEach((b) => { if (b.classList.contains('active')) b.click(); }); });
  refresh();
}

// atalhos: marca o escolhido e leva o olhar ao móvel em 3D
const stage = $('stageCard');
const goStage = () => setTimeout(() => stage && stage.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' }), 150);
document.querySelectorAll('.idea-chip').forEach((chip) => chip.addEventListener('click', () => {
  document.querySelectorAll('.idea-chip').forEach((c) => c.classList.toggle('active', c === chip));
  goStage();
}));
['generateFurnitureBtn', 'surpriseFurnitureBtn'].forEach((id) => { const b = $(id); if (b) b.addEventListener('click', () => { document.querySelectorAll('.idea-chip').forEach((c) => c.classList.toggle('active', c.dataset.idea === ($('customPrompt') || {}).value)); goStage(); }); });
document.querySelectorAll('.work-card[data-preset-prompt]').forEach((c) => c.addEventListener('click', goStage));
