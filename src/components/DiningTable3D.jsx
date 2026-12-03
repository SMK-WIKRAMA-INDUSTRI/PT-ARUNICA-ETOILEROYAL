import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Sparkles, ZoomIn, ZoomOut, ChevronLeft, ChevronRight } from 'lucide-react';
import { detectWebGL, useReducedMotion } from '../hooks.js';
import { useI18n } from '../i18n.jsx';

function buildTableTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(512, 512, 60, 512, 512, 512);
  grad.addColorStop(0, '#221B17');
  grad.addColorStop(0.6, '#151210');
  grad.addColorStop(1, '#0D0B0A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle Nero Marquina veining
  for (let i = 0; i < 24; i += 1) {
    ctx.beginPath();
    let x = (i * 73) % 1024;
    let y = 0;
    ctx.moveTo(x, y);
    while (y < 1024) {
      y += 32;
      x += Math.sin(y * 0.015 + i * 0.7) * 26;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = i % 4 === 0 ? 'rgba(197, 164, 109, 0.14)' : 'rgba(245, 240, 231, 0.05)';
    ctx.lineWidth = i % 4 === 0 ? 2 : 1;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDishMesh(THREE, dishType, goldMat) {
  const group = new THREE.Group();

  // Porcelain plate
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.32, 0.035, 36),
    new THREE.MeshPhysicalMaterial({
      color: '#F5F0E7',
      roughness: 0.16,
      metalness: 0.03,
      clearcoat: 0.7,
      clearcoatRoughness: 0.12
    })
  );
  plate.castShadow = true;
  plate.receiveShadow = true;
  group.add(plate);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.008, 10, 40), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.018;
  group.add(rim);

  const type = String(dishType || 'wagyu');
  if (type === 'berry_drink' || type === 'drink') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.04, 0.16, 16), goldMat);
    stem.position.y = 0.1;
    group.add(stem);
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.04, 0.18, 24),
      new THREE.MeshPhysicalMaterial({ color: '#701F2D', roughness: 0.1, transmission: 0.35, thickness: 0.2, clearcoat: 0.9 })
    );
    bowl.position.y = 0.24;
    bowl.castShadow = true;
    group.add(bowl);
  } else if (type === 'fondant' || type === 'pistachio' || type === 'dessert' || type === 'brulee') {
    const cake = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.17, 0.12, 24),
      new THREE.MeshStandardMaterial({
        color: type === 'pistachio' ? '#587853' : '#2C1712',
        roughness: 0.42
      })
    );
    cake.position.y = 0.08;
    cake.castShadow = true;
    group.add(cake);
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 14), goldMat);
    pearl.position.set(0, 0.15, 0);
    group.add(pearl);
  } else if (type === 'tomahawk') {
    const rib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.18, 0.08, 24),
      new THREE.MeshStandardMaterial({ color: '#471B17', roughness: 0.36 })
    );
    rib.scale.set(1.25, 1, 0.9);
    rib.position.set(-0.04, 0.06, 0);
    rib.castShadow = true;
    group.add(rib);
    const bone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.026, 0.34, 12),
      new THREE.MeshStandardMaterial({ color: '#EAE1D3', roughness: 0.5 })
    );
    bone.rotation.z = Math.PI / 2.2;
    bone.position.set(0.15, 0.06, 0.05);
    group.add(bone);
  } else {
    const steak = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.19, 0.085, 24),
      new THREE.MeshStandardMaterial({ color: '#3F1714', roughness: 0.34 })
    );
    steak.scale.set(1.2, 1, 0.85);
    steak.position.y = 0.062;
    steak.castShadow = true;
    group.add(steak);
    const butter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.025, 16),
      new THREE.MeshStandardMaterial({ color: '#E4D1A1', roughness: 0.25 })
    );
    butter.position.set(0.02, 0.115, 0);
    group.add(butter);
    if (type === 'royal_experience') {
      const garnish = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), goldMat);
      garnish.position.set(-0.08, 0.12, 0.06);
      group.add(garnish);
    }
  }

  return group;
}

