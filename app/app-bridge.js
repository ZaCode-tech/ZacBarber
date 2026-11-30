import * as THREE from 'three';
import { FINISHES, PAINT_BUCKETS } from '../data/shared.js';
import { S } from '../core/core-state.js';
import { furnitureRoot } from '../core/core-scene.js';
import { applyFinish, buildFromSpec, runCreator } from './app-engine.js';
import { applyPaintToPart } from '../mode/mode-painter.js';
import { detailModeBtn } from './app-events.js';
import { animate } from './app-loop.js';



/* ==========================================================================
   MODO EDITOR: exportar peças do modelo atual, abrir editor.html e restaurar
   ========================================================================== */
function exportParts() {
  if (S.currentSpec.category === 'custom' && S.currentSpec.parts && S.currentSpec.parts.length === S.animatedParts.length) {
    return {
      name: S.currentSpec.displayTitle,
      finish: S.currentFinish,
      parts: S.currentSpec.parts.map((q, i) => ({ ...q, c: S.animatedParts[i].paintedBucketId || q.c })),
      joints: S.currentSpec.joints || []   // uniões (parafusos, dobradiças...) feitas no Modo Editor
    };
  }
  S.animatedParts.forEach((p) => {
    p.obj.position.copy(p.targetPos);
    p.obj.rotation.copy(p.targetRot);
  });
  furnitureRoot.updateMatrixWorld(true);

  const raw = [];
  const c = new THREE.Vector3();
  const box = new THREE.Box3();
  const colorOf = (p, m) => p.paintedBucketId || (m && m.userData && m.userData.isStone ? 'stone' : null) || S.currentFinish;

  S.animatedParts.forEach((p) => {
    const typ = /^Porta/.test(p.name)
      ? 'porta'
      : /^Gaveta/.test(p.name)
        ? 'gaveta'
        : /Ripad/.test(p.name)
          ? 'ripado'
          : /^Pés/.test(p.name)
            ? 'pe'
            : 'painel';

    if (/Estrutura Metalon/.test(p.name)) {
      p.obj.children.forEach((m, i) => {
        if (S.hardwareMarks.includes(m) || !m.geometry || !m.geometry.parameters || !m.geometry.parameters.width) return;
        const g = m.geometry.parameters;
        m.getWorldPosition(c);
        raw.push({
          t: 'tubo',
          n: `Tubo Metalon ${i + 1}`,
          w: g.width * 100,
          h: g.height * 100,
          d: g.depth * 100,
          x: c.x * 100,
          y: c.y * 100,
          z: c.z * 100,
          c: 'metal'
        });
      });
      return;
    }

    const real = (m) => m.isMesh && !S.hardwareMarks.includes(m);
    const first =
      p.obj.isMesh
        ? p.obj
        : p.obj.children.find((m) => real(m) && !m.userData.nonPaintable) || p.obj.children.find(real);
    const g = first && first.geometry && first.geometry.parameters;
    const useBox = !g || !g.width || typ === 'ripado' || typ === 'pe';
    let sz;
    if (useBox) {
      box.setFromObject(p.obj);
      box.getCenter(c);
      sz = box.getSize(new THREE.Vector3());
    } else {
      first.getWorldPosition(c);
      sz = new THREE.Vector3(g.width, g.height, g.depth);
    }
    const isStone = Boolean(first && first.material && ((first.material.userData && first.material.userData.isStone) || (first.material.color && first.material.color.getHex() === 0xefe7da)));
    raw.push({
      t: typ,
      n: p.name,
      w: sz.x * 100,
      h: sz.y * 100,
      d: sz.z * 100,
      x: c.x * 100,
      y: c.y * 100,
      z: c.z * 100,
      c: isStone ? 'stone' : colorOf(p, first)
    });
  });

  if (!raw.length) {
    return { name: (S.currentSpec && S.currentSpec.displayTitle) || 'Projeto', finish: S.currentFinish, parts: [] };
  }

  const minX = Math.min(...raw.map((q) => q.x - q.w / 2));
  const maxX = Math.max(...raw.map((q) => q.x + q.w / 2));
  const minZ = Math.min(...raw.map((q) => q.z - q.d / 2));
  const maxZ = Math.max(...raw.map((q) => q.z + q.d / 2));
  const r1 = (v) => Math.round(v * 10) / 10;

  return {
    name: (S.currentSpec && S.currentSpec.displayTitle) || 'Projeto',
    finish: S.currentFinish,
    parts: raw.map((q) => ({
      ...q,
      w: r1(q.w),
      h: r1(q.h),
      d: r1(q.d),
      x: r1(q.x - (minX + maxX) / 2),
      y: r1(q.y),
      z: r1(q.z - (minZ + maxZ) / 2)
    }))
  };
}

