import * as THREE from 'three';
import { S } from '../core/core-state.js';
import { camera, container, controls, furnitureRoot, plinth, scene } from '../core/core-scene.js';
import { assemblyStatus, explodeRange, syncPartsTransformsImmediate } from './app-engine.js';

/* ==========================================================================
   APP-SCROLL-STORY.JS — Scrollytelling 3D (4 Atos), Editorial Fan & Parallax
   ========================================================================== */

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const stageWrapper = document.getElementById('stageAnchor');
const heroSection = document.getElementById('inicio');
const heroTitleEl = document.getElementById('heroTitle');
const heroLeadEl = document.getElementById('heroStoryLead');
const heroEyebrowEl = document.getElementById('heroEyebrow');
const storyProgressFill = document.getElementById('storyProgressFill');
const storyStageBadge = document.getElementById('storyStageBadge');
const heroScrollCue = document.getElementById('heroScrollCue');
const actPills = Array.from(document.querySelectorAll('.story-act-pill'));

const ACTS_COPY = [
  {
    act: 1,
    eyebrow: 'Ato 01 · Matéria-prima selecionada',
    title: 'Móveis sob medida, vistos antes de existir.',
    lead: 'Da tora maciça de madeira nobre ao corte de precisão de 22 mm: role para acompanhar a fabricação em tempo real.',
    badge: 'Ato 01 · Madeira Maciça Nobre'
  },
  {
    act: 2,
    eyebrow: 'Ato 02 · Corte a laser 22 mm',
    title: 'Corte limpo, veio alinhado e estrutura.',
    lead: 'Painéis de 22 mm são fatiados com precisão milimétrica enquanto perfis de metalon preto fosco emergem ao fundo.',
    badge: 'Ato 02 · Corte de Precisão 22 mm'
  },
  {
    act: 3,
    eyebrow: 'Ato 03 · Engenharia e ferragens',
    title: 'Cada dobradiça e cota no lugar exato.',
    lead: 'As chapas flutuam e se alinham no espaço 3D revelando pontos dourados de fixação, corrediças e esquadro.',
    badge: 'Ato 03 · Alinhamento & Ferragens'
  },
  {
    act: 4,
    eyebrow: 'Ato 04 · Estúdio 3D interativo',
    title: 'Seu móvel pronto. Agora personalize.',
    lead: 'Gire em 360°, abra portas e gavetas, pinte peça por peça ou ajuste cada centímetro sob medida.',
    badge: 'Ato 04 · Palco Interativo Liberado'
  }
];

let currentActIndex = -1;
let storyCompleted = false;
let lastProgress = 0;

