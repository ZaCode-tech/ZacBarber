import * as THREE from 'three';

// Realidade Aumentada 1:1 com toque para focar o chão, âncora fixa, setas de giro e exportação 360°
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

  // Mede a malha real e calibra o móvel para exatamente 1:1 em metros (1 unidade = 1 metro)
  function calibrateRealWorld1to1(furnitureRoot) {
    const sp = getSpec();
    const targetW = Math.max(0.2, (Number(sp.wCm) || 120) / 100);
    const targetH = Math.max(0.2, (Number(sp.hCm) || 85) / 100);
    const targetD = Math.max(0.2, (Number(sp.dCm) || 56) / 100);

    if (!furnitureRoot) {
      return { w: targetW, h: targetH, d: targetD, scale: new THREE.Vector3(1, 1, 1), offset: new THREE.Vector3() };
    }

    furnitureRoot.position.set(0, 0, 0);
    furnitureRoot.rotation.set(0, 0, 0);
    furnitureRoot.scale.set(1, 1, 1);
    furnitureRoot.updateMatrixWorld(true);

    // Calcula bounding box apenas das peças sólidas visíveis
    const box = new THREE.Box3();
    furnitureRoot.traverse((obj) => {
      if (obj.isMesh && obj.visible && obj.geometry) {
        obj.geometry.computeBoundingBox();
        const meshBox = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);
        box.union(meshBox);
      }
    });

    const scaleVec = new THREE.Vector3(1, 1, 1);
    if (!box.isEmpty()) {
      const curSize = box.getSize(new THREE.Vector3());
      if (curSize.x > 0.01 && curSize.y > 0.01 && curSize.z > 0.01) {
        scaleVec.set(
          targetW / curSize.x,
          targetH / curSize.y,
          targetD / curSize.z
        );
        furnitureRoot.scale.copy(scaleVec);
        furnitureRoot.updateMatrixWorld(true);
      }
    }

    // Recalcula após aplicar escala 1:1 para encostar a base exatamente em y = 0 e centralizar XZ
    const scaledBox = new THREE.Box3();
    furnitureRoot.traverse((obj) => {
      if (obj.isMesh && obj.visible && obj.geometry) {
        const meshBox = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);
        scaledBox.union(meshBox);
      }
    });

    const offset = new THREE.Vector3(0, 0, 0);
    if (!scaledBox.isEmpty()) {
      offset.x = -(scaledBox.min.x + scaledBox.max.x) * 0.5;
      offset.y = -scaledBox.min.y;
      offset.z = -(scaledBox.min.z + scaledBox.max.z) * 0.5;
    }

    return { w: targetW, h: targetH, d: targetD, scale: scaleVec, offset };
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

  // Cria o retículo no chão com as dimensões exatas (L × P) + sombra de contato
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

    const dotGeo = new THREE.CircleGeometry(0.026, 24);
    dotGeo.rotateX(-Math.PI / 2);
    group.add(new THREE.Mesh(dotGeo, ringMat));

    // Contorno retangular exato da base do móvel no chão (largura x profundidade reais)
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

  // Animação visual de foco na tela ao tocar (como câmera de celular focando no chão)
  function triggerScreenFocusAnimation(overlay, clientX, clientY) {
    const old = overlay.querySelector('.zf-focus-box');
    if (old) old.remove();

    const box = document.createElement('div');
    box.className = 'zf-focus-box';
    Object.assign(box.style, {
      position: 'fixed',
      left: `${clientX}px`,
      top: `${clientY}px`,
      width: '74px',
      height: '74px',
      marginLeft: '-37px',
      marginTop: '-37px',
      border: '2px solid #c9a266',
      borderRadius: '14px',
      boxShadow: '0 0 0 2px rgba(0,0,0,0.45), inset 0 0 12px rgba(201,162,102,0.35)',
      pointerEvents: 'none',
      zIndex: '100005',
      transform: 'scale(1.42)',
      opacity: '1',
      transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s ease'
    });

    const dot = document.createElement('div');
    Object.assign(dot.style, {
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
    box.appendChild(dot);
    overlay.appendChild(box);

    requestAnimationFrame(() => {
      box.style.transform = 'scale(1)';
    });

    setTimeout(() => {
      box.style.opacity = '0';
      setTimeout(() => box.remove(), 360);
    }, 650);
  }

  // HUD completo do modo AR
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

    // Mira central guia antes do toque
    const centerReticle = document.createElement('div');
    centerReticle.innerHTML = `
      <div style="width:66px;height:66px;border:2px dashed rgba(201,162,102,0.85);border-radius:16px;display:grid;place-items:center;margin:0 auto 8px;background:rgba(14,14,13,0.22)">
        <div style="width:8px;height:8px;border-radius:50%;background:#c9a266"></div>
      </div>
      <span style="display:inline-block;padding:6px 12px;border-radius:999px;background:rgba(14,14,13,0.82);color:#f3eee5;font-size:12px;border:1px solid rgba(255,255,255,0.14)">Toque no chão para focar e colocar o móvel</span>
    `;
    Object.assign(centerReticle.style, {
      alignSelf: 'center',
      textAlign: 'center',
      pointerEvents: 'none',
      transition: 'opacity 0.25s ease'
    });

    // Barra inferior: status + controles
    const bottomWrap = document.createElement('div');
    Object.assign(bottomWrap.style, {
      display: 'grid',
      gap: '10px',
      justifyItems: 'center'
    });

    const statusBadge = document.createElement('div');
    statusBadge.textContent = 'Aponte para o chão e toque na tela para focar o piso.';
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

    const lockBtn = makeActionBtn('Fixar móvel', 'Fixar móvel no local');
    Object.assign(lockBtn.style, {
      background: '#c9a266',
      borderColor: '#c9a266',
      color: '#17130d',
      padding: '10px 18px'
    });
    lockBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handlers.onToggleLock();
    });

    const doorsBtn = makeActionBtn('Abrir portas', 'Abrir portas ou acender LED');
    doorsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handlers.onToggleDoors();
    });

    controlsRow.appendChild(rotLeftBtn);
    controlsRow.appendChild(lockBtn);
    controlsRow.appendChild(rotRightBtn);
    controlsRow.appendChild(doorsBtn);

    bottomWrap.appendChild(statusBadge);
    bottomWrap.appendChild(controlsRow);

    overlay.appendChild(topBar);
    overlay.appendChild(centerReticle);
    overlay.appendChild(bottomWrap);
    document.body.appendChild(overlay);

    return {
      overlay,
      centerReticle,
      statusBadge,
      lockBtn,
      doorsBtn,
      setPlacedUI(placed) {
        centerReticle.style.opacity = placed ? '0' : '1';
      },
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
          statusBadge.textContent = 'Toque em outro ponto do chão para mover ou toque em Fixar móvel.';
        }
      }
    };
  }

  // ---------- MODO AR REAL (WebXR immersive-ar com toque para focar o chão + âncora 1:1) ----------
  async function openWebXRMode(scene, camera, renderer, controls, furnitureRoot, plinth, cal) {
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
    let latestHitPos = null;
    let latestHitResult = null;
    let activeAnchor = null;
    let viewerHitSource = null;
    let transientHitSource = null;
    let sourcesRequested = false;
    let pendingTapRaycast = null;

    const anchorBasePos = new THREE.Vector3(0, -1.35, -1.6);
    const hitMatrix = new THREE.Matrix4();
    const hitPos = new THREE.Vector3();
    const hitQuat = new THREE.Quaternion();
    const hitScale = new THREE.Vector3();
    const surfaceNormal = new THREE.Vector3();
    const reticleMatrix = new THREE.Matrix4();
    const reticleQuat = new THREE.Quaternion();
    const reticleEuler = new THREE.Euler();
    const raycaster = new THREE.Raycaster();

    const reticle = createFloorReticle(cal);
    scene.add(reticle);

    // Sombra de contato realista no piso sob o móvel
    const arShadowFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(cal.w * 2.4, 2.5), Math.max(cal.d * 2.4, 2.5)),
      new THREE.ShadowMaterial({ opacity: 0.36 })
    );
    arShadowFloor.rotation.x = -Math.PI / 2;
    arShadowFloor.receiveShadow = true;
    arShadowFloor.visible = false;
    scene.add(arShadowFloor);

    const applyFurnitureTransform = (baseFloorPoint) => {
      anchorBasePos.copy(baseFloorPoint);
      const rotatedOffset = cal.offset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), userYaw);
      furnitureRoot.position.set(
        baseFloorPoint.x + rotatedOffset.x,
        baseFloorPoint.y + rotatedOffset.y,
        baseFloorPoint.z + rotatedOffset.z
      );
      furnitureRoot.rotation.set(0, userYaw, 0);
      furnitureRoot.scale.copy(cal.scale);
      furnitureRoot.visible = true;

      arShadowFloor.position.set(baseFloorPoint.x, baseFloorPoint.y + 0.001, baseFloorPoint.z);
      arShadowFloor.rotation.y = userYaw;
      arShadowFloor.visible = true;
    };

    const ui = createAROverlay(cal, {
      onRotateStep(deltaRad) {
        userYaw += deltaRad;
        if (isPlaced) {
          applyFurnitureTransform(anchorBasePos);
        }
      },
      async onToggleLock() {
        if (!isPlaced) {
          ui.statusBadge.textContent = 'Primeiro toque no chão na tela para posicionar o móvel.';
          return;
        }
        isLocked = !isLocked;
        ui.setLockedUI(isLocked);

        if (isLocked) {
          reticle.visible = false;
          if (latestHitResult && typeof latestHitResult.createAnchor === 'function') {
            try {
              if (activeAnchor && typeof activeAnchor.delete === 'function') {
                activeAnchor.delete();
              }
              activeAnchor = await latestHitResult.createAnchor();
            } catch (_) {
              activeAnchor = null;
            }
          }
        } else {
          if (activeAnchor && typeof activeAnchor.delete === 'function') {
            try { activeAnchor.delete(); } catch (_) {}
          }
          activeAnchor = null;
        }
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

    // Toque na tela (focar o chão) + arraste horizontal (girar)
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
        applyFurnitureTransform(anchorBasePos);
      }
    });

    ui.overlay.addEventListener('pointerup', (e) => {
      const wasTap = !moved && !e.target.closest('button');
      dragX = null;

      if (wasTap) {
        // Animação de foco estilo câmera de celular no ponto tocado
        triggerScreenFocusAnimation(ui.overlay, e.clientX, e.clientY);

        if (isLocked) {
          ui.statusBadge.textContent = 'Móvel fixado! Toque em "Móvel fixado · Mover" para reposicionar.';
          return;
        }

        // Solicita posicionamento imediato no ponto tocado do chão
        pendingTapRaycast = {
          ndcX: (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1,
          ndcY: -(e.clientY / Math.max(window.innerHeight, 1)) * 2 + 1,
          time: performance.now()
        };
      }
    });

    let session;
    try {
      session = await navigator.xr.requestSession('immersive-ar', {
        requiredFeatures: ['hit-test'],
        optionalFeatures: ['local-floor', 'anchors', 'dom-overlay', 'plane-detection'],
        domOverlay: { root: ui.overlay }
      });
    } catch (err) {
      reticle.removeFromParent();
      arShadowFloor.removeFromParent();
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

    // Começa oculto até o usuário tocar no chão para focar
    furnitureRoot.visible = false;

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

      // 1. Leitura contínua do chão (limita distância a 4.5m para evitar alvos distantes fora do cômodo)
      if (!isLocked && viewerHitSource && referenceSpace) {
        const results = frame.getHitTestResults(viewerHitSource);
        for (let i = 0; i < results.length; i++) {
          const hit = results[i];
          const pose = hit.getPose(referenceSpace);
          if (!pose) continue;

          hitMatrix.fromArray(pose.transform.matrix);
          hitMatrix.decompose(hitPos, hitQuat, hitScale);
          const distToCam = hitPos.distanceTo(camWorldPos);
          if (distToCam < 0.35 || distToCam > 4.5) continue;

          surfaceNormal.set(0, 1, 0).applyQuaternion(hitQuat).normalize();
          if (surfaceNormal.y > 0.72) {
            detectedFloorY = hitPos.y;
            latestHitPos = hitPos.clone();
            latestHitResult = hit;

            reticleEuler.set(0, userYaw, 0);
            reticleQuat.setFromEuler(reticleEuler);
            reticleMatrix.compose(hitPos, reticleQuat, new THREE.Vector3(1, 1, 1));
            reticle.matrix.copy(reticleMatrix);
            reticle.visible = true;

            if (!isPlaced) {
              ui.statusBadge.textContent = 'Chão reconhecido! Toque na tela para focar e colocar o móvel.';
            }
            break;
          }
        }
      }

      // 2. Processa o toque na tela ("focar o chão") para colocar/mover o móvel exatamente no ponto tocado
      if (!isLocked && pendingTapRaycast && referenceSpace) {
        let placedThisFrame = false;

        // Tenta primeiro hit-test direto no ponto tocado da tela
        if (transientHitSource) {
          const tResults = frame.getHitTestResultsForTransientInput(transientHitSource);
          if (tResults.length > 0 && tResults[0].results && tResults[0].results.length > 0) {
            const tHit = tResults[0].results[0];
            const tPose = tHit.getPose(referenceSpace);
            if (tPose) {
              hitMatrix.fromArray(tPose.transform.matrix);
              hitMatrix.decompose(hitPos, hitQuat, hitScale);
              const dist = hitPos.distanceTo(camWorldPos);
              if (dist >= 0.35 && dist <= 4.5) {
                surfaceNormal.set(0, 1, 0).applyQuaternion(hitQuat).normalize();
                if (surfaceNormal.y > 0.65) {
                  detectedFloorY = hitPos.y;
                } else if (detectedFloorY !== null) {
                  hitPos.y = detectedFloorY;
                }
                latestHitResult = tHit;
                applyFurnitureTransform(hitPos);
                placedThisFrame = true;
              }
            }
          }
        }

        // Se o hit-test de toque não retornou no mesmo frame, projeta o raio do toque sobre o plano do chão detectado
        if (!placedThisFrame) {
          const floorY = detectedFloorY !== null ? detectedFloorY : (camWorldPos.y - 1.35);
          raycaster.setFromCamera({ x: pendingTapRaycast.ndcX, y: pendingTapRaycast.ndcY }, xrCam);
          const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorY);
          const targetPt = new THREE.Vector3();

          if (raycaster.ray.intersectPlane(floorPlane, targetPt)) {
            const flatOffset = new THREE.Vector2(targetPt.x - camWorldPos.x, targetPt.z - camWorldPos.z);
            const len = flatOffset.length();
            if (len < 0.75) {
              flatOffset.normalize().multiplyScalar(0.95);
              targetPt.x = camWorldPos.x + flatOffset.x;
              targetPt.z = camWorldPos.z + flatOffset.y;
            } else if (len > 3.6) {
              flatOffset.normalize().multiplyScalar(3.6);
              targetPt.x = camWorldPos.x + flatOffset.x;
              targetPt.z = camWorldPos.z + flatOffset.y;
            }
            targetPt.y = floorY;
            applyFurnitureTransform(targetPt);
            placedThisFrame = true;
          } else if (latestHitPos) {
            applyFurnitureTransform(latestHitPos);
            placedThisFrame = true;
          }
        }

        if (placedThisFrame) {
          isPlaced = true;
          pendingTapRaycast = null;
          ui.setPlacedUI(true);
          ui.statusBadge.textContent = 'Móvel posicionado em 1:1! Gire nas setas ou toque em Fixar móvel.';
        } else if (performance.now() - pendingTapRaycast.time > 450) {
          pendingTapRaycast = null;
        }
      }

      // 3. Se o móvel estiver FIXADO, mantém travado na âncora espacial do mundo real
      if (isLocked && isPlaced) {
        if (activeAnchor && referenceSpace) {
          const anchorPose = frame.getPose(activeAnchor.anchorSpace, referenceSpace);
          if (anchorPose) {
            hitMatrix.fromArray(anchorPose.transform.matrix);
            hitPos.setFromMatrixPosition(hitMatrix);
            applyFurnitureTransform(hitPos);
          }
        }
        reticle.visible = false;
      }

      renderer.render(scene, camera);
    });
  }

  // ---------- FALLBACK (câmera traseira + toque para focar o chão + giroscópio) ----------
  async function openFallbackCameraAR(scene, camera, renderer, furnitureRoot, plinth, cal) {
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
    const prevCamQuat = camera.quaternion.clone();
    const prevCamFov = camera.fov;
    const prevCamNear = camera.near;
    const prevRootPos = furnitureRoot.position.clone();
    const prevRootRot = furnitureRoot.rotation.clone();
    const prevRootScale = furnitureRoot.scale.clone();
    const prevRootVisible = furnitureRoot.visible;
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

    // Câmera virtual na altura dos olhos (1.50m) e lente 58° equivalente à câmera 1x do celular
    camera.fov = 58;
    camera.near = 0.02;
    camera.position.set(0, 1.5, 0);
    camera.rotation.set(0, 0, 0);
    camera.updateProjectionMatrix();

    furnitureRoot.visible = false;

    let isPlaced = false;
    let isLocked = false;
    let userYaw = 0;
    let baseAlpha = null;
    let curAlpha = 0;
    let curBeta = 65;
    const placedFloorPos = new THREE.Vector3(0, 0, -1.7);
    const raycaster = new THREE.Raycaster();

    const applyFallbackTransform = () => {
      const rotatedOffset = cal.offset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), userYaw);
      furnitureRoot.position.set(
        placedFloorPos.x + rotatedOffset.x,
        placedFloorPos.y + rotatedOffset.y,
        placedFloorPos.z + rotatedOffset.z
      );
      furnitureRoot.rotation.set(0, userYaw, 0);
      furnitureRoot.scale.copy(cal.scale);
      furnitureRoot.visible = true;
    };

    const onOrientation = (ev) => {
      if (typeof ev.alpha === 'number') {
        if (baseAlpha === null) baseAlpha = ev.alpha;
        curAlpha = THREE.MathUtils.degToRad(ev.alpha - baseAlpha);
      }
      if (typeof ev.beta === 'number') {
        curBeta = ev.beta;
      }
    };
    window.addEventListener('deviceorientation', onOrientation);

    const ui = createAROverlay(cal, {
      onRotateStep(deltaRad) {
        userYaw += deltaRad;
        if (isPlaced) applyFallbackTransform();
      },
      onToggleLock() {
        if (!isPlaced) {
          ui.statusBadge.textContent = 'Toque no chão na tela para focar antes de fixar.';
          return;
        }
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

    ui.overlay.addEventListener('pointerup', (e) => {
      if (e.target.closest('button')) return;
      triggerScreenFocusAnimation(ui.overlay, e.clientX, e.clientY);
      if (isLocked) return;

      const ndcX = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ndcY = -(e.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
      raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);

      const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const hit = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(floorPlane, hit)) {
        const dist = Math.hypot(hit.x, hit.z);
        const clampedDist = THREE.MathUtils.clamp(dist, 0.9, 3.2);
        const dir = new THREE.Vector2(hit.x, hit.z).normalize();
        placedFloorPos.set(dir.x * clampedDist, 0, dir.y * clampedDist);
      } else {
        placedFloorPos.set(0, 0, -1.7);
      }

      isPlaced = true;
      ui.setPlacedUI(true);
      applyFallbackTransform();
      ui.statusBadge.textContent = 'Móvel posicionado em 1:1! Gire nas setas ou toque em Fixar móvel.';
    });

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      if (isLocked) {
        const pitch = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(curBeta - 65, -45, 45));
        camera.rotation.order = 'YXZ';
        camera.rotation.y = curAlpha;
        camera.rotation.x = pitch;
      } else {
        camera.rotation.set(-0.32, 0, 0);
      }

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
      camera.fov = prevCamFov;
      camera.near = prevCamNear;
      camera.position.copy(prevCamPos);
      camera.quaternion.copy(prevCamQuat);
      camera.updateProjectionMatrix();

      furnitureRoot.visible = prevRootVisible;
      furnitureRoot.position.copy(prevRootPos);
      furnitureRoot.rotation.copy(prevRootRot);
      furnitureRoot.scale.copy(prevRootScale);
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

    const cal = calibrateRealWorld1to1(furnitureRoot);

    if (navigator.xr && typeof navigator.xr.isSessionSupported === 'function') {
      try {
        const supported = await navigator.xr.isSessionSupported('immersive-ar');
        if (supported) {
          await openWebXRMode(scene, camera, renderer, controls, furnitureRoot, plinth, cal);
          return;
        }
      } catch (err) {
        console.warn('[ZacFurniture] WebXR indisponível, usando modo câmera:', err);
      }
    }

    await openFallbackCameraAR(scene, camera, renderer, furnitureRoot, plinth, cal);
  }

  return { openARMode, open360Studio };
}

export default initARAnd360;
