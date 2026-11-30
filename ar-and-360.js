import * as THREE from 'three';

// Realidade Aumentada (WebXR com detecção de chão/paredes, âncora fixa e escala 1:1) + Exportação 360°
export function initARAnd360(ctx = {}) {
  const resolve = (v) => (typeof v === 'function' ? v() : v);
  const getScene = () => resolve(ctx && ctx.scene);
  const getCamera = () => resolve(ctx && ctx.camera);
  const getRenderer = () => resolve(ctx && ctx.renderer);
  const getControls = () => resolve(ctx && ctx.controls);
  const getFurnitureRoot = () => resolve(ctx && ctx.furnitureRoot);
  const getPlinth = () => resolve(ctx && ctx.plinth);
  const getSpec = () => (ctx && typeof ctx.getCurrentSpec === 'function' ? ctx.getCurrentSpec() : {}) || {};

  const slug = (s) =>
    String(s || 'movel')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  // Garante que o móvel tenha exatamente 1:1 em metros e base apoiada em y = 0
  function normalizeRealWorldScale(furnitureRoot) {
    if (!furnitureRoot) return { w: 1.2, h: 0.85, d: 0.56 };
    furnitureRoot.visible = true;
    furnitureRoot.scale.set(1, 1, 1);
    furnitureRoot.updateMatrixWorld(true);

    const sp = getSpec();
    const w = (Number(sp.wCm) || 120) / 100;
    const h = (Number(sp.hCm) || 85) / 100;
    const d = (Number(sp.dCm) || 56) / 100;
    return { w, h, d };
  }

  // ---------- 360°: gira o móvel, tira 36 fotos e baixa uma página interativa ----------
  function open360Studio() {
    const scene = getScene();
    const camera = getCamera();
    const renderer = getRenderer();
    const furnitureRoot = getFurnitureRoot();

    if (!scene || !camera || !renderer || !furnitureRoot) {
      console.warn('[ZacFurniture] Cena 3D ainda não está pronta para exportar em 360°.');
      return;
    }

    if (ctx && typeof ctx.onBeforeCapture === 'function') ctx.onBeforeCapture();

    const N = 36;
    const frames = [];
    const rot0 = furnitureRoot.rotation.y;
    const src = renderer.domElement;
    const srcW = src.clientWidth || src.width || 720;
    const srcH = src.clientHeight || src.height || 540;
    const w = 720;
    const h = Math.max(240, Math.round((w * srcH) / Math.max(1, srcW)));

    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const g = tmp.getContext('2d');

    try {
      for (let i = 0; i < N; i++) {
        furnitureRoot.rotation.y = rot0 + (i * Math.PI * 2) / N;
        renderer.render(scene, camera);
        g.fillStyle = '#171716';
        g.fillRect(0, 0, w, h);
        g.drawImage(src, 0, 0, w, h);
        frames.push(tmp.toDataURL('image/jpeg', 0.82));
      }
    } finally {
      furnitureRoot.rotation.y = rot0;
      renderer.render(scene, camera);
      if (ctx && typeof ctx.onAfterCapture === 'function') ctx.onAfterCapture();
    }

    const title = getSpec().displayTitle || 'Móvel ZacFurniture';
    const page = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} em 360°</title>
<style>html,body{margin:0;height:100%;background:#171716;color:#f3eee5;font-family:system-ui,sans-serif}main{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;touch-action:none}img{max-width:100%;max-height:78vh;user-select:none;-webkit-user-drag:none;cursor:grab}p{margin:0;color:#a39d91;font-size:.9rem}h1{margin:0;font-size:1.1rem}</style></head>
<body><main><h1>${title}</h1><img id="v" alt="${title} em 360 graus"><p>Arraste para girar. Feito no ZacFurniture.</p></main>
<script>const F=${JSON.stringify(frames)};let i=0,x=null,auto=true;const v=document.getElementById('v');const show=()=>{v.src=F[((i%F.length)+F.length)%F.length]};show();
const t=setInterval(()=>{if(auto){i++;show()}},120);
v.addEventListener('pointerdown',e=>{x=e.clientX;auto=false;v.setPointerCapture(e.pointerId)});
v.addEventListener('pointermove',e=>{if(x===null)return;const d=e.clientX-x;if(Math.abs(d)>8){i+=d>0?-1:1;x=e.clientX;show()}});
v.addEventListener('pointerup',()=>{x=null});<\/script></body></html>`;

    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([page], { type: 'text/html' }));
    a.download = `ZacFurniture-360-Interativo-${slug(title)}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // Cria o anel guia + marcação das medidas reais no chão/parede
  function createFloorReticle(dims) {
    const group = new THREE.Group();

    const ringGeo = new THREE.RingGeometry(0.14, 0.175, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xc9a266,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    group.add(ring);

    const dotGeo = new THREE.CircleGeometry(0.035, 24);
    dotGeo.rotateX(-Math.PI / 2);
    const dot = new THREE.Mesh(dotGeo, ringMat);
    group.add(dot);

    // Retângulo tracejado com a largura e profundidade reais do móvel no chão
    const hw = dims.w / 2;
    const hd = dims.d / 2;
    const pts = [
      new THREE.Vector3(-hw, 0.003, -hd),
      new THREE.Vector3(hw, 0.003, -hd),
      new THREE.Vector3(hw, 0.003, hd),
      new THREE.Vector3(-hw, 0.003, hd),
      new THREE.Vector3(-hw, 0.003, -hd)
    ];
    const footGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const footMat = new THREE.LineBasicMaterial({ color: 0xc9a266, transparent: true, opacity: 0.85 });
    const footprint = new THREE.Line(footGeo, footMat);
    group.add(footprint);

    group.visible = false;
    group.matrixAutoUpdate = false;
    return group;
  }

  // Cria a interface sobreposta (HUD) do modo AR com botão Fixar, Setas de Girar e Abrir Portas
  function createAROverlay(dims, handlers) {
    const sp = getSpec();
    const wCm = Math.round(dims.w * 100);
    const hCm = Math.round(dims.h * 100);
    const dCm = Math.round(dims.d * 100);

    const overlay = document.createElement('div');
    overlay.id = 'zfArOverlay';
    Object.assign(overlay.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '100000',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '16px 14px 22px',
      pointerEvents: 'none',
      fontFamily: 'Inter, system-ui, sans-serif',
      userSelect: 'none',
      WebkitUserSelect: 'none'
    });

    // Topo: medidas reais 1:1 + botão sair
    const topBar = document.createElement('div');
    Object.assign(topBar.style, {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '8px'
    });

    const specPill = document.createElement('div');
    specPill.innerHTML = `<strong style="color:#c9a266;display:block;font-size:12px">${sp.displayTitle || 'Móvel Sob Medida'} · Escala 1:1</strong><span style="color:#f3eee5;font-size:12px">${wCm} × ${hCm} × ${dCm} cm</span>`;
    Object.assign(specPill.style, {
      padding: '8px 14px',
      borderRadius: '14px',
      background: 'rgba(14, 14, 13, 0.82)',
      border: '1px solid rgba(201, 162, 102, 0.4)',
      backdropFilter: 'blur(10px)'
    });

    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.textContent = 'Sair do AR';
    Object.assign(exitBtn.style, {
      pointerEvents: 'auto',
      padding: '10px 16px',
      border: '1px solid rgba(255,255,255,0.2)',
      borderRadius: '999px',
      background: 'rgba(14, 14, 13, 0.85)',
      color: '#f3eee5',
      font: '600 13px Inter, system-ui, sans-serif',
      cursor: 'pointer',
      backdropFilter: 'blur(10px)'
    });
    exitBtn.addEventListener('click', handlers.onExit);

    topBar.appendChild(specPill);
    topBar.appendChild(exitBtn);

    // Centro/Base: aviso de reconhecimento de superfície + controles
    const bottomWrap = document.createElement('div');
    Object.assign(bottomWrap.style, {
      display: 'grid',
      gap: '10px',
      justifyItems: 'center'
    });

    const statusBadge = document.createElement('div');
    statusBadge.textContent = 'Aponte a câmera para o chão ou parede...';
    Object.assign(statusBadge.style, {
      padding: '8px 14px',
      borderRadius: '999px',
      background: 'rgba(14, 14, 13, 0.84)',
      border: '1px solid rgba(255, 255, 255, 0.14)',
      color: '#f3eee5',
      fontSize: '12.5px',
      textAlign: 'center',
      backdropFilter: 'blur(10px)'
    });

    const controlsRow = document.createElement('div');
    Object.assign(controlsRow.style, {
      pointerEvents: 'auto',
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '8px',
      padding: '8px 10px',
      borderRadius: '999px',
      background: 'rgba(14, 14, 13, 0.86)',
      border: '1px solid rgba(255, 255, 255, 0.14)',
      backdropFilter: 'blur(12px)'
    });

    const makeActionBtn = (html, ariaLabel) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = html;
      b.setAttribute('aria-label', ariaLabel);
      Object.assign(b.style, {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6px',
        padding: '10px 14px',
        border: '1px solid rgba(255,255,255,0.16)',
        borderRadius: '999px',
        background: '#1f1e1c',
        color: '#f3eee5',
        font: '600 13px Inter, system-ui, sans-serif',
        cursor: 'pointer'
      });
      return b;
    };

    // Setas de girar (esquerda e direita)
    const rotLeftBtn = makeActionBtn('↺', 'Girar móvel para a esquerda');
    const rotRightBtn = makeActionBtn('↻', 'Girar móvel para a direita');
    rotLeftBtn.style.fontSize = '18px';
    rotRightBtn.style.fontSize = '18px';
    rotLeftBtn.style.minWidth = '44px';
    rotRightBtn.style.minWidth = '44px';

    let holdTimer = 0;
    const bindRotateButton = (btn, dir) => {
      const stopHold = () => {
        clearInterval(holdTimer);
        holdTimer = 0;
      };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        handlers.onRotateStep(dir * THREE.MathUtils.degToRad(15));
        stopHold();
        holdTimer = setInterval(() => {
          handlers.onRotateStep(dir * THREE.MathUtils.degToRad(3.5));
        }, 32);
      });
      btn.addEventListener('pointerup', stopHold);
      btn.addEventListener('pointercancel', stopHold);
      btn.addEventListener('pointerleave', stopHold);
    };
    bindRotateButton(rotLeftBtn, -1);
    bindRotateButton(rotRightBtn, 1);

    // Botão Fixar / Reposicionar móvel
    const lockBtn = makeActionBtn('Fixar móvel', 'Fixar móvel no local');
    Object.assign(lockBtn.style, {
      background: '#c9a266',
      borderColor: '#c9a266',
      color: '#17130d',
      padding: '10px 18px'
    });
    lockBtn.addEventListener('click', () => {
      handlers.onToggleLock();
    });

    // Botão Abrir portas / LED
    const doorsBtn = makeActionBtn('Abrir portas', 'Abrir portas ou acender LED');
    doorsBtn.addEventListener('click', () => {
      handlers.onToggleDoors();
    });

    controlsRow.appendChild(rotLeftBtn);
    controlsRow.appendChild(lockBtn);
    controlsRow.appendChild(rotRightBtn);
    controlsRow.appendChild(doorsBtn);

    bottomWrap.appendChild(statusBadge);
    bottomWrap.appendChild(controlsRow);

    overlay.appendChild(topBar);
    overlay.appendChild(bottomWrap);
    document.body.appendChild(overlay);

    return {
      overlay,
      statusBadge,
      lockBtn,
      doorsBtn,
      setLockedUI(locked) {
        if (locked) {
          lockBtn.textContent = 'Móvel fixado · Mover';
          lockBtn.style.background = '#9fc08a';
          lockBtn.style.borderColor = '#9fc08a';
          lockBtn.style.color = '#12180e';
          statusBadge.textContent = 'Fixado no local! Chegue perto ou entre para ver por dentro.';
        } else {
          lockBtn.textContent = 'Fixar móvel';
          lockBtn.style.background = '#c9a266';
          lockBtn.style.borderColor = '#c9a266';
          lockBtn.style.color = '#17130d';
          statusBadge.textContent = 'Mova o celular para posicionar no chão ou parede e toque em Fixar.';
        }
      }
    };
  }

  // ---------- MODO AR REAL (WebXR immersive-ar com hit-test + âncora espacial) ----------
  async function openWebXRMode(scene, camera, renderer, controls, furnitureRoot, plinth, dims) {
    const prevXrEnabled = renderer.xr.enabled;
    const prevCamPos = camera.position.clone();
    const prevCamNear = camera.near;
    const prevTarget = controls && controls.target ? controls.target.clone() : null;
    const prevControlsEnabled = controls ? controls.enabled : true;
    const prevSceneBg = scene.background;
    const prevRootPos = furnitureRoot.position.clone();
    const prevRootRot = furnitureRoot.rotation.clone();
    const prevRootScale = furnitureRoot.scale.clone();
    const plinthWas = plinth ? plinth.visible : true;

    let isLocked = false;
    let userYaw = 0;
    let hasSurface = false;
    let lastFloorY = 0;
    let lastHitResult = null;
    let activeAnchor = null;
    let hitTestSource = null;
    let hitTestSourceRequested = false;

    const lockedPos = new THREE.Vector3(0, 0, -1.6);
    const hitMatrix = new THREE.Matrix4();
    const hitPos = new THREE.Vector3();
    const hitQuat = new THREE.Quaternion();
    const hitScale = new THREE.Vector3();
    const surfaceNormal = new THREE.Vector3();
    const reticleMatrix = new THREE.Matrix4();
    const reticleQuat = new THREE.Quaternion();
    const reticleEuler = new THREE.Euler();

    const reticle = createFloorReticle(dims);
    scene.add(reticle);

    const ui = createAROverlay(dims, {
      onRotateStep(deltaRad) {
        userYaw += deltaRad;
        furnitureRoot.rotation.y = userYaw;
      },
      async onToggleLock() {
        isLocked = !isLocked;
        ui.setLockedUI(isLocked);

        if (isLocked) {
          lockedPos.copy(furnitureRoot.position);
          reticle.visible = false;

          // Cria âncora WebXR no hardware para o móvel não sair do lugar mesmo mudando o foco
          if (lastHitResult && typeof lastHitResult.createAnchor === 'function') {
            try {
              if (activeAnchor && typeof activeAnchor.delete === 'function') {
                activeAnchor.delete();
              }
              activeAnchor = await lastHitResult.createAnchor();
            } catch (_) {
              activeAnchor = null;
            }
          }
        } else {
          if (activeAnchor && typeof activeAnchor.delete === 'function') {
            try { activeAnchor.delete(); } catch (_) {}
          }
          activeAnchor = null;
          reticle.visible = hasSurface;
        }
      },
      onToggleDoors() {
        if (ctx && typeof ctx.toggleDoorsOrLed === 'function') {
          ctx.toggleDoorsOrLed();
        }
      },
      onExit() {
        if (session) {
          session.end().catch(() => {});
        }
      }
    });

    // Arrastar com 1 dedo na tela gira o móvel suavemente
    let dragX = null;
    const onPointerDown = (e) => {
      if (e.target.closest('button')) return;
      dragX = e.clientX;
    };
    const onPointerMove = (e) => {
      if (dragX === null) return;
      const dx = e.clientX - dragX;
      dragX = e.clientX;
      userYaw += dx * 0.01;
      furnitureRoot.rotation.y = userYaw;
    };
    const onPointerUp = () => {
      dragX = null;
    };
    ui.overlay.addEventListener('pointerdown', onPointerDown);
    ui.overlay.addEventListener('pointermove', onPointerMove);
    ui.overlay.addEventListener('pointerup', onPointerUp);
    ui.overlay.addEventListener('pointercancel', onPointerUp);

    let session;
    try {
      session = await navigator.xr.requestSession('immersive-ar', {
        requiredFeatures: ['hit-test'],
        optionalFeatures: ['local-floor', 'anchors', 'dom-overlay', 'plane-detection'],
        domOverlay: { root: ui.overlay }
      });
    } catch (err) {
      reticle.removeFromParent();
      ui.overlay.remove();
      throw err;
    }

    document.body.classList.add('ar-active');
    if (ctx && typeof ctx.onBeforeCapture === 'function') ctx.onBeforeCapture();

    if (plinth) plinth.visible = false;
    if (controls) controls.enabled = false;
    scene.background = null;
    renderer.setClearColor(0x000000, 0);
    renderer.xr.enabled = true;

    try {
      renderer.xr.setReferenceSpaceType('local-floor');
    } catch (_) {
      renderer.xr.setReferenceSpaceType('local');
    }

    // Lente próxima de 2cm permite entrar dentro do móvel sem cortar as peças
    camera.near = 0.02;
    camera.updateProjectionMatrix();

    // Posição inicial visível 1.6m à frente até o chão ser detectado
    furnitureRoot.position.set(0, -0.45, -1.6);
    furnitureRoot.rotation.set(0, 0, 0);
    furnitureRoot.scale.set(1, 1, 1);

    await renderer.xr.setSession(session);

    const onSessionEnd = () => {
      renderer.setAnimationLoop(null);
      if (hitTestSource) {
        try { hitTestSource.cancel(); } catch (_) {}
        hitTestSource = null;
      }
      if (activeAnchor && typeof activeAnchor.delete === 'function') {
        try { activeAnchor.delete(); } catch (_) {}
        activeAnchor = null;
      }

      reticle.removeFromParent();
      ui.overlay.remove();
      document.body.classList.remove('ar-active');

      renderer.xr.enabled = prevXrEnabled;
      scene.background = prevSceneBg;
      camera.near = prevCamNear;
      camera.position.copy(prevCamPos);
      camera.updateProjectionMatrix();

      furnitureRoot.position.copy(prevRootPos);
      furnitureRoot.rotation.copy(prevRootRot);
      furnitureRoot.scale.copy(prevRootScale);

      if (plinth) plinth.visible = plinthWas;
      if (controls) {
        controls.enabled = prevControlsEnabled;
        if (controls.target && prevTarget) controls.target.copy(prevTarget);
        if (typeof controls.update === 'function') controls.update();
      }

      if (ctx && typeof ctx.onAfterCapture === 'function') ctx.onAfterCapture();
      window.dispatchEvent(new Event('resize'));
    };

    session.addEventListener('end', onSessionEnd, { once: true });

    renderer.setAnimationLoop((_timestamp, frame) => {
      if (!frame) return;

      const referenceSpace = renderer.xr.getReferenceSpace();

      if (!hitTestSourceRequested && referenceSpace) {
        hitTestSourceRequested = true;
        session.requestReferenceSpace('viewer').then((viewerSpace) => {
          session.requestHitTestSource({ space: viewerSpace }).then((source) => {
            hitTestSource = source;
          }).catch(() => {});
        }).catch(() => {});
      }

      // 1. Se o móvel está FIXADO, mantém na âncora espacial exata (não acompanha a câmera)
      if (isLocked) {
        if (activeAnchor && referenceSpace) {
          const anchorPose = frame.getPose(activeAnchor.anchorSpace, referenceSpace);
          if (anchorPose) {
            hitMatrix.fromArray(anchorPose.transform.matrix);
            hitPos.setFromMatrixPosition(hitMatrix);
            lockedPos.copy(hitPos);
          }
        }
        furnitureRoot.position.copy(lockedPos);
        furnitureRoot.rotation.set(0, userYaw, 0);
        furnitureRoot.scale.set(1, 1, 1);
        reticle.visible = false;
      }
      // 2. Enquanto NÃO fixado, reconhece chão e paredes e posiciona o móvel em escala real 1:1
      else if (hitTestSource && referenceSpace) {
        const results = frame.getHitTestResults(hitTestSource);
        if (results.length > 0) {
          const hit = results[0];
          const pose = hit.getPose(referenceSpace);
          if (pose) {
            lastHitResult = hit;
            hitMatrix.fromArray(pose.transform.matrix);
            hitMatrix.decompose(hitPos, hitQuat, hitScale);
            surfaceNormal.set(0, 1, 0).applyQuaternion(hitQuat).normalize();

            const isFloor = surfaceNormal.y > 0.72;

            if (isFloor) {
              lastFloorY = hitPos.y;
              furnitureRoot.position.copy(hitPos);
              if (!hasSurface) {
                hasSurface = true;
                ui.statusBadge.textContent = 'Chão reconhecido! Ajuste o giro e toque em Fixar móvel.';
              }
              reticleEuler.set(0, userYaw, 0);
              reticleQuat.setFromEuler(reticleEuler);
              reticleMatrix.compose(hitPos, reticleQuat, new THREE.Vector3(1, 1, 1));
              reticle.matrix.copy(reticleMatrix);
              reticle.visible = true;
            } else {
              // Parede detectada: encosta a traseira do móvel na parede e mantém o pé no piso
              const wallYaw = Math.atan2(surfaceNormal.x, surfaceNormal.z);
              userYaw = wallYaw;
              const snappedPos = hitPos.clone().addScaledVector(surfaceNormal, dims.d * 0.5 + 0.01);
              snappedPos.y = hasSurface ? lastFloorY : hitPos.y;
              furnitureRoot.position.copy(snappedPos);

              if (!hasSurface) {
                hasSurface = true;
                ui.statusBadge.textContent = 'Parede reconhecida! Móvel encostado — toque em Fixar móvel.';
              }
              reticle.matrix.fromArray(pose.transform.matrix);
              reticle.visible = true;
            }

            furnitureRoot.rotation.set(0, userYaw, 0);
            furnitureRoot.scale.set(1, 1, 1);
          }
        }
      }

      renderer.render(scene, camera);
    });
  }

  // ---------- FALLBACK (câmera traseira 1x + giroscópio se WebXR não estiver disponível) ----------
  async function openFallbackCameraAR(scene, camera, renderer, controls, furnitureRoot, plinth, dims) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert('Este navegador não suporta Realidade Aumentada nem acesso à câmera.');
      return;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
    } catch (_) {
      alert('Não foi possível abrir a câmera. Permita o acesso à câmera nas configurações do navegador.');
      return;
    }

    const holder = renderer.domElement.parentElement || document.getElementById('canvasContainer') || document.body;
    const stage = (holder.closest && holder.closest('.stage-viewport')) || holder;

    document.body.classList.add('ar-active');
    if (ctx && typeof ctx.onBeforeCapture === 'function') ctx.onBeforeCapture();

    const originalParent = stage.parentElement;
    const originalNextSibling = stage.nextSibling;
    const placeholder = document.createElement('div');
    placeholder.style.height = `${stage.offsetHeight || 360}px`;
    if (originalParent) {
      originalParent.insertBefore(placeholder, stage);
      document.body.appendChild(stage);
    }

    const prevStageStyle = stage.getAttribute('style') || '';
    const prevHolderStyle = holder.getAttribute('style') || '';
    const prevCanvasStyle = renderer.domElement.getAttribute('style') || '';
    const prevSceneBg = scene.background;
    const prevCamPos = camera.position.clone();
    const prevRootPos = furnitureRoot.position.clone();
    const prevRootRot = furnitureRoot.rotation.clone();
    const plinthWas = plinth ? plinth.visible : true;

    scene.background = null;
    renderer.setClearColor(0x000000, 0);
    if (plinth) plinth.visible = false;

    Object.assign(stage.style, {
      position: 'fixed',
      inset: '0',
      width: '100vw',
      height: '100dvh',
      zIndex: '99999',
      borderRadius: '0',
      background: '#000'
    });
    Object.assign(holder.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      zIndex: '5',
      transform: 'translate3d(0,0,0)'
    });
    Object.assign(renderer.domElement.style, {
      position: 'absolute',
      inset: '0',
      zIndex: '5',
      width: '100%',
      height: '100%',
      background: 'transparent',
      transform: 'translate3d(0,0,0)'
    });

    const video = document.createElement('video');
    Object.assign(video, { srcObject: stream, autoplay: true, playsInline: true, muted: true });
    Object.assign(video.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      zIndex: '1',
      pointerEvents: 'none'
    });
    stage.insertBefore(video, stage.firstChild);

    let isLocked = false;
    let userYaw = 0;
    let baseAlpha = null;
    let currentAlpha = 0;

    const onOrientation = (ev) => {
      if (typeof ev.alpha !== 'number') return;
      if (baseAlpha === null) baseAlpha = ev.alpha;
      currentAlpha = THREE.MathUtils.degToRad(ev.alpha - baseAlpha);
    };
    window.addEventListener('deviceorientation', onOrientation);

    const ui = createAROverlay(dims, {
      onRotateStep(deltaRad) {
        userYaw += deltaRad;
      },
      onToggleLock() {
        isLocked = !isLocked;
        ui.setLockedUI(isLocked);
      },
      onToggleDoors() {
        if (ctx && typeof ctx.toggleDoorsOrLed === 'function') ctx.toggleDoorsOrLed();
      },
      onExit() {
        cleanup();
      }
    });
    ui.statusBadge.textContent = 'Modo câmera 1:1 · Use as setas para girar e Fixar móvel.';

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      furnitureRoot.scale.set(1, 1, 1);
      furnitureRoot.rotation.y = isLocked ? userYaw - currentAlpha : userYaw;
      renderer.render(scene, camera);
    };
    loop();

    const cleanup = () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('deviceorientation', onOrientation);
      stream.getTracks().forEach((t) => t.stop());
      video.remove();
      ui.overlay.remove();
      document.body.classList.remove('ar-active');

      if (prevStageStyle) stage.setAttribute('style', prevStageStyle);
      else stage.removeAttribute('style');
      if (prevHolderStyle) holder.setAttribute('style', prevHolderStyle);
      else holder.removeAttribute('style');
      if (prevCanvasStyle) renderer.domElement.setAttribute('style', prevCanvasStyle);
      else renderer.domElement.removeAttribute('style');

      if (originalParent) {
        if (originalNextSibling) originalParent.insertBefore(stage, originalNextSibling);
        else originalParent.appendChild(stage);
        placeholder.remove();
      }

      scene.background = prevSceneBg;
      camera.position.copy(prevCamPos);
      furnitureRoot.position.copy(prevRootPos);
      furnitureRoot.rotation.copy(prevRootRot);
      if (plinth) plinth.visible = plinthWas;
      if (ctx && typeof ctx.onAfterCapture === 'function') ctx.onAfterCapture();
      window.dispatchEvent(new Event('resize'));
    };
  }

  // ---------- PONTO DE ENTRADA DO BOTÃO "ESCALA REAL (AR)" ----------
  async function openARMode() {
    const scene = getScene();
    const camera = getCamera();
    const renderer = getRenderer();
    const controls = getControls();
    const furnitureRoot = getFurnitureRoot();
    const plinth = getPlinth();

    if (!scene || !camera || !renderer || !furnitureRoot) {
      alert('O palco 3D ainda está carregando. Tente novamente em instantes.');
      return;
    }

    if (furnitureRoot.children.length === 0) {
      try {
        const engine = await import('./app/app-engine.js');
        if (engine && typeof engine.runCreator === 'function') engine.runCreator();
      } catch (_) {}
    }

    const dims = normalizeRealWorldScale(furnitureRoot);

    // Tenta primeiro WebXR immersive-ar real (reconhecimento de chão/paredes + âncora espacial)
    if (navigator.xr && typeof navigator.xr.isSessionSupported === 'function') {
      try {
        const supported = await navigator.xr.isSessionSupported('immersive-ar');
        if (supported) {
          await openWebXRMode(scene, camera, renderer, controls, furnitureRoot, plinth, dims);
          return;
        }
      } catch (err) {
        console.warn('[ZacFurniture] WebXR indisponível, usando modo câmera:', err);
      }
    }

    // Fallback se o navegador não suportar WebXR
    await openFallbackCameraAR(scene, camera, renderer, controls, furnitureRoot, plinth, dims);
  }

  return { openARMode, open360Studio };
}

export default initARAnd360;
