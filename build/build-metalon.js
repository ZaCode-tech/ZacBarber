import * as THREE from 'three';
import { boxGeo } from '../data/shared.js';
import { clearFurniture, registerOpenable, registerPart } from '../core/core-registry.js';
import { chromeMat, createPartWoodMaterial, metalMat } from '../core/core-materials.js';



/* CONSTRUTOR 7: MÓVEIS DE SERRALHERIA METALON (mesa, rack, estante, banco, aparador) */
export function buildMetalon(spec) {
  clearFurniture();
  const w = spec.wCm / 100;
  const h = spec.hCm / 100;
  const d = spec.dCm / 100;
  const s = 0.03;
  const tt = 0.03;
  const legH = Math.max(0.2, h - tt);
  const inset = 0.01;
  const frame = new THREE.Group();

  const tube = (x, y, z, sx, sy, sz, rz = 0) => {
    const m = new THREE.Mesh(boxGeo(sx, sy, sz), metalMat);
    m.position.set(x, y, z);
    m.rotation.z = rz;
    m.userData.nonPaintable = true;
    frame.add(m);
  };

  const lx = w / 2 - s / 2 - inset;
  const lz = d / 2 - s / 2 - inset;
  [-1, 1].forEach((ix) => [-1, 1].forEach((iz) => tube(ix * lx, legH / 2, iz * lz, s, legH, s)));
  if (spec.legs6) [-1, 1].forEach((iz) => tube(0, legH / 2, iz * lz, s, legH, s));

  const levels = spec.levels || 0;
  const ys = [];
  for (let i = 1; i <= levels; i++) ys.push((legH * i) / (levels + 1));
  ys.push(legH);

  const rw = w - 2 * inset - 2 * s;
  const rd = d - 2 * inset - 2 * s;
  ys.forEach((y) => {
    [-1, 1].forEach((k) => {
      tube(0, y - s / 2, k * lz, rw, s, s);
      tube(k * lx, y - s / 2, 0, s, s, rd);
    });
  });

  if (spec.brace === 'H') {
    [-1, 1].forEach((k) => tube(k * lx, legH * 0.22, 0, s, s, rd));
  }
  if (spec.brace === 'X') {
    const len = Math.hypot(rw, Math.max(0.1, legH - 0.1));
    const ang = Math.atan2(Math.max(0.1, legH - 0.1), rw);
    [-1, 1].forEach((k) => tube(0, legH / 2, -lz, len, s, s, k * ang));
  }

  registerPart(frame, { x: 0, y: -0.2, z: 0 }, {
    name: 'Estrutura Metalon 30×30',
    dimsCm: { w: spec.wCm, h: Math.max(3, spec.hCm - 3), d: spec.dCm },
    paintable: false
  });

  ys.forEach((y, i) => {
    const top = i === ys.length - 1;
    const slab = new THREE.Mesh(
      boxGeo(top ? w : w - 0.01, tt, top ? d : d - 0.01),
      createPartWoodMaterial(true)
    );
    slab.position.set(0, y + tt / 2, 0);
    registerPart(slab, { x: 0, y: 0.25 + i * 0.12, z: 0.3 }, {
      name: top ? 'Tampo' : `Prateleira ${i + 1}`,
      dimsCm: { w: top ? spec.wCm : spec.wCm - 1, h: 3, d: top ? spec.dCm : spec.dCm - 1 }
    });
  });

  if (spec.back) {
    const bk = new THREE.Mesh(boxGeo(w - 0.02, Math.max(0.1, legH - 0.04), 0.012), createPartWoodMaterial(false));
    bk.position.set(0, legH / 2, -lz - s / 2 - 0.006);
    registerPart(bk, { x: 0, y: 0.1, z: -0.4 }, {
      name: 'Fundo',
      dimsCm: { w: spec.wCm - 2, h: Math.max(3, spec.hCm - 7), d: 1.2 }
    });
  }

  if (spec.drawer) {
    const dw = rw * 0.55;
    const g = new THREE.Group();
    g.position.set(0, legH - 0.1, lz + s / 2 + 0.011);
    g.add(new THREE.Mesh(boxGeo(dw, 0.14, 0.022), createPartWoodMaterial(false)));
    const hd = new THREE.Mesh(boxGeo(0.12, 0.012, 0.02), chromeMat);
    hd.position.z = 0.02;
    hd.userData.nonPaintable = true;
    g.add(hd);
    const bx = new THREE.Mesh(boxGeo(dw - 0.05, 0.1, Math.max(0.08, rd - 0.04)), createPartWoodMaterial(false));
    bx.position.set(0, -0.01, -Math.max(0.08, rd - 0.04) / 2 - 0.011);
    g.add(bx);
    const p = registerPart(g, { x: 0, y: 0.2, z: 0.45 }, {
      name: 'Gaveta 1',
      dimsCm: { w: Math.round(dw * 100), h: 14, d: Math.round(rd * 100) }
    });
    registerOpenable(p, { openOffset: new THREE.Vector3(0, 0, 0.26) });
  }
}