// ---------- TEXTURAS PROCEDURAIS DE MADEIRA NOBRE ----------
function createWoodGrainTexture(isEndGrain = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#472b19';
  ctx.fillRect(0, 0, 512, 512);

  if (isEndGrain) {
    const cx = 256;
    const cy = 256;
    for (let r = 248; r > 6; r -= 5) {
      const wobble = Math.sin(r * 0.25) * 4;
      ctx.beginPath();
      ctx.ellipse(cx + wobble * 0.3, cy, r, r * 0.94, 0.2, 0, Math.PI * 2);
      ctx.fillStyle = r % 10 === 0 ? '#321c0f' : '#684026';
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(201, 162, 102, 0.14)';
    ctx.lineWidth = 1;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 14) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 245, cy + Math.sin(a) * 245);
      ctx.stroke();
    }
  } else {
    for (let x = 0; x < 512; x += 2) {
      const wave = Math.sin(x * 0.045) * 14 + Math.cos(x * 0.017) * 8;
      const shade = Math.floor(38 + Math.sin(x * 0.09 + wave * 0.1) * 22);
      ctx.fillStyle = `rgb(${shade + 42}, ${Math.floor(shade * 0.68) + 18}, ${Math.floor(shade * 0.42) + 8})`;
      ctx.fillRect(x, 0, 2, 512);
    }
    ctx.strokeStyle = 'rgba(24, 12, 6, 0.28)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 42; i++) {
      const baseX = (i / 42) * 512;
      ctx.beginPath();
      for (let y = 0; y <= 512; y += 16) {
        const dx = Math.sin(y * 0.02 + i) * 7;
        if (y === 0) ctx.moveTo(baseX + dx, y);
        else ctx.lineTo(baseX + dx, y);
      }
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- CONSTRUÇÃO DO RIG 3D DOS ATOS 1, 2 E 3 ----------
const storyRig = new THREE.Group();
storyRig.name = 'ZacScrollStoryRig';
scene.add(storyRig);

const barkTex = createWoodGrainTexture(false);
const endGrainTex = createWoodGrainTexture(true);

const barkMat = new THREE.MeshStandardMaterial({
  map: barkTex,
  bumpMap: barkTex,
  bumpScale: 0.018,
  roughness: 0.72,
  metalness: 0.05
});

const endGrainMat = new THREE.MeshStandardMaterial({
  map: endGrainTex,
  bumpMap: endGrainTex,
  bumpScale: 0.012,
  roughness: 0.62,
  metalness: 0.06
});

const slicedWoodMat = new THREE.MeshStandardMaterial({
  map: barkTex,
  bumpMap: barkTex,
  bumpScale: 0.008,
  roughness: 0.42,
  metalness: 0.08,
  emissive: new THREE.Color(0xc9a266),
  emissiveIntensity: 0
});

const metalonMat = new THREE.MeshStandardMaterial({
  color: 0x181817,
  roughness: 0.34,
  metalness: 0.86
});

// Ato 1: Tora maciça de madeira nobre
const timberGroup = new THREE.Group();
const logGeo = new THREE.CylinderGeometry(0.34, 0.36, 1.08, 36, 1, false);
const logMesh = new THREE.Mesh(logGeo, [barkMat, endGrainMat, endGrainMat]);
logMesh.position.y = 0.54;
logMesh.castShadow = true;
logMesh.receiveShadow = true;
timberGroup.add(logMesh);
storyRig.add(timberGroup);

// Ato 2: Feixe de laser/serra dourado + luz pontual + partículas de serragem
const laserGroup = new THREE.Group();
const laserBladeMat = new THREE.MeshBasicMaterial({
  color: 0xffdf9e,
  transparent: true,
  opacity: 0,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
const laserPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.014), laserBladeMat);
laserPlane.rotation.x = Math.PI / 2;
laserGroup.add(laserPlane);

const laserHaloMat = new THREE.MeshBasicMaterial({
  color: 0xc9a266,
  transparent: true,
  opacity: 0,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
const laserHalo = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.14), laserHaloMat);
laserGroup.add(laserHalo);

const laserLight = new THREE.PointLight(0xffcf7a, 0, 3.2);
laserGroup.add(laserLight);
laserGroup.visible = false;
storyRig.add(laserGroup);

// Partículas douradas de serragem no corte
const SPARK_COUNT = 90;
const sparkPositions = new Float32Array(SPARK_COUNT * 3);
const sparkSeeds = [];
for (let i = 0; i < SPARK_COUNT; i++) {
  sparkPositions[i * 3] = (Math.random() - 0.5) * 1.1;
  sparkPositions[i * 3 + 1] = Math.random() * 1.0;
  sparkPositions[i * 3 + 2] = (Math.random() - 0.5) * 0.7;
  sparkSeeds.push({
    x: (Math.random() - 0.5) * 1.25,
    y: Math.random() * 1.1,
    z: (Math.random() - 0.5) * 0.75,
    speed: 0.4 + Math.random() * 0.9
  });
}
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
const sparkMat = new THREE.PointsMaterial({
  color: 0xf4cf86,
  size: 0.022,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
storyRig.add(sparkPoints);

// Atos 2 -> 4: 6 Painéis fatiados de 22 mm + 4 barras de metalon preto fosco
const planksGroup = new THREE.Group();
const plankSpecs = [
  // [w, h, d, floatPos, floatRot, targetPos]
  { size: [1.2, 0.022, 0.56], float: [0, 1.18, 0.12], rot: [0.16, 0.22, -0.08], target: [0, 0.84, 0] },     // Tampo
  { size: [1.16, 0.022, 0.52], float: [0, 0.06, -0.1], rot: [-0.12, -0.18, 0.06], target: [0, 0.08, 0] },   // Base
  { size: [0.022, 0.76, 0.52], float: [-0.88, 0.62, 0.14], rot: [0.08, -0.35, 0.22], target: [-0.58, 0.46, 0] }, // Lateral Esq
  { size: [0.022, 0.76, 0.52], float: [0.88, 0.62, -0.14], rot: [-0.08, 0.35, -0.22], target: [0.58, 0.46, 0] }, // Lateral Dir
  { size: [1.14, 0.022, 0.46], float: [0.04, 0.58, -0.28], rot: [0.14, 0.12, 0.05], target: [0, 0.46, -0.02] }, // Prateleira
  { size: [0.57, 0.74, 0.022], float: [-0.34, 0.52, 0.54], rot: [-0.14, -0.28, -0.06], target: [-0.29, 0.46, 0.26] }, // Porta Esq
  { size: [0.57, 0.74, 0.022], float: [0.34, 0.52, 0.54], rot: [-0.14, 0.28, 0.06], target: [0.29, 0.46, 0.26] }    // Porta Dir
];

const plankMeshes = plankSpecs.map((spec) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...spec.size), slicedWoodMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = spec;
  planksGroup.add(mesh);
  return mesh;
});
planksGroup.visible = false;
storyRig.add(planksGroup);

// Barras de metalon preto fosco emergindo ao fundo
const metalonGroup = new THREE.Group();
const barSpecs = [
  { size: [0.024, 0.84, 0.024], start: [-0.61, -0.5, -0.9], float: [-0.72, 0.46, -0.45], target: [-0.59, 0.42, -0.25] },
  { size: [0.024, 0.84, 0.024], start: [0.61, -0.5, -0.9], float: [0.72, 0.46, -0.45], target: [0.59, 0.42, -0.25] },
  { size: [1.2, 0.024, 0.024], start: [0, -0.5, -0.9], float: [0, 0.96, -0.48], target: [0, 0.82, -0.25] },
  { size: [1.2, 0.024, 0.024], start: [0, -0.5, -0.9], float: [0, 0.05, -0.48], target: [0, 0.08, -0.25] }
];
const metalonMeshes = barSpecs.map((b) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...b.size), metalonMat);
  m.castShadow = true;
  m.userData = b;
  metalonGroup.add(m);
  return m;
});
metalonGroup.visible = false;
storyRig.add(metalonGroup);

