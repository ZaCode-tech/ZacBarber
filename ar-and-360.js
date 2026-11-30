import * as THREE from 'three';

// Realidade Aumentada 1:1 (WebXR com foco no chão por toque, âncora fixa e setas de giro) + Exportação 360°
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

  // Retorna as dimensões reais do projeto em metros (no ZacFurniture, 1 unidade = 1 metro)
  function getRealDimensionsMeters() {
    const sp = getSpec();
    return {
      w: Math.max(0.2, (Number(sp.wCm) || 120) / 100),
      h: Math.max(0.2, (Number(sp.hCm) || 85) / 100),
      d: Math.max(0.2, (Number(sp.dCm) || 56) / 100)
    };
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

  // Retículo no chão mostrando exatamente a área real (Largura × Profundidade) que o móvel ocupará
  function createFloorReticle(dims) {
    const group = new THREE.Group();

    const ringGeo = new THREE.RingGeometry(0.11, 0.145, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xc9a266,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95
    });
    group.add(new THREE.Mesh(ringGeo, ringMat));

    const dotGeo = new THREE.CircleGeometry(0.025, 24);
    dotGeo.rotateX(-Math.PI / 2);
    group.add(new THREE.Mesh(dotGeo, ringMat));

    const hw = dims.w * 0.5;
    const hd = dims.d * 0.5;
    const pts = [
      new THREE.Vector3(-hw, 0.002, -hd),
      new THREE.Vector3(hw, 0.002, -hd),
      new THREE.Vector3(hw, 0.002, hd),
      new THREE.Vector3(-hw, 0.002, hd),
      new THREE.Vector3(-hw, 0.002, -hd)
    ];
    const footGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const footMat = new THREE.LineBasicMaterial({ color: 0xc9a266, transparent: true, opacity: 0.9 });
    group.add(new THREE.Line(footGeo, footMat));

    group.visible = false;
    group.matrixAutoUpdate = false;
    return group;
  }

  // Animação visual de foco ao tocar na tela para ajudar a reconhecer o piso
  function showTapFocusIndicator(overlay, clientX, clientY) {
    const prev = overlay.querySelector('.zf-ar-focus');
    if (prev) prev.remove();

    const ring = document.createElement('div');
    ring.className = 'zf-ar-focus';
    Object.assign(ring.style, {
      position: 'fixed',
      left: `${clientX}px`,
      top: `${clientY}px`,
      width: '76px',
      height: '76px',
      marginLeft: '-38px',
      marginTop: '-38px',
      border: '2px solid #c9a266',
      borderRadius: '16px',
      boxShadow: '0 0 0 2px rgba(0, 0, 0, 0.45), inset 0 0 14px rgba(201, 162, 102, 0.35)',
      pointerEvents: 'none',
      zIndex: '100005',
      transform: 'scale(1.45)',
      opacity: '1',
      transition: 'transform 0.26s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s ease'
    });

    const centerDot = document.createElement('div');
    Object.assign(centerDot.style, {
      position: 'absolute',
      left: '50%',
      top: '50%',
      width: '6px',
      height: '6px',
      marginLeft: '-3px',
      marginTop: '-3px',
      borderRadius: '50%',
      background: '#c9a266'
    });
    ring.appendChild(centerDot);
    overlay.appendChild(ring);

    requestAnimationFrame(() => {
      ring.style.transform = 'scale(1)';
    });

    setTimeout(() => {
      ring.style.opacity = '0';
      setTimeout(() => ring.remove(), 360);
    }, 650);
  }

  // Interface do modo AR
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
      pointerEvents: 'auto',
      touchAction: 'none',
      fontFamily: 'Inter, system-ui, sans-serif',
      userSelect: 'none',
      WebkitUserSelect: 'none'
    });

    const topBar = document.createElement('div');
    Object.assign(topBar.style, {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '8px'
    });

    const specPill = document.createElement('div');
    specPill.innerHTML = `<strong style="color:#c9a266;display:block;font-size:12px">${sp.displayTitle || 'Móvel Sob Medida'} · Escala Real 1:1</strong><span style="color:#f3eee5;font-size:12px">${wCm} × ${hCm} × ${dCm} cm</span>`;
    Object.assign(specPill.style, {
      padding: '8px 14px',
      borderRadius: '14px',
      background: 'rgba(14, 14, 13, 0.84)',
      border: '1px solid rgba(201, 162, 102, 0.42)',
      backdropFilter: 'blur(10px)'
    });

    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.textContent = 'Sair do AR';
    Object.assign(exitBtn.style, {
      padding: '10px 16px',
      border: '1px solid rgba(255,255,255,0.2)',
      borderRadius: '999px',
      background: 'rgba(14, 14, 13, 0.86)',
      color: '#f3eee5',
      font: '600 13px Inter, system-ui, sans-serif',
      cursor: 'pointer',
      backdropFilter: 'blur(10px)'
    });
    exitBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handlers.onExit();
    });

    topBar.appendChild(specPill);
    topBar.appendChild(exitBtn);

    const centerPrompt = document.createElement('div');
    centerPrompt.innerHTML = `
      <div style="width:66px;height:66px;border:2px dashed rgba(201,162,102,0.9);border-radius:16px;display:grid;place-items:center;margin:0 auto 8px;background:rgba(14,14,13,0.25)">
        <div style="width:8px;height:8px;border-radius:50%;background:#c9a266"></div>
      </div>
      <span style="display:inline-block;padding:7px 14px;border-radius:999px;background:rgba(14,14,13,0.85);color:#f3eee5;font-size:12.5px;border:1px solid rgba(255,255,255,0.16)">Toque no chão para focar e fixar o móvel</span>
    `;
    Object.assign(centerPrompt.style, {
      alignSelf: 'center',
      textAlign: 'center',
      pointerEvents: 'none',
      transition: 'opacity 0.25s ease'
    });

    const bottomWrap = document.createElement('div');
    Object.assign(bottomWrap.style, {
      display: 'grid',
      gap: '10px',
      justifyItems: 'center'
    });

    const statusBadge = document.createElement('div');
    statusBadge.textContent = 'Aponte a câmera para o chão e toque na tela para focar.';
    Object.assign(statusBadge.style, {
      padding: '8px 14px',
      borderRadius: '999px',
      background: 'rgba(14, 14, 13, 0.86)',
      border: '1px solid rgba(255, 255, 255, 0.14)',
      color: '#f3eee5',
      fontSize: '12.5px',
      textAlign: 'center',
      backdropFilter: 'blur(10px)'
    });

    const controlsRow = document.createElement('div');
    Object.assign(controlsRow.style, {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '8px',
      padding: '8px 10px',
      borderRadius: '999px',
      background: 'rgba(14, 14, 13, 0.88)',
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
        e.stopPropagation();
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

    const moveLockBtn = makeActionBtn('Fixar móvel', 'Fixar ou mover móvel');
    Object.assign(moveLockBtn.style, {
      background: '#c9a266',
      borderColor: '#c9a266',
      color: '#17130d',
      padding: '10px 18px'
    });
    moveLockBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handlers.onToggleMoveMode();
    });

    const doorsBtn = makeActionBtn('Abrir portas', 'Abrir portas ou acender LED');
    doorsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handlers.onToggleDoors();
    });

    controlsRow.appendChild(rotLeftBtn);
    controlsRow.appendChild(moveLockBtn);
    controlsRow.appendChild(rotRightBtn);
    controlsRow.appendChild(doorsBtn);

    bottomWrap.appendChild(statusBadge);
    bottomWrap.appendChild(controlsRow);

    overlay.appendChild(topBar);
    overlay.appendChild(centerPrompt);
    overlay.appendChild(bottomWrap);
    document.body.appendChild(overlay);

    return {
      overlay,
      centerPrompt,
      statusBadge,
      moveLockBtn,
      doorsBtn,
      syncStateUI({ placed, locked }) {
        centerPrompt.style.opacity = placed && locked ? '0' : '1';
        if (!placed) {
          moveLockBtn.textContent = 'Fixar móvel';
          moveLockBtn.style.background = '#c9a266';
          moveLockBtn.style.borderColor = '#c9a266';
          moveLockBtn.style.color = '#17130d';
          statusBadge.textContent = 'Aponte para o chão e toque na tela para focar e colocar o móvel.';
        } else if (locked) {
          moveLockBtn.textContent = 'Mover móvel';
          moveLockBtn.style.background = '#9fc08a';
          moveLockBtn.style.borderColor = '#9fc08a';
          moveLockBtn.style.color = '#12180e';
          statusBadge.textContent = 'Móvel fixado no chão! Aproxime-se ou entre para ver por dentro.';
        } else {
          moveLockBtn.textContent = 'Fixar aqui';
          moveLockBtn.style.background = '#c9a266';
          moveLockBtn.style.borderColor = '#c9a266';
          moveLockBtn.style.color = '#17130d';
          statusBadge.textContent = 'Toque no novo ponto do chão onde deseja fixar o móvel.';
        }
      }
    };
  }

  // ---------- MODO AR REAL (WebXR 6DoF ancorado no chão) ----------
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
    const prevRootVisible = furnitureRoot.visible;
    const plinthWas = plinth ? plinth.visible : true;

    let isPlaced = false;
    let isLocked = false;
    let userYaw = 0;
    let detectedFloorY = null;
    let latestFloorHitPos = null;
    let latestFloorHitResult = null;
    let activeAnchor = null;
    let needsAnchorCreation = false;
    let anchorSourceHit = null;
    let viewerHitSource = null;
    let transientHitSource = null;
    let sourcesRequested = false;
    let pendingTap = null;

    const fixedFloorWorldPos = new THREE.Vector3(0, 0, -1.6);
    const hitMatrix = new THREE.Matrix4();
    const hitPos = new THREE.Vector3();
    const hitQuat = new THREE.Quaternion();
    const hitScale = new THREE.Vector3();
    const surfaceNormal = new THREE.Vector3();
    const reticleMatrix = new THREE.Matrix4();
    const reticleQuat = new THREE.Quaternion();
    const reticleEuler = new THREE.Euler();
    const raycaster = new THREE.Raycaster();

    const reticle = createFloorReticle(dims);
    scene.add(reticle);

    // Sombra de contato no chão exatamente sob o móvel
    const arShadowFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(dims.w * 2.2, 2.2), Math.max(dims.d * 2.2, 2.2)),
      new THREE.ShadowMaterial({ opacity: 0.36 })
    );
    arShadowFloor.rotation.x = -Math.PI / 2;
    arShadowFloor.receiveShadow = true;
    arShadowFloor.visible = false;
    scene.add(arShadowFloor);

    // Mantém o móvel 100% em escala 1:1 (1, 1, 1) e cravado em fixedFloorWorldPos
    const syncFixedFurniture = () => {
      furnitureRoot.position.copy(fixedFloorWorldPos);
      furnitureRoot.rotation.set(0, userYaw, 0);
      furnitureRoot.scale.set(1, 1, 1);
      furnitureRoot.visible = true;

      arShadowFloor.position.set(fixedFloorWorldPos.x, fixedFloorWorldPos.y + 0.001, fixedFloorWorldPos.z);
      arShadowFloor.rotation.y = userYaw;
      arShadowFloor.visible = true;
    };

    const ui = createAROverlay(dims, {
      onRotateStep(deltaRad) {
        userYaw += deltaRad;
        if (isPlaced) {
          syncFixedFurniture();
        }
      },
      onToggleMoveMode() {
        if (!isPlaced) {
          ui.statusBadge.textContent = 'Toque no chão na tela para focar e colocar o móvel.';
          return;
        }
        isLocked = !isLocked;
        if (!isLocked) {
          // Desbloqueou para mover: remove a âncora antiga
          if (activeAnchor && typeof activeAnchor.delete === 'function') {
            try { activeAnchor.delete(); } catch (_) {}
          }
          activeAnchor = null;
          needsAnchorCreation = false;
        } else if (latestFloorHitResult) {
          anchorSourceHit = latestFloorHitResult;
          needsAnchorCreation = true;
        }
        ui.syncStateUI({ placed: isPlaced, locked: isLocked });
      },
      onToggleDoors() {
        if (ctx && typeof ctx.toggleDoorsOrLed === 'function') {
          ctx.toggleDoorsOrLed();
        }
      },
      onExit() {
        if (session) session.end().catch(() => {});
      }
    });

    // Toque na tela para focar o chão (só move o móvel se ainda não estiver fixado)
    let downX = 0;
    let downY = 0;
    let dragX = null;
    let moved = false;

    ui.overlay.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      downX = e.clientX;
      downY = e.clientY;
      dragX = e.clientX;
      moved = false;
    });

    ui.overlay.addEventListener('pointermove', (e) => {
      if (dragX === null) return;
      const dx = e.clientX - dragX;
      if (Math.abs(e.clientX - downX) > 10 || Math.abs(e.clientY - downY) > 10) {
        moved = true;
      }
      if (moved && isPlaced) {
        dragX = e.clientX;
        userYaw += dx * 0.012;
        syncFixedFurniture();
      }
    });

    ui.overlay.addEventListener('pointerup', (e) => {
      const wasTap = !moved && !e.target.closest('button');
      dragX = null;

      if (!wasTap) return;

      // Animação de foco na tela
      showTapFocusIndicator(ui.overlay, e.clientX, e.clientY);

      // Se já está fixado no chão, NÃO se move até o usuário apertar "Mover móvel"
      if (isPlaced && isLocked) {
        ui.statusBadge.textContent = 'Móvel fixado no chão! Aperte "Mover móvel" para trocar de lugar.';
        return;
      }

      pendingTap = {
        ndcX: (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1,
        ndcY: -(e.clientY / Math.max(window.innerHeight, 1)) * 2 + 1,
        time: performance.now()
      };
    });

    // Solicita sessão WebXR com espaço mundial 6DoF ('local-floor' ou 'local') para o móvel nunca seguir a câmera
    let session;
    try {
      session = await navigator.xr.requestSession('immersive-ar', {
        requiredFeatures: ['local-floor', 'hit-test'],
        optionalFeatures: ['anchors', 'dom-overlay', 'plane-detection'],
        domOverlay: { root: ui.overlay }
      });
    } catch (_) {
      try {
        session = await navigator.xr.requestSession('immersive-ar', {
          requiredFeatures: ['local', 'hit-test'],
          optionalFeatures: ['anchors', 'dom-overlay'],
          domOverlay: { root: ui.overlay }
        });
      } catch (err) {
        reticle.removeFromParent();
        arShadowFloor.removeFromParent();
        ui.overlay.remove();
        throw err;
      }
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

    // Lente próxima de 2cm permite se aproximar e entrar dentro do móvel sem cortar as peças
    camera.near = 0.02;
    camera.updateProjectionMatrix();

    // Começa oculto até o toque na tela focar e fixar no chão
    furnitureRoot.visible = false;
    furnitureRoot.scale.set(1, 1, 1);

    await renderer.xr.setSession(session);

    const onSessionEnd = () => {
      renderer.setAnimationLoop(null);
      if (viewerHitSource) {
        try { viewerHitSource.cancel(); } catch (_) {}
        viewerHitSource = null;
      }
      if (transientHitSource) {
        try { transientHitSource.cancel(); } catch (_) {}
        transientHitSource = null;
      }
      if (activeAnchor && typeof activeAnchor.delete === 'function') {
        try { activeAnchor.delete(); } catch (_) {}
        activeAnchor = null;
      }

      reticle.removeFromParent();
      arShadowFloor.removeFromParent();
      ui.overlay.remove();
      document.body.classList.remove('ar-active');

      renderer.xr.enabled = prevXrEnabled;
      scene.background = prevSceneBg;
      camera.near = prevCamNear;
      camera.position.copy(prevCamPos);
      camera.updateProjectionMatrix();

      furnitureRoot.visible = prevRootVisible;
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
      const xrCam = renderer.xr.getCamera(camera);
      const camWorldPos = new THREE.Vector3().setFromMatrixPosition(xrCam.matrixWorld);

      if (!sourcesRequested && referenceSpace) {
        sourcesRequested = true;
        session.requestReferenceSpace('viewer').then((viewerSpace) => {
          session.requestHitTestSource({ space: viewerSpace }).then((src) => {
            viewerHitSource = src;
          }).catch(() => {});
        }).catch(() => {});

        if (typeof session.requestHitTestSourceForTransientInput === 'function') {
          session.requestHitTestSourceForTransientInput({ profile: 'generic-touchscreen' }).then((src) => {
            transientHitSource = src;
          }).catch(() => {});
        }
      }

      // 1. Leitura do chão (mostra o retículo apenas quando ainda não está fixado)
      if (!isLocked && viewerHitSource && referenceSpace) {
        const results = frame.getHitTestResults(viewerHitSource);
        for (let i = 0; i < results.length; i++) {
          const hit = results[i];
          const pose = hit.getPose(referenceSpace);
          if (!pose) continue;

          hitMatrix.fromArray(pose.transform.matrix);
          hitMatrix.decompose(hitPos, hitQuat, hitScale);
          const dist = hitPos.distanceTo(camWorldPos);
          if (dist < 0.4 || dist > 4.0) continue;

          surfaceNormal.set(0, 1, 0).applyQuaternion(hitQuat).normalize();
          if (surfaceNormal.y > 0.72) {
            detectedFloorY = hitPos.y;
            latestFloorHitPos = hitPos.clone();
            latestFloorHitResult = hit;

            reticleEuler.set(0, userYaw, 0);
            reticleQuat.setFromEuler(reticleEuler);
            reticleMatrix.compose(hitPos, reticleQuat, new THREE.Vector3(1, 1, 1));
            reticle.matrix.copy(reticleMatrix);
            reticle.visible = true;

            if (!isPlaced) {
              ui.statusBadge.textContent = 'Chão reconhecido! Toque na tela para focar e fixar o móvel.';
            }
            break;
          }
        }
      }

      // 2. Ao tocar na tela (quando desbloqueado), coloca o móvel no ponto do chão e TRAVA automaticamente
      if (!isLocked && pendingTap && referenceSpace) {
        let placedNow = false;
        let hitUsedForAnchor = null;

        if (transientHitSource) {
          const tResults = frame.getHitTestResultsForTransientInput(transientHitSource);
          if (tResults.length > 0 && tResults[0].results && tResults[0].results.length > 0) {
            const tHit = tResults[0].results[0];
            const tPose = tHit.getPose(referenceSpace);
            if (tPose) {
              hitMatrix.fromArray(tPose.transform.matrix);
              hitMatrix.decompose(hitPos, hitQuat, hitScale);
              const dist = hitPos.distanceTo(camWorldPos);
              if (dist >= 0.4 && dist <= 4.0) {
                surfaceNormal.set(0, 1, 0).applyQuaternion(hitQuat).normalize();
                if (surfaceNormal.y > 0.65) {
                  detectedFloorY = hitPos.y;
                } else if (detectedFloorY !== null) {
                  hitPos.y = detectedFloorY;
                }
                fixedFloorWorldPos.copy(hitPos);
                hitUsedForAnchor = tHit;
                placedNow = true;
              }
            }
          }
        }

        if (!placedNow) {
          const floorY = detectedFloorY !== null ? detectedFloorY : (camWorldPos.y - 1.35);
          raycaster.setFromCamera({ x: pendingTap.ndcX, y: pendingTap.ndcY }, xrCam);
          const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorY);
          const targetPt = new THREE.Vector3();

          if (raycaster.ray.intersectPlane(floorPlane, targetPt)) {
            const flat = new THREE.Vector2(targetPt.x - camWorldPos.x, targetPt.z - camWorldPos.z);
            const len = flat.length();
            if (len < 0.8) {
              flat.normalize().multiplyScalar(1.1);
              targetPt.x = camWorldPos.x + flat.x;
              targetPt.z = camWorldPos.z + flat.y;
            } else if (len > 3.2) {
              flat.normalize().multiplyScalar(3.2);
              targetPt.x = camWorldPos.x + flat.x;
              targetPt.z = camWorldPos.z + flat.y;
            }
            targetPt.y = floorY;
            fixedFloorWorldPos.copy(targetPt);
            hitUsedForAnchor = latestFloorHitResult;
            placedNow = true;
          } else if (latestFloorHitPos) {
            fixedFloorWorldPos.copy(latestFloorHitPos);
            hitUsedForAnchor = latestFloorHitResult;
            placedNow = true;
          }
        }

        if (placedNow) {
          isPlaced = true;
          isLocked = true; // Fixa automaticamente ao colocar no chão
          pendingTap = null;
          reticle.visible = false;
          syncFixedFurniture();
          ui.syncStateUI({ placed: true, locked: true });

          if (hitUsedForAnchor && typeof hitUsedForAnchor.createAnchor === 'function') {
            anchorSourceHit = hitUsedForAnchor;
            needsAnchorCreation = true;
          }
        } else if (performance.now() - pendingTap.time > 450) {
          pendingTap = null;
        }
      }

      // 3. Cria âncora WebXR dentro do XRFrame atual (obrigatório pela especificação WebXR)
      if (needsAnchorCreation && anchorSourceHit) {
        needsAnchorCreation = false;
        const hitToAnchor = anchorSourceHit;
        anchorSourceHit = null;
        hitToAnchor.createAnchor().then((anchor) => {
          if (activeAnchor && typeof activeAnchor.delete === 'function') {
            try { activeAnchor.delete(); } catch (_) {}
          }
          activeAnchor = anchor;
        }).catch(() => {});
      }

      // 4. Enquanto FIXADO no chão, atualiza apenas pela âncora física do chão (nunca pela câmera)
      if (isPlaced && isLocked) {
        if (activeAnchor && referenceSpace) {
          const anchorPose = frame.getPose(activeAnchor.anchorSpace, referenceSpace);
          if (anchorPose) {
            hitMatrix.fromArray(anchorPose.transform.matrix);
            hitPos.setFromMatrixPosition(hitMatrix);
            fixedFloorWorldPos.copy(hitPos);
          }
        }
        syncFixedFurniture();
        reticle.visible = false;
      }

      renderer.render(scene, camera);
    });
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

    const dims = getRealDimensionsMeters();

    if (navigator.xr && typeof navigator.xr.isSessionSupported === 'function') {
      try {
        const supported = await navigator.xr.isSessionSupported('immersive-ar');
        if (supported) {
          await openWebXRMode(scene, camera, renderer, controls, furnitureRoot, plinth, dims);
          return;
        }
      } catch (err) {
        console.warn('[ZacFurniture] Falha ao iniciar sessão WebXR:', err);
      }
    }

    alert('Seu navegador não suporta rastreamento real de chão (WebXR AR). Abra o site no Google Chrome atualizado em um celular compatível com ARCore.');
  }

  return { openARMode, open360Studio };
}

export default initARAnd360;
