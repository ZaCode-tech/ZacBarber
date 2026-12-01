/* ==========================================================================
   VÉRTICE ALTA MARCENARIA — Scrollytelling 3D (Three.js + GSAP ScrollTrigger)
   4 Etapas:
   0%   -> Tora de madeira maciça girando
   30%  -> Corte milimétrico em lâminas e tábuas flutuantes
   65%  -> Peças curvando e se encaixando no ar com luz quente
   100% -> Móvel moderno completo montado em destaque
   ========================================================================== */

gsap.registerPlugin(ScrollTrigger);

// 1. Cabeçalho translúcido ao rolar
const siteHeader = document.getElementById('siteHeader');
window.addEventListener('scroll', () => {
  if (siteHeader) {
    siteHeader.classList.toggle('is-scrolled', window.scrollY > 40);
  }
}, { passive: true });

// 2. Gerador de Texturas Procedurais de Madeira Nobre e Casca
function createWoodGrainTexture(baseHex, streakHex, darkHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 1024, 1024);

  // Fibras longitudinais sutis
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const len = 80 + Math.random() * 260;
    const w = 0.6 + Math.random() * 2.2;
    ctx.fillStyle = Math.random() > 0.35 ? streakHex : darkHex;
    ctx.globalAlpha = 0.06 + Math.random() * 0.14;
    ctx.fillRect(x, y, w, len);
  }

  // Catedral orgânica dos veios
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = darkHex;
  for (let c = 0; c < 18; c++) {
    const cx = (c / 18) * 1024 + (Math.random() - 0.5) * 40;
    ctx.lineWidth = 1.4 + Math.random() * 1.8;
    ctx.beginPath();
    for (let y = 0; y <= 1024; y += 16) {
      const wave = Math.sin(y * 0.008 + c) * 18 + Math.sin(y * 0.022) * 6;
      if (y === 0) ctx.moveTo(cx + wave, y);
      else ctx.lineTo(cx + wave, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBarkTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#22160F';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const h = 24 + Math.random() * 90;
    const w = 2 + Math.random() * 6;
    ctx.fillStyle = Math.random() > 0.5 ? '#362318' : '#140C08';
    ctx.globalAlpha = 0.45;
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGrowthRingsTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#B8844C';
  ctx.fillRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;
  for (let r = 8; r < 252; r += 5.5) {
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.1) {
      const wobble = Math.sin(a * 4 + r * 0.05) * 2.5 + Math.cos(a * 7) * 1.5;
      const px = cx + Math.cos(a) * (r + wobble);
      const py = cy + Math.sin(a) * (r + wobble);
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = r % 11 < 5.5 ? '#5E391F' : '#8C5B34';
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.55;
    ctx.stroke();
  }

  // Anel externo da casca
  ctx.beginPath();
  ctx.arc(cx, cy, 246, 0, Math.PI * 2);
  ctx.strokeStyle = '#1E120B';
  ctx.lineWidth = 14;
  ctx.globalAlpha = 0.95;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 3. Configuração da Cena 3D (Three.js)
const stageEl = document.getElementById('webglStage');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.45, 3.6);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
stageEl.appendChild(renderer.domElement);

// Iluminação de Estúdio (Azul-marinho + Luz Quente Dourada)
const hemiLight = new THREE.HemisphereLight(0xDCE7F5, 0x1A130D, 0.85);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xFFF2DC, 2.1);
keyLight.position.set(3.5, 4.8, 3.8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 15;
keyLight.shadow.bias = -0.0004;
scene.add(keyLight);

const warmRimLight = new THREE.SpotLight(0xE2A83B, 0, 12, Math.PI * 0.35, 0.6, 1.2);
warmRimLight.position.set(-3.2, 2.4, -2.2);
scene.add(warmRimLight);

const cabinetInternalLight = new THREE.PointLight(0xFFB94E, 0, 3.5, 1.8);
cabinetInternalLight.position.set(0, 0.58, 0.1);
scene.add(cabinetInternalLight);

// Chão sutil para projeção de sombra na etapa final
const floorShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(12, 12),
  new THREE.ShadowMaterial({ opacity: 0.38 })
);
floorShadow.rotation.x = -Math.PI / 2;
floorShadow.position.y = 0;
floorShadow.receiveShadow = true;
scene.add(floorShadow);

// Materiais Nobres
const walnutTex = createWoodGrainTexture('#5C3922', '#8C5B38', '#29170D');
const freijoTex = createWoodGrainTexture('#B8824A', '#D7A46B', '#6E4523');
const barkTex = createBarkTexture();
const ringsTex = createGrowthRingsTexture();

const walnutMat = new THREE.MeshStandardMaterial({
  map: walnutTex,
  roughness: 0.42,
  metalness: 0.06
});

const freijoMat = new THREE.MeshStandardMaterial({
  map: freijoTex,
  roughness: 0.38,
  metalness: 0.05
});

const brassMat = new THREE.MeshStandardMaterial({
  color: 0xE2A83B,
  roughness: 0.28,
  metalness: 0.88
});

const ledMat = new THREE.MeshStandardMaterial({
  color: 0xFFE3A3,
  emissive: 0xE2A83B,
  emissiveIntensity: 0
});

// Grupo Principal Centralizado
const masterGroup = new THREE.Group();
scene.add(masterGroup);

// --- ELEMENTO A: TORA DE MADEIRA MACIÇA (ETAPA 1) ---
const logGroup = new THREE.Group();
logGroup.position.set(0, 0.55, 0);
masterGroup.add(logGroup);

const logGeo = new THREE.CylinderGeometry(0.46, 0.48, 2.05, 48, 1, false);
logGeo.rotateZ(Math.PI / 2);

const barkMat = new THREE.MeshStandardMaterial({
  map: barkTex,
  bumpMap: barkTex,
  bumpScale: 0.035,
  roughness: 0.9,
  transparent: true,
  opacity: 1
});

const endCapMat = new THREE.MeshStandardMaterial({
  map: ringsTex,
  roughness: 0.65,
  transparent: true,
  opacity: 1
});

const logMesh = new THREE.Mesh(logGeo, [barkMat, endCapMat, endCapMat]);
logMesh.castShadow = true;
logMesh.receiveShadow = true;
logGroup.add(logMesh);

// Guias douradas de corte laser (ETAPA 2)
const laserGroup = new THREE.Group();
laserGroup.position.copy(logGroup.position);
masterGroup.add(laserGroup);

const laserLines = [];
for (let i = -3; i <= 3; i++) {
  const pts = [new THREE.Vector3(-1.25, i * 0.11, 0.55), new THREE.Vector3(1.25, i * 0.11, 0.55)];
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({ color: 0xE2A83B, transparent: true, opacity: 0 });
  const line = new THREE.Line(geo, mat);
  laserGroup.add(line);
  laserLines.push(mat);
}

// --- ELEMENTO B: PEÇAS DO MÓVEL MODERNO (APARADOR CURVO AURUM) ---
const furnitureGroup = new THREE.Group();
masterGroup.add(furnitureGroup);

const animatedParts = [];

function registerPart(mesh, states) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  furnitureGroup.add(mesh);
  animatedParts.push({ mesh, ...states });
}

