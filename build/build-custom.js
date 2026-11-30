import { FINISHES, PAINT_BUCKETS, isAcc, accMaterial, partGeometry, rotRad } from '../data/shared.js';
import * as THREE from 'three';
import { S } from '../core/core-state.js';
import { clearFurniture, registerOpenable, registerPart } from '../core/core-registry.js';
import { createPartWoodMaterial, createStonePartMaterial, metalMat } from '../core/core-materials.js';



/* CONSTRUTOR 9: PROJETO DO MODO EDITOR (lista de peças em cm) */
function cfgFor(c) {
  return FINISHES[c] || PAINT_BUCKETS.find((b) => b.id === c) || FINISHES[S.currentFinish] || Object.values(FINISHES)[0];
}

export function buildCustom(spec) {
  clearFurniture();
  const cy = spec.hCm / 2;
  (spec.parts || []).forEach((q) => {
    const w = q.w / 100;
    const h = q.h / 100;
    const d = q.d / 100;
    const pos = new THREE.Vector3(q.x / 100, q.y / 100, q.z / 100);
    const metal = q.c === 'metal';
    const stone = q.c === 'stone';
    const acc = isAcc(q.c);
    const fixed = metal || stone || acc;
    const mat = metal
      ? metalMat
      : stone
        ? createStonePartMaterial()
        : acc
          ? accMaterial(q.c)
          : createPartWoodMaterial(h < w && h < d, cfgFor(q.c));
    const mesh = new THREE.Mesh(partGeometry(q), mat);
    if (fixed) mesh.userData.nonPaintable = true;

    const exOff = { x: pos.x * 0.5, y: (q.y - cy) * 0.0035, z: 0.2 + Math.abs(pos.x) * 0.15 };
    const dimsCm = { w: q.w, h: q.h, d: q.d };
    let info;

    if (q.t === 'porta') {
      const pv = new THREE.Group();
      pv.position.set(pos.x - w / 2, pos.y, pos.z);
      mesh.position.x = w / 2;
      pv.add(mesh);
      info = registerPart(pv, exOff, { name: q.n, dimsCm, paintable: !fixed });
      registerOpenable(info, { openRotY: -Math.PI * 0.54 });
    } else {
      mesh.position.copy(pos);
      if (q.r) mesh.rotation.set(...rotRad(q.r));
      info = registerPart(mesh, exOff, { name: q.n, dimsCm, paintable: !fixed });
      if (q.t === 'gaveta') registerOpenable(info, { openOffset: new THREE.Vector3(0, 0, 0.26) });
    }
    info.acc = q.acc || 0;

    const bucket = PAINT_BUCKETS.find((b2) => b2.id === q.c);
    if (bucket) {
      info.paintedBucketId = bucket.id;
      info.paintedColorName = bucket.short;
    }
  });
}