// Ato 3: Linhas de cota técnicas e pontos dourados de dobradiças/parafusos
const techGuidesGroup = new THREE.Group();
const guideLineMat = new THREE.LineBasicMaterial({
  color: 0xc9a266,
  transparent: true,
  opacity: 0
});
const boxWire = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.26, 0.9, 0.62));
const wireSegments = new THREE.LineSegments(boxWire, guideLineMat);
wireSegments.position.set(0, 0.46, 0);
techGuidesGroup.add(wireSegments);

const jointDotMat = new THREE.MeshBasicMaterial({
  color: 0xffd98e,
  transparent: true,
  opacity: 0
});
const jointDotGeo = new THREE.SphereGeometry(0.018, 12, 12);
const jointCoords = [
  [-0.56, 0.72, 0.24], [-0.56, 0.2, 0.24],
  [0.56, 0.72, 0.24], [0.56, 0.2, 0.24],
  [-0.56, 0.46, 0], [0.56, 0.46, 0],
  [-0.56, 0.82, -0.22], [0.56, 0.82, -0.22]
];
jointCoords.forEach(([jx, jy, jz]) => {
  const dot = new THREE.Mesh(jointDotGeo, jointDotMat);
  dot.position.set(jx, jy, jz);
  techGuidesGroup.add(dot);
});
techGuidesGroup.visible = false;
storyRig.add(techGuidesGroup);

// ---------- ATUALIZAÇÃO DA UI DOS ATOS ----------
function updateActUI(actIdx) {
  if (actIdx === currentActIndex) return;
  currentActIndex = actIdx;
  const info = ACTS_COPY[actIdx] || ACTS_COPY[0];

  if (heroEyebrowEl) {
    heroEyebrowEl.innerHTML = `<i aria-hidden="true"></i>${info.eyebrow}`;
  }
  if (heroTitleEl && heroTitleEl.textContent !== info.title) {
    heroTitleEl.textContent = info.title;
  }
  if (heroLeadEl && heroLeadEl.textContent !== info.lead) {
    heroLeadEl.textContent = info.lead;
  }
  if (storyStageBadge) {
    storyStageBadge.textContent = info.badge;
  }

  actPills.forEach((pill, i) => {
    pill.classList.toggle('is-active', i === actIdx);
    pill.classList.toggle('is-done', i < actIdx);
  });
}

