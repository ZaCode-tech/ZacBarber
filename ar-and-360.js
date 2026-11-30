import * as THREE from 'three';

// AR com câmera traseira principal 1x e exportação 360° interativa do móvel.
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

  function frameFurnitureInAR(camera, controls, furnitureRoot) {
    if (!camera || !furnitureRoot) return;
    furnitureRoot.visible = true;
    furnitureRoot.position.set(0, 0, 0);
    furnitureRoot.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(furnitureRoot);
    if (box.isEmpty()) return;

    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.85);
    const fov = THREE.MathUtils.degToRad(camera.fov || 38);
    const dist = (maxDim / (2 * Math.tan(fov / 2))) * 1.95;

    if (controls) {
      controls.minDistance = 0.45;
      controls.maxDistance = 14;
      controls.maxPolarAngle = Math.PI * 0.85;
      if (controls.target) controls.target.copy(center);
    }

    camera.position.set(
      center.x + dist * 0.48,
      center.y + size.y * 0.22,
      center.z + dist * 0.98
    );

    if (controls && typeof controls.update === 'function') {
      controls.update();
    } else {
      camera.lookAt(center);
    }
  }

  // Seleciona a câmera traseira principal (1x) e evita a lente ultrawide (0.5x)
  async function getRearCameraStream(preferUltraWide = false) {
    let initialStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });

    if (!navigator.mediaDevices.enumerateDevices) {
      return { stream: initialStream, backCameras: [], activeDeviceId: '' };
    }

    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoInputs = devices.filter((d) => d.kind === 'videoinput');

    const backCameras = videoInputs.filter((d) => {
      const lbl = (d.label || '').toLowerCase();
      if (!lbl) return true;
      const isFront = /front|frontal|selfie|user|facing front/.test(lbl);
      return !isFront;
    });

    if (backCameras.length <= 1) {
      const track = initialStream.getVideoTracks()[0];
      const settings = track && track.getSettings ? track.getSettings() : {};
      return {
        stream: initialStream,
        backCameras,
        activeDeviceId: settings.deviceId || (backCameras[0] && backCameras[0].deviceId) || ''
      };
    }

    const isUltraLabel = (lbl) => /ultra|0\.5|0,5|wide-angle|macro|depth|tof|camera2\s*[234]/.test(lbl);
    const isMain1xLabel = (lbl) => /camera2\s*0|main|principal|standard|1x/.test(lbl);

    const main1xCam =
      backCameras.find((d) => isMain1xLabel((d.label || '').toLowerCase()) && !isUltraLabel((d.label || '').toLowerCase())) ||
      backCameras.find((d) => !isUltraLabel((d.label || '').toLowerCase())) ||
      backCameras[0];

    const ultraCam =
      backCameras.find((d) => isUltraLabel((d.label || '').toLowerCase())) ||
      backCameras[backCameras.length - 1];

    const chosenCam = preferUltraWide ? ultraCam : main1xCam;
    const currentTrack = initialStream.getVideoTracks()[0];
    const currentId = currentTrack && currentTrack.getSettings ? currentTrack.getSettings().deviceId : '';

    if (chosenCam && chosenCam.deviceId && chosenCam.deviceId !== currentId) {
      initialStream.getTracks().forEach((t) => t.stop());
      try {
        initialStream = await navigator.mediaDevices.getUserMedia({
          video: {
            deviceId: { exact: chosenCam.deviceId },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          },
          audio: false
        });
      } catch (_) {
        initialStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
      }
    }

    const finalTrack = initialStream.getVideoTracks()[0];
    const finalId = (finalTrack && finalTrack.getSettings && finalTrack.getSettings().deviceId) || chosenCam.deviceId || '';

    return { stream: initialStream, backCameras, activeDeviceId: finalId };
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

  // ---------- AR simples: câmera traseira 1x ao fundo e o móvel 3D por cima ----------
  async function openARMode() {
    const scene = getScene();
    const camera = getCamera();
    const renderer = getRenderer();
    const controls = getControls();
    const furnitureRoot = getFurnitureRoot();
    const plinth = getPlinth();

    if (!scene || !camera || !renderer || !renderer.domElement) {
      alert('O palco 3D ainda está carregando. Tente novamente em instantes.');
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert('Este navegador não permite abrir a câmera.');
      return;
    }

    const holder =
      renderer.domElement.parentElement ||
      document.getElementById('canvasContainer') ||
      document.body;
    const stage = (holder.closest && holder.closest('.stage-viewport')) || holder;

    if (stage.dataset.arOpen === '1') return;

    // Garante que existe um móvel 3D montado na cena antes de abrir a câmera
    if (furnitureRoot && furnitureRoot.children.length === 0) {
      try {
        const engine = await import('./app/app-engine.js');
        if (engine && typeof engine.runCreator === 'function') {
          engine.runCreator();
        }
      } catch (_) {
        document.getElementById('generateFurnitureBtn')?.click();
      }
    }

    let usingUltra = false;
    let camResult;
    try {
      camResult = await getRearCameraStream(false);
    } catch (e) {
      alert('Não foi possível abrir a câmera. Permita o acesso à câmera nas configurações do navegador.');
      return;
    }

    let stream = camResult.stream;
    const hasMultipleBackCams = camResult.backCameras.length > 1;

    stage.dataset.arOpen = '1';
    document.body.classList.add('ar-active');
    if (ctx && typeof ctx.onBeforeCapture === 'function') ctx.onBeforeCapture();

    // Move temporariamente o palco para o body para evitar qualquer overflow:hidden dos cards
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
    const prevTarget = controls && controls.target ? controls.target.clone() : null;
    const prevMinDist = controls ? controls.minDistance : 1.1;
    const prevMaxDist = controls ? controls.maxDistance : 7.5;
    const prevMaxPolar = controls ? controls.maxPolarAngle : Math.PI * 0.49;

    scene.background = null;
    renderer.setClearColor(0x000000, 0);

    Object.assign(stage.style, {
      position: 'fixed',
      inset: '0',
      width: '100vw',
      height: '100dvh',
      zIndex: '99999',
      borderRadius: '0',
      background: '#000',
      overflow: 'hidden'
    });

    // Força camada GPU acima do vídeo nativo do Android
    Object.assign(holder.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      zIndex: '5',
      pointerEvents: 'auto',
      touchAction: 'none',
      transform: 'translate3d(0,0,0)',
      willChange: 'transform'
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
    Object.assign(video, {
      srcObject: stream,
      autoplay: true,
      playsInline: true,
      muted: true
    });
    video.setAttribute('playsinline', '');
    video.setAttribute('autoplay', '');
    Object.assign(video.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      zIndex: '1',
      pointerEvents: 'none'
    });
    video.play().catch(() => {});

    const stageHint = stage.querySelector('.stage-hint');
    const prevHintDisplay = stageHint ? stageHint.style.display : '';
    if (stageHint) stageHint.style.display = 'none';

    const arTopBtn = stage.querySelector('#arCameraBtn');
    const prevArBtnDisplay = arTopBtn ? arTopBtn.style.display : '';
    if (arTopBtn) arTopBtn.style.display = 'none';

    const arBar = document.createElement('div');
    Object.assign(arBar.style, {
      position: 'absolute',
      left: '14px',
      right: '14px',
      bottom: '20px',
      zIndex: '20',
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '8px',
      pointerEvents: 'none'
    });

    const tip = document.createElement('span');
    tip.textContent = '1 dedo gira · 2 dedos ajustam tamanho';
    Object.assign(tip.style, {
      padding: '8px 12px',
      borderRadius: '999px',
      background: 'rgba(14, 14, 13, 0.82)',
      border: '1px solid rgba(255, 255, 255, 0.16)',
      color: '#f3eee5',
      font: '500 12px system-ui',
      backdropFilter: 'blur(8px)'
    });

    const btnGroup = document.createElement('div');
    Object.assign(btnGroup.style, {
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      pointerEvents: 'auto',
      marginLeft: 'auto'
    });

    if (hasMultipleBackCams) {
      const lensBtn = document.createElement('button');
      lensBtn.type = 'button';
      lensBtn.textContent = 'Lente: 1x';
      Object.assign(lensBtn.style, {
        padding: '10px 14px',
        border: '1px solid rgba(255, 255, 255, 0.22)',
        borderRadius: '999px',
        background: 'rgba(23, 23, 22, 0.88)',
        color: '#f3eee5',
        font: '600 13px system-ui',
        cursor: 'pointer',
        backdropFilter: 'blur(8px)'
      });
      lensBtn.addEventListener('click', async () => {
        usingUltra = !usingUltra;
        lensBtn.textContent = usingUltra ? 'Lente: 0.5x' : 'Lente: 1x';
        try {
          const next = await getRearCameraStream(usingUltra);
          stream.getTracks().forEach((t) => t.stop());
          stream = next.stream;
          video.srcObject = stream;
          video.play().catch(() => {});
        } catch (_) {}
      });
      btnGroup.appendChild(lensBtn);
    }

    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Sair do AR';
    Object.assign(close.style, {
      padding: '10px 18px',
      border: '0',
      borderRadius: '999px',
      background: '#c9a266',
      color: '#17130d',
      font: '600 14px system-ui',
      cursor: 'pointer',
      boxShadow: '0 8px 20px rgba(0,0,0,0.45)'
    });

    btnGroup.appendChild(close);
    arBar.appendChild(tip);
    arBar.appendChild(btnGroup);
    stage.insertBefore(video, stage.firstChild);
    stage.appendChild(arBar);

    const plinthWas = plinth ? plinth.visible : true;
    if (plinth) plinth.visible = false;

    const resizeAR = () => {
      const w = Math.max(window.innerWidth, 1);
      const h = Math.max(window.innerHeight, 1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };

    resizeAR();
    frameFurnitureInAR(camera, controls, furnitureRoot);
    renderer.render(scene, camera);
    window.addEventListener('resize', resizeAR);

    // Loop dedicado durante o AR para garantir 60fps mesmo se o observer pausar
    let arRaf = 0;
    const renderARLoop = () => {
      if (stage.dataset.arOpen !== '1') return;
      arRaf = requestAnimationFrame(renderARLoop);
      if (controls && typeof controls.update === 'function') controls.update();
      renderer.render(scene, camera);
    };
    renderARLoop();

    const end = () => {
      cancelAnimationFrame(arRaf);
      window.removeEventListener('resize', resizeAR);
      delete stage.dataset.arOpen;
      document.body.classList.remove('ar-active');
      stream.getTracks().forEach((t) => t.stop());
      video.remove();
      arBar.remove();

      if (stageHint) stageHint.style.display = prevHintDisplay;
      if (arTopBtn) arTopBtn.style.display = prevArBtnDisplay;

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
      if (controls) {
        controls.minDistance = prevMinDist;
        controls.maxDistance = prevMaxDist;
        controls.maxPolarAngle = prevMaxPolar;
        if (controls.target && prevTarget) controls.target.copy(prevTarget);
        if (typeof controls.update === 'function') controls.update();
      }

      if (plinth) plinth.visible = plinthWas;
      if (ctx && typeof ctx.onAfterCapture === 'function') ctx.onAfterCapture();
      window.dispatchEvent(new Event('resize'));
    };

    close.addEventListener('click', end, { once: true });
  }

  return { openARMode, open360Studio };
}

export default initARAnd360;
