import { useEffect, useRef, useState } from 'react';
import { detectWebGL, useReducedMotion } from '../hooks.js';
import { imageFallbackUrl, imageFor } from '../foodImages.js';
import {
  createBrushedBronzeTexture,
  createChargerProfile,
  createClocheProfile,
  createGobletProfile,
  createMarquinaTextures,
  createSmokeMaterial,
  paintCircularDishTexture
} from './materials.js';

// Scroll-choreographed 3D luxury dining setting for the Hero & Culinary Reveal acts.
// Uses RoomEnvironment IBL reflections, LatheGeometry porcelain/bronze/crystal profiles,
// photographic dish plate inlays, GLSL charcoal smoke, and GSAP ScrollTrigger camera motion.
export default function SculpturalDiningStage({
  dish,
  clocheOpen = false,
  scrollTargetRef,
  onToggleCloche,
  onWebGLStatus
}) {
  const hostRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const [webglActive, setWebglActive] = useState(true);
  const clocheRef = useRef(clocheOpen);
  clocheRef.current = clocheOpen;
  const dishUrl = dish ? imageFor(dish, 0, 900) : imageFallbackUrl(900);
  const swapTextureRef = useRef(() => {});

  useEffect(() => {
    swapTextureRef.current(dishUrl);
  }, [dishUrl]);

  useEffect(() => {
    if (reducedMotion || !detectWebGL()) {
      setWebglActive(false);
      onWebGLStatus?.(false);
      return undefined;
    }

    let disposed = false;
    let rafId = 0;
    let renderer = null;
    const cleanups = [];
    const isMobile = window.innerWidth < 768;

    Promise.all([
      import('three'),
      import('three/examples/jsm/environments/RoomEnvironment.js'),
      import('gsap'),
      import('gsap/ScrollTrigger')
    ]).then(([THREE, { RoomEnvironment }, { gsap }, { ScrollTrigger }]) => {
      if (disposed || !hostRef.current) return;
      gsap.registerPlugin(ScrollTrigger);

      const container = hostRef.current;
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isMobile,
          alpha: true,
          powerPreference: 'high-performance'
        });
      } catch {
        setWebglActive(false);
        onWebGLStatus?.(false);
        return;
      }

      onWebGLStatus?.(true);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2('#11100F', 0.075);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.85;

      const camera = new THREE.PerspectiveCamera(isMobile ? 42 : 34, width / height, 0.1, 45);
      camera.position.set(0.35, 1.72, 4.65);

      // Dramatic directional culinary lighting
      const key = new THREE.DirectionalLight('#FFE0B5', 3.1);
      key.position.set(3.8, 6.2, 4.0);
      key.castShadow = true;
      key.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
      key.shadow.bias = -0.0004;
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = 18;
      scene.add(key);

      const oxbloodFill = new THREE.PointLight('#70232D', 2.4, 9);
      oxbloodFill.position.set(-3.2, 1.4, 2.2);
      scene.add(oxbloodFill);

      const rim = new THREE.DirectionalLight('#D9B98C', 2.0);
      rim.position.set(-4.2, 3.6, -4.5);
      scene.add(rim);

      const candleLight = new THREE.PointLight('#FFAF5A', 1.8, 5.5);
      candleLight.position.set(-1.35, 0.85, -0.65);
      scene.add(candleLight);

      const stage = new THREE.Group();
      scene.add(stage);

      const marquinaMap = createMarquinaTextures(THREE);
      const bronzeRough = createBrushedBronzeTexture(THREE);

      const bronzeMat = new THREE.MeshPhysicalMaterial({
        color: '#A77B50',
        metalness: 0.94,
        roughness: 0.25,
        roughnessMap: bronzeRough,
        clearcoat: 0.35,
        clearcoatRoughness: 0.2
      });

      const darkBronzeMat = new THREE.MeshStandardMaterial({
        color: '#6C4F34',
        metalness: 0.88,
        roughness: 0.34
      });

      const porcelainMat = new THREE.MeshPhysicalMaterial({
        color: '#F1E9DD',
        roughness: 0.12,
        metalness: 0.02,
        clearcoat: 0.85,
        clearcoatRoughness: 0.08
      });

      // Nero Marquina architectural tabletop
      const table = new THREE.Mesh(
        new THREE.CylinderGeometry(3.2, 3.24, 0.2, 72),
        new THREE.MeshPhysicalMaterial({
          map: marquinaMap,
          roughness: 0.24,
          metalness: 0.06,
          clearcoat: 0.6,
          clearcoatRoughness: 0.16
        })
      );
      table.position.y = -0.14;
      table.receiveShadow = true;
      stage.add(table);

      const tableBand = new THREE.Mesh(new THREE.TorusGeometry(3.21, 0.022, 16, 96), bronzeMat);
      tableBand.rotation.x = Math.PI / 2;
      tableBand.position.y = -0.04;
      stage.add(tableBand);

      // Porcelain Charger Plate (LatheGeometry)
      const charger = new THREE.Mesh(createChargerProfile(THREE, 1.12), porcelainMat);
      charger.position.y = -0.04;
      charger.castShadow = true;
      charger.receiveShadow = true;
      stage.add(charger);

      const chargerTrim = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.011, 12, 72), bronzeMat);
      chargerTrim.rotation.x = Math.PI / 2;
      chargerTrim.position.y = 0.052;
      stage.add(chargerTrim);

      // Photographic Dish Well Medallion
      const initialTex = paintCircularDishTexture(THREE, dishUrl, (loadedTex) => {
        if (disposed) { loadedTex.dispose(); return; }
        dishWellMat.map?.dispose?.();
        dishWellMat.map = loadedTex;
        dishWellMat.needsUpdate = true;
      });
      const dishWellMat = new THREE.MeshPhysicalMaterial({
        map: initialTex,
        roughness: 0.22,
        metalness: 0.04,
        clearcoat: 0.45,
        clearcoatRoughness: 0.14
      });
      const dishWell = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.015, 64), dishWellMat);
      dishWell.position.y = -0.012;
      dishWell.receiveShadow = true;
      stage.add(dishWell);

      swapTextureRef.current = (nextUrl) => {
        paintCircularDishTexture(THREE, nextUrl, (loadedTex) => {
          if (disposed) { loadedTex.dispose(); return; }
          dishWellMat.map?.dispose?.();
          dishWellMat.map = loadedTex;
          dishWellMat.needsUpdate = true;
        });
      };

      // Sculptural Burnished Bronze Cloche
      const clocheGroup = new THREE.Group();
      const dome = new THREE.Mesh(createClocheProfile(THREE, 0.86, 0.68), bronzeMat);
      dome.castShadow = true;
      clocheGroup.add(dome);

      const finialStem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 0.1, 24), darkBronzeMat);
      finialStem.position.y = 0.76;
      clocheGroup.add(finialStem);

      const finialRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 16, 36), bronzeMat);
      finialRing.position.y = 0.86;
      clocheGroup.add(finialRing);

      clocheGroup.position.set(0, 0.02, 0);
      stage.add(clocheGroup);

      // Forged Bronze Cutlery flanking the charger
      const knifeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.56, 16), bronzeMat);
      knifeHandle.rotation.x = Math.PI / 2;
      knifeHandle.position.set(1.42, -0.01, 0.28);
      knifeHandle.castShadow = true;
      stage.add(knifeHandle);

      const knifeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.065, 0.58), bronzeMat);
      knifeBlade.position.set(1.42, -0.012, -0.26);
      knifeBlade.castShadow = true;
      stage.add(knifeBlade);

      const forkHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.62, 16), bronzeMat);
      forkHandle.rotation.x = Math.PI / 2;
      forkHandle.position.set(-1.42, -0.01, 0.22);
      forkHandle.castShadow = true;
      stage.add(forkHandle);

      const forkHead = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.012, 0.26), bronzeMat);
      forkHead.position.set(-1.42, -0.02, -0.22);
      stage.add(forkHead);

      // Crystal Wine Goblet
      const goblet = new THREE.Mesh(
        createGobletProfile(THREE),
        new THREE.MeshPhysicalMaterial({
          color: '#F6F0E8',
          roughness: 0.05,
          metalness: 0.0,
          transmission: isMobile ? 0.45 : 0.78,
          thickness: 0.28,
          ior: 1.5
        })
      );
      goblet.position.set(1.38, -0.04, -0.82);
      goblet.castShadow = true;
      stage.add(goblet);

      // Taper Candle & Holder
      const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.08, 32), darkBronzeMat);
      holder.position.set(-1.35, 0.0, -0.65);
      stage.add(holder);

      const wax = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.052, 0.58, 24),
        new THREE.MeshStandardMaterial({ color: '#F1E9DD', roughness: 0.45 })
      );
      wax.position.set(-1.35, 0.32, -0.65);
      wax.castShadow = true;
      stage.add(wax);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.024, 0.08, 12),
        new THREE.MeshBasicMaterial({ color: '#FFD38A' })
      );
      flame.position.set(-1.35, 0.65, -0.65);
      stage.add(flame);

      // Custom GLSL rising charcoal smoke planes
      const smokePlanes = [];
      let smokeMat = null;
      if (!isMobile) {
        smokeMat = createSmokeMaterial(THREE);
        const smokeA = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.8), smokeMat);
        smokeA.position.set(0, 1.15, -1.2);
        scene.add(smokeA);
        smokePlanes.push(smokeA);
      }

      // Scroll-driven choreography state (GSAP ScrollTrigger)
      const scrollState = { progress: 0 };
      let st = null;
      if (scrollTargetRef?.current) {
        st = ScrollTrigger.create({
          trigger: scrollTargetRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.8,
          onUpdate: (self) => {
            scrollState.progress = self.progress;
          }
        });
      }

      // Damped pointer parallax & visibility throttling
      const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
      let visible = true;

      const onPointerMove = (e) => {
        pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
        pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      };
      window.addEventListener('pointermove', onPointerMove, { passive: true });

      const onResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      const ro = new ResizeObserver(onResize);
      ro.observe(container);

      const io = new IntersectionObserver(
        (entries) => { visible = entries[0]?.isIntersecting ?? true; },
        { threshold: 0.02 }
      );
      io.observe(container);

      const onContextLost = (e) => {
        e.preventDefault();
        setWebglActive(false);
        onWebGLStatus?.(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);

      let elapsed = 0;
      let last = performance.now();
      let clocheLift = 0.02;
      let clocheTilt = 0;

      const animate = (now) => {
        if (disposed) return;
        rafId = requestAnimationFrame(animate);
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (!visible || document.hidden) return;

        elapsed += dt;
        pointer.x += (pointer.tx - pointer.x) * 0.05;
        pointer.y += (pointer.ty - pointer.y) * 0.05;

        const p = scrollState.progress;
        const manualOpen = clocheRef.current ? 1 : 0;
        const revealFactor = Math.max(manualOpen, Math.min(1, Math.max(0, (p - 0.16) * 1.65)));

        const targetLift = 0.02 + revealFactor * 1.15;
        const targetTilt = revealFactor * 0.24;
        clocheLift += (targetLift - clocheLift) * 0.08;
        clocheTilt += (targetTilt - clocheTilt) * 0.08;

        clocheGroup.position.y = clocheLift + Math.sin(elapsed * 1.1) * 0.018 * revealFactor;
        clocheGroup.position.x = revealFactor * -0.45;
        clocheGroup.rotation.z = clocheTilt;

        // Scroll-choreographed camera arc + subtle pointer parallax
        const orbitYaw = p * 0.52 + pointer.x * 0.14;
        const camDist = 4.65 - p * 0.65;
        const camHeight = 1.48 + p * 1.18 - pointer.y * 0.14;
        camera.position.set(
          Math.sin(orbitYaw) * camDist + 0.35 * (1 - p),
          camHeight,
          Math.cos(orbitYaw) * camDist
        );
        camera.lookAt(-0.18 * (1 - p), 0.18 - p * 0.08, 0);

        // Candle flicker & smoke time
        candleLight.intensity = 1.65 + Math.sin(elapsed * 9.3) * 0.14 + Math.cos(elapsed * 14.1) * 0.08;
        flame.scale.y = 1 + Math.sin(elapsed * 11) * 0.08;
        if (smokeMat) smokeMat.uniforms.uTime.value = elapsed;

        renderer.render(scene, camera);
      };
      rafId = requestAnimationFrame(animate);

      cleanups.push(
        () => cancelAnimationFrame(rafId),
        () => st?.kill?.(),
        () => window.removeEventListener('pointermove', onPointerMove),
        () => ro.disconnect(),
        () => io.disconnect(),
        () => renderer.domElement.removeEventListener('webglcontextlost', onContextLost),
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
      if (!disposed) {
        setWebglActive(false);
        onWebGLStatus?.(false);
      }
    });

    return () => {
      disposed = true;
      cleanups.forEach((fn) => fn());
    };
  }, [reducedMotion]);

  if (!webglActive || reducedMotion) {
    return (
      <div className="hero-photo-fallback" aria-hidden="true">
        <img
          src={dishUrl}
          alt=""
          onError={(e) => { e.currentTarget.src = imageFallbackUrl(1200); }}
        />
        <div className="hero-photo-scrim" />
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      className="sculptural-3d-host"
      onClick={onToggleCloche}
      aria-hidden="true"
    />
  );
}
