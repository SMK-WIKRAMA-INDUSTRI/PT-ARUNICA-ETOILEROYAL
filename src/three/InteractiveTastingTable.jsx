import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
import { detectWebGL, useReducedMotion } from '../hooks.js';
import { imageFor } from '../foodImages.js';
import { useI18n } from '../i18n.jsx';
import {
  createBrushedBronzeTexture,
  createChargerProfile,
  createClocheProfile,
  createMarquinaTextures,
  paintCircularDishTexture
} from './materials.js';

export default function InteractiveTastingTable({ dishes = [], activeIndex = 0, onSelectDish }) {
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

  const dishSignature = dishes.map((d) => `${d.id}:${d.imageUrl || ''}`).join('|');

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
    const cleanups = [];
    const isMobile = window.innerWidth < 768;

    Promise.all([
      import('three'),
      import('three/examples/jsm/environments/RoomEnvironment.js')
    ]).then(([THREE, { RoomEnvironment }]) => {
      if (disposed || !hostRef.current) return;
      const container = hostRef.current;
      const width = container.clientWidth || 680;
      const height = container.clientHeight || 420;

      try {
        renderer = new THREE.WebGLRenderer({ antialias: !isMobile, alpha: true, powerPreference: 'high-performance' });
      } catch {
        setSupported(false);
        return;
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.8;

      const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);

      const key = new THREE.DirectionalLight('#FFE0B5', 2.8);
      key.position.set(4, 7, 5);
      key.castShadow = true;
      key.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024);
      key.shadow.bias = -0.0005;
      scene.add(key);

      const rim = new THREE.DirectionalLight('#A77B50', 1.6);
      rim.position.set(-5, 4, -4);
      scene.add(rim);

      const candleLight = new THREE.PointLight('#FFAE57', 1.9, 6);
      candleLight.position.set(0, 0.9, 0);
      scene.add(candleLight);

      const marquinaMap = createMarquinaTextures(THREE);
      const bronzeRough = createBrushedBronzeTexture(THREE);

      const bronzeMat = new THREE.MeshPhysicalMaterial({
        color: '#A77B50',
        metalness: 0.93,
        roughness: 0.25,
        roughnessMap: bronzeRough,
        clearcoat: 0.35
      });

      const porcelainMat = new THREE.MeshPhysicalMaterial({
        color: '#F1E9DD',
        roughness: 0.12,
        metalness: 0.02,
        clearcoat: 0.8
      });

      const tableGroup = new THREE.Group();
      scene.add(tableGroup);

      const tabletop = new THREE.Mesh(
        new THREE.CylinderGeometry(2.65, 2.68, 0.16, 64),
        new THREE.MeshPhysicalMaterial({
          map: marquinaMap,
          roughness: 0.26,
          metalness: 0.06,
          clearcoat: 0.55
        })
      );
      tabletop.position.y = -0.09;
      tabletop.receiveShadow = true;
      tableGroup.add(tabletop);

      const tableRim = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.024, 14, 88), bronzeMat);
      tableRim.rotation.x = Math.PI / 2;
      tableRim.position.y = -0.01;
      tableGroup.add(tableRim);

      // Center candle
      const centerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.06, 32), bronzeMat);
      centerBase.position.y = 0.02;
      tableGroup.add(centerBase);

      const candle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.06, 0.3, 20),
        new THREE.MeshStandardMaterial({ color: '#F1E9DD', roughness: 0.45 })
      );
      candle.position.y = 0.2;
      tableGroup.add(candle);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.026, 0.085, 12),
        new THREE.MeshBasicMaterial({ color: '#FFD38A' })
      );
      flame.position.y = 0.39;
      tableGroup.add(flame);

      // Porcelain charger plates with photographic dish inlays
      const radius = 1.66;
      const sharedChargerGeo = createChargerProfile(THREE, 0.46);
      const sharedWellGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.008, 40);
      const dishNodes = dishes.map((dish, idx) => {
        const angle = (idx / dishes.length) * Math.PI * 2;
        const g = new THREE.Group();
        const plate = new THREE.Mesh(sharedChargerGeo, porcelainMat);
        plate.castShadow = true;
        plate.receiveShadow = true;
        g.add(plate);

        const trim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.007, 10, 40), bronzeMat);
        trim.rotation.x = Math.PI / 2;
        trim.position.y = 0.04;
        g.add(trim);

        const wellMat = new THREE.MeshPhysicalMaterial({
          roughness: 0.22,
          clearcoat: 0.45
        });
        wellMat.map = paintCircularDishTexture(THREE, imageFor(dish, idx, 500), (loadedTex) => {
          if (disposed) { loadedTex.dispose(); return; }
          wellMat.map?.dispose?.();
          wellMat.map = loadedTex;
          wellMat.needsUpdate = true;
          state.needsRender = true;
        });

        const well = new THREE.Mesh(sharedWellGeo, wellMat);
        well.position.y = 0.015;
        g.add(well);

        g.position.set(Math.sin(angle) * radius, 0.0, Math.cos(angle) * radius);
        g.userData = { index: idx };
        g.traverse((child) => { child.userData.index = idx; });
        tableGroup.add(g);
        return { mesh: g, angle };
      });

      // Selection ring + Sculpted Cloche
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.48, 0.53, 48),
        new THREE.MeshBasicMaterial({ color: '#A77B50', side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.004;
      tableGroup.add(ring);

      const cloche = new THREE.Group();
      const clocheDome = new THREE.Mesh(createClocheProfile(THREE, 0.39, 0.3), bronzeMat);
      cloche.add(clocheDome);
      const clocheKnob = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 12, 24), bronzeMat);
      clocheKnob.position.y = 0.37;
      cloche.add(clocheKnob);
      tableGroup.add(cloche);

      const state = {
        yaw: 0,
        targetYaw: 0,
        pitch: 0.62,
        targetPitch: 0.62,
        distance: 5.2,
        targetDistance: 5.2,
        dragging: false,
        moved: false,
        lastX: 0,
        lastY: 0,
        clocheY: clocheRaisedRef.current ? 0.56 : 0.015,
        needsRender: true
      };

      const focusDish = (idx) => {
        const node = dishNodes[idx];
        if (!node) return;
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
          state.targetDistance = 5.2;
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

      const dom = renderer.domElement;
      const onPointerDown = (e) => {
        state.dragging = true;
        state.moved = false;
        state.lastX = e.clientX;
        state.lastY = e.clientY;
        dom.setPointerCapture?.(e.pointerId);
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
          dom.style.cursor = idx >= 0 ? 'pointer' : 'grab';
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
      const onContextLost = (e) => {
        e.preventDefault();
        setSupported(false);
      };

      dom.addEventListener('pointerdown', onPointerDown);
      dom.addEventListener('pointermove', onPointerMove);
      dom.addEventListener('pointerup', onPointerUp);
      dom.addEventListener('wheel', onWheel, { passive: false });
      dom.addEventListener('webglcontextlost', onContextLost);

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
        const targetClocheY = clocheRaisedRef.current ? 0.56 : 0.015;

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
            const targetScale = idx === activeIdxRef.current ? 1.14 : 0.96;
            const cur = node.mesh.scale.x;
            node.mesh.scale.setScalar(cur + (targetScale - cur) * 0.12);
          });

          renderer.render(scene, camera);
          state.needsRender = false;
        }
      };
      rafId = requestAnimationFrame(renderLoop);

      cleanups.push(
        () => cancelAnimationFrame(rafId),
        () => dom.removeEventListener('pointerdown', onPointerDown),
        () => dom.removeEventListener('pointermove', onPointerMove),
        () => dom.removeEventListener('pointerup', onPointerUp),
        () => dom.removeEventListener('wheel', onWheel),
        () => dom.removeEventListener('webglcontextlost', onContextLost),
        () => ro.disconnect(),
        () => {
          scene.traverse((obj) => {
            obj.geometry?.dispose?.();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose?.());
            else obj.material?.dispose?.();
          });
          marquinaMap.dispose();
          bronzeRough.dispose();
          envRT.dispose();
          pmrem.dispose();
          renderer?.dispose();
        }
      );
    }).catch(() => {
      if (!disposed) setSupported(false);
    });

    return () => {
      disposed = true;
      cleanups.forEach((fn) => fn());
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
            <Sparkles size={13} aria-hidden="true" />
            <span>{clocheRaised ? t('replaceCloche') : t('liftCloche')}</span>
          </button>
          <button type="button" className="stage-tool-btn" onClick={() => controlsApiRef.current.zoomBy(-0.55)} aria-label="Zoom in">
            <ZoomIn size={13} aria-hidden="true" />
          </button>
          <button type="button" className="stage-tool-btn" onClick={() => controlsApiRef.current.zoomBy(0.55)} aria-label="Zoom out">
            <ZoomOut size={13} aria-hidden="true" />
          </button>
          <button type="button" className="stage-tool-btn" onClick={() => controlsApiRef.current.reset()} aria-label={t('resetView')}>
            <RotateCcw size={13} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div ref={hostRef} className="dining-stage-canvas" />

      <div className="dining-stage-footer">
        <span className="dining-stage-hint">{t('table3dHint')}</span>
        <div className="dining-stage-stepper">
          <button type="button" className="stage-tool-btn" onClick={prevDish} aria-label={t('stepPrev')}>
            <ChevronLeft size={13} aria-hidden="true" />
          </button>
          <span className="dining-course-counter">
            {t('courseLabel')} {String(activeIndex + 1).padStart(2, '0')} / {String(dishes.length).padStart(2, '0')}
          </span>
          <button type="button" className="stage-tool-btn" onClick={nextDish} aria-label={t('stepNext')}>
            <ChevronRight size={13} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