/* CONSTRUTOR 8: CÔMODA / GAVETEIRO */
export function buildChest(spec) {
  clearFurniture();
  const w = spec.wCm / 100;
  const h = spec.hCm / 100;
  const d = spec.dCm / 100;
  const t = 0.022;
  const plinthH = 0.07;
  const bodyH = Math.max(0.25, h - plinthH);
  const levels = Math.max(2, spec.levels || 4);

  const plinthBox = new THREE.Mesh(boxGeo(w - 0.03, plinthH, d - 0.04), createPartWoodMaterial(true));
  plinthBox.position.set(0, plinthH / 2, -0.01);
  registerPart(plinthBox, { x: 0, y: -0.25, z: 0 }, {
    name: 'Rodapé Base',
    dimsCm: { w: spec.wCm - 3, h: 7, d: spec.dCm - 4 }
  });

  const bottom = new THREE.Mesh(boxGeo(w, t, d), createPartWoodMaterial(true));
  bottom.position.set(0, plinthH + t / 2, 0);
  registerPart(bottom, { x: 0, y: -0.15, z: 0.25 }, {
    name: 'Base Inferior',
    dimsCm: { w: spec.wCm, h: 2.2, d: spec.dCm }
  });

  const top = new THREE.Mesh(boxGeo(w, t, d + 0.02), createPartWoodMaterial(true));
  top.position.set(0, plinthH + bodyH - t / 2, 0.01);
  registerPart(top, { x: 0, y: 0.55, z: 0 }, {
    name: 'Tampo Superior',
    dimsCm: { w: spec.wCm, h: 2.2, d: spec.dCm + 2 }
  });

  [-w / 2 + t / 2, w / 2 - t / 2].forEach((sx, idx) => {
    const side = new THREE.Mesh(boxGeo(t, bodyH - t * 2, d), createPartWoodMaterial(false));
    side.position.set(sx, plinthH + bodyH / 2, 0);
    registerPart(side, { x: idx === 0 ? -0.45 : 0.45, y: 0.1, z: 0 }, {
      name: idx === 0 ? 'Parede Lateral Esquerda' : 'Parede Lateral Direita',
      dimsCm: { w: 2.2, h: Math.round((bodyH - t * 2) * 100), d: spec.dCm }
    });
  });

  const availH = bodyH - t * 2 - 0.012;
  const drawerH = availH / levels;
  const drawerW = w - t * 2 - 0.008;

  for (let i = 0; i < levels; i++) {
    const dg = new THREE.Group();
    const gy = plinthH + t + drawerH * (i + 0.5) + i * 0.003;
    dg.position.set(0, gy, d / 2 - t / 2 + 0.002);

    const dMat = createPartWoodMaterial(false);
    dg.add(new THREE.Mesh(boxGeo(drawerW, drawerH - 0.004, t), dMat));

    const handle = new THREE.Mesh(boxGeo(0.14, 0.012, 0.02), chromeMat);
    handle.position.set(0, drawerH * 0.18, 0.018);
    handle.userData.nonPaintable = true;
    dg.add(handle);

    const boxDepth = Math.max(0.12, d - 0.08);
    const inner = new THREE.Mesh(boxGeo(drawerW - 0.04, drawerH * 0.65, boxDepth), dMat);
    inner.position.set(0, -0.01, -boxDepth / 2 - t / 2);
    dg.add(inner);

    const pInfo = registerPart(dg, { x: 0, y: 0.04 * i, z: 0.55 + i * 0.08 }, {
      name: `Gaveta ${levels - i}`,
      dimsCm: { w: Math.round(drawerW * 100), h: Math.round(drawerH * 100), d: Math.round(boxDepth * 100) }
    });
    registerOpenable(pInfo, {
      openOffset: new THREE.Vector3(0, 0, 0.24 - i * 0.03)
    });
  }
}
