import * as THREE from 'three';
import { S } from '../core/core-state.js';
import { furnitureRoot } from '../core/core-scene.js';



/* ==========================================================================
   FERRAGENS NO 3D (aparecem só no Modo Detalhado, em "raio-X" cobre)
   ========================================================================== */
const hwMat = new THREE.MeshBasicMaterial({ color: 0xe0b46e, depthTest: false, transparent: true, opacity: 0.95 });
const hwGeo = {
  screw: new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 10),
  cup: new THREE.CylinderGeometry(0.0175, 0.0175, 0.004, 20),
  plate: new THREE.BoxGeometry(0.045, 0.04, 0.004)
};


export function clearHardwareMarks() {
  S.hardwareMarks.forEach((m) => {
    if (m.parent) m.parent.remove(m);
    if (m.geometry && m.geometry !== hwGeo.screw && m.geometry !== hwGeo.cup && m.geometry !== hwGeo.plate) {
      m.geometry.dispose();
    }
  });
  S.hardwareMarks = [];
}

export function setHardwareVisible(v) {
  S.hardwareMarks.forEach((m) => {
    m.visible = v;
  });
}

export function addHardware(spec) {
  clearHardwareMarks();
  furnitureRoot.updateMatrixWorld(true);

  const mk = (geo, parent, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, hwMat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.renderOrder = 10;
    m.visible = S.detailModeActive;
    m.raycast = () => {};
    parent.add(m);
    S.hardwareMarks.push(m);
  };

  const boxes = S.animatedParts.map((p) => ({ p, b: new THREE.Box3().setFromObject(p.obj) }));
  const v3 = new THREE.Vector3();

  const sides = boxes.filter((o) => /^(Parede Lateral|Lateral Aéreo)/.test(o.p.name));
  const horiz = boxes.filter(
    (o) =>
      /^(Base Inferior|Tampo Superior|Travessa|Prateleira Maleiro|Base Balcão|Base Armário Aéreo|Tampo Armário Aéreo)/.test(o.p.name) ||
      (spec.category === 'estante' && /^Prateleira/.test(o.p.name))
  );

  horiz.forEach((hz) => {
    const yC = (hz.b.min.y + hz.b.max.y) / 2;
    const depth = hz.b.max.z - hz.b.min.z;
    const n = Math.max(2, Math.ceil((depth * 100) / 25));
    sides.forEach((sd) => {
      const cx = (sd.b.min.x + sd.b.max.x) / 2;
      if (yC < sd.b.min.y - 0.01 || yC > sd.b.max.y + 0.01 || hz.b.min.x > cx + 0.05 || hz.b.max.x < cx - 0.05) return;
      const outer = cx < 0 ? sd.b.min.x : sd.b.max.x;
      for (let i = 0; i < n; i++) {
        v3.set(outer, yC, hz.b.min.z + 0.05 + (depth - 0.1) * (i / (n - 1)));
        sd.p.obj.worldToLocal(v3);
        mk(hwGeo.screw, sd.p.obj, v3.x, v3.y, v3.z, 0, 0, Math.PI / 2);
      }
    });
  });

  S.animatedParts.forEach((p) => {
    const first = p.obj.isMesh ? p.obj : p.obj.children.find((c) => c.isMesh);
    const gp = first && first.geometry && first.geometry.parameters;

    if (/^Porta/.test(p.name) && !/Correr|Basculante/.test(p.name) && gp) {
      const sign = Math.sign(first.position.x) || 1;
      const H = gp.height;
      const hn = H * 100 <= 100 ? 2 : H * 100 <= 160 ? 3 : H * 100 <= 200 ? 4 : 5;
      for (let i = 0; i < hn; i++) {
        const y = hn === 1 ? 0 : -H / 2 + 0.1 + (i * (H - 0.2)) / (hn - 1);
        mk(hwGeo.cup, p.obj, sign * 0.0225, y, -0.011, Math.PI / 2);
        mk(hwGeo.plate, p.obj, -sign * 0.02, y, -0.018);
      }
    }

    if (/Basculante/.test(p.name) && gp) {
      [-1, 1].forEach((k) => mk(hwGeo.cup, p.obj, k * (gp.width / 2 - 0.05), -0.015, -0.011, Math.PI / 2));
    }

    if (/^Gaveta/.test(p.name) && p.dimsCm) {
      const sl = [60, 55, 50, 45, 40, 35, 30, 25].find((v) => v <= p.dimsCm.d - 3) || 25;
      const wdt = p.dimsCm.w / 100;
      const railGeo = new THREE.BoxGeometry(0.012, 0.022, sl / 100);
      [-1, 1].forEach((k) => {
        mk(railGeo, p.obj, k * (wdt / 2 - 0.004), -0.02, -sl / 200);
        [0.1, 0.5, 0.9].forEach((f) => mk(hwGeo.screw, p.obj, k * (wdt / 2 - 0.004), -0.02, -(sl / 100) * f, 0, 0, Math.PI / 2));
      });
    }

    if (spec.category === 'metalon' && /^(Tampo|Prateleira \d)/.test(p.name) && gp) {
      [-1, 1].forEach((ix) => [-1, 1].forEach((iz) => mk(hwGeo.screw, p.obj, ix * (gp.width / 2 - 0.05), gp.height / 2 + 0.002, iz * (gp.depth / 2 - 0.05))));
    }
  });

  if (spec.category === 'metalon') {
    const fr = S.animatedParts.find((p) => /Estrutura Metalon/.test(p.name));
    if (fr) {
      fr.obj.children.forEach((t) => {
        if (t.geometry && t.geometry.parameters && t.geometry.parameters.height <= 0.031) {
          mk(
            hwGeo.screw,
            fr.obj,
            t.position.x + (t.geometry.parameters.width / 2 - 0.004) * (t.position.x > 0 ? 1 : -1),
            t.position.y,
            t.position.z,
            Math.PI / 2
          );
        }
      });
    }
  }
}