function customSpecFrom(data) {
  const ps = data.parts || [];
  if (!ps.length) {
    return {
      category: 'custom',
      displayTitle: data.name || 'Projeto do Editor',
      parts: [],
      wCm: 100,
      hCm: 80,
      dCm: 50,
      doorCount: 0,
      hasShelf: true,
      hasDrawers: true,
      isAutoImagined: false,
      catalogId: 'editor',
      suggestedFinish: data.finish || null
    };
  }
  const W = Math.max(...ps.map((q) => q.x + q.w / 2)) - Math.min(...ps.map((q) => q.x - q.w / 2));
  const H = Math.max(...ps.map((q) => q.y + q.h / 2));
  const D = Math.max(...ps.map((q) => q.z + q.d / 2)) - Math.min(...ps.map((q) => q.z - q.d / 2));
  return {
    category: 'custom',
    displayTitle: data.name || 'Projeto do Editor',
    parts: ps,
    wCm: Math.max(10, Math.round(W)),
    hCm: Math.max(10, Math.round(H)),
    dCm: Math.max(10, Math.round(D)),
    doorCount: 0,
    hasShelf: true,
    hasDrawers: true,
    isAutoImagined: false,
    catalogId: 'editor',
    suggestedFinish: data.finish || null,
    joints: data.joints || []
  };
}

function openEditor() {
  try {
    localStorage.setItem('zf_project', JSON.stringify(exportParts()));
  } catch (e) {
    /* sem storage */
  }
  location.href = 'editor.html';
}

const openEditorBtn = document.getElementById('openEditorBtn');
if (openEditorBtn) {
  openEditorBtn.addEventListener('click', openEditor);
}

function restoreProject(data) {
  buildFromSpec(data.s);
  if (data.f && FINISHES[data.f]) {
    applyFinish(data.f);
    document.querySelectorAll('.swatch-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.finish === data.f);
    });
  }
  (data.p || []).forEach(([i, id]) => {
    const bucket = PAINT_BUCKETS.find((x) => x.id === id);
    if (bucket && S.animatedParts[i]) applyPaintToPart(S.animatedParts[i], bucket);
  });
}


try {
  const m = location.hash.match(/^#p=(.+)$/);
  if (m) S.sharedProject = JSON.parse(decodeURIComponent(m[1]));
} catch (err) {
  S.sharedProject = null;
}

function readHashProject() {
  try {
    const mc = location.hash.match(/^#c=(.+)$/);
    if (mc) {
      const [name, ...rows] = mc[1].split('~');
      const parts = rows
        .filter(Boolean)
        .map((r) => {
          const f = r.split('_');
          const q = { t: f[0], n: decodeURIComponent(f[1] || ''), w: +f[2], h: +f[3], d: +f[4], x: +f[5], y: +f[6], z: +f[7], c: f[8] };
          if (f[9]) q.s = f[9];
          if (f[10]) q.r = f[10].split('.').map(Number);
          if (f[11]) q.acc = +f[11];
          return q;
        });
      return { kind: 'custom', data: { name: decodeURIComponent(name || 'Projeto'), parts } };
    }
    if (location.hash === '#edit') {
      const data = JSON.parse(localStorage.getItem('zf_project') || 'null');
      if (data && data.parts) {
        history.replaceState(null, '', location.pathname);
        return { kind: 'custom', data, fromEditor: true };
      }
    }
  } catch (err) {
    /* ignora */
  }
  return null;
}

const hashProject = readHashProject();

if (hashProject) {
  buildFromSpec(customSpecFrom(hashProject.data));
  if (!hashProject.fromEditor && detailModeBtn) detailModeBtn.click();
} else if (S.sharedProject && S.sharedProject.s) {
  restoreProject(S.sharedProject);
  if (detailModeBtn) detailModeBtn.click();
} else {
  runCreator('Quero criar um armário de pia com 2 portas e prateleira interna');
}
animate();
