// Hand-drawn SVG ingredients that float around each section (parallax decor).
// They are decorative only: always aria-hidden, never focusable.

const ROSEMARY_NEEDLES = Array.from({ length: 15 }, (_, i) => i);
const THYME_LEAVES = Array.from({ length: 11 }, (_, i) => i);
const PEPPERCORNS = [
  [18, 30, 8, 'dark'], [36, 22, 7, 'dark'], [52, 36, 8, 'pink'], [30, 48, 6.5, 'dark'],
  [70, 26, 6, 'dark'], [84, 44, 7.5, 'pink'], [62, 54, 6, 'dark'], [100, 30, 5.5, 'dark']
];
const SALT = [
  [12, 30, 10, 18], [30, 18, 8, -24], [44, 36, 11, 40], [62, 22, 7, 12],
  [74, 40, 9, -36], [90, 26, 6, 28], [52, 50, 6, -10], [24, 46, 5, 55]
];

function Rosemary() {
  return (
    <svg viewBox="0 0 120 220">
      <defs>
        <linearGradient id="g-rosemary" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7f9d68" />
          <stop offset="1" stopColor="#3d5a32" />
        </linearGradient>
      </defs>
      <path d="M62 214 C58 160 66 96 56 8" fill="none" stroke="#6d5a3c" strokeWidth="3" strokeLinecap="round" />
      {ROSEMARY_NEEDLES.map((i) => {
        const y = 196 - i * 12.5;
        const x = 62 - (i * 0.4);
        const len = 17 - i * 0.55;
        return (
          <g key={i}>
            <ellipse cx={x - 10} cy={y} rx="3.4" ry={len} fill="url(#g-rosemary)" transform={`rotate(-56 ${x} ${y})`} />
            <ellipse cx={x + 10} cy={y - 5} rx="3.4" ry={len} fill="url(#g-rosemary)" transform={`rotate(52 ${x} ${y - 5})`} />
          </g>
        );
      })}
    </svg>
  );
}

function Basil() {
  return (
    <svg viewBox="0 0 100 132">
      <defs>
        <linearGradient id="g-basil" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8cc066" />
          <stop offset="0.55" stopColor="#5a9238" />
          <stop offset="1" stopColor="#2f5c22" />
        </linearGradient>
      </defs>
      <path d="M50 4 C84 22 96 62 76 98 C68 112 58 120 50 128 C42 120 32 112 24 98 C4 62 16 22 50 4Z" fill="url(#g-basil)" />
      <path d="M50 12 Q53 70 50 126" fill="none" stroke="rgba(235,255,215,.45)" strokeWidth="2" />
      <path d="M51 40 Q66 44 76 36 M51 62 Q70 66 82 58 M51 84 Q66 88 74 82 M49 46 Q34 50 26 42 M49 68 Q30 72 20 62 M49 90 Q34 94 28 88" fill="none" stroke="rgba(235,255,215,.28)" strokeWidth="1.4" />
      <ellipse cx="36" cy="40" rx="8" ry="18" fill="rgba(255,255,255,.12)" transform="rotate(-25 36 40)" />
    </svg>
  );
}

function Pepper() {
  return (
    <svg viewBox="0 0 120 70">
      <defs>
        <radialGradient id="g-pepper-dark" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#7a6250" />
          <stop offset="1" stopColor="#1f1610" />
        </radialGradient>
        <radialGradient id="g-pepper-pink" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#e08a7c" />
          <stop offset="1" stopColor="#8e3a31" />
        </radialGradient>
      </defs>
      {PEPPERCORNS.map(([x, y, r, kind]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={`url(#g-pepper-${kind})`} />
      ))}
    </svg>
  );
}

