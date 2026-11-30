// AR simples (câmera) e imagem 360° interativa do móvel. Se você já tem o seu ar-and-360.js, pode manter o seu.
export function initARAnd360(ctx) {
  const { scene, camera, renderer, furnitureRoot, plinth } = ctx;
  const spec = () => (ctx.getCurrentSpec && ctx.getCurrentSpec()) || {};
  const slug = (s) => String(s || 'movel').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // ---------- 360°: gira o móvel, tira 36 fotos e baixa uma página que o cliente gira com o dedo ----------
  function open360Studio() {
    if (ctx.onBeforeCapture) ctx.onBeforeCapture();
    const N = 36, frames = [], rot0 = furnitureRoot.rotation.y;
    const src = renderer.domElement, w = 720, h = Math.max(240, Math.round((w * src.clientHeight) / Math.max(1, src.clientWidth)));
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
    const g = tmp.getContext('2d');
    for (let i = 0; i < N; i++) {
      furnitureRoot.rotation.y = rot0 + (i * Math.PI * 2) / N;
      renderer.render(scene, camera);
      g.fillStyle = '#171716'; g.fillRect(0, 0, w, h);
      g.drawImage(src, 0, 0, w, h);
      frames.push(tmp.toDataURL('image/jpeg', 0.8));
    }
    furnitureRoot.rotation.y = rot0;
    if (ctx.onAfterCapture) ctx.onAfterCapture();
    const title = spec().displayTitle || 'Móvel ZacFurniture';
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
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // ---------- AR simples: câmera traseira ao fundo e o móvel por cima (gire e use o zoom para ajustar o tamanho) ----------
  async function openARMode() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { alert('Este navegador não permite abrir a câmera.'); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); } catch (e) { alert('Não foi possível abrir a câmera. Permita o acesso à câmera nas configurações do navegador.'); return; }
    if (ctx.onBeforeCapture) ctx.onBeforeCapture();
    const holder = renderer.domElement.parentElement, stage = holder.closest('.stage-viewport') || holder;
    const video = document.createElement('video');
    Object.assign(video, { srcObject: stream, autoplay: true, playsInline: true, muted: true });
    Object.assign(video.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover', zIndex: '0' });
    const close = document.createElement('button');
    close.textContent = 'Sair do AR';
    Object.assign(close.style, { position: 'absolute', right: '12px', bottom: '12px', zIndex: '9', padding: '10px 18px', border: '0', borderRadius: '999px', background: '#c9a266', color: '#17130d', font: '600 14px system-ui', cursor: 'pointer' });
    stage.insertBefore(video, stage.firstChild); stage.appendChild(close);
    const plinthWas = plinth ? plinth.visible : true;
    if (plinth) plinth.visible = false;
    if (stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
    const end = () => {
      stream.getTracks().forEach((t) => t.stop());
      video.remove(); close.remove();
      if (plinth) plinth.visible = plinthWas;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      if (ctx.onAfterCapture) ctx.onAfterCapture();
      window.dispatchEvent(new Event('resize'));
    };
    close.addEventListener('click', end);
    window.dispatchEvent(new Event('resize'));
  }

  return { openARMode, open360Studio };
}
