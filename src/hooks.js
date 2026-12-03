import { useEffect, useState } from 'react';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

// Escape to close, focus moves in on open and returns to the trigger on close.
// With trap=true, Tab cycles inside the container (for modal dialogs).
export function useDialog({ open, onClose, containerRef, initialRef, trap = false }) {
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    (initialRef?.current || containerRef.current)?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (trap && e.key === 'Tab' && containerRef.current) {
        const items = [...containerRef.current.querySelectorAll(FOCUSABLE)];
        if (!items.length) return;
        const first = items[0];
        const lastEl = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}

<<<<<<< HEAD
export function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'dark');
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B0A09' : '#F5F0E7');
    try {
      localStorage.setItem('etoile-theme', theme);
    } catch {
      /* storage unavailable: theme still applies for this visit */
=======
// Light theme only: the site is designed as an ivory-and-gold room.
// Sections marked data-reveal fade up once as they enter the viewport.
export function useReveal() {
  useEffect(() => {
    const els = [...document.querySelectorAll('[data-reveal]')];
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-revealed'));
      return undefined;
>>>>>>> fbcd56735a6c91bea21d9616d926f829fa72b068
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-revealed');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

// Scroll-linked scenes: every [data-scene] section gets
//   --p    0..1 progress while it crosses the viewport (parallax decor, plate spin)
//   --exit 0..1 as the next section slides over it (fade-to-ivory veil)
// and [data-pointer] sections get --mx / --my (-1..1) from the pointer.
// Nothing runs for users who prefer reduced motion; CSS defaults keep it static.
export function useScrollScenes() {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduce.matches) return undefined;
    const scenes = [...document.querySelectorAll('[data-scene]')];
    const pointerScenes = [...document.querySelectorAll('[data-pointer]')];
    let frame = 0;
    let pointer = null;

    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      scenes.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -vh || r.top > vh * 2) return;
        const p = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
        const exit = Math.min(1, Math.max(0, (vh - r.bottom) / (vh * 0.7)));
        el.style.setProperty('--p', p.toFixed(4));
        el.style.setProperty('--exit', exit.toFixed(4));
      });
      if (pointer) {
        const mx = (pointer.x / window.innerWidth - 0.5) * 2;
        const my = (pointer.y / vh - 0.5) * 2;
        pointerScenes.forEach((el) => {
          el.style.setProperty('--mx', mx.toFixed(3));
          el.style.setProperty('--my', my.toFixed(3));
        });
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const onPointer = (event) => {
      if (event.pointerType !== 'mouse') return;
      pointer = { x: event.clientX, y: event.clientY };
      schedule();
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('pointermove', onPointer, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('pointermove', onPointer);
    };
  }, []);
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return reduced;
}

export function detectWebGL() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}