// ---------- ENQUADRAMENTO RESPONSIVO DA CÂMERA (MOBILE RETRATO vs DESKTOP) ----------
function getPortraitDistanceFactor() {
  const w = (container && container.clientWidth) || window.innerWidth || 1200;
  const h = (container && container.clientHeight) || window.innerHeight || 700;
  const aspect = w / Math.max(h, 1);
  if (aspect >= 1.05) return 1.0;
  return THREE.MathUtils.clamp(1.06 / Math.max(aspect, 0.56), 1.08, 1.62);
}

// ---------- MOTOR PRINCIPAL DE INTERPOLAÇÃO DOS 4 ATOS (0 -> 1) ----------
function applyScrollStoryProgress(p) {
  lastProgress = p;
  if (storyProgressFill) {
    storyProgressFill.style.width = `${Math.round(p * 100)}%`;
  }
  if (heroScrollCue) {
    heroScrollCue.style.opacity = p > 0.78 ? '0' : '1';
  }

  // Determina ato atual
  if (p < 0.25) updateActUI(0);
  else if (p < 0.55) updateActUI(1);
  else if (p < 0.80) updateActUI(2);
  else updateActUI(3);

  const distFactor = getPortraitDistanceFactor();

  // Quando o usuário já completou ou interagiu manualmente, libera o palco 100%
  if (storyCompleted || p >= 0.96) {
    storyRig.visible = false;
    furnitureRoot.visible = true;
    plinth.visible = true;
    if (stageWrapper) stageWrapper.classList.remove('is-story-active');

    if (!storyCompleted && p >= 0.96) {
      storyCompleted = true;
      S.isAutoBuilding = false;
      S.targetAssembly = 1;
      S.assemblyProgress = 1;
      if (explodeRange) explodeRange.value = 0;
      if (assemblyStatus) assemblyStatus.textContent = 'Montado';
      syncPartsTransformsImmediate();
      if (controls) {
        controls.target.set(0, 0.46, 0);
        camera.position.set(2.35 * distFactor, 1.55 * distFactor, 2.85 * distFactor);
        controls.update();
      }
    }
    return;
  }

  // Enquanto estamos nos Atos 1..4 (< 96%), o palco exibe a transformação
  if (stageWrapper) stageWrapper.classList.add('is-story-active');
  plinth.visible = p > 0.82;

  // ATO 1 (0% -> 25%): Tora de madeira nobre girando
  if (p < 0.25) {
    const t1 = p / 0.25;
    storyRig.visible = true;
    furnitureRoot.visible = false;

    timberGroup.visible = true;
    timberGroup.scale.set(1, 1, 1);
    timberGroup.rotation.y = t1 * Math.PI * 1.4;

    laserGroup.visible = false;
    laserLight.intensity = 0;
    sparkMat.opacity = 0;
    planksGroup.visible = false;
    metalonGroup.visible = false;
    techGuidesGroup.visible = false;

    if (controls) {
      controls.target.set(0, 0.52, 0);
      camera.position.set(1.75 * distFactor, 1.18 * distFactor, 2.15 * distFactor);
    }
    return;
  }

  // ATO 2 (25% -> 55%): Feixe laser dourado fatia a madeira + serragem + metalon emerge
  if (p < 0.55) {
    const t2 = (p - 0.25) / 0.30;
    storyRig.visible = true;
    furnitureRoot.visible = false;

    // Tora encolhe/se transforma nas chapas cortadas
    timberGroup.visible = t2 < 0.72;
    const logScale = THREE.MathUtils.clamp(1 - t2 * 1.35, 0.01, 1);
    timberGroup.scale.set(logScale, 1, logScale);
    timberGroup.rotation.y = Math.PI * 1.4 + t2 * 0.8;

    // Feixe de corte a laser varre de cima para baixo
    laserGroup.visible = true;
    const laserY = THREE.MathUtils.lerp(1.06, 0.06, t2);
    laserGroup.position.set(0, laserY, 0);
    laserGroup.rotation.y = Math.sin(t2 * Math.PI * 3) * 0.35;
    const pulse = Math.sin(t2 * Math.PI);
    laserBladeMat.opacity = pulse * 0.95;
    laserHaloMat.opacity = pulse * 0.42;
    laserLight.intensity = pulse * 3.4;

    // Partículas de serragem dourada
    sparkMat.opacity = pulse * 0.85;
    const posAttr = sparkGeo.getAttribute('position');
    for (let i = 0; i < SPARK_COUNT; i++) {
      const s = sparkSeeds[i];
      posAttr.setXYZ(
        i,
        s.x * (0.4 + t2 * 0.9),
        laserY + ((s.y * t2 * 0.6) % 0.45),
        s.z * (0.4 + t2 * 0.9)
      );
    }
    posAttr.needsUpdate = true;

    // Chapas fatiadas de 22mm emergem da madeira
    planksGroup.visible = true;
    slicedWoodMat.emissiveIntensity = pulse * 0.22;
    plankMeshes.forEach((mesh, idx) => {
      const spread = THREE.MathUtils.smoothstep(t2, 0.2, 1.0);
      const stackY = 0.18 + idx * 0.11;
      mesh.position.set(
        THREE.MathUtils.lerp(0, mesh.userData.float[0] * 0.55, spread),
        THREE.MathUtils.lerp(stackY, mesh.userData.float[1], spread),
        THREE.MathUtils.lerp(0, mesh.userData.float[2] * 0.55, spread)
      );
      mesh.rotation.set(
        mesh.userData.rot[0] * spread * 0.6,
        mesh.userData.rot[1] * spread * 0.6,
        mesh.userData.rot[2] * spread * 0.6
      );
      const s = THREE.MathUtils.clamp(t2 * 1.4, 0.1, 1);
      mesh.scale.setScalar(s);
    });

    // Barras de metalon preto fosco sobem ao fundo
    metalonGroup.visible = true;
    const mProg = THREE.MathUtils.smoothstep(t2, 0.25, 1.0);
    metalonMeshes.forEach((bar) => {
      bar.position.set(
        THREE.MathUtils.lerp(bar.userData.start[0], bar.userData.float[0], mProg),
        THREE.MathUtils.lerp(bar.userData.start[1], bar.userData.float[1], mProg),
        THREE.MathUtils.lerp(bar.userData.start[2], bar.userData.float[2], mProg)
      );
    });

    techGuidesGroup.visible = false;

    if (controls) {
      controls.target.set(0, 0.54, 0);
      camera.position.set(2.05 * distFactor, 1.32 * distFactor, 2.45 * distFactor);
    }
    return;
  }

  // ATO 3 (55% -> 80%): Flutuação orgânica, alinhamento 3D e pontos dourados de ferragens
  if (p < 0.80) {
    const t3 = (p - 0.55) / 0.25;
    storyRig.visible = true;
    furnitureRoot.visible = false;
    timberGroup.visible = false;
    laserGroup.visible = false;
    laserLight.intensity = 0;
    sparkMat.opacity = Math.max(0, (1 - t3) * 0.35);
    slicedWoodMat.emissiveIntensity = 0.04;

    planksGroup.visible = true;
    const sway = Math.sin(t3 * Math.PI);
    plankMeshes.forEach((mesh, idx) => {
      const waveY = Math.sin(t3 * Math.PI * 2 + idx * 0.9) * 0.045 * sway;
      mesh.scale.setScalar(1);
      mesh.position.set(
        THREE.MathUtils.lerp(mesh.userData.float[0] * 0.55, mesh.userData.float[0], sway),
        mesh.userData.float[1] + waveY,
        THREE.MathUtils.lerp(mesh.userData.float[2] * 0.55, mesh.userData.float[2], sway)
      );
      mesh.rotation.set(
        mesh.userData.rot[0] * (1 - t3 * 0.55),
        mesh.userData.rot[1] * (1 - t3 * 0.55),
        mesh.userData.rot[2] * (1 - t3 * 0.55)
      );
    });

    metalonGroup.visible = true;
    metalonMeshes.forEach((bar) => {
      bar.position.set(...bar.userData.float);
    });

    // Linhas de cota e pontos dourados de dobradiças/parafusos
    techGuidesGroup.visible = true;
    const guideAlpha = Math.sin(t3 * Math.PI) * 0.88;
    guideLineMat.opacity = guideAlpha;
    jointDotMat.opacity = guideAlpha;

    if (controls) {
      controls.target.set(0, 0.5, 0);
      camera.position.set(2.35 * distFactor, 1.48 * distFactor, 2.75 * distFactor);
    }
    return;
  }

  // ATO 4 (80% -> 96%): Encaixe magnético no móvel real e revelação do palco interativo
  const t4 = (p - 0.80) / 0.16;
  const easeSnap = 1 - Math.pow(1 - THREE.MathUtils.clamp(t4, 0, 1), 3);

  timberGroup.visible = false;
  laserGroup.visible = false;
  laserLight.intensity = 0;
  sparkMat.opacity = 0;
  techGuidesGroup.visible = false;

  if (easeSnap < 0.72) {
    storyRig.visible = true;
    furnitureRoot.visible = false;
    planksGroup.visible = true;
    metalonGroup.visible = true;

    plankMeshes.forEach((mesh) => {
      mesh.scale.setScalar(1);
      mesh.position.set(
        THREE.MathUtils.lerp(mesh.userData.float[0], mesh.userData.target[0], easeSnap),
        THREE.MathUtils.lerp(mesh.userData.float[1], mesh.userData.target[1], easeSnap),
        THREE.MathUtils.lerp(mesh.userData.float[2], mesh.userData.target[2], easeSnap)
      );
      mesh.rotation.set(
        mesh.userData.rot[0] * (1 - easeSnap),
        mesh.userData.rot[1] * (1 - easeSnap),
        mesh.userData.rot[2] * (1 - easeSnap)
      );
    });

    metalonMeshes.forEach((bar) => {
      bar.position.set(
        THREE.MathUtils.lerp(bar.userData.float[0], bar.userData.target[0], easeSnap),
        THREE.MathUtils.lerp(bar.userData.float[1], bar.userData.target[1], easeSnap),
        THREE.MathUtils.lerp(bar.userData.float[2], bar.userData.target[2], easeSnap)
      );
    });
  } else {
    // Cruza suavemente para o móvel real do configurador (furnitureRoot)
    storyRig.visible = false;
    furnitureRoot.visible = true;
    S.isAutoBuilding = false;
    S.targetAssembly = 1;
    S.assemblyProgress = THREE.MathUtils.lerp(0.86, 1.0, (easeSnap - 0.72) / 0.28);
    syncPartsTransformsImmediate();
  }

  if (controls) {
    controls.target.set(0, 0.46, 0);
    camera.position.set(2.35 * distFactor, 1.55 * distFactor, 2.85 * distFactor);
  }
}

