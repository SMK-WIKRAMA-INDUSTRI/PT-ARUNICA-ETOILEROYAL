import { Decor } from '../components/Garnish.jsx';
import { imageFallbackUrl } from '../foodImages.js';
import { useI18n } from '../i18n.jsx';

const DECOR = [
  { type: 'anise', x: '44%', y: '6%', size: 64, rot: -10, depth: 2, spin: 110, hideSm: true },
  { type: 'rosemary', x: '93%', y: '30%', size: 96, rot: 30, depth: 1.3, spin: -40 },
  { type: 'salt', x: '2%', y: '88%', size: 86, rot: 0, depth: 0.7, spin: 20, hideSm: true },
  { type: 'chili', x: '84%', y: '86%', size: 120, rot: 150, depth: 1.2, spin: 30, hideSm: true }
];

// Only facts the restaurant states itself (see story copy and the menu data).
const FIGURES = [
  { value: 'A5', key: 'stat1' },
  { value: '45', key: 'stat2' },
  { value: '850°C', key: 'stat3' },
  { value: '36', key: 'statSeats' }
];

const FEATURE_ICONS = [
  <path key="fire" d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.8 1.2 2.8 2.5 3-.5-3 0-5.5 0-8Z" />,
  <g key="spark"><path d="M11 3.5l1.7 5L17.5 10l-4.8 1.6L11 16.5l-1.7-4.9L4.5 10l4.8-1.5Z" /><path d="M18 15l.7 1.8 1.8.7-1.8.7L18 20l-.7-1.8-1.8-.7 1.8-.7Z" /></g>,
  <path key="salt" d="M3 19.5 9 9l4 6.2 2.6-3.7 5.4 8Z" />,
  <g key="origin"><path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11Z" /><circle cx="12" cy="10" r="2.2" /></g>
];

export default function Story({ restaurant }) {
  const { t } = useI18n();

  return (
    <section id="story" className="scene story-scene" data-scene aria-labelledby="story-title">
      <Decor items={DECOR} />
      <div className="container story-grid">
        <div className="story-visual" data-reveal>
          <div className="story-arch">
            <img
              src={restaurant?.heroImage || imageFallbackUrl()}
              alt={t('chefImageAlt')}
              width="900"
              height="1100"
              loading="lazy"
              onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
            />
          </div>
          <p className="story-badge"><span aria-hidden="true">✦</span> {t('estLabel')}</p>
        </div>

        <div className="story-copy" data-reveal style={{ '--d': 1 }}>
          <p className="eyebrow">{t('storyEyebrow')}</p>
          <h2 id="story-title" className="h2">{t('storyTitleA')} <em>{t('storyTitleB')}</em></h2>
          <p className="lede">{t('storyBodyA')}</p>
          <p className="lede">{t('storyBodyB')}</p>
          <dl className="story-figures" aria-label={t('figuresAria')}>
            {FIGURES.map(({ value, key }) => (
              <div key={key}>
                <dt>{t(key)}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="container">
        <ul className="story-features">
          {[1, 2, 3, 4].map((n, i) => (
            <li key={n} className="feature-card" data-reveal style={{ '--d': i }}>
              <span className="feature-icon">
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{FEATURE_ICONS[i]}</svg>
              </span>
              <h3 className="feature-title">{t(`feature${n}Title`)}</h3>
              <p className="feature-desc">{t(`feature${n}Desc`)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