export default function DiningTable3D({ dishes = [], activeIndex = 0, onSelectDish }) {
  const { t } = useI18n();
  const hostRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const [supported, setSupported] = useState(true);
  const [clocheRaised, setClocheRaised] = useState(true);

  const activeIdxRef = useRef(activeIndex);
  activeIdxRef.current = activeIndex;
  const clocheRaisedRef = useRef(clocheRaised);
  clocheRaisedRef.current = clocheRaised;
  const onSelectRef = useRef(onSelectDish);
  onSelectRef.current = onSelectDish;
  const controlsApiRef = useRef({ zoomBy: () => {}, reset: () => {}, requestRender: () => {} });

  const dishSignature = dishes.map((d) => `${d.id}:${d.dishType}`).join('|');

  useEffect(() => {
    controlsApiRef.current.requestRender();
  }, [activeIndex, clocheRaised]);

  useEffect(() => {
    if (reducedMotion || !detectWebGL() || !dishes.length) {
      if (!detectWebGL()) setSupported(false);
      return undefined;
    }

    let disposed = false;
    let rafId = 0;
    let renderer = null;
    let cleanupFns = [];

    import('three').then((THREE) => {
      if (disposed || !hostRef.current) return;
      const container = hostRef.current;
      const width = container.clientWidth || 680;
      const height = container.clientHeight || 420;

      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      } catch {
        setSupported(false);
        return;
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);

      // Lighting
      scene.add(new THREE.HemisphereLight('#E4D1A1', '#140E0C', 0.72));
      const key = new THREE.DirectionalLight('#FFDCA8', 3.2);
      key.position.set(4, 7, 5);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0005;
      scene.add(key);

      const rim = new THREE.DirectionalLight('#C5A46D', 1.6);
      rim.position.set(-5, 4, -4);
      scene.add(rim);

      const candleLight = new THREE.PointLight('#FFAE57', 2.2, 6);
      candleLight.position.set(0, 0.85, 0);
      scene.add(candleLight);

      const goldMat = new THREE.MeshPhysicalMaterial({
        color: '#C5A46D',
        metalness: 0.9,
        roughness: 0.22,
        clearcoat: 0.35
      });

      const tableTex = buildTableTexture(THREE);
      const tableGroup = new THREE.Group();
      scene.add(tableGroup);

      // Marble tabletop
      const tabletop = new THREE.Mesh(
        new THREE.CylinderGeometry(2.55, 2.58, 0.16, 72),
        new THREE.MeshPhysicalMaterial({
          map: tableTex,
          roughness: 0.26,
          metalness: 0.06,
          clearcoat: 0.55,
          clearcoatRoughness: 0.18
        })
      );
      tabletop.position.y = -0.09;
      tabletop.receiveShadow = true;
      tableGroup.add(tabletop);

      const tableRim = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.025, 16, 96), goldMat);
      tableRim.rotation.x = Math.PI / 2;
      tableRim.position.y = -0.01;
      tableGroup.add(tableRim);

      // Centerpiece candle base
      const centerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.06, 32), goldMat);
      centerBase.position.y = 0.02;
      tableGroup.add(centerBase);

      const candle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.065, 0.28, 20),
        new THREE.MeshStandardMaterial({ color: '#F5F0E7', roughness: 0.4 })
      );
      candle.position.y = 0.19;
      tableGroup.add(candle);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.03, 0.09, 12),
        new THREE.MeshBasicMaterial({ color: '#FFD27D' })
      );
      flame.position.y = 0.37;
      tableGroup.add(flame);

      // Dish nodes arranged around the tasting table
      const radius = 1.62;
      const dishNodes = dishes.map((dish, idx) => {
        const angle = (idx / dishes.length) * Math.PI * 2;
        const mesh = createDishMesh(THREE, dish.dishType, goldMat);
        mesh.position.set(Math.sin(angle) * radius, 0.02, Math.cos(angle) * radius);
        mesh.userData = { index: idx };
        mesh.traverse((child) => { child.userData.index = idx; });
        tableGroup.add(mesh);
        return { mesh, angle };
      });

      // Active highlight ring + cloche
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.46, 0.52, 48),
        new THREE.MeshBasicMaterial({ color: '#C5A46D', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.005;
      tableGroup.add(ring);

      const cloche = new THREE.Group();
      const clocheDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.41, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshPhysicalMaterial({ color: '#C5A46D', metalness: 0.88, roughness: 0.22, clearcoat: 0.4, transparent: true, opacity: 0.92 })
      );
      clocheDome.scale.set(1, 0.78, 1);
      cloche.add(clocheDome);
      const clocheKnob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 16), goldMat);
      clocheKnob.position.y = 0.34;
      cloche.add(clocheKnob);
      tableGroup.add(cloche);

      // Camera orbit state
      const state = {
        yaw: 0,
        targetYaw: 0,
        pitch: 0.62,
        targetPitch: 0.62,
        distance: 5.1,
        targetDistance: 5.1,
        dragging: false,
        moved: false,
        lastX: 0,
        lastY: 0,
        clocheY: clocheRaisedRef.current ? 0.52 : 0.02,
        needsRender: true
      };

      const focusDish = (idx) => {
        const node = dishNodes[idx];
        if (!node) return;
        // Shortest angular path so selected dish faces front
        const desired = -node.angle;
        const diff = Math.atan2(Math.sin(desired - state.targetYaw), Math.cos(desired - state.targetYaw));
        state.targetYaw += diff;
        state.needsRender = true;
      };
      focusDish(activeIdxRef.current);

      controlsApiRef.current = {
        zoomBy: (delta) => {
          state.targetDistance = Math.max(3.6, Math.min(7.2, state.targetDistance + delta));
          state.needsRender = true;
        },
        reset: () => {
          state.targetPitch = 0.62;
          state.targetDistance = 5.1;
          focusDish(activeIdxRef.current);
        },
        requestRender: () => {
          focusDish(activeIdxRef.current);
          state.needsRender = true;
        }
      };

      const raycaster = new THREE.Raycaster();
      const pointerVec = new THREE.Vector2();

      const pickAt = (clientX, clientY) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerVec.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointerVec.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerVec, camera);
        const hits = raycaster.intersectObjects(dishNodes.map((n) => n.mesh), true);
        return hits.length ? hits[0].object.userData.index : -1;
      };

      const onPointerDown = (e) => {
        state.dragging = true;
        state.moved = false;
        state.lastX = e.clientX;
        state.lastY = e.clientY;
        renderer.domElement.setPointerCapture?.(e.pointerId);
      };

      const onPointerMove = (e) => {
        if (state.dragging) {
          const dx = e.clientX - state.lastX;
          const dy = e.clientY - state.lastY;
          if (Math.abs(dx) + Math.abs(dy) > 3) state.moved = true;
          state.targetYaw += dx * 0.008;
          state.targetPitch = Math.max(0.35, Math.min(1.12, state.targetPitch + dy * 0.005));
          state.lastX = e.clientX;
          state.lastY = e.clientY;
          state.needsRender = true;
        } else {
          const idx = pickAt(e.clientX, e.clientY);
          renderer.domElement.style.cursor = idx >= 0 ? 'pointer' : 'grab';
        }
      };

      const onPointerUp = (e) => {
        if (!state.dragging) return;
        state.dragging = false;
        if (!state.moved) {
          const idx = pickAt(e.clientX, e.clientY);
          if (idx >= 0) onSelectRef.current?.(idx);
        }
      };

      const onWheel = (e) => {
        e.preventDefault();
        controlsApiRef.current.zoomBy(e.deltaY * 0.0025);
      };

      const dom = renderer.domElement;
      dom.addEventListener('pointerdown', onPointerDown);
      dom.addEventListener('pointermove', onPointerMove);
      dom.addEventListener('pointerup', onPointerUp);
      dom.addEventListener('wheel', onWheel, { passive: false });

      const ro = new ResizeObserver(() => {
        const w = container.clientWidth || 680;
        const h = container.clientHeight || 420;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        state.needsRender = true;
      });
      ro.observe(container);

      const renderLoop = () => {
        if (disposed) return;
        rafId = requestAnimationFrame(renderLoop);

        const activeNode = dishNodes[activeIdxRef.current] || dishNodes[0];
        const targetClocheY = clocheRaisedRef.current ? 0.56 : 0.02;

        const dYaw = Math.abs(state.targetYaw - state.yaw);
        const dPitch = Math.abs(state.targetPitch - state.pitch);
        const dDist = Math.abs(state.targetDistance - state.distance);
        const dCloche = Math.abs(targetClocheY - state.clocheY);

        if (state.needsRender || dYaw > 0.0008 || dPitch > 0.0008 || dDist > 0.001 || dCloche > 0.001) {
          state.yaw += (state.targetYaw - state.yaw) * 0.1;
          state.pitch += (state.targetPitch - state.pitch) * 0.1;
          state.distance += (state.targetDistance - state.distance) * 0.1;
          state.clocheY += (targetClocheY - state.clocheY) * 0.1;

          tableGroup.rotation.y = state.yaw;
          camera.position.set(
            0,
            Math.sin(state.pitch) * state.distance + 0.35,
            Math.cos(state.pitch) * state.distance
          );
          camera.lookAt(0, 0.1, 0);

          if (activeNode) {
            ring.position.x = activeNode.mesh.position.x;
            ring.position.z = activeNode.mesh.position.z;
            cloche.position.set(activeNode.mesh.position.x, state.clocheY, activeNode.mesh.position.z);
          }

          dishNodes.forEach((node, idx) => {
            const targetScale = idx === activeIdxRef.current ? 1.15 : 0.96;
            const cur = node.mesh.scale.x;
            const next = cur + (targetScale - cur) * 0.12;
            node.mesh.scale.setScalar(next);
          });

          renderer.render(scene, camera);
          state.needsRender = false;
        }
      };
      rafId = requestAnimationFrame(renderLoop);

      cleanupFns = [
        () => cancelAnimationFrame(rafId),
        () => dom.removeEventListener('pointerdown', onPointerDown),
        () => dom.removeEventListener('pointermove', onPointerMove),
        () => dom.removeEventListener('pointerup', onPointerUp),
        () => dom.removeEventListener('wheel', onWheel),
        () => ro.disconnect(),
        () => {
          scene.traverse((obj) => {
            obj.geometry?.dispose?.();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose?.());
            else obj.material?.dispose?.();
          });
          tableTex.dispose();
          renderer?.dispose();
        }
      ];
    }).catch(() => {
      if (!disposed) setSupported(false);
    });

    return () => {
      disposed = true;
      cleanupFns.forEach((fn) => fn());
    };
  }, [reducedMotion, dishSignature, dishes.length]);

  if (!supported || reducedMotion || !dishes.length) {
    return null;
  }

  const prevDish = () => onSelectDish?.((activeIndex - 1 + dishes.length) % dishes.length);
  const nextDish = () => onSelectDish?.((activeIndex + 1) % dishes.length);

  return (
    <div className="dining-stage" aria-label={t('table3dEyebrow')}>
      <div className="dining-stage-hud">
        <span className="dining-stage-eyebrow">{t('table3dEyebrow')}</span>
        <div className="dining-stage-controls">
          <button type="button" className="stage-tool-btn" onClick={() => setClocheRaised((v) => !v)} aria-pressed={!clocheRaised}>
            <Sparkles size={14} aria-hidden="true" />
            <span>{clocheRaised ? t('replaceCloche') : t('liftCloche')}</span>
          </button>
          <button type="button" className="stage-tool-btn" onClick={() => controlsApiRef.current.zoomBy(-0.55)} aria-label="Zoom in">
            <ZoomIn size={14} aria-hidden="true" />
          </button>
          <button type="button" className="stage-tool-btn" onClick={() => controlsApiRef.current.zoomBy(0.55)} aria-label="Zoom out">
            <ZoomOut size={14} aria-hidden="true" />
          </button>
          <button type="button" className="stage-tool-btn" onClick={() => controlsApiRef.current.reset()} aria-label={t('resetView')}>
            <RotateCcw size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div ref={hostRef} className="dining-stage-canvas" />

      <div className="dining-stage-footer">
        <span className="dining-stage-hint">{t('table3dHint')}</span>
        <div className="dining-stage-stepper">
          <button type="button" className="stage-tool-btn" onClick={prevDish} aria-label={t('stepPrev')}>
            <ChevronLeft size={14} aria-hidden="true" />
          </button>
          <span className="dining-course-counter">
            {t('courseLabel')} {String(activeIndex + 1).padStart(2, '0')} / {String(dishes.length).padStart(2, '0')}
          </span>
          <button type="button" className="stage-tool-btn" onClick={nextDish} aria-label={t('stepNext')}>
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
