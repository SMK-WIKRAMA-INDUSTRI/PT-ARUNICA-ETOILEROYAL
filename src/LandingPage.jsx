import { lazy, Suspense, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowRight, ArrowUpRight, Sparkles } from 'lucide-react';
import { imageFallbackUrl, imageFor } from './foodImages.js';
import { useI18n } from './i18n.jsx';

const SculpturalDiningStage = lazy(() => import('./three/SculpturalDiningStage.jsx'));

const DISCIPLINE_NUMERALS = ['I', 'II', 'III', 'IV'];
const FEATURE_TITLE_KEYS = ['feature1Title', 'feature2Title', 'feature3Title', 'feature4Title'];
const FEATURE_DESC_KEYS = ['feature1Desc', 'feature2Desc', 'feature3Desc', 'feature4Desc'];

export default function LandingPage({ onEnter, onInspectDish, restaurant, menu = [], status }) {
  const { t, fmt, isId } = useI18n();
  const scrollStageRef = useRef(null);
  const [clocheOpen, setClocheOpen] = useState(false);
  const [activeHotspot, setActiveHotspot] = useState(0);
  const [webglReady, setWebglReady] = useState(true);

  const featured = menu
    .filter((d) => d.chefRecommended)
    .concat(menu.filter((d) => !d.chefRecommended))
    .slice(0, 4);

  const activeDish = featured[activeHotspot] || featured[0] || menu[0];
  const flagship = menu.find((d) => d.id === 'the-royal-experience') || featured[3] || activeDish;

  const disciplines = FEATURE_TITLE_KEYS.map((key, i) => ({
    numeral: DISCIPLINE_NUMERALS[i],
    title: t(key),
    desc: t(FEATURE_DESC_KEYS[i])
  }));

  const selectHotspot = (index) => {
    setActiveHotspot(index);
    setClocheOpen(true);
  };

  return (
    <div className="landing">
      {/* ── ACT I & II: SCROLL-CHOREOGRAPHED 3D ARCHITECTURAL HERO ───── */}
      <section
        ref={scrollStageRef}
        className="lp-scroll-stage"
        aria-label={`Welcome to ${restaurant?.name || 'Étoile Royale'}`}
      >
        <div className="lp-sticky-frame">
          <Suspense fallback={<div className="hero-photo-fallback" aria-hidden="true" />}>
            <SculpturalDiningStage
              dish={activeDish}
              clocheOpen={clocheOpen}
              scrollTargetRef={scrollStageRef}
              onToggleCloche={() => setClocheOpen((v) => !v)}
              onWebGLStatus={setWebglReady}
            />
          </Suspense>

          <div className="lp-atmosphere-scrim" aria-hidden="true" />

          <div className="container lp-stage-overlay">
            <div className="lp-hero-top-meta">
              <p className="lp-eyebrow">{t('lpEyebrow')}</p>
              {status && (
                <p className="lp-live-pill">
                  <span className={`status-dot ${status.open ? 'is-open' : ''}`} aria-hidden="true" />
                  <span>{status.label}</span>
                </p>
              )}
            </div>

            <div className="lp-hero-floor">
              <motion.div
                className="lp-hero-editorial"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              >
                <h1 className="lp-monument-title">
                  {t('lpHeadlineA')}<br />
                  <em>{t('lpHeadlineB')}</em>{' '}
                  <span>{t('lpHeadlineC')}</span>
                </h1>
                <p className="lp-monument-sub">{t('lpSubhead')}</p>
                <div className="lp-hero-actions">
                  <button type="button" className="btn btn-primary lp-enter-btn" onClick={onEnter}>
                    <span>{t('lpEnter')}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                  <a href="#lp-story" className="btn btn-ghost">
                    <span>{t('lpDiscover')}</span>
                  </a>
                </div>
              </motion.div>

              <aside className="lp-hotspot-rail" aria-label={t('showcaseAria')}>
                <div className="lp-hotspot-head">
                  <span className="lp-hotspot-kicker">{t('menuTeaserEyebrow')}</span>
                  {webglReady && (
                    <button
                      type="button"
                      className="lp-cloche-toggle"
                      onClick={() => setClocheOpen((v) => !v)}
                      aria-pressed={clocheOpen}
                    >
                      <Sparkles size={12} aria-hidden="true" />
                      <span>{clocheOpen ? t('replaceCloche') : t('liftCloche')}</span>
                    </button>
                  )}
                </div>

                <div className="lp-hotspot-list" role="tablist" aria-label={t('showcaseAria')}>
                  {featured.map((dish, idx) => (
                    <button
                      key={dish.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === activeHotspot}
                      className={`lp-hotspot-item ${idx === activeHotspot ? 'is-active' : ''}`}
                      onClick={() => selectHotspot(idx)}
                    >
                      <span className="lp-hotspot-idx">{String(idx + 1).padStart(2, '0')}</span>
                      <span className="lp-hotspot-text">
                        <strong>{dish.name}</strong>
                        <small>{dish.recommendedTemp}</small>
                      </span>
                      <span className="lp-hotspot-price">{fmt(dish.price)}</span>
                    </button>
                  ))}
                </div>

                {activeDish && (
                  <div className="lp-hotspot-inspect">
                    <span className="lp-hotspot-origin">{activeDish.provenance}</span>
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => (onInspectDish ? onInspectDish(activeDish) : onEnter())}
                    >
                      <span>{t('tastingNotes')}</span>
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </aside>
            </div>

            <a href="#lp-story" className="lp-scroll-cue" aria-label={t('lpScroll')}>
              <span>{t('lpScroll')}</span>
              <ArrowDown size={13} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* ── ACT III: WARM IVORY ARCHITECTURAL PHILOSOPHY & DISCIPLINES ── */}
      <section id="lp-story" className="lp-ivory-manifesto" aria-labelledby="story-heading">
        <div className="container">
          <div className="lp-manifesto-header">
            <p className="eyebrow-dark">{t('storyEyebrow')}</p>
            <h2 id="story-heading" className="manifesto-title">
              {t('storyTitleA')} <em>{t('storyTitleB')}</em>
            </h2>
          </div>

          <div className="lp-manifesto-split">
            <figure className="lp-manifesto-photo">
              <img
                src={restaurant?.heroImage || imageFor(featured[1] || activeDish, 1, 1300)}
                alt={t('chefImageAlt')}
                loading="lazy"
                width="1000"
                height="720"
                onError={(e) => { e.currentTarget.src = imageFallbackUrl(1200); }}
              />
              <figcaption>{t('estLabel')}</figcaption>
            </figure>

            <div className="lp-manifesto-prose">
              <p className="editorial-body">{t('storyBodyA')}</p>
              <p className="editorial-body">{t('storyBodyB')}</p>
              <div className="lp-manifesto-cta">
                <button type="button" className="btn btn-burgundy" onClick={onEnter}>
                  <span>{t('seeFullMenu')}</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="lp-disciplines-ledger" aria-labelledby="features-heading">
            <div className="lp-disciplines-intro">
              <p className="eyebrow-dark">{t('featuresEyebrow')}</p>
              <h3 id="features-heading" className="disciplines-heading">{t('featuresTitle')}</h3>
            </div>
            <ol className="lp-disciplines-list">
              {disciplines.map((item) => (
                <li key={item.title} className="lp-discipline-row">
                  <span className="lp-discipline-num">{item.numeral}</span>
                  <strong className="lp-discipline-title">{item.title}</strong>
                  <p className="lp-discipline-desc">{item.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ── ACT IV: ASYMMETRIC SIGNATURE PLATES TRIPTYCH ────────────── */}
      <section id="lp-menu" className="lp-triptych-band" aria-labelledby="menu-heading">
        <div className="container">
          <div className="lp-triptych-head">
            <div>
              <p className="hero-eyebrow">{t('menuTeaserEyebrow')}</p>
              <h2 id="menu-heading" className="h2">
                {t('menuTitleA')} <em>{t('menuTitleB')}</em>
              </h2>
            </div>
            <p className="lede">{t('menuBodyA')}</p>
          </div>

          <div className="lp-triptych-grid">
            {featured.slice(0, 3).map((dish, idx) => (
              <article
                key={dish.id}
                className={`lp-plate-piece lp-plate-piece--${idx}`}
              >
                <button
                  type="button"
                  className="lp-plate-trigger"
                  onClick={() => (onInspectDish ? onInspectDish(dish) : onEnter())}
                >
                  <div className="lp-plate-frame">
                    <img
                      src={imageFor(dish, idx, 1000)}
                      alt={dish.name}
                      loading="lazy"
                      width="800"
                      height="600"
                      onError={(e) => { e.currentTarget.src = imageFallbackUrl(900); }}
                    />
                    <span className="lp-plate-num">{String(idx + 1).padStart(2, '0')}</span>
                  </div>
                  <div className="lp-plate-caption">
                    <div>
                      <span className="lp-plate-provenance">{dish.provenance}</span>
                      <h3 className="lp-plate-name">{dish.name}</h3>
                    </div>
                    <span className="lp-plate-price">{fmt(dish.price)}</span>
                  </div>
                  <p className="lp-plate-desc">{dish.flavorProfile} · {dish.recommendedTemp}</p>
                </button>
              </article>
            ))}
          </div>

          {flagship && (
            <div className="lp-flagship-banner">
              <div className="lp-flagship-copy">
                <span className="hero-eyebrow">{t('tagFive')}</span>
                <h3 className="lp-flagship-title">{flagship.name}</h3>
                <p className="lede">{flagship.description}</p>
              </div>
              <div className="lp-flagship-actions">
                <span className="lp-flagship-price">{fmt(flagship.price)}</span>
                <div className="actions">
                  <button type="button" className="btn btn-primary" onClick={() => (onInspectDish ? onInspectDish(flagship) : onEnter())}>
                    {t('tastingNotes')}
                  </button>
                  <button type="button" className="btn" onClick={onEnter}>
                    {t('exploreMenu')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