// Dimensões finais do Aparador (2.10m largura x 0.82m altura x 0.50m profundidade)
const W = 2.1;
const H = 0.44;
const D = 0.5;
const LEG_H = 0.36;
const BASE_Y = LEG_H + H * 0.5;

// 1. Tampo Superior e Base Inferior
const slabGeo = new THREE.BoxGeometry(W - 0.16, 0.028, D);
const topSlab = new THREE.Mesh(slabGeo, walnutMat);
registerPart(topSlab, {
  cutPos: new THREE.Vector3(0, 1.05, 0.15),
  cutRot: new THREE.Euler(0.08, 0.12, -0.04),
  curvePos: new THREE.Vector3(0, 1.18, 0),
  curveRot: new THREE.Euler(0, 0, 0),
  finalPos: new THREE.Vector3(0, LEG_H + H, 0),
  finalRot: new THREE.Euler(0, 0, 0)
});

const bottomSlab = new THREE.Mesh(slabGeo, walnutMat);
registerPart(bottomSlab, {
  cutPos: new THREE.Vector3(0, 0.22, -0.18),
  cutRot: new THREE.Euler(-0.08, -0.1, 0.03),
  curvePos: new THREE.Vector3(0, 0.24, 0),
  curveRot: new THREE.Euler(0, 0, 0),
  finalPos: new THREE.Vector3(0, LEG_H, 0),
  finalRot: new THREE.Euler(0, 0, 0)
});

