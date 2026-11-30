import * as THREE from 'three';

// AR simples (câmera traseira) e exportação 360° interativa do móvel.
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

  function frameFurnitureInView(camera, controls, furnitureRoot) {
    if (!camera || !furnitureRoot) return;
    furnitureRoot.visible = true;
    furnitureRoot.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(furnitureRoot);
    if (box.isEmpty()) return;

    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.8);
    const fov = THREE.MathUtils.degToRad(camera.fov || 38);
    const dist = (maxDim / (2 * Math.tan(fov / 2))) * 1.65;

    if (controls && controls.target) {
      controls.target.copy(center);
      camera.position.set(
        center.x + dist * 0.55,
        center.y + size.y * 0.28,
        center.z + dist * 0.95
      );
      controls.update();
    } else {
      camera.position.set(center.x + dist * 0.55, center.y + size.y * 0.28, center.z + dist * 0.95);
      camera.lookAt(center);
    }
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

  // ---------- AR simples: câmera traseira ao fundo e o móvel 3D realista por cima ----------
  async function openARMode() {
    const scene = getScene();
    const camera = getCamera();
    const renderer = getRenderer();
    const controls = getControls();
    const furnitureRoot = getFurnitureRoot();
    const plinth = getPlinth();

    if (!scene || !camera || !renderer || !renderer.domElement) {
      console.warn('[ZacFurniture] Renderizador 3D indisponível para o modo AR.');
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

    // Garante que existe um móvel 3D construído antes de abrir a câmera
    if (furnitureRoot && furnitureRoot.children.length === 0) {
      document.getElementById('generateFurnitureBtn')?.click();
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
    } catch (e) {
      alert('Não foi possível abrir a câmera. Permita o acesso à câmera nas configurações do navegador.');
      return;
    }

    stage.dataset.arOpen = '1';
    document.body.classList.add('ar-active');
    if (ctx && typeof ctx.onBeforeCapture === 'function') ctx.onBeforeCapture();

    const prevStageStyle = stage.getAttribute('style') || '';
    const prevHolderStyle = holder.getAttribute('style') || '';
    const prevCanvasStyle = renderer.domElement.getAttribute('style') || '';
    const prevSceneBg = scene.background;
    const prevCamPos = camera.position.clone();
    const prevTarget = controls && controls.target ? controls.target.clone() : null;

    // Fundo 100% transparente no Three.js para revelar a câmera atrás do móvel 3D
    scene.background = null;
    renderer.setClearColor(0x000000, 0);

    Object.assign(stage.style, {
      position: 'fixed',
      inset: '0',
      width: '100vw',
      height: '100vh',
      zIndex: '9999',
      borderRadius: '0',
      background: '#000'
    });

    // Mantém o canvas 3D acima do vídeo da câmera
    Object.assign(holder.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      zIndex: '3',
      pointerEvents: 'auto',
      touchAction: 'none'
    });

    Object.assign(renderer.domElement.style, {
      position: 'relative',
      zIndex: '3',
      width: '100%',
      height: '100%',
      background: 'transparent'
    });

    const video = document.createElement('video');
    Object.assign(video, {
      srcObject: stream,
      autoplay: true,
      playsInline: true,
      muted: true
    });
    Object.assign(video.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      zIndex: '1',
      pointerEvents: 'none'
    });

    const stageHint = stage.querySelector('.stage-hint');
    const prevHintDisplay = stageHint ? stageHint.style.display : '';
    if (stageHint) stageHint.style.display = 'none';

    const arBar = document.createElement('div');
    Object.assign(arBar.style, {
      position: 'absolute',
      left: '14px',
      right: '14px',
      bottom: '18px',
      zIndex: '10',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '10px',
      pointerEvents: 'none'
    });

    const tip = document.createElement('span');
    tip.textContent = 'Arraste para girar · Pinça para ajustar tamanho';
    Object.assign(tip.style, {
      padding: '8px 12px',
      borderRadius: '999px',
      background: 'rgba(14, 14, 13, 0.78)',
      border: '1px solid rgba(255, 255, 255, 0.14)',
      color: '#f3eee5',
      font: '500 12px system-ui',
      backdropFilter: 'blur(8px)'
    });

    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Sair do AR';
    Object.assign(close.style, {
      pointerEvents: 'auto',
      flexShrink: '0',
      padding: '10px 18px',
      border: '0',
      borderRadius: '999px',
      background: '#c9a266',
      color: '#17130d',
      font: '600 14px system-ui',
      cursor: 'pointer',
      boxShadow: '0 8px 20px rgba(0,0,0,0.45)'
    });

    arBar.appendChild(tip);
    arBar.appendChild(close);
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
    frameFurnitureInView(camera, controls, furnitureRoot);
    renderer.render(scene, camera);
    window.addEventListener('resize', resizeAR);

    const end = () => {
      window.removeEventListener('resize', resizeAR);
      delete stage.dataset.arOpen;
      document.body.classList.remove('ar-active');
      stream.getTracks().forEach((t) => t.stop());
      video.remove();
      arBar.remove();

      if (stageHint) stageHint.style.display = prevHintDisplay;

      if (prevStageStyle) stage.setAttribute('style', prevStageStyle);
      else stage.removeAttribute('style');

      if (prevHolderStyle) holder.setAttribute('style', prevHolderStyle);
      else holder.removeAttribute('style');

      if (prevCanvasStyle) renderer.domElement.setAttribute('style', prevCanvasStyle);
      else renderer.domElement.removeAttribute('style');

      scene.background = prevSceneBg;
      camera.position.copy(prevCamPos);
      if (controls && controls.target && prevTarget) {
        controls.target.copy(prevTarget);
        controls.update();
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
