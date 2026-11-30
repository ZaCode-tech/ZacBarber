import * as THREE from 'three';
import { boxGeo } from '../data/shared.js';
import { S } from '../core/core-state.js';
import { clearFurniture, registerOpenable, registerPart } from '../core/core-registry.js';
import { cavityMat, chromeMat, createPartWoodMaterial, createStonePartMaterial, inoxMat, ledStripMat } from '../core/core-materials.js';
import { furnitureRoot } from '../core/core-scene.js';



/* CONSTRUTOR 1: ARMÁRIO DE PIA */
export function buildProceduralSinkCabinet(spec) {
  clearFurniture();
  const w = spec.wCm / 100;
  const h = spec.hCm / 100;
  const d = spec.dCm / 100;
  const t = 0.022;
  const plinthH = 0.08;
  const boxH = Math.max(0.2, h - plinthH - 0.036);

  const plinthBox = new THREE.Mesh(
    boxGeo(w - 0.04, plinthH, d - 0.06),
    createPartWoodMaterial(true)
  );
  plinthBox.position.set(0, plinthH / 2, -0.015);
  registerPart(plinthBox, { x: 0, y: -0.25, z: 0 }, {
    name: 'Rodapé Base',
    dimsCm: { w: spec.wCm - 4, h: 8, d: spec.dCm - 6 }
  });

  const bottom = new THREE.Mesh(
    boxGeo(w, t, d),
    createPartWoodMaterial(true)
  );
  bottom.position.set(0, plinthH + t / 2, 0);
  registerPart(bottom, { x: 0, y: -0.15, z: 0.25 }, {
    name: 'Base Inferior',
    dimsCm: { w: spec.wCm, h: 2.2, d: spec.dCm }
  });

  const leftSide = new THREE.Mesh(
    boxGeo(t, boxH - t, d),
    createPartWoodMaterial(false)
  );
  leftSide.position.set(-w / 2 + t / 2, plinthH + boxH / 2 + t / 2, 0);
  registerPart(leftSide, { x: -0.48, y: 0.1, z: 0 }, {
    name: 'Parede Lateral Esquerda',
    dimsCm: { w: 2.2, h: Math.round((boxH - t) * 100), d: spec.dCm }
  });

  const rightSide = new THREE.Mesh(
    boxGeo(t, boxH - t, d),
    createPartWoodMaterial(false)
  );
  rightSide.position.set(w / 2 - t / 2, plinthH + boxH / 2 + t / 2, 0);
  registerPart(rightSide, { x: 0.48, y: 0.1, z: 0 }, {
    name: 'Parede Lateral Direita',
    dimsCm: { w: 2.2, h: Math.round((boxH - t) * 100), d: spec.dCm }
  });

  const frontRail = new THREE.Mesh(
    boxGeo(w - t * 2, 0.06, t),
    createPartWoodMaterial(true)
  );
  frontRail.position.set(0, plinthH + boxH - 0.03, d / 2 - t / 2);
  registerPart(frontRail, { x: 0, y: 0.25, z: 0.35 }, {
    name: 'Travessa Frontal',
    dimsCm: { w: Math.round((w - t * 2) * 100), h: 6, d: 2.2 }
  });

  const useSideDrawers = spec.hasDrawers && w >= 1.15;
  const drawerColW = useSideDrawers ? Math.min(0.42, w * 0.34) : 0;
  const doorsAreaW = w - t * 2 - (useSideDrawers ? drawerColW + t : 0);
  const doorsCenterX = -w / 2 + t + doorsAreaW / 2;

  if (useSideDrawers) {
    const divX = -w / 2 + t + doorsAreaW + t / 2;
    const divider = new THREE.Mesh(
      boxGeo(t, boxH - t, d - 0.03),
      createPartWoodMaterial(false)
    );
    divider.position.set(divX, plinthH + boxH / 2 + t / 2, -0.01);
    registerPart(divider, { x: 0.12, y: 0.35, z: -0.2 }, {
      name: 'Divisória Interna',
      dimsCm: { w: 2.2, h: Math.round((boxH - t) * 100), d: spec.dCm - 3 }
    });

    const drawerH = (boxH - t - 0.018) / 3;
    const drawerCenterX = divX + t / 2 + drawerColW / 2;

    for (let i = 0; i < 3; i++) {
      const dg = new THREE.Group();
      const dy = plinthH + t + drawerH * (i + 0.5) + i * 0.005;
      dg.position.set(drawerCenterX, dy, d / 2 - t / 2);

      const drawerMat = createPartWoodMaterial(false);
      const front = new THREE.Mesh(
        boxGeo(drawerColW - 0.006, drawerH - 0.006, t),
        drawerMat
      );
      dg.add(front);

      const handle = new THREE.Mesh(boxGeo(0.11, 0.012, 0.02), chromeMat);
      handle.position.set(0, drawerH * 0.25, 0.018);
      handle.userData.nonPaintable = true;
      dg.add(handle);

      const inner = new THREE.Mesh(
        boxGeo(drawerColW - 0.04, drawerH * 0.65, d - 0.08),
        drawerMat
      );
      inner.position.set(0, -0.01, -(d - 0.08) / 2);
      dg.add(inner);

      const pInfo = registerPart(dg, { x: 0.38, y: 0.05 * i, z: 0.55 + i * 0.1 }, {
        name: `Gaveta ${3 - i}`,
        dimsCm: { w: Math.round(drawerColW * 100), h: Math.round(drawerH * 100), d: spec.dCm - 8 }
      });

      registerOpenable(pInfo, {
        openOffset: new THREE.Vector3(0, 0, 0.24 - i * 0.045)
      });
    }
  }

  if (spec.hasShelf) {
    const shelf = new THREE.Mesh(
      boxGeo(doorsAreaW - 0.006, t, d - 0.08),
      createPartWoodMaterial(true)
    );
    shelf.position.set(doorsCenterX, plinthH + boxH * 0.46, -0.02);
    registerPart(shelf, { x: -0.15, y: 0.12, z: 0.45 }, {
      name: 'Prateleira Interna',
      dimsCm: { w: Math.round(doorsAreaW * 100), h: 2.2, d: spec.dCm - 8 }
    });
  }

  const doorCount = useSideDrawers ? Math.min(2, spec.doorCount) : spec.doorCount;
  const singleDoorW = (doorsAreaW - (doorCount - 1) * 0.005) / doorCount;
  const doorH = boxH - 0.072;
  const doorY = plinthH + t + doorH / 2;

  for (let i = 0; i < doorCount; i++) {
    const isLeftHinged = i % 2 === 0;
    const slotX = (-w / 2 + t) + singleDoorW * (i + 0.5) + i * 0.005;
    const pivot = new THREE.Group();
    pivot.position.set(isLeftHinged ? slotX - singleDoorW / 2 : slotX + singleDoorW / 2, doorY, d / 2 - t / 2);

    const panel = new THREE.Mesh(
      boxGeo(singleDoorW, doorH, t),
      createPartWoodMaterial(false)
    );
    panel.position.set(isLeftHinged ? singleDoorW / 2 : -singleDoorW / 2, 0, 0);
    pivot.add(panel);

    const knob = new THREE.Mesh(boxGeo(0.014, 0.11, 0.02), chromeMat);
    knob.position.set(isLeftHinged ? singleDoorW - 0.032 : -singleDoorW + 0.032, doorH * 0.28, 0.018);
    knob.userData.nonPaintable = true;
    pivot.add(knob);

    const doorLabel = doorCount === 2 ? (i === 0 ? 'Porta Esquerda' : 'Porta Direita') : `Porta ${i + 1}`;
    const pInfo = registerPart(pivot, { x: (i - doorCount / 2) * 0.24, y: 0, z: 0.68 }, {
      name: doorLabel,
      dimsCm: { w: Math.round(singleDoorW * 100), h: Math.round(doorH * 100), d: 2.2 },
      explodeRot: { x: 0, y: isLeftHinged ? -0.25 : 0.25, z: 0 }
    });

    registerOpenable(pInfo, {
      openRotY: isLeftHinged ? -Math.PI * 0.55 : Math.PI * 0.55
    });
  }

  const topGroup = new THREE.Group();
  topGroup.position.set(0, plinthH + boxH + 0.018, 0.01);

  const slab = new THREE.Mesh(
    boxGeo(w + 0.03, 0.036, d + 0.03),
    createStonePartMaterial()
  );
  topGroup.add(slab);

  const sinkW = Math.min(0.52, doorsAreaW * 0.72);
  const sinkD = Math.min(0.36, d * 0.65);
  const basinRim = new THREE.Mesh(boxGeo(sinkW, 0.012, sinkD), inoxMat);
  basinRim.position.set(doorsCenterX, 0.02, 0.01);
  basinRim.userData.nonPaintable = true;
  topGroup.add(basinRim);

  const basinInner = new THREE.Mesh(boxGeo(sinkW - 0.04, 0.014, sinkD - 0.04), cavityMat);
  basinInner.position.set(doorsCenterX, 0.021, 0.01);
  basinInner.userData.nonPaintable = true;
  topGroup.add(basinInner);

  const faucetNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.18, 24), chromeMat);
  faucetNeck.position.set(doorsCenterX, 0.1, -sinkD / 2 - 0.03);
  faucetNeck.userData.nonPaintable = true;
  topGroup.add(faucetNeck);

  const faucetSpout = new THREE.Mesh(boxGeo(0.016, 0.014, 0.12), chromeMat);
  faucetSpout.position.set(doorsCenterX, 0.185, -sinkD / 2 + 0.025);
  faucetSpout.userData.nonPaintable = true;
  topGroup.add(faucetSpout);

  registerPart(topGroup, { x: 0, y: 0.65, z: 0 }, {
    name: 'Tampo & Cuba',
    dimsCm: { w: spec.wCm + 3, h: 3.6, d: spec.dCm + 3 }
  });
}

