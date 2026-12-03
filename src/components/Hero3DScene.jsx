import { useEffect, useRef, useState } from 'react';
import { detectWebGL, useReducedMotion } from '../hooks.js';

function createMarbleTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#12100E';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle Nero Marquina gold & ivory veins
  for (let i = 0; i < 14; i += 1) {
    ctx.beginPath();
    let x = (i * 47) % 512;
    let y = 0;
    ctx.moveTo(x, y);
    while (y < 512) {
      y += 28;
      x += Math.sin(y * 0.03 + i) * 18 + (i % 2 ? 4 : -4);
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(197, 164, 109, 0.18)' : 'rgba(245, 240, 231, 0.07)';
    ctx.lineWidth = i % 3 === 0 ? 1.5 : 0.8;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWagyuTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
  grad.addColorStop(0, '#4E1C1A');
  grad.addColorStop(0.7, '#341311');
  grad.addColorStop(1, '#1E0B0A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Binchotan grill char lines
  ctx.strokeStyle = 'rgba(12, 6, 5, 0.65)';
  ctx.lineWidth = 5;
  for (let i = -256; i < 512; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 140, 256);
    ctx.stroke();
  }
  // Delicate A5 marbling flecks
  ctx.fillStyle = 'rgba(242, 224, 200, 0.22)';
  for (let i = 0; i < 160; i += 1) {
    const px = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const py = (Math.sin(i * 78.233) * 19341.123) % 1;
    const x = Math.abs(px) * 256;
    const y = Math.abs(py) * 256;
    ctx.beginPath();
    ctx.ellipse(x, y, 3, 1.2, i, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function Hero3DScene({ clocheOpen = false, onToggleCloche }) {
  const hostRef = useRef(null);
  const reducedMotion = useReducedMotion();
  const [supported, setSupported] = useState(true);
  const clocheOpenRef = useRef(clocheOpen);
  clocheOpenRef.current = clocheOpen;

  useEffect(() => {
    if (reducedMotion || !detectWebGL()) {
      setSupported(false);
      return undefined;
    }

    let disposed = false;
    let rafId = 0;
    let renderer = null;
    let cleanupFns = [];

    import('three').then((THREE) => {
      if (disposed || !hostRef.current) return;
      const container = hostRef.current;
      const width = container.clientWidth || 560;
      const height = container.clientHeight || 520;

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
      renderer.toneMappingExposure = 1.18;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
      camera.position.set(0, 2.35, 5.4);
      camera.lookAt(0, 0.25, 0);

      // Studio three-point lighting
      const hemi = new THREE.HemisphereLight('#E4D1A1', '#140F0D', 0.65);
      scene.add(hemi);

      const key = new THREE.DirectionalLight('#FFD9A0', 3.4);
      key.position.set(3.5, 6.2, 4.2);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.bias = -0.0004;
      scene.add(key);

      const rim = new THREE.DirectionalLight('#C5A46D', 2.2);
      rim.position.set(-4.5, 3.8, -3.5);
      scene.add(rim);

      const ember = new THREE.PointLight('#D95B26', 1.8, 7);
      ember.position.set(0, 0.4, 1.8);
      scene.add(ember);

      // Root showcase group
      const stage = new THREE.Group();
      scene.add(stage);

      const marbleTex = createMarbleTexture(THREE);
      const wagyuTex = createWagyuTexture(THREE);

      const goldMat = new THREE.MeshPhysicalMaterial({
        color: '#C5A46D',
        metalness: 0.92,
        roughness: 0.22,
        clearcoat: 0.35,
        clearcoatRoughness: 0.18
      });

      const darkGoldMat = new THREE.MeshStandardMaterial({
        color: '#8D6F42',
        metalness: 0.85,
        roughness: 0.32
      });

      // Nero Marquina pedestal
      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(1.75, 1.86, 0.24, 64),
        new THREE.MeshPhysicalMaterial({
          map: marbleTex,
          roughness: 0.24,
          metalness: 0.08,
          clearcoat: 0.65,
          clearcoatRoughness: 0.18
        })
      );
      pedestal.position.y = -0.35;
      pedestal.receiveShadow = true;
      stage.add(pedestal);

      const pedestalTrim = new THREE.Mesh(
        new THREE.TorusGeometry(1.76, 0.022, 16, 80),
        goldMat
      );
      pedestalTrim.rotation.x = Math.PI / 2;
      pedestalTrim.position.y = -0.23;
      stage.add(pedestalTrim);

      // Porcelain plate
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(1.26, 0.98, 0.09, 64),
        new THREE.MeshPhysicalMaterial({
          color: '#F5F0E7',
          roughness: 0.14,
          metalness: 0.03,
          clearcoat: 0.75,
          clearcoatRoughness: 0.12
        })
      );
      plate.position.y = -0.17;
      plate.castShadow = true;
      plate.receiveShadow = true;
      stage.add(plate);

      const plateRim = new THREE.Mesh(
        new THREE.TorusGeometry(1.24, 0.015, 12, 72),
        goldMat
      );
      plateRim.rotation.x = Math.PI / 2;
      plateRim.position.y = -0.125;
      stage.add(plateRim);

      // Seared Wagyu ribeye presentation
      const dishGroup = new THREE.Group();
      dishGroup.position.y = -0.05;
      stage.add(dishGroup);

      const steakGeo = new THREE.CylinderGeometry(0.68, 0.72, 0.24, 48);
      steakGeo.scale(1.18, 1, 0.84);
      const steak = new THREE.Mesh(
        steakGeo,
        new THREE.MeshStandardMaterial({
          map: wagyuTex,
          roughness: 0.34,
          metalness: 0.08
        })
      );
      steak.position.y = 0.05;
      steak.castShadow = true;
      steak.receiveShadow = true;
      dishGroup.add(steak);

      // Normandy herb butter medallion + gold leaf speck
      const butter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.17, 0.07, 24),
        new THREE.MeshStandardMaterial({ color: '#EED691', roughness: 0.28, metalness: 0.04 })
      );
      butter.position.set(0.08, 0.19, 0.02);
      butter.rotation.z = 0.06;
      butter.castShadow = true;
      dishGroup.add(butter);

      const goldLeaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 16, 16),
        goldMat
      );
      goldLeaf.scale.set(1.4, 0.35, 1.1);
      goldLeaf.position.set(0.09, 0.23, 0.02);
      dishGroup.add(goldLeaf);

      // Rosemary sprig accent
      const sprig = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.014, 0.48, 8),
        new THREE.MeshStandardMaterial({ color: '#395335', roughness: 0.6 })
      );
      sprig.rotation.set(0.2, 0.4, 1.38);
      sprig.position.set(-0.22, 0.19, 0.18);
      dishGroup.add(sprig);

      // Brushed gold dome cloche
      const clocheGroup = new THREE.Group();
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.12, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshPhysicalMaterial({
          color: '#C5A46D',
          metalness: 0.9,
          roughness: 0.2,
          clearcoat: 0.45,
          clearcoatRoughness: 0.16
        })
      );
      dome.scale.set(1, 0.78, 1);
      dome.castShadow = true;
      clocheGroup.add(dome);

      const clocheLip = new THREE.Mesh(
        new THREE.TorusGeometry(1.12, 0.028, 16, 72),
        darkGoldMat
      );
      clocheLip.rotation.x = Math.PI / 2;
      clocheGroup.add(clocheLip);

      const handleStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.06, 0.14, 24),
        goldMat
      );
      handleStem.position.y = 0.91;
      clocheGroup.add(handleStem);

      const handleKnob = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 24, 24),
        goldMat
      );
      handleKnob.position.y = 1.01;
      clocheGroup.add(handleKnob);

      clocheGroup.position.y = 0.46;
      stage.add(clocheGroup);

      // Subtle atmospheric ember motes
      const particleCount = 46;
      const positions = new Float32Array(particleCount * 3);
      for (let i = 0; i < particleCount; i += 1) {
        positions[i * 3] = (Math.random() - 0.5) * 5.2;
        positions[i * 3 + 1] = Math.random() * 2.8 - 0.4;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 3.8;
      }
      const particleGeo = new THREE.BufferGeometry();
      particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const particles = new THREE.Points(
        particleGeo,
        new THREE.PointsMaterial({
          color: '#E4D1A1',
          size: 0.036,
          transparent: true,
          opacity: 0.55
        })
      );
      scene.add(particles);

      // Pointer tilt & visibility throttling
      const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
      let visible = true;

      const onPointerMove = (e) => {
        const rect = container.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        pointer.tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        pointer.ty = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      };
      const onPointerLeave = () => {
        pointer.tx = 0;
        pointer.ty = 0;
      };
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      container.addEventListener('pointerleave', onPointerLeave, { passive: true });

      const onResize = () => {
        if (!container) return;
        const w = container.clientWidth || 560;
        const h = container.clientHeight || 520;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      const ro = new ResizeObserver(onResize);
      ro.observe(container);

      const io = new IntersectionObserver(
        (entries) => { visible = entries[0]?.isIntersecting ?? true; },
        { threshold: 0.05 }
      );
      io.observe(container);

      let elapsed = 0;
      let last = performance.now();
      let clocheLift = clocheOpenRef.current ? 1.18 : 0.48;

      const animate = (now) => {
        if (disposed) return;
        rafId = requestAnimationFrame(animate);
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (!visible || document.hidden) return;

        elapsed += dt;
        pointer.x += (pointer.tx - pointer.x) * 0.05;
        pointer.y += (pointer.ty - pointer.y) * 0.05;

        const targetLift = clocheOpenRef.current ? 1.24 : 0.5;
        clocheLift += (targetLift - clocheLift) * 0.08;

        stage.rotation.y = elapsed * 0.18 + pointer.x * 0.22;
        stage.rotation.x = pointer.y * 0.07;

        clocheGroup.position.y = clocheLift + Math.sin(elapsed * 1.4) * 0.045;
        clocheGroup.rotation.z = Math.sin(elapsed * 0.9) * 0.015;

        const posAttr = particleGeo.getAttribute('position');
        for (let i = 0; i < particleCount; i += 1) {
          let py = posAttr.getY(i) + dt * 0.14;
          if (py > 2.4) py = -0.4;
          posAttr.setY(i, py);
        }
        posAttr.needsUpdate = true;

        renderer.render(scene, camera);
      };
      rafId = requestAnimationFrame(animate);

      cleanupFns = [
        () => cancelAnimationFrame(rafId),
        () => window.removeEventListener('pointermove', onPointerMove),
        () => container.removeEventListener('pointerleave', onPointerLeave),
        () => ro.disconnect(),
        () => io.disconnect(),
        () => {
          scene.traverse((obj) => {
            obj.geometry?.dispose?.();
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose?.());
            else obj.material?.dispose?.();
          });
          marbleTex.dispose();
          wagyuTex.dispose();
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
  }, [reducedMotion]);

  if (!supported || reducedMotion) return null;

  return (
    <div
      ref={hostRef}
      className="hero-3d-canvas"
      onClick={onToggleCloche}
      role="button"
      tabIndex={0}
      aria-label={clocheOpen ? 'Close 3D cloche' : 'Lift 3D cloche to reveal Wagyu presentation'}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggleCloche?.();
        }
      }}
    />
  );
}
