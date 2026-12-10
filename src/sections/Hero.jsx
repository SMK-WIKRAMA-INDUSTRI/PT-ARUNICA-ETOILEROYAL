import { Decor, Garnish } from '../components/Garnish.jsx';
import { imageFallbackUrl, imageFor } from '../foodImages.js';
import { useI18n } from '../i18n.jsx';
import { useSeatStats } from '../lib/seats.js';

// Ingredients scattered around the hero. Higher depth = moves faster on scroll
// and with the pointer, which gives the layered parallax feel.
const DECOR = [
  { type: 'rosemary', x: '-2%', y: '16%', size: 118, rot: -38, depth: 1.4, spin: 40 },
  { type: 'pepper', x: '6%', y: '80%', size: 104, rot: 12, depth: 0.7, spin: -24, hideSm: true },
  { type: 'basil', x: '40%', y: '9%', size: 54, rot: 36, depth: 2.2, spin: 70, hideSm: true },
  { type: 'gold', x: '46%', y: '76%', size: 38, rot: 18, depth: 2.6, spin: 160 },
  { type: 'anise', x: '91%', y: '13%', size: 82, rot: 14, depth: 1.8, spin: 120 },
  { type: 'chili', x: '89%', y: '70%', size: 150, rot: -58, depth: 1.1, spin: -30, hideSm: true },
  { type: 'salt', x: '30%', y: '88%', size: 88, rot: 0, depth: 0.5, spin: 20, hideSm: true }
];

export default function Hero({ dish, dishIndex = 0, restaurant, status, onStartTableOrder }) {
  const { t, isId } = useI18n();
  const { totalSeats, remainingSeats } = useSeatStats(restaurant?.totalSeats ?? 60, null, restaurant?.seatResetHour ?? 21);
  const plateSrc = `${import.meta.env.BASE_URL}hero-plate.jpg`;

  return (
    <section id="top" className="scene hero-scene" data-scene data-pointer aria-labelledby="hero-title">
      <Decor items={DECOR} />
      <div className="container hero-grid">
        <div className="hero-copy">
          <p className="eyebrow rise" style={{ '--d': 0 }}>{t('lpEyebrow')}</p>
          <h1 id="hero-title" className="hero-title rise" style={{ '--d': 1 }}>
            {t('lpAskA')} <em>{t('lpAskEm')}</em> {t('lpAskB')}
          </h1>
          <p className="hero-sub rise" style={{ '--d': 2 }}>{t('heroSub')}</p>
          <div className="hero-cta rise" style={{ '--d': 3 }}>
            <a href="#reservations" className="btn btn-primary btn-lg">{t('reserveTable')}</a>
            <button type="button" className="btn btn-outline btn-lg" onClick={onStartTableOrder}>
              {isId ? 'Pesan di Meja' : 'Order at Table'}
            </button>
            <a href="#menu" className="btn btn-quiet btn-lg">
              {t('heroExplore')}
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </a>
          </div>
          <ul className="hero-trust rise" style={{ '--d': 4 }}>
            <li><span className={`status-dot ${status.open ? 'is-open' : ''}`} aria-hidden="true" />{status.label}</li>
            <li>{isId ? `Sisa ${remainingSeats} / ${totalSeats} kursi` : `${remainingSeats} / ${totalSeats} seats available`}</li>
          </ul>
        </div>

        <div className="hero-visual rise" style={{ '--d': 2 }} aria-hidden="true">
          <span className="hero-ring" />
          <div className="hero-plate-wrap">
            <div className="hero-plate">
              <div className="hero-plate-inner">
                <img
                  src={plateSrc}
                  alt="Signature grilled steak"
                  width="1000"
                  height="1000"
                  fetchpriority="high"
                  draggable="false"
                  onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
                />
              </div>
            </div>
          </div>
          <span className="hero-ramekin"><Garnish type="ramekin" /></span>
          <span className="hero-thyme"><Garnish type="thyme" /></span>
        </div>
      </div>
    </section>
  );
}
