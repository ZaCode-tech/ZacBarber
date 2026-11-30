import * as THREE from 'three';
import { S } from '../core/core-state.js';
import { camera, container, controls, furnitureRoot, renderer, scene } from '../core/core-scene.js';
import { assemblyStatus, doorsBtnText, explodeRange, syncPartsTransformsImmediate } from './app-engine.js';
import { brush3D, paintSplashes } from '../core/core-paint3d.js';
import { ledStripMat } from '../core/core-materials.js';
import { woodDust } from '../core/core-dust.js';
import { updateDetailedCalloutsProjection } from '../mode/mode-detail.js';
import { initPaintBucketsUI } from '../mode/mode-painter.js';

/* ==========================================================================
   11. LOOP PRINCIPAL DE ANIMAÇÃO (60 FPS)
   ========================================================================== */
export const clock = new THREE.Clock();

if (container) {
  new IntersectionObserver(([e]) => {
    S.stageVisible = e.isIntersecting;
    if ((S.stageVisible || S.isAROr360Active) && !S.rafId) {
      clock.getDelta();
      animate();
    }
  }).observe(container);
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && (S.stageVisible || S.isAROr360Active) && !S.rafId) {
    clock.getDelta();
    animate();
  }
});

export function animate() {
  if ((!S.stageVisible && !S.isAROr360Active) || document.hidden) {
    S.rafId = 0;
    return;
  }
  S.rafId = requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  if (S.isAutoBuilding) {
    S.assemblyProgress += delta * 0.45;
    if (S.assemblyProgress >= 1) {
      S.assemblyProgress = 1;
      S.isAutoBuilding = false;
      if (assemblyStatus) {
        assemblyStatus.textContent = S.detailModeActive ? 'Expandido (cm / m)' : 'Montado';
      }
    }
    if (explodeRange) explodeRange.value = Math.round((1 - S.assemblyProgress) * 100);
  } else {
    S.assemblyProgress += (S.targetAssembly - S.assemblyProgress) * Math.min(1, delta * 7.5);
  }

  S.interactiveOpenables.forEach((item) => {
    item.currentProgress += (item.targetProgress - item.currentProgress) * Math.min(1, delta * 8.5);
  });

  syncPartsTransformsImmediate();

  if (brush3D.visible) {
    if (S.brushSweepTimer > 0) {
      S.brushSweepTimer -= delta;
      brush3D.rotation.z = -0.45 + Math.sin(elapsed * 32) * 0.35;
    } else {
      brush3D.rotation.z = -0.45 + Math.sin(elapsed * 4) * 0.08;
    }
  }

  for (let i = paintSplashes.length - 1; i >= 0; i--) {
    const sp = paintSplashes[i];
    sp.life -= delta;
    sp.vel.y -= 2.2 * delta;
    sp.mesh.position.addScaledVector(sp.vel, delta);
    sp.mesh.scale.setScalar(Math.max(0.01, sp.life / 0.45));
    if (sp.life <= 0) {
      scene.remove(sp.mesh);
      if (sp.mat) sp.mat.dispose();
      paintSplashes.splice(i, 1);
    }
  }

  if (S.hasLedFeature && S.ledLight) {
    const targetGlow = S.assemblyProgress > 0.78 ? 1.8 : 0;
    S.ledLight.intensity += (targetGlow - S.ledLight.intensity) * Math.min(1, delta * 4);
    ledStripMat.emissiveIntensity = S.ledLight.intensity;
    if (doorsBtnText) {
      doorsBtnText.textContent = S.ledLight.intensity > 1 ? 'Suavizar LED' : 'Acender LED';
    }
  }

  if (!S.isAROr360Active) {
    woodDust.rotation.y = elapsed * 0.04;
    furnitureRoot.position.y = Math.sin(elapsed * 1.1) * 0.004;
  } else {
    furnitureRoot.position.y = 0;
  }

  controls.update();
  renderer.render(scene, camera);

  if (!S.isAROr360Active) {
    updateDetailedCalloutsProjection();
  }
}

function resizeStage() {
  if (!container) return;
  if (S.isAROr360Active || document.body.classList.contains('ar-active')) {
    const w = Math.max(window.innerWidth, 1);
    const h = Math.max(window.innerHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.render(scene, camera);
    return;
  }
  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  renderer.render(scene, camera);
}

window.addEventListener('resize', resizeStage);
resizeStage();
initPaintBucketsUI();

S.stageVisible = true;
if (!S.rafId) {
  clock.getDelta();
  animate();
}