// 2. Laterais Curvas Moldadas (ExtrudeGeometry com perfil em C)
function createCurvedSideMesh() {
  const shape = new THREE.Shape();
  const r = 0.22;
  const halfD = D * 0.5;
  shape.moveTo(0, -halfD);
  shape.lineTo(-0.08, -halfD);
  shape.absarc(-0.08, 0, halfD, -Math.PI / 2, Math.PI / 2, true);
  shape.lineTo(0, halfD);
  shape.lineTo(0, halfD - 0.028);
  shape.lineTo(-0.08, halfD - 0.028);
  shape.absarc(-0.08, 0, halfD - 0.028, Math.PI / 2, -Math.PI / 2, false);
  shape.lineTo(0, -halfD + 0.028);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: H + 0.028,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 3
  });
  geo.rotateX(-Math.PI / 2);
  return new THREE.Mesh(geo, walnutMat);
}

const leftCheek = createCurvedSideMesh();
registerPart(leftCheek, {
  cutPos: new THREE.Vector3(-1.35, 0.65, 0.28),
  cutRot: new THREE.Euler(0.25, -0.5, 0.35),
  curvePos: new THREE.Vector3(-1.38, LEG_H - 0.014, 0.22),
  curveRot: new THREE.Euler(0, 0.32, 0),
  finalPos: new THREE.Vector3(-(W * 0.5 - 0.08), LEG_H - 0.014, 0),
  finalRot: new THREE.Euler(0, 0, 0)
});

const rightCheek = createCurvedSideMesh();
rightCheek.scale.x = -1;
registerPart(rightCheek, {
  cutPos: new THREE.Vector3(1.35, 0.65, -0.28),
  cutRot: new THREE.Euler(-0.25, 0.5, -0.35),
  curvePos: new THREE.Vector3(1.38, LEG_H - 0.014, -0.22),
  curveRot: new THREE.Euler(0, -0.32, 0),
  finalPos: new THREE.Vector3(W * 0.5 - 0.08, LEG_H - 0.014, 0),
  finalRot: new THREE.Euler(0, 0, 0)
});

// 3. Painel Traseiro e Divisória Interna
const backPanel = new THREE.Mesh(new THREE.BoxGeometry(W - 0.18, H - 0.02, 0.018), walnutMat);
registerPart(backPanel, {
  cutPos: new THREE.Vector3(0, 0.64, -0.65),
  cutRot: new THREE.Euler(0.14, 0, 0),
  curvePos: new THREE.Vector3(0, BASE_Y, -0.52),
  curveRot: new THREE.Euler(0, 0, 0),
  finalPos: new THREE.Vector3(0, BASE_Y, -(D * 0.5 - 0.015)),
  finalRot: new THREE.Euler(0, 0, 0)
});

const centerDivider = new THREE.Mesh(new THREE.BoxGeometry(0.024, H - 0.02, D - 0.06), freijoMat);
registerPart(centerDivider, {
  cutPos: new THREE.Vector3(0, 0.64, 0.45),
  cutRot: new THREE.Euler(0, 0.4, 0.15),
  curvePos: new THREE.Vector3(0, BASE_Y + 0.18, 0),
  curveRot: new THREE.Euler(0, 0, 0),
  finalPos: new THREE.Vector3(0, BASE_Y, 0),
  finalRot: new THREE.Euler(0, 0, 0)
});

// Barra de LED quente interna
const ledBar = new THREE.Mesh(new THREE.BoxGeometry(W - 0.28, 0.01, 0.014), ledMat);
registerPart(ledBar, {
  cutPos: new THREE.Vector3(0, 0.92, 0.18),
  cutRot: new THREE.Euler(0, 0, 0),
  curvePos: new THREE.Vector3(0, LEG_H + H - 0.022, 0.18),
  curveRot: new THREE.Euler(0, 0, 0),
  finalPos: new THREE.Vector3(0, LEG_H + H - 0.022, 0.18),
  finalRot: new THREE.Euler(0, 0, 0)
});

// 4. 16 Ripas Verticais em Freijó (Portas Deslizantes)
const slatCount = 16;
const slatSpan = W - 0.28;
const slatGeo = new THREE.BoxGeometry(0.048, H - 0.032, 0.022);

for (let i = 0; i < slatCount; i++) {
  const t = (i / (slatCount - 1)) - 0.5;
  const finalX = t * slatSpan;
  const wave = Math.sin(i * 0.65);

  const slat = new THREE.Mesh(slatGeo, freijoMat);
  registerPart(slat, {
    cutPos: new THREE.Vector3(finalX * 1.35, 0.62 + wave * 0.26, 0.35 + (i % 2 === 0 ? 0.18 : -0.18)),
    cutRot: new THREE.Euler(wave * 0.3, (i % 2 === 0 ? 0.4 : -0.4), wave * 0.2),
    curvePos: new THREE.Vector3(finalX * 1.12, BASE_Y + Math.cos(i * 0.45) * 0.16, D * 0.5 + 0.16 + Math.abs(t) * 0.22),
    curveRot: new THREE.Euler(0, t * 0.45, 0),
    finalPos: new THREE.Vector3(finalX, BASE_Y, D * 0.5 - 0.016),
    finalRot: new THREE.Euler(0, 0, 0)
  });
}