/* CONSTRUTOR 2: GUARDA-ROUPA */
export function buildProceduralWardrobe(spec) {
  clearFurniture();
  const w = spec.wCm / 100;
  const h = spec.hCm / 100;
  const d = spec.dCm / 100;
  const t = 0.022;
  const plinthH = 0.07;
  const bodyH = Math.max(0.3, h - plinthH);

  const plinthBox = new THREE.Mesh(boxGeo(w - 0.03, plinthH, d - 0.04), createPartWoodMaterial(true));
  plinthBox.position.set(0, plinthH / 2, -0.01);
  registerPart(plinthBox, { x: 0, y: -0.25, z: 0 }, {
    name: 'Base Rodapé',
    dimsCm: { w: spec.wCm - 3, h: 7, d: spec.dCm - 4 }
  });

  const backPanel = new THREE.Mesh(boxGeo(w - 0.01, bodyH - 0.01, 0.012), createPartWoodMaterial(false));
  backPanel.position.set(0, plinthH + bodyH / 2, -d / 2 + 0.006);
  registerPart(backPanel, { x: 0, y: 0.15, z: -0.58 }, {
    name: 'Parede Fundo',
    dimsCm: { w: spec.wCm - 1, h: Math.round(bodyH * 100), d: 1.2 }
  });

  const bottom = new THREE.Mesh(boxGeo(w, t, d), createPartWoodMaterial(true));
  bottom.position.set(0, plinthH + t / 2, 0);
  registerPart(bottom, { x: 0, y: -0.15, z: 0.25 }, {
    name: 'Base Inferior',
    dimsCm: { w: spec.wCm, h: 2.2, d: spec.dCm }
  });

  const top = new THREE.Mesh(boxGeo(w, t, d), createPartWoodMaterial(true));
  top.position.set(0, plinthH + bodyH - t / 2, 0);
  registerPart(top, { x: 0, y: 0.58, z: 0 }, {
    name: 'Tampo Superior',
    dimsCm: { w: spec.wCm, h: 2.2, d: spec.dCm }
  });

  const leftSide = new THREE.Mesh(boxGeo(t, bodyH - t * 2, d), createPartWoodMaterial(false));
  leftSide.position.set(-w / 2 + t / 2, plinthH + bodyH / 2, 0);
  registerPart(leftSide, { x: -0.48, y: 0.1, z: 0 }, {
    name: 'Parede Lateral Esquerda',
    dimsCm: { w: 2.2, h: Math.round((bodyH - t * 2) * 100), d: spec.dCm }
  });

  const rightSide = new THREE.Mesh(boxGeo(t, bodyH - t * 2, d), createPartWoodMaterial(false));
  rightSide.position.set(w / 2 - t / 2, plinthH + bodyH / 2, 0);
  registerPart(rightSide, { x: 0.48, y: 0.1, z: 0 }, {
    name: 'Parede Lateral Direita',
    dimsCm: { w: 2.2, h: Math.round((bodyH - t * 2) * 100), d: spec.dCm }
  });

  const maleiroY = plinthH + bodyH - 0.42;
  const maleiroShelf = new THREE.Mesh(boxGeo(w - t * 2, t, d - 0.03), createPartWoodMaterial(true));
  maleiroShelf.position.set(0, maleiroY, 0);
  registerPart(maleiroShelf, { x: 0, y: 0.4, z: 0.35 }, {
    name: 'Prateleira Maleiro',
    dimsCm: { w: spec.wCm - 4, h: 2.2, d: spec.dCm - 3 }
  });

  const hasCenterDiv = w >= 1.25;
  if (hasCenterDiv) {
    const midDiv = new THREE.Mesh(boxGeo(t, maleiroY - (plinthH + t), d - 0.04), createPartWoodMaterial(false));
    midDiv.position.set(0, (plinthH + t + maleiroY) / 2, -0.005);
    registerPart(midDiv, { x: 0, y: 0.2, z: 0.3 }, {
      name: 'Divisória Central',
      dimsCm: { w: 2.2, h: Math.round((maleiroY - plinthH - t) * 100), d: spec.dCm - 4 }
    });
  }

  const rodSpan = hasCenterDiv ? w / 2 - t * 1.5 : w - t * 2;
  const rodCenterX = hasCenterDiv ? -w / 4 : 0;
  const hangingRod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, rodSpan - 0.02, 20), chromeMat);
  hangingRod.rotation.z = Math.PI / 2;
  hangingRod.position.set(rodCenterX, maleiroY - 0.12, 0);
  registerPart(hangingRod, { x: -0.25, y: 0.25, z: 0.45 }, {
    name: 'Cabideiro Metálico',
    dimsCm: { w: Math.round(rodSpan * 100), h: 2.8, d: 2.8 },
    paintable: false
  });

  const shelfSpan = hasCenterDiv ? w / 2 - t * 1.5 : w - t * 2;
  const shelfCenterX = hasCenterDiv ? w / 4 : 0;
  [0.38, 0.56, 0.74].forEach((ratio, idx) => {
    const sy = plinthH + (maleiroY - plinthH) * ratio;
    const sh = new THREE.Mesh(boxGeo(shelfSpan - 0.01, t, d - 0.05), createPartWoodMaterial(true));
    sh.position.set(shelfCenterX, sy, -0.01);
    registerPart(sh, { x: 0.25, y: 0.1 * idx, z: 0.38 + idx * 0.08 }, {
      name: `Prateleira ${idx + 1}`,
      dimsCm: { w: Math.round(shelfSpan * 100), h: 2.2, d: spec.dCm - 5 }
    });
  });

  if (spec.hasDrawers) {
    const drawerW = shelfSpan - 0.04;
    for (let g = 0; g < 2; g++) {
      const dg = new THREE.Group();
      const gy = plinthH + t + 0.11 + g * 0.19;
      dg.position.set(shelfCenterX, gy, d / 2 - 0.04);
      const dFront = new THREE.Mesh(boxGeo(drawerW, 0.17, 0.02), createPartWoodMaterial(false));
      dg.add(dFront);
      const pInfo = registerPart(dg, { x: 0.3, y: 0.05, z: 0.55 + g * 0.1 }, {
        name: `Gaveta Interna ${g + 1}`,
        dimsCm: { w: Math.round(drawerW * 100), h: 17, d: spec.dCm - 8 }
      });
      registerOpenable(pInfo, { openOffset: new THREE.Vector3(0, 0, 0.22) });
    }
  }

  const doorCount = spec.doorCount;
  const totalInnerW = w - t * 2;
  const singleDoorW = (totalInnerW - (doorCount - 1) * 0.005) / doorCount;
  const doorH = bodyH - t * 2 - 0.008;
  const doorY = plinthH + bodyH / 2;

  for (let i = 0; i < doorCount; i++) {
    const isLeftHinged = i % 2 === 0;
    const slotX = -totalInnerW / 2 + singleDoorW * (i + 0.5) + i * 0.005;
    const pivot = new THREE.Group();
    pivot.position.set(isLeftHinged ? slotX - singleDoorW / 2 : slotX + singleDoorW / 2, doorY, d / 2 + 0.002);

    const doorPanel = new THREE.Mesh(boxGeo(singleDoorW, doorH, t), createPartWoodMaterial(false));
    doorPanel.position.set(isLeftHinged ? singleDoorW / 2 : -singleDoorW / 2, 0, 0);
    pivot.add(doorPanel);

    const longHandle = new THREE.Mesh(boxGeo(0.014, 0.32, 0.022), chromeMat);
    longHandle.position.set(isLeftHinged ? singleDoorW - 0.032 : -singleDoorW + 0.032, 0, 0.018);
    longHandle.userData.nonPaintable = true;
    pivot.add(longHandle);

    const pInfo = registerPart(pivot, { x: (i - doorCount / 2) * 0.22, y: 0, z: 0.74 }, {
      name: `Porta ${i + 1}`,
      dimsCm: { w: Math.round(singleDoorW * 100), h: Math.round(doorH * 100), d: 2.2 },
      explodeRot: { x: 0, y: isLeftHinged ? -0.22 : 0.22, z: 0 }
    });
    registerOpenable(pInfo, {
      openRotY: isLeftHinged ? -Math.PI * 0.54 : Math.PI * 0.54
    });
  }
}