// Função global para liberar imediatamente o móvel 3D caso o usuário clique em "Criar em 3D" ou no catálogo
window.zfCompleteHeroStory = function completeHeroStory() {
  if (storyCompleted) return;
  storyCompleted = true;
  applyScrollStoryProgress(1);
};

// Libera automaticamente se o usuário interagir com qualquer botão do palco ou configurador
document.addEventListener('click', (e) => {
  if (storyCompleted) return;
  const interactiveTrigger = e.target.closest(
    '#generateFurnitureBtn, #surpriseFurnitureBtn, .idea-chip, .work-card, #catalogGrid, #replayBtn, #doorsBtn, #animateBuildBtn, .mode-tab, .swatch-btn, .step-chip'
  );
  if (interactiveTrigger) {
    window.zfCompleteHeroStory();
  }
});

// Clique nas pílulas de Ato (01..04) rola suavemente até o ponto correspondente da Hero
actPills.forEach((pill, idx) => {
  pill.style.cursor = 'pointer';
  pill.addEventListener('click', () => {
    if (!heroSection || prefersReducedMotion) return;
    const targets = [0.05, 0.38, 0.66, 0.98];
    const maxScroll = Math.max(1, heroSection.offsetHeight - window.innerHeight);
    const destY = heroSection.offsetTop + maxScroll * targets[idx];
    window.scrollTo({ top: destY, behavior: 'smooth' });
  });
});

