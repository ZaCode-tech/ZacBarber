import { matchFurniture, makeFurniture } from '../data/furniture.js';
import { detectCustom } from '../data/catalog.js';
import * as THREE from 'three';



/* Extrai tipo de móvel, medidas (digitadas, no texto ou imaginação do site) e detalhes */
export function parseFurnitureRequest(rawText, manualDims = {}) {
  const text = (rawText || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  let category = 'armario_pia';
  let displayTitle = 'Armário de Pia';

  if (text.includes('guarda-roupa') || text.includes('guarda roupa') || text.includes('roupeiro') || text.includes('closet')) {
    category = 'guarda_roupa';
    displayTitle = 'Guarda-Roupa Sob Medida';
  } else if (text.includes('cozinha') || text.includes('aereo') || text.includes('bancada')) {
    category = 'armario_cozinha';
    displayTitle = 'Armário de Cozinha';
  } else if (text.includes('pia') || text.includes('tanque') || text.includes('banheiro') || text.includes('lavabo') || text.includes('gabinete')) {
    category = 'armario_pia';
    displayTitle = 'Armário de Pia';
  } else if (text.includes('ripado') || text.includes('balcao') || text.includes('recepcao') || text.includes('aparador')) {
    category = 'balcao_ripado';
    displayTitle = 'Balcão Ripado LED';
  } else if (text.includes('estante') || text.includes('nicho') || text.includes('livreiro') || text.includes('prateleira')) {
    category = 'estante';
    displayTitle = 'Estante & Nichos';
  } else if (text.includes('armario') || text.includes('multiuso') || text.includes('dispensa') || text.includes('sapateira')) {
    category = 'armario';
    displayTitle = 'Armário Multiuso';
  }

  const ext = matchFurniture(text);
  const custom = ext ? null : detectCustom(text);
  if (custom) {
    category = custom.category;
    displayTitle = custom.title;
  }

  const defaults = {
    armario_pia:     { w: 120, h: 85,  d: 56 },
    guarda_roupa:    { w: 185, h: 215, d: 58 },
    armario_cozinha: { w: 200, h: 210, d: 56 },
    balcao_ripado:   { w: 175, h: 94,  d: 56 },
    estante:         { w: 135, h: 185, d: 38 },
    armario:         { w: 110, h: 165, d: 48 },
    metalon:         { w: 140, h: 76,  d: 60 },
    comoda:          { w: 110, h: 95,  d: 46 },
    modular:         { w: 160, h: 180, d: 50 }
  };

  let { w, h, d } = ext ? { w: ext.W, h: ext.H, d: ext.D } : custom && custom.dims ? custom.dims : (defaults[category] || defaults.armario_pia);
  let isAutoImagined = true;

  const nxmMatch = text.match(/(\d+[.,]?\d*)\s*(?:m|cm)?\s*[x×]\s*(\d+[.,]?\d*)/);
  if (nxmMatch) {
    let v1 = parseFloat(nxmMatch[1].replace(',', '.'));
    let v2 = parseFloat(nxmMatch[2].replace(',', '.'));
    if (v1 <= 10) v1 = Math.round(v1 * 100);
    if (v2 <= 10) v2 = Math.round(v2 * 100);
    w = THREE.MathUtils.clamp(v1, 50, 420);
    h = THREE.MathUtils.clamp(v2, 50, 290);
    isAutoImagined = false;
  } else {
    const unitMatches = [...text.matchAll(/(\d+[.,]?\d*)\s*(cm|m|metro|metros)\b/g)];
    if (unitMatches.length >= 1) {
      let val1 = parseFloat(unitMatches[0][1].replace(',', '.'));
      if (unitMatches[0][2] !== 'cm') val1 = Math.round(val1 * 100);
      w = THREE.MathUtils.clamp(val1, 50, 420);
      isAutoImagined = false;
    }
    if (unitMatches.length >= 2) {
      let val2 = parseFloat(unitMatches[1][1].replace(',', '.'));
      if (unitMatches[1][2] !== 'cm') val2 = Math.round(val2 * 100);
      h = THREE.MathUtils.clamp(val2, 50, 290);
    }
  }

  if (Number.isFinite(manualDims.w) && manualDims.w >= 40) {
    w = THREE.MathUtils.clamp(manualDims.w, 40, 450);
    isAutoImagined = false;
  }
  if (Number.isFinite(manualDims.h) && manualDims.h >= 40) {
    h = THREE.MathUtils.clamp(manualDims.h, 40, 300);
    isAutoImagined = false;
  }
  if (Number.isFinite(manualDims.d) && manualDims.d >= 25) {
    d = THREE.MathUtils.clamp(manualDims.d, 25, 120);
    isAutoImagined = false;
  }

  const doorsMatch = text.match(/(\d+)\s*portas?/);
  const doorCount = doorsMatch
    ? THREE.MathUtils.clamp(parseInt(doorsMatch[1], 10), 1, 6)
    : Math.max(2, Math.min(6, Math.round(w / 48)));

  const hasDrawers =
    text.includes('gaveta') ||
    category === 'guarda_roupa' ||
    category === 'armario_cozinha' ||
    (category === 'armario_pia' && w >= 120);

  const known = Boolean(custom) || Boolean(ext) || /guarda|roupeiro|closet|cozinha|aereo|bancada|pia|tanque|banheiro|lavabo|gabinete|ripado|balcao|recepcao|aparador|estante|nicho|armario|multiuso|dispensa|sapateira/.test(text);
  const opts = {
    led: /\bled\b|iluminacao|luz/.test(text) ? (/frio|branc/.test(text) ? 'frio' : /neutro/.test(text) ? 'neutro' : 'quente') : 'quente',
    divider: /divisoria/.test(text) ? Math.min(4, parseInt((text.match(/(\d+)\s*divisoria/) || [0, 1])[1], 10) || 1) : 0,
    backShelves: /prat\w*leira/.test(text) && /(atras|fundo|traseir)/.test(text) ? Math.min(6, parseInt((text.match(/(\d+)\s*prat\w*leira/) || [0, 3])[1], 10) || 3) : 0
  };
  const hasShelf = !text.includes('sem prateleira');

  let suggestedFinish = null;
  if (text.includes('claro') || text.includes('branco') || text.includes('aveia') || text.includes('oat')) {
    suggestedFinish = 'oat';
  } else if (text.includes('verde') || text.includes('salvia') || text.includes('sage')) {
    suggestedFinish = 'sage';
  } else if (text.includes('escuro') || text.includes('nogueira') || text.includes('espresso')) {
    suggestedFinish = 'espresso';
  }

  const specOut = {
    category,
    displayTitle,
    wCm: Math.round(w),
    hCm: Math.round(h),
    dCm: Math.round(d),
    doorCount,
    hasDrawers,
    hasShelf,
    isAutoImagined,
    suggestedFinish,
    kind: custom ? custom.kind : null,
    levels: custom ? custom.levels : 0,
    dna: custom && custom.dna ? custom.dna : null,
    brace: custom && custom.brace ? custom.brace : null,
    legs6: Boolean(custom && custom.legs6),
    back: Boolean(custom && custom.back),
    drawer: Boolean(custom && custom.drawer),
    opts,
    fallback: !known
  };
  if (ext) {
    return makeFurniture(ext, Math.round(w), Math.round(h), Math.round(d), { isAutoImagined, suggestedFinish, opts, fallback: false, doorCount, hasShelf });
  }
  return specOut;
}