/* CONSTRUTOR 3: ARMÁRIO DE COZINHA */
export function buildProceduralKitchen(spec) {
  clearFurniture();
  const w = spec.wCm / 100;
  const totalH = spec.hCm / 100;
  const d = spec.dCm / 100;
  const t = 0.022;
  const lowerH = 0.86;

  const plinthBox = new THREE.Mesh(boxGeo(w - 0.04, 0.08, d - 0.05), createPartWoodMaterial(true));
  plinthBox.position.set(0, 0.04, -0.015);
  registerPart(plinthBox, { x: 0, y: -0.25, z: 0 }, {
    name: 'Rodapé Balcão',
    dimsCm: { w: spec.wCm - 4, h: 8, d: spec.dCm - 5 }
  });

  const lowerBoxH = lowerH - 0.08 - 0.036;
  const lowerBottom = new THREE.Mesh(boxGeo(w, t, d), createPartWoodMaterial(true));
  lowerBottom.position.set(0, 0.08 + t / 2, 0);
  registerPart(lowerBottom, { x: 0, y: -0.15, z: 0.25 }, {
    name: 'Base Balcão Inferior',
    dimsCm: { w: spec.wCm, h: 2.2, d: spec.dCm }
  });

  const wallNames = ['Parede Lateral Esquerda', 'Divisória Central Balcão', 'Parede Lateral Direita'];
  [-w / 2 + t / 2, 0, w / 2 - t / 2].forEach((px, idx) => {
    const post = new THREE.Mesh(boxGeo(t, lowerBoxH - t, d), createPartWoodMaterial(false));
    post.position.set(px, 0.08 + lowerBoxH / 2 + t / 2, 0);
    registerPart(post, { x: (idx - 1) * 0.42, y: 0.1, z: 0 }, {
      name: wallNames[idx],
      dimsCm: { w: 2.2, h: Math.round((lowerBoxH - t) * 100), d: spec.dCm }
    });
  });

  const counterTop = new THREE.Mesh(boxGeo(w + 0.04, 0.036, d + 0.04), createStonePartMaterial());
  counterTop.position.set(0, lowerH - 0.018, 0.01);
  registerPart(counterTop, { x: 0, y: 0.35, z: 0.35 }, {
    name: 'Tampo Bancada',
    dimsCm: { w: spec.wCm + 4, h: 3.6, d: spec.dCm + 4 }
  });

  const doorCount = spec.doorCount;
  const innerW = w - t * 2;
  const singleW = (innerW - (doorCount - 1) * 0.006) / doorCount;
  const doorH = lowerBoxH - 0.04;

  for (let i = 0; i < doorCount; i++) {
    const isLeft = i % 2 === 0;
    const slotX = -innerW / 2 + singleW * (i + 0.5) + i * 0.006;
    const pivot = new THREE.Group();
    pivot.position.set(isLeft ? slotX - singleW / 2 : slotX + singleW / 2, 0.08 + t + doorH / 2, d / 2 + 0.002);

    const panel = new THREE.Mesh(boxGeo(singleW, doorH, t), createPartWoodMaterial(false));
    panel.position.set(isLeft ? singleW / 2 : -singleW / 2, 0, 0);
    pivot.add(panel);

    const knob = new THREE.Mesh(boxGeo(0.014, 0.11, 0.02), chromeMat);
    knob.position.set(isLeft ? singleW - 0.03 : -singleW + 0.03, doorH * 0.32, 0.018);
    knob.userData.nonPaintable = true;
    pivot.add(knob);

    const pInfo = registerPart(pivot, { x: (i - doorCount / 2) * 0.2, y: 0.05, z: 0.65 }, {
      name: `Porta Inferior ${i + 1}`,
      dimsCm: { w: Math.round(singleW * 100), h: Math.round(doorH * 100), d: 2.2 }
    });
    registerOpenable(pInfo, {
      openRotY: isLeft ? -Math.PI * 0.54 : Math.PI * 0.54
    });
  }

  if (totalH >= 1.5) {
    const upperD = Math.min(0.36, d * 0.65);
    const upperH = Math.min(0.68, totalH - lowerH - 0.55);
    const upperBaseY = totalH - upperH;
    const upperZ = -d / 2 + upperD / 2;

    const uBottom = new THREE.Mesh(boxGeo(w, t, upperD), createPartWoodMaterial(true));
    uBottom.position.set(0, upperBaseY + t / 2, upperZ);
    registerPart(uBottom, { x: 0, y: 0.45, z: 0.25 }, {
      name: 'Base Armário Aéreo',
      dimsCm: { w: spec.wCm, h: 2.2, d: Math.round(upperD * 100) }
    });

    const uTop = new THREE.Mesh(boxGeo(w, t, upperD), createPartWoodMaterial(true));
    uTop.position.set(0, totalH - t / 2, upperZ);
    registerPart(uTop, { x: 0, y: 0.72, z: 0 }, {
      name: 'Tampo Armário Aéreo',
      dimsCm: { w: spec.wCm, h: 2.2, d: Math.round(upperD * 100) }
    });

    [-w / 2 + t / 2, w / 2 - t / 2].forEach((ux, idx) => {
      const uSide = new THREE.Mesh(boxGeo(t, upperH - t * 2, upperD), createPartWoodMaterial(false));
      uSide.position.set(ux, upperBaseY + upperH / 2, upperZ);
      registerPart(uSide, { x: idx === 0 ? -0.45 : 0.45, y: 0.55, z: 0 }, {
        name: idx === 0 ? 'Lateral Aéreo Esq.' : 'Lateral Aéreo Dir.',
        dimsCm: { w: 2.2, h: Math.round((upperH - t * 2) * 100), d: Math.round(upperD * 100) }
      });
    });

    for (let i = 0; i < doorCount; i++) {
      const isLeft = i % 2 === 0;
      const slotX = -innerW / 2 + singleW * (i + 0.5) + i * 0.006;
      const pivot = new THREE.Group();
      pivot.position.set(isLeft ? slotX - singleW / 2 : slotX + singleW / 2, upperBaseY + upperH / 2, upperZ + upperD / 2 + 0.002);

      const uDoor = new THREE.Mesh(boxGeo(singleW, upperH - 0.015, t), createPartWoodMaterial(false));
      uDoor.position.set(isLeft ? singleW / 2 : -singleW / 2, 0, 0);
      pivot.add(uDoor);

      const knob = new THREE.Mesh(boxGeo(0.014, 0.1, 0.02), chromeMat);
      knob.position.set(isLeft ? singleW - 0.03 : -singleW + 0.03, -upperH * 0.3, 0.018);
      knob.userData.nonPaintable = true;
      pivot.add(knob);

      const pInfo = registerPart(pivot, { x: (i - doorCount / 2) * 0.2, y: 0.55, z: 0.68 }, {
        name: `Porta Aérea ${i + 1}`,
        dimsCm: { w: Math.round(singleW * 100), h: Math.round((upperH - 0.015) * 100), d: 2.2 }
      });
      registerOpenable(pInfo, {
        openRotY: isLeft ? -Math.PI * 0.54 : Math.PI * 0.54
      });
    }
  }
}