// 5. 4 Pés Cônicos em Latão Escovado (#E2A83B)
const legGeo = new THREE.CylinderGeometry(0.018, 0.011, LEG_H, 20);
const legCoords = [
  [-0.78, -0.16, -0.06, 0.06],
  [0.78, -0.16, 0.06, 0.06],
  [-0.78, 0.16, -0.06, -0.06],
  [0.78, 0.16, 0.06, -0.06]
];

legCoords.forEach(([lx, lz, tiltZ, tiltX], idx) => {
  const leg = new THREE.Mesh(legGeo, brassMat);
  registerPart(leg, {
    cutPos: new THREE.Vector3(lx * 1.5, -0.25, lz * 2.2),
    cutRot: new THREE.Euler(0.6, idx * 0.5, 0.4),
    curvePos: new THREE.Vector3(lx * 1.15, LEG_H * 0.3, lz * 1.3),
    curveRot: new THREE.Euler(tiltX * 2, 0, tiltZ * 2),
    finalPos: new THREE.Vector3(lx, LEG_H * 0.5, lz),
    finalRot: new THREE.Euler(tiltX, 0, tiltZ)
  });
});

// Poeira dourada em suspensão no estúdio
const dustCount = 90;
const dustPositions = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i++) {
  dustPositions[i * 3] = (Math.random() - 0.5) * 5.2;
  dustPositions[i * 3 + 1] = Math.random() * 2.4;
  dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 4.2;
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
const dustMat = new THREE.PointsMaterial({ color: 0xE2A83B, size: 0.018, transparent: true, opacity: 0.45 });
const dustPoints = new THREE.Points(dustGeo, dustMat);
scene.add(dustPoints);

// 4. Sincronização Scrollytelling com GSAP ScrollTrigger
const storyCards = document.querySelectorAll('.story-card');
const progressSteps = document.querySelectorAll('.progress-steps li');
const progressFill = document.getElementById('progressFill');
const scrollCue = document.getElementById('scrollCue');

function smoothstep(min, max, val) {
  const x = Math.max(0, Math.min(1, (val - min) / (max - min)));
  return x * x * (3 - 2 * x);
}

function setActiveStoryStage(index) {
  storyCards.forEach((card, i) => {
    const active = i === index;
    card.classList.toggle('is-active', active);
    gsap.to(card, {
      autoAlpha: active ? 1 : 0,
      x: active ? 0 : (card.classList.contains('story-left') ? -28 : 28),
      duration: 0.55,
      ease: 'power3.out',
      overwrite: 'auto'
    });
  });

  progressSteps.forEach((step, i) => {
    step.classList.toggle('active', i === index);
  });
}

// Estado inicial (0%)
setActiveStoryStage(0);

const scrollState = { progress: 0 };

gsap.to(scrollState, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '#processo',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1.15,
    onUpdate: (self) => {
      const p = self.progress;

      if (progressFill) progressFill.style.height = `${Math.round(p * 100)}%`;
      if (scrollCue) scrollCue.style.opacity = p > 0.06 ? '0' : '1';

      // Seleção das 4 etapas sincronizadas
      if (p < 0.24) setActiveStoryStage(0);
      else if (p < 0.56) setActiveStoryStage(1);
      else if (p < 0.84) setActiveStoryStage(2);
      else setActiveStoryStage(3);
    }
  }
});

// 5. Loop de Renderização Contínuo (60fps)
const clock = new THREE.Clock();