function Anise() {
  return (
    <svg viewBox="-52 -52 104 104">
      <defs>
        <linearGradient id="g-anise" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4b2414" />
          <stop offset="1" stopColor="#a05c34" />
        </linearGradient>
      </defs>
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 45})`}>
          <path d="M0 -6 C11 -14 15 -38 0 -48 C-15 -38 -11 -14 0 -6Z" fill="url(#g-anise)" />
          <ellipse cx="0" cy="-27" rx="4" ry="7" fill="#d2a463" />
        </g>
      ))}
      <circle r="8" fill="#5a2f1a" />
    </svg>
  );
}

function Chili() {
  return (
    <svg viewBox="0 0 170 64">
      <defs>
        <linearGradient id="g-chili" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ef5a43" />
          <stop offset="1" stopColor="#8c1a12" />
        </linearGradient>
      </defs>
      <path d="M26 32 C44 8 116 4 164 26 C130 34 78 52 36 46 C26 44 22 38 26 32Z" fill="url(#g-chili)" />
      <path d="M40 24 C70 14 110 14 140 22" fill="none" stroke="rgba(255,255,255,.4)" strokeWidth="3" strokeLinecap="round" />
      <path d="M27 32 C18 26 12 18 4 20 C8 30 16 38 28 38Z" fill="#5f7d3a" />
      <path d="M8 21 C6 14 10 8 16 6" fill="none" stroke="#5f7d3a" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Garlic() {
  return (
    <svg viewBox="0 0 100 112">
      <defs>
        <radialGradient id="g-garlic" cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#fffcf4" />
          <stop offset="0.7" stopColor="#ece0c8" />
          <stop offset="1" stopColor="#cdb994" />
        </radialGradient>
      </defs>
      <path d="M50 6 C56 20 62 26 74 36 C92 50 92 86 72 99 C62 106 38 106 28 99 C8 86 8 50 26 36 C38 26 44 20 50 6Z" fill="url(#g-garlic)" />
      <path d="M50 22 C42 46 40 76 46 102 M50 22 C60 46 62 76 56 102 M36 40 C26 58 26 82 34 98 M64 40 C74 58 74 82 66 98" fill="none" stroke="rgba(150,120,90,.35)" strokeWidth="1.5" />
      <path d="M30 70 C34 86 40 96 46 100" fill="none" stroke="rgba(150,90,140,.25)" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

function Salt() {
  return (
    <svg viewBox="0 0 110 64">
      <defs>
        <linearGradient id="g-salt" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d9d2c6" />
        </linearGradient>
      </defs>
      {SALT.map(([x, y, s, r]) => (
        <rect key={`${x}-${y}`} x={x - s / 2} y={y - s / 2} width={s} height={s * 0.8} rx="1.5" fill="url(#g-salt)" stroke="rgba(120,100,80,.18)" transform={`rotate(${r} ${x} ${y})`} />
      ))}
    </svg>
  );
}

function Thyme() {
  return (
    <svg viewBox="0 0 90 170">
      <path d="M46 166 C40 120 52 70 40 6" fill="none" stroke="#7b6a48" strokeWidth="2" strokeLinecap="round" />
      {THYME_LEAVES.map((i) => {
        const y = 150 - i * 13;
        const x = 45 - Math.sin(i / 2) * 4;
        return (
          <g key={i} fill={i % 2 ? '#6f8a5a' : '#8aa372'}>
            <ellipse cx={x - 8} cy={y} rx="4.5" ry="7" transform={`rotate(-40 ${x - 8} ${y})`} />
            <ellipse cx={x + 8} cy={y - 6} rx="4.5" ry="7" transform={`rotate(40 ${x + 8} ${y - 6})`} />
          </g>
        );
      })}
    </svg>
  );
}

function GoldLeaf() {
  return (
    <svg viewBox="0 0 80 60">
      <defs>
        <linearGradient id="g-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3dfa6" />
          <stop offset="0.5" stopColor="#c9a259" />
          <stop offset="1" stopColor="#8a6631" />
        </linearGradient>
      </defs>
      <path d="M8 22 L30 6 L52 14 L74 8 L66 34 L72 52 L44 46 L20 56 L24 36Z" fill="url(#g-gold)" opacity=".92" />
      <path d="M30 6 L36 30 L66 34 M36 30 L20 56" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="1" />
    </svg>
  );
}

function Knife() {
  return (
    <svg viewBox="0 0 420 60">
      <defs>
        <linearGradient id="g-blade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#d8d8d3" />
          <stop offset="1" stopColor="#9b9b95" />
        </linearGradient>
        <linearGradient id="g-handle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5a3823" />
          <stop offset="1" stopColor="#21140c" />
        </linearGradient>
      </defs>
      <path d="M6 32 C10 22 40 14 80 14 L262 18 L262 42 L70 44 C36 44 10 40 6 32Z" fill="url(#g-blade)" />
      <path d="M40 36 L250 36" stroke="rgba(0,0,0,.08)" strokeWidth="2" />
      <rect x="258" y="14" width="16" height="32" rx="3" fill="#c9a259" />
      <rect x="272" y="16" width="142" height="28" rx="14" fill="url(#g-handle)" />
      <circle cx="300" cy="30" r="3.6" fill="#d8b878" />
      <circle cx="340" cy="30" r="3.6" fill="#d8b878" />
      <circle cx="380" cy="30" r="3.6" fill="#d8b878" />
    </svg>
  );
}

function Ramekin() {
  return (
    <svg viewBox="0 0 120 120">
      <defs>
        <radialGradient id="g-bowl" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e6ddcf" />
        </radialGradient>
        <radialGradient id="g-jus" cx="0.4" cy="0.38" r="0.7">
          <stop offset="0" stopColor="#9b3522" />
          <stop offset="0.7" stopColor="#6b1f12" />
          <stop offset="1" stopColor="#4a140b" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill="url(#g-bowl)" />
      <circle cx="60" cy="60" r="43" fill="url(#g-jus)" />
      <ellipse cx="46" cy="44" rx="14" ry="6" fill="rgba(255,255,255,.22)" transform="rotate(-30 46 44)" />
      <circle cx="74" cy="72" r="2" fill="#e8d3a6" />
      <circle cx="66" cy="80" r="1.6" fill="#e8d3a6" />
      <circle cx="80" cy="62" r="1.4" fill="#e8d3a6" />
    </svg>
  );
}

const SHAPES = {
  rosemary: Rosemary, basil: Basil, pepper: Pepper, anise: Anise, chili: Chili,
  garlic: Garlic, salt: Salt, thyme: Thyme, gold: GoldLeaf, knife: Knife, ramekin: Ramekin
};

export function Garnish({ type }) {
  const Shape = SHAPES[type];
  return Shape ? <Shape /> : null;
}

// items: [{ type, x, y, size, rot, depth, spin, hideSm }]
// x / y are CSS lengths from the section's top-left; depth drives parallax speed.
export function Decor({ items }) {
  return (
    <div className="decor" aria-hidden="true">
      {items.map((item, i) => (
        <span
          key={`${item.type}-${i}`}
          className={`garnish garnish-${item.type} ${item.hideSm ? 'hide-sm-g' : ''}`}
          style={{
            left: item.x,
            top: item.y,
            '--size': item.size,
            '--rot': item.rot || 0,
            '--depth': item.depth ?? 1,
            '--spin': item.spin || 0
          }}
        >
          <Garnish type={item.type} />
        </span>
      ))}
    </div>
  );
}
