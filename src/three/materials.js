// Procedural PBR textures, photographic dish inlays, and custom GLSL atmospheric smoke
// for the ÉTOILE ROYALE Three.js stages.

export function createMarquinaTextures(THREE) {
  const size = 512;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = size;
  diffCanvas.height = size;
  const ctx = diffCanvas.getContext('2d');

  // Deep ink base (#11100F) with subtle tonal stone variation
  const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 320);
  grad.addColorStop(0, '#1B1816');
  grad.addColorStop(0.65, '#131110');
  grad.addColorStop(1, '#0D0C0B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle mineral grain
  for (let i = 0; i < 650; i += 1) {
    const x = Math.abs(Math.sin(i * 19.37) * 43758.5) % size;
    const y = Math.abs(Math.sin(i * 73.11) * 19283.7) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(241, 233, 221, 0.018)' : 'rgba(167, 123, 80, 0.02)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Organic Nero Marquina ivory & burnished bronze veins
  for (let v = 0; v < 18; v += 1) {
    ctx.beginPath();
    let vx = (v * 53) % size;
    let vy = 0;
    ctx.moveTo(vx, vy);
    while (vy < size) {
      vy += 18;
      vx += Math.sin(vy * 0.022 + v * 1.1) * 14 + Math.cos(vy * 0.05) * 4;
      ctx.lineTo(vx, vy);
    }
    const isBronze = v % 4 === 0;
    ctx.strokeStyle = isBronze ? 'rgba(167, 123, 80, 0.22)' : 'rgba(241, 233, 221, 0.08)';
    ctx.lineWidth = isBronze ? 1.4 : 0.75;
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function createBrushedBronzeTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#9C9C9C';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const alpha = (Math.sin(y * 0.7) * 0.5 + 0.5) * 0.14;
    ctx.fillStyle = y % 4 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createPlateWellFallback(THREE, accentHex = '#70232D') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#181412';
  ctx.fillRect(0, 0, 512, 512);

  const plateGrad = ctx.createRadialGradient(256, 256, 40, 256, 256, 240);
  plateGrad.addColorStop(0, '#381B18');
  plateGrad.addColorStop(0.55, accentHex);
  plateGrad.addColorStop(0.88, '#1A1513');
  plateGrad.addColorStop(1, '#F1E9DD');
  ctx.fillStyle = plateGrad;
  ctx.beginPath();
  ctx.arc(256, 256, 240, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function paintCircularDishTexture(THREE, url, onReady) {
  const fallback = createPlateWellFallback(THREE);
  if (!url || typeof Image === 'undefined') return fallback;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#151210';
      ctx.fillRect(0, 0, size, size);

      ctx.save();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.47, 0, Math.PI * 2);
      ctx.clip();

      const scale = Math.max(size / (img.naturalWidth || size), size / (img.naturalHeight || size));
      const dw = (img.naturalWidth || size) * scale;
      const dh = (img.naturalHeight || size) * scale;
      ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);

      // Subtle vignette to blend photographic dish into recessed porcelain shadow
      const vig = ctx.createRadialGradient(size / 2, size / 2, size * 0.24, size / 2, size / 2, size * 0.48);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(12, 10, 9, 0.42)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, size, size);
      ctx.restore();

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      onReady?.(tex);
    } catch {
      /* keep safe fallback texture if canvas is tainted */
    }
  };
  img.onerror = () => { /* keep safe fallback texture */ };
  img.src = url;
  return fallback;
}

export function createSmokeMaterial(THREE) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.26 },
      uColor: { value: new THREE.Color('#E5D5BF') }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 centered = vUv - vec2(0.5, 0.45);
        float dist = length(centered * vec2(1.3, 1.0));
        float mask = smoothstep(0.55, 0.08, dist) * smoothstep(0.0, 0.25, vUv.y);
        float n = fbm(vec2(vUv.x * 3.4 + sin(uTime * 0.25) * 0.35, vUv.y * 2.8 - uTime * 0.24));
        float wisp = smoothstep(0.32, 0.84, n);
        gl_FragColor = vec4(uColor, mask * wisp * uOpacity);
      }
    `
  });
}

export function createChargerProfile(THREE, radius = 1.1) {
  // Authentic fine-dining porcelain charger silhouette using LatheGeometry
  const pts = [
    new THREE.Vector2(0.0, 0.01),
    new THREE.Vector2(radius * 0.55, 0.01),
    new THREE.Vector2(radius * 0.62, 0.03),
    new THREE.Vector2(radius * 0.92, 0.085),
    new THREE.Vector2(radius, 0.092),
    new THREE.Vector2(radius * 0.99, 0.068),
    new THREE.Vector2(radius * 0.62, 0.0),
    new THREE.Vector2(0.0, 0.0)
  ];
  return new THREE.LatheGeometry(pts, 64);
}

export function createClocheProfile(THREE, radius = 0.88, height = 0.72) {
  const pts = [];
  pts.push(new THREE.Vector2(radius, 0.0));
  pts.push(new THREE.Vector2(radius * 1.03, 0.025));
  pts.push(new THREE.Vector2(radius * 0.99, 0.05));
  const steps = 18;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const angle = t * (Math.PI / 2);
    const r = Math.cos(angle) * radius * 0.98;
    const y = 0.05 + Math.sin(angle) * height;
    pts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  return new THREE.LatheGeometry(pts, 64);
}

export function createGobletProfile(THREE) {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.14, 0.0),
    new THREE.Vector2(0.13, 0.015),
    new THREE.Vector2(0.022, 0.03),
    new THREE.Vector2(0.016, 0.24),
    new THREE.Vector2(0.055, 0.27),
    new THREE.Vector2(0.16, 0.37),
    new THREE.Vector2(0.155, 0.52),
    new THREE.Vector2(0.13, 0.62),
    new THREE.Vector2(0.123, 0.62),
    new THREE.Vector2(0.145, 0.51),
    new THREE.Vector2(0.14, 0.38),
    new THREE.Vector2(0.04, 0.28),
    new THREE.Vector2(0.0, 0.27)
  ];
  return new THREE.LatheGeometry(pts, 40);
}