/* CONSTRUTOR 4: BALCÃO RIPADO COM LED QUENTE */
export function buildProceduralSlatted(spec) {
  clearFurniture();
  const w = spec.wCm / 100;
  const h = spec.hCm / 100;
  const d = spec.dCm / 100;
  const t = 0.025;
  S.hasLedFeature = true;
  const o = spec.opts || {};
  const hollow = Boolean(o.divider || o.backShelves);
  const LEDC = {
    quente: [0xffd27d, 0xffa733, 0xffb84d],
    frio: [0xe8f4ff, 0x9fd0ff, 0xbfe0ff],
    neutro: [0xfff6e6, 0xffe2b8, 0xffeacc]
  }[o.led || 'quente'];
  ledStripMat.color.setHex(LEDC[0]);
  ledStripMat.emissive.setHex(LEDC[1]);

  const base = new THREE.Mesh(boxGeo(w - 0.04, t, d - 0.04), createPartWoodMaterial(true));
  base.position.set(0, t / 2, 0);
  registerPart(base, { x: 0, y: -0.25, z: 0 }, {
    name: 'Base Inferior',
    dimsCm: { w: spec.wCm - 4, h: 2.5, d: spec.dCm - 4 }
  });

  if (hollow) {
    const iw = w - 0.06;
    const ih = Math.max(0.12, h - 0.08);
    const idp = d - 0.07;
    const cy = ih / 2 + t;
    const tt = 0.022;
    const pm = (sx, sy, sz, x, y, z, rot) => {
      const m = new THREE.Mesh(boxGeo(sx, sy, sz), createPartWoodMaterial(rot));
      m.position.set(x, y, z);
      return m;
    };
    [-1, 1].forEach((k) => {
      registerPart(
        pm(tt, ih, idp, k * (iw / 2 - tt / 2), cy, -0.01, false),
        { x: k * 0.4, y: 0.1, z: -0.2 },
        {
          name: k < 0 ? 'Parede Lateral Esquerda' : 'Parede Lateral Direita',
          dimsCm: { w: 2.2, h: Math.round(ih * 100), d: Math.round(idp * 100) }
        }
      );
    });
    registerPart(
      pm(iw - 2 * tt, tt, idp, 0, t + ih - tt / 2, -0.01, true),
      { x: 0, y: 0.45, z: -0.2 },
      {
        name: 'Travessa Fixa Superior',
        dimsCm: { w: Math.round((iw - 2 * tt) * 100), h: 2.2, d: Math.round(idp * 100) }
      }
    );
    for (let k = 1; k <= (o.divider || 0); k++) {
      registerPart(
        pm(tt, ih - 2 * tt, idp - 0.02, -iw / 2 + tt + ((iw - 2 * tt) * k) / (o.divider + 1), cy, -0.02, false),
        { x: 0, y: 0.15, z: -0.3 },
        {
          name: `Divisória ${k}`,
          dimsCm: { w: 2.2, h: Math.round((ih - 2 * tt) * 100), d: Math.round((idp - 0.02) * 100) }
        }
      );
    }
    for (let k = 1; k <= (o.backShelves || 0); k++) {
      registerPart(
        pm(iw - 2 * tt - 0.004, tt, idp - 0.03, 0, t + ((ih - tt) * k) / (o.backShelves + 1), -0.025, true),
        { x: 0, y: 0.1 + k * 0.05, z: -0.35 - k * 0.05 },
        {
          name: `Prateleira Traseira ${k}`,
          dimsCm: { w: Math.round((iw - 2 * tt) * 100), h: 2.2, d: Math.round((idp - 0.03) * 100) }
        }
      );
    }
  } else {
    const coreBox = new THREE.Mesh(boxGeo(w - 0.06, Math.max(0.12, h - 0.08), d - 0.07), createPartWoodMaterial(false));
    coreBox.position.set(0, Math.max(0.12, h - 0.08) / 2 + t, -0.01);
    registerPart(coreBox, { x: 0, y: 0.35, z: -0.38 }, {
      name: 'Caixa Estrutural Interna',
      dimsCm: { w: spec.wCm - 6, h: spec.hCm - 8, d: spec.dCm - 7 }
    });
  }

  const slatCount = Math.max(16, Math.round(w * 18));
  const slatW = 0.024;
  const slatDepth = 0.022;
  const slatH = Math.max(0.1, h - 0.055);
  const startX = -(w - 0.06) / 2 + slatW / 2;
  const stepX = (w - 0.06 - slatW) / (slatCount - 1);

  const slatsGroup = new THREE.Group();
  const sharedSlatMat = createPartWoodMaterial(false);
  for (let i = 0; i < slatCount; i++) {
    const slat = new THREE.Mesh(boxGeo(slatW, slatH, slatDepth), sharedSlatMat);
    slat.position.set(startX + i * stepX, slatH / 2 + 0.015, d / 2 - 0.02);
    slatsGroup.add(slat);
  }
  registerPart(slatsGroup, { x: 0, y: 0.18, z: 0.58 }, {
    name: `Painel Ripado (${slatCount} ripas)`,
    dimsCm: { w: spec.wCm - 6, h: Math.round(slatH * 100), d: 2.2 }
  });

  const ledBar = new THREE.Mesh(boxGeo(w - 0.04, 0.014, 0.018), ledStripMat);
  ledBar.position.set(0, h - 0.042, d / 2 - 0.008);
  registerPart(ledBar, { x: 0, y: 0.45, z: 0.25 }, {
    name: `Perfil LED ${o.led === 'frio' ? 'Frio' : o.led === 'neutro' ? 'Neutro' : 'Quente'}`,
    dimsCm: { w: spec.wCm - 4, h: 1.4, d: 1.8 },
    paintable: false
  });

  S.ledLight = new THREE.PointLight(LEDC[2], 0, 2.4, 1.6);
  S.ledLight.position.set(0, h - 0.08, d / 2 + 0.18);
  furnitureRoot.add(S.ledLight);

  const counterTop = new THREE.Mesh(boxGeo(w + 0.05, 0.042, d + 0.05), createPartWoodMaterial(true));
  counterTop.position.set(0, h - 0.015, 0.01);
  registerPart(counterTop, { x: 0, y: 0.65, z: 0 }, {
    name: 'Tampo Encabeçado',
    dimsCm: { w: spec.wCm + 5, h: 4.2, d: spec.dCm + 5 }
  });
}