// ---------- INICIALIZAÇÃO DO GSAP + SCROLLTRIGGER ----------
function initScrollExperiences() {
  if (prefersReducedMotion) {
    window.zfCompleteHeroStory();
    return;
  }

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;

  if (!gsap || !ScrollTrigger) {
    // Fallback nativo de scroll caso o CDN do GSAP esteja offline
    const onScrollFallback = () => {
      if (!heroSection) return;
      const rect = heroSection.getBoundingClientRect();
      const total = Math.max(1, heroSection.offsetHeight - window.innerHeight);
      const p = THREE.MathUtils.clamp(-rect.top / total, 0, 1);
      applyScrollStoryProgress(p);
    };
    window.addEventListener('scroll', onScrollFallback, { passive: true });
    onScrollFallback();
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  // 1. Hero Scrollytelling Pinado (0% -> 100% ao longo de 380vh)
  if (heroSection) {
    ScrollTrigger.create({
      trigger: heroSection,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.45,
      onUpdate: (self) => {
        applyScrollStoryProgress(self.progress);
      }
    });
    applyScrollStoryProgress(0);
  }

  // 2. Leque de Chapas e Lâminas na seção #engenharia
  const veneerStage = document.getElementById('veneerFanStage');
  const veneerSheets = Array.from(document.querySelectorAll('#veneerFanStack .veneer-sheet'));
  if (veneerStage && veneerSheets.length > 0) {
    const count = veneerSheets.length;
    const mid = (count - 1) / 2;

    // Estado inicial empilhado
    veneerSheets.forEach((sheet, i) => {
      gsap.set(sheet, {
        rotation: (i - mid) * 1.4,
        x: (i - mid) * 3,
        y: (i - mid) * -2,
        zIndex: i + 1
      });
    });

    gsap.to(veneerSheets, {
      rotation: (i) => (i - mid) * 8.5,
      x: (i) => (i - mid) * (window.innerWidth < 640 ? 22 : 46),
      y: (i) => Math.abs(i - mid) * 9 - 14,
      ease: 'none',
      scrollTrigger: {
        trigger: veneerStage,
        start: 'top 82%',
        end: 'bottom 25%',
        scrub: 0.6
      }
    });
  }

  // 3. Faixa Macro de Madeira Full-Bleed com Parallax
  const macroBand = document.getElementById('macroWoodBand');
  const macroBg = document.getElementById('macroWoodBg');
  if (macroBand && macroBg) {
    gsap.fromTo(
      macroBg,
      { yPercent: -14, scale: 1.08 },
      {
        yPercent: 14,
        scale: 1.0,
        ease: 'none',
        scrollTrigger: {
          trigger: macroBand,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true
        }
      }
    );

    gsap.from('.macro-wood-inner > *', {
      y: 26,
      opacity: 0,
      duration: 0.85,
      stagger: 0.12,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: macroBand,
        start: 'top 76%',
        once: true
      }
    });
  }

  // 4. Revelação progressiva (staggered fade-up) nos grids e cards
  const revealSelectors = '.grid-3 .card, .grid-3 .step, .work-card, .strip .mini';
  gsap.set(revealSelectors, { y: 26, opacity: 0 });
  ScrollTrigger.batch(revealSelectors, {
    start: 'top 88%',
    once: true,
    onEnter: (batch) => {
      gsap.to(batch, {
        y: 0,
        opacity: 1,
        duration: 0.72,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity'
      });
    }
  });

  // Observa cards dinâmicos do catálogo (#catalogGrid)
  const catalogGrid = document.getElementById('catalogGrid');
  if (catalogGrid) {
    const animateCatalogCards = () => {
      const freshCards = Array.from(catalogGrid.querySelectorAll('.cat-card:not([data-animated])'));
      if (!freshCards.length) return;
      freshCards.forEach((c) => { c.dataset.animated = '1'; });
      gsap.fromTo(
        freshCards,
        { y: 24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.65,
          stagger: 0.05,
          ease: 'power3.out',
          clearProps: 'transform,opacity'
        }
      );
    };
    animateCatalogCards();
    new MutationObserver(animateCatalogCards).observe(catalogGrid, { childList: true });
  }
}

window.addEventListener('resize', () => {
  if (!storyCompleted) {
    applyScrollStoryProgress(lastProgress);
  }
}, { passive: true });

if (document.readyState === 'complete') {
  initScrollExperiences();
} else {
  window.addEventListener('load', initScrollExperiences, { once: true });
}
