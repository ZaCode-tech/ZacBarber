import { parseDna } from '../data/catalog.js';
import * as THREE from 'three';
import { boxGeo } from '../data/shared.js';
import { S } from '../core/core-state.js';
import { clearFurniture, registerOpenable, registerPart } from '../core/core-registry.js';
import { chromeMat, createPartWoodMaterial, createStonePartMaterial, ledStripMat } from '../core/core-materials.js';
import { furnitureRoot } from '../core/core-scene.js';



/* CONSTRUTOR 7B: MÓDULO PARAMÉTRICO (DNA do catálogo): colunas x células */
export function buildModular(spec) {
  clearFurniture();
  const { base, top, cols } = parseDna(spec.dna);
  const w = spec.wCm / 100;
  const h = spec.hCm / 100;
  const d = spec.dCm / 100;
  const t = 0.022;
  const baseH = base === 'r' ? 0.08 : base === 'p' ? 0.12 : 0;
  const topT = top === 'p' ? 0.036 : top === 't' ? 0.03 : t;
  const over = top === 'n' ? 0 : 0.02;
  const bodyH = Math.max(0.2, h - baseH - topT);
  const cm = (v) => Math.round(v * 100);

  const mk = (sx, sy, sz, x, y, z, rot = false, mat = null) => {
    const m = new THREE.Mesh(boxGeo(sx, sy, sz), mat || createPartWoodMaterial(rot));
    m.position.set(x, y, z);
    return m;
  };
  const ex = (x, y) => ({ x: x * 0.5, y: (y - h / 2) * 0.35, z: 0.2 + Math.abs(x) * 0.15 });
  const handle = (parent, x, y, z, vertical = true) => {
    const m = new THREE.Mesh(boxGeo(vertical ? 0.012 : 0.1, vertical ? 0.1 : 0.012, 0.02), chromeMat);
    m.position.set(x, y, z);
    m.userData.nonPaintable = true;
    parent.add(m);
  };

  registerPart(mk(w, t, d, 0, baseH + t / 2, 0, true), ex(0, 0), {
    name: 'Base Inferior',
    dimsCm: { w: spec.wCm, h: 2.2, d: spec.dCm }
  });
  registerPart(
    mk(w + 2 * over, topT, d + over, 0, h - topT / 2, over / 2, true, top === 'p' ? createStonePartMaterial() : null),
    { x: 0, y: 0.55, z: 0 },
    {
      name: 'Tampo Superior',
      dimsCm: { w: Math.round((w + 2 * over) * 100), h: Math.round(topT * 100), d: Math.round((d + over) * 100) },
      paintable: top !== 'p'
    }
  );
  [-1, 1].forEach((k) => {
    registerPart(
      mk(t, Math.max(0.05, bodyH - t), d, k * (w / 2 - t / 2), baseH + t + Math.max(0.05, bodyH - t) / 2, 0),
      ex(k * w / 2, h / 2),
      {
        name: k < 0 ? 'Parede Lateral Esquerda' : 'Parede Lateral Direita',
        dimsCm: { w: 2.2, h: cm(Math.max(0.05, bodyH - t)), d: spec.dCm }
      }
    );
  });
  registerPart(
    mk(Math.max(0.05, w - 2 * t), Math.max(0.05, bodyH - t), 0.006, 0, baseH + t + Math.max(0.05, bodyH - t) / 2, -d / 2 + 0.003),
    { x: 0, y: 0, z: -0.45 },
    {
      name: 'Fundo',
      dimsCm: { w: cm(Math.max(0.05, w - 2 * t)), h: cm(Math.max(0.05, bodyH - t)), d: 0.6 }
    }
  );
  if (base === 'r') {
    registerPart(mk(w - 0.04, baseH, d - 0.06, 0, baseH / 2, -0.01), { x: 0, y: -0.25, z: 0 }, {
      name: 'Rodapé Base',
      dimsCm: { w: spec.wCm - 4, h: 8, d: spec.dCm - 6 }
    });
  }
  if (base === 'p') {
    const fg = new THREE.Group();
    [-1, 1].forEach((ix) => [-1, 1].forEach((iz) => {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.014, baseH, 16), createPartWoodMaterial(false));
      f.position.set(ix * (w / 2 - 0.06), baseH / 2, iz * (d / 2 - 0.06));
      fg.add(f);
    }));
    registerPart(fg, { x: 0, y: -0.25, z: 0 }, {
      name: 'Pés (4)',
      dimsCm: { w: 4.4, h: 12, d: 4.4 }
    });
  }

  const n = cols.length;
  const sumW = cols.reduce((a, c) => a + c.w, 0) || 1;
  const innerW = Math.max(0.1, w - (n + 1) * t);
  const yTop0 = h - topT;
  const yBot0 = baseH + t;
  const cnt = { P: 0, G: 0, C: 0, B: 0, R: 0, T: 0 };
  let cursor = -w / 2 + t;

  cols.forEach((c, i) => {
    const cw = (c.w / sumW) * innerW;
    const cx = cursor + cw / 2;
    const z0 = d / 2 + t / 2 + 0.001;
    const m = c.cells.length;
    const sumH = c.cells.reduce((a, k) => a + k.h, 0) || 1;
    const avail = Math.max(0.08, yTop0 - yBot0 - (m - 1) * t);
    let y = yTop0;

    c.cells.forEach((k, j) => {
      const ch = (k.h / sumH) * avail;
      const cyc = y - ch / 2;
      const fh = Math.max(0.02, ch - 0.004);

      if (k.t === 'P') {
        const leaves = cw > 0.62 ? 2 : 1;
        for (let li = 0; li < leaves; li++) {
          const left = leaves === 2 ? li === 0 : i % 2 === 0;
          const lw = leaves === 2 ? cw / 2 - 0.003 : cw - 0.004;
          const pv = new THREE.Group();
          pv.position.set(left ? cx - cw / 2 + 0.002 : cx + cw / 2 - 0.002, cyc, z0);
          const pn = new THREE.Mesh(boxGeo(lw, fh, t), createPartWoodMaterial(false));
          pn.position.x = left ? lw / 2 : -lw / 2;
          pv.add(pn);
          handle(pv, left ? lw - 0.03 : -lw + 0.03, 0, t / 2 + 0.008);
          const p = registerPart(pv, ex(cx, cyc), {
            name: `Porta ${++cnt.P}`,
            dimsCm: { w: cm(lw), h: cm(fh), d: 2.2 }
          });
          registerOpenable(p, { openRotY: left ? -Math.PI * 0.54 : Math.PI * 0.54 });
        }
      } else if (k.t === 'G') {
        const g = new THREE.Group();
        g.position.set(cx, cyc, z0);
        g.add(new THREE.Mesh(boxGeo(cw - 0.004, fh, t), createPartWoodMaterial(false)));
        handle(g, 0, 0, t / 2 + 0.008, false);
        const boxD = Math.max(0.08, d - 0.08);
        const bx = new THREE.Mesh(boxGeo(Math.max(0.04, cw - 0.05), fh * 0.7, boxD), createPartWoodMaterial(false));
        bx.position.set(0, -0.01, -boxD / 2 - t / 2);
        g.add(bx);
        const p = registerPart(g, ex(cx, cyc), {
          name: `Gaveta ${++cnt.G}`,
          dimsCm: { w: cm(cw - 0.004), h: cm(fh), d: Math.max(4, spec.dCm - 4) }
        });
        registerOpenable(p, { openOffset: new THREE.Vector3(0, 0, 0.26) });
      } else if (k.t === 'L') {
        S.hasLedFeature = true;
        ledStripMat.color.setHex(0xffd27d);
        ledStripMat.emissive.setHex(0xffa733);
        registerPart(
          mk(Math.max(0.04, cw - 0.03), 0.01, 0.012, cx, y - 0.012, d / 2 - 0.03, false, ledStripMat),
          { x: 0, y: 0.3, z: 0.25 },
          { name: 'Perfil LED', dimsCm: { w: cm(Math.max(0.04, cw - 0.03)), h: 1, d: 1.2 }, paintable: false }
        );
        if (!S.ledLight) {
          S.ledLight = new THREE.PointLight(0xffb84d, 0, 2.4, 1.6);
          S.ledLight.position.set(0, h * 0.6, d / 2 + 0.2);
          furnitureRoot.add(S.ledLight);
        }
      } else if (k.t === 'C') {
        const dir = (i + j) % 2 === 0 ? 1 : -1;
        const lw = cw * 0.54;
        const m2 = mk(lw, fh, 0.018, cx - dir * cw * 0.23, cyc, z0 + (dir > 0 ? 0 : 0.02));
        const p = registerPart(m2, ex(cx, cyc), {
          name: `Porta de Correr ${++cnt.C}`,
          dimsCm: { w: cm(lw), h: cm(fh), d: 1.8 }
        });
        registerOpenable(p, { openOffset: new THREE.Vector3(dir * cw * 0.46, 0, 0) });
      } else if (k.t === 'B') {
        const pv = new THREE.Group();
        pv.position.set(cx, y - 0.002, z0);
        const pn = new THREE.Mesh(boxGeo(cw - 0.004, fh, t), createPartWoodMaterial(false));
        pn.position.y = -fh / 2;
        pv.add(pn);
        handle(pv, 0, -fh + 0.04, t / 2 + 0.008, false);
        const p = registerPart(pv, ex(cx, cyc), {
          name: `Porta Basculante ${++cnt.B}`,
          dimsCm: { w: cm(cw - 0.004), h: cm(fh), d: 2.2 }
        });
        registerOpenable(p, { openRotX: -Math.PI * 0.45 });
      } else if (k.t === 'R') {
        const ns = Math.max(4, Math.round(cw / 0.032));
        const g = new THREE.Group();
        const sm = createPartWoodMaterial(false);
        g.position.set(cx, cyc, z0);
        for (let q = 0; q < ns; q++) {
          const sl = new THREE.Mesh(boxGeo(0.02, fh, 0.018), sm);
          sl.position.x = -cw / 2 + 0.01 + q * ((cw - 0.02) / (ns - 1));
          g.add(sl);
        }
        registerPart(g, ex(cx, cyc), {
          name: `Painel Ripado (${ns} ripas)`,
          dimsCm: { w: cm(cw), h: cm(fh), d: 1.8 }
        });
      }

      y -= ch;
      if (j < m - 1) {
        registerPart(
          mk(cw, t, Math.max(0.05, d - 0.012), cx, y - t / 2, -0.006, true),
          ex(cx, y),
          { name: `Travessa Fixa ${++cnt.T}`, dimsCm: { w: cm(cw), h: 2.2, d: Math.max(2, spec.dCm - 1.2) } }
        );
        y -= t;
      }
    });

    cursor += cw;
    if (i < n - 1) {
      registerPart(
        mk(t, Math.max(0.04, yTop0 - yBot0), Math.max(0.05, d - 0.012), cursor + t / 2, (yTop0 + yBot0) / 2, -0.006),
        ex(cursor, h / 2),
        { name: `Divisória ${i + 1}`, dimsCm: { w: 2.2, h: cm(Math.max(0.04, yTop0 - yBot0)), d: Math.max(2, spec.dCm - 1.2) } }
      );
    }
    cursor += t;
  });
}