/* CONSTRUTOR 5: ESTANTE & NICHOS */
export function buildProceduralBookshelf(spec) {
  clearFurniture();
  const w = spec.wCm / 100;
  const h = spec.hCm / 100;
  const d = spec.dCm / 100;
  const t = 0.022;

  const bottom = new THREE.Mesh(boxGeo(w, t, d), createPartWoodMaterial(true));
  bottom.position.set(0, 0.05, 0);
  registerPart(bottom, { x: 0, y: -0.2, z: 0.2 }, {
    name: 'Base Inferior',
    dimsCm: { w: spec.wCm, h: 2.2, d: spec.dCm }
  });

  const top = new THREE.Mesh(boxGeo(w, t, d), createPartWoodMaterial(true));
  top.position.set(0, h - t / 2, 0);
  registerPart(top, { x: 0, y: 0.55, z: 0 }, {
    name: 'Tampo Superior',
    dimsCm: { w: spec.wCm, h: 2.2, d: spec.dCm }
  });

  [-w / 2 + t / 2, w / 2 - t / 2].forEach((sx, idx) => {
    const side = new THREE.Mesh(boxGeo(t, h - 0.05 - t, d), createPartWoodMaterial(false));
    side.position.set(sx, (0.05 + h - t) / 2, 0);
    registerPart(side, { x: idx === 0 ? -0.45 : 0.45, y: 0.1, z: 0 }, {
      name: idx === 0 ? 'Parede Lateral Esquerda' : 'Parede Lateral Direita',
      dimsCm: { w: 2.2, h: spec.hCm - 7, d: spec.dCm }
    });
  });

  const shelfCount = Math.max(3, Math.round(h / 0.38));
  for (let i = 1; i < shelfCount; i++) {
    const sy = 0.05 + ((h - 0.05 - t) / shelfCount) * i;
    const shelf = new THREE.Mesh(boxGeo(w - t * 2, t, d - 0.01), createPartWoodMaterial(true));
    shelf.position.set(0, sy, 0);
    registerPart(shelf, { x: 0, y: 0.14 * i, z: 0.38 + i * 0.05 }, {
      name: `Prateleira ${i}`,
      dimsCm: { w: spec.wCm - 4, h: 2.2, d: spec.dCm - 1 }
    });

    const divX = (i % 2 === 0 ? -1 : 1) * (w * 0.16);
    const segH = (h - 0.05 - t) / shelfCount - t;
    const divider = new THREE.Mesh(boxGeo(t, segH, d - 0.02), createPartWoodMaterial(false));
    divider.position.set(divX, sy + segH / 2 + t / 2, 0);
    registerPart(divider, { x: divX * 0.85, y: 0.2, z: 0.45 }, {
      name: `Divisória Nicho ${i}`,
      dimsCm: { w: 2.2, h: Math.round(segH * 100), d: spec.dCm - 2 }
    });
  }
}