function renderLoop() {
  requestAnimationFrame(renderLoop);
  const elapsed = clock.getElapsedTime();
  const p = scrollState.progress;

  // Transições entre as 4 etapas
  const logFade = 1 - smoothstep(0.18, 0.34, p);
  const cutFactor = smoothstep(0.20, 0.38, p);
  const curveFactor = smoothstep(0.45, 0.70, p);
  const assembleFactor = smoothstep(0.72, 0.96, p);

  // Etapa 1: Tora maciça girando no topo (0% -> 30%)
  logGroup.visible = logFade > 0.01;
  logGroup.rotation.x = elapsed * 0.45 + p * 6.0;
  logGroup.rotation.y = Math.sin(elapsed * 0.5) * 0.25 - p * 1.4;
  const logScale = 1 - smoothstep(0.22, 0.34, p) * 0.25;
  logGroup.scale.setScalar(logScale);
  barkMat.opacity = logFade;
  endCapMat.opacity = logFade;

  // Guias laser douradas durante o corte (20% -> 48%)
  const laserGlow = Math.sin(smoothstep(0.16, 0.48, p) * Math.PI) * 0.85;
  laserLines.forEach((mat) => {
    mat.opacity = laserGlow;
  });

  // Peças do móvel (aparecem a partir do corte em 20% e vão até 100%)
  const partsScale = smoothstep(0.18, 0.30, p);
  furnitureGroup.visible = partsScale > 0.01;

  animatedParts.forEach((part, idx) => {
    // Interpola Cut -> Curve -> Final
    const pos = part.cutPos.clone().lerp(part.curvePos, curveFactor).lerp(part.finalPos, assembleFactor);

    // Flutuação orgânica no espaço enquanto as peças não estão travadas
    const floatAmp = (1 - assembleFactor) * 0.025;
    pos.y += Math.sin(elapsed * 1.8 + idx * 0.7) * floatAmp;

    part.mesh.position.copy(pos);
    part.mesh.rotation.x = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(part.cutRot.x, part.curveRot.x, curveFactor),
      part.finalRot.x,
      assembleFactor
    );
    part.mesh.rotation.y = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(part.cutRot.y, part.curveRot.y, curveFactor),
      part.finalRot.y,
      assembleFactor
    );
    part.mesh.rotation.z = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(part.cutRot.z, part.curveRot.z, curveFactor),
      part.finalRot.z,
      assembleFactor
    );

    if (part.mesh === rightCheek) {
      part.mesh.scale.set(-partsScale, partsScale, partsScale);
    } else {
      part.mesh.scale.setScalar(partsScale);
    }
  });

  // Iluminação quente nas etapas 3 e 4 (65% -> 100%)
  warmRimLight.intensity = curveFactor * 3.8;
  cabinetInternalLight.intensity = assembleFactor * 2.2;
  ledMat.emissiveIntensity = assembleFactor * 2.4;

  // Movimento cinematográfico da câmera conforme o scroll
  const camX = Math.sin(p * Math.PI * 1.15) * 0.85;
  const camY = THREE.MathUtils.lerp(0.62, 0.88, p);
  const camZ = THREE.MathUtils.lerp(2.45, 3.35, smoothstep(0, 0.35, p)) - assembleFactor * 0.25;
  camera.position.set(camX, camY, camZ);
  camera.lookAt(0, 0.56, 0);

  // Rotação sutil de exibição no conjunto
  masterGroup.rotation.y = THREE.MathUtils.lerp(-0.22, 0.34, p) + Math.sin(elapsed * 0.35) * 0.04;
  dustPoints.rotation.y = elapsed * 0.03;

  renderer.render(scene, camera);
}
renderLoop();

// Responsividade WebGL
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// 6. Animações de Entrada na Seção Clara e Rodapé
gsap.utils.toArray('.reveal').forEach((el) => {
  gsap.from(el, {
    y: 32,
    opacity: 0,
    duration: 0.85,
    ease: 'power3.out',
    scrollTrigger: {
      trigger: el,
      start: 'top 86%',
      once: true
    }
  });
});

// 7. Integração dos Cartões de Produto com o Formulário de Orçamento
const projectInput = document.getElementById('projectInterest');
document.querySelectorAll('.select-project-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const card = btn.closest('.product-card');
    const productName = card ? card.dataset.product : 'Mobiliário Sob Medida';
    if (projectInput) {
      projectInput.value = productName;
    }
    const footerEl = document.getElementById('orcamento');
    if (footerEl) {
      footerEl.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => projectInput && projectInput.focus(), 650);
    }
  });
});

// 8. Envio do Formulário Minimalista
const quoteForm = document.getElementById('quoteForm');
const formStatus = document.getElementById('formStatus');

if (quoteForm) {
  quoteForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('clientName').value.trim();
    const contact = document.getElementById('clientContact').value.trim();
    const interest = document.getElementById('projectInterest').value.trim();

    if (!name || !contact) {
      formStatus.textContent = 'Por favor, informe seu nome e um canal de contato.';
      return;
    }

    formStatus.textContent = `Solicitação registrada para ${name}${interest ? ` (${interest})` : ''}. Nossa equipe técnica entrará em contato em breve.`;
    quoteForm.reset();
  });
}