/* CONSTRUTOR 6: ARMÁRIO MULTIUSO / DISPENSA */
export function buildProceduralCabinet(spec) {
  clearFurniture();
  const w = spec.wCm / 100;
  const h = spec.hCm / 100;
  const d = spec.dCm / 100;
  const t = 0.022;
  const plinthH = 0.07;
  const bodyH = Math.max(0.3, h - plinthH);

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

  const top = new THREE.Mesh(boxGeo(w, t, d), createPartWoodMaterial(true));
  top.position.set(0, plinthH + bodyH - t / 2, 0);
  registerPart(top, { x: 0, y: 0.55, z: 0 }, {
    name: 'Tampo Superior',
    dimsCm: { w: spec.wCm, h: 2.2, d: spec.dCm }
  });

  [-w / 2 + t / 2, w / 2 - t / 2].forEach((sx, idx) => {
    const side = new THREE.Mesh(boxGeo(t, bodyH - t * 2, d), createPartWoodMaterial(false));
    side.position.set(sx, plinthH + bodyH / 2, 0);
    registerPart(side, { x: idx === 0 ? -0.48 : 0.48, y: 0.1, z: 0 }, {
      name: idx === 0 ? 'Parede Lateral Esquerda' : 'Parede Lateral Direita',
      dimsCm: { w: 2.2, h: Math.round((bodyH - t * 2) * 100), d: spec.dCm }
    });
  });

  const shelves = Math.max(3, Math.round(bodyH / 0.36));
  for (let s = 1; s < shelves; s++) {
    const sy = plinthH + (bodyH / shelves) * s;
    const sh = new THREE.Mesh(boxGeo(w - t * 2 - 0.006, t, d - 0.05), createPartWoodMaterial(true));
    sh.position.set(0, sy, -0.015);
    registerPart(sh, { x: 0, y: 0.1 * s, z: 0.42 }, {
      name: `Prateleira Interna ${s}`,
      dimsCm: { w: spec.wCm - 5, h: 2.2, d: spec.dCm - 5 }
    });
  }

  const doorCount = spec.doorCount;
  const innerW = w - t * 2;
  const singleDoorW = (innerW - (doorCount - 1) * 0.005) / doorCount;
  const doorH = bodyH - t * 2 - 0.008;

  for (let i = 0; i < doorCount; i++) {
    const isLeft = i % 2 === 0;
    const slotX = -innerW / 2 + singleDoorW * (i + 0.5) + i * 0.005;
    const pivot = new THREE.Group();
    pivot.position.set(isLeft ? slotX - singleDoorW / 2 : slotX + singleDoorW / 2, plinthH + bodyH / 2, d / 2 + 0.002);

    const panel = new THREE.Mesh(boxGeo(singleDoorW, doorH, t), createPartWoodMaterial(false));
    panel.position.set(isLeft ? singleDoorW / 2 : -singleDoorW / 2, 0, 0);
    pivot.add(panel);

    const knob = new THREE.Mesh(boxGeo(0.014, 0.22, 0.02), chromeMat);
    knob.position.set(isLeft ? singleDoorW - 0.032 : -singleDoorW + 0.032, 0, 0.018);
    knob.userData.nonPaintable = true;
    pivot.add(knob);

    const pInfo = registerPart(pivot, { x: (i - doorCount / 2) * 0.22, y: 0, z: 0.68 }, {
      name: `Porta ${i + 1}`,
      dimsCm: { w: Math.round(singleDoorW * 100), h: Math.round(doorH * 100), d: 2.2 }
    });
    registerOpenable(pInfo, {
      openRotY: isLeft ? -Math.PI * 0.54 : Math.PI * 0.54
    });
  }
}
