import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowRight, Compass, Flame, Layers, Sparkles } from 'lucide-react';
import Hero3DScene from './components/Hero3DScene.jsx';
import { imageFallbackUrl, imageFor } from './foodImages.js';
import { useI18n } from './i18n.jsx';

const STAT_VALUES = ['A5', '45', '850°C', '5★'];
const STAT_KEYS = ['stat1', 'stat2', 'stat3', 'stat4'];
const CRAFT_ICONS = [Flame, Sparkles, Layers, Compass];
const FEATURE_TITLE_KEYS = ['feature1Title', 'feature2Title', 'feature3Title', 'feature4Title'];
const FEATURE_DESC_KEYS = ['feature1Desc', 'feature2Desc', 'feature3Desc', 'feature4Desc'];

const QUOTES = [
  { text: 'The most memorable steak I have eaten outside of Japan.', author: 'Le Fooding Luxembourg, 2024' },
  { text: 'An obsessively curated experience from amuse-bouche to gold-dusted fondant.', author: 'Gault & Millau, 2024' },
  { text: 'Étoile Royale treats fire as an art form.', author: 'The Luxembourg Times' }
];

export default function LandingPage({ onEnter, onInspectDish, restaurant, menu = [], status }) {
  const { t, fmt, isId } = useI18n();
  const heroRef = useRef(null);
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [clocheOpen, setClocheOpen] = useState(false);

  const stats = STAT_KEYS.map((key, i) => ({ value: STAT_VALUES[i], label: t(key) }));
  const features = FEATURE_TITLE_KEYS.map((key, i) => ({
    Icon: CRAFT_ICONS[i],
    num: `0${i + 1}`,
    title: t(key),
    desc: t(FEATURE_DESC_KEYS[i])
  }));

  const signatureDishes = menu
    .filter((dish) => dish.chefRecommended)
    .concat(menu.filter((dish) => !dish.chefRecommended))
    .slice(0, 4);

  const heroDish = signatureDishes[0] || menu[0];

  useEffect(() => {
    const id = setInterval(() => setQuoteIdx((i) => (i + 1) % QUOTES.length), 5600);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return undefined;
    const onScroll = () => {
      el.style.setProperty('--parallax', `${Math.min(180, window.scrollY * 0.25)}px`);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="landing">
      {/* ── CINEMATIC FULL-VIEWPORT HERO ────────────────────────── */}
      <section
        className="lp-hero"
        ref={heroRef}
        aria-label={`Welcome to ${restaurant?.name || 'Étoile Royale'}`}
        style={restaurant?.heroImage ? { '--lp-hero-image': `url("${restaurant.heroImage}")` } : undefined}
      >
        <div className="lp-hero-backdrop" aria-hidden="true" />
        <div className="lp-hero-vignette" aria-hidden="true" />
        <div className="lp-hero-grain" aria-hidden="true" />

        <div className="container lp-hero-grid">
          <motion.div
            className="lp-hero-copy"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="lp-eyebrow">{t('lpEyebrow')}</p>
            <h1 className="lp-headline">
              {t('lpHeadlineA')}<br />
              <em>{t('lpHeadlineB')}</em>{' '}
              <span>{t('lpHeadlineC')}</span>
            </h1>
            <p className="lp-subhead">{t('lpSubhead')}</p>

            {status && (
              <p className="lp-live-status">
                <span className={`status-dot ${status.open ? 'is-open' : ''}`} aria-hidden="true" />
                <span>{status.label}</span>
                <span className="status-sep" aria-hidden="true">·</span>
                <span>{restaurant?.address}</span>
              </p>
            )}

            <div className="lp-hero-actions">
              <button type="button" className="btn btn-primary btn-pill lp-enter-btn" onClick={onEnter}>
                <span>{t('lpEnter')}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              <a href="#lp-story" className="btn btn-ghost">
                <span>{t('lpDiscover')}</span>
              </a>
            </div>
          </motion.div>

          <motion.div
            className="lp-hero-stage"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="lp-stage-frame">
              <img
                className="lp-stage-fallback-img"
                src={heroDish ? imageFor(heroDish, 0, 1100) : imageFallbackUrl()}
                alt={heroDish?.name || 'Miyazaki A5 Wagyu Ribeye'}
                width="900"
                height="720"
                onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
              />
              <Hero3DScene clocheOpen={clocheOpen} onToggleCloche={() => setClocheOpen((v) => !v)} />

              <button
                type="button"
                className="lp-cloche-pill lp-cloche-floating"
                onClick={() => setClocheOpen((v) => !v)}
                aria-pressed={clocheOpen}
              >
                <Sparkles size={13} aria-hidden="true" />
                <span>{clocheOpen ? t('replaceCloche') : t('liftCloche')}</span>
              </button>

              <div className="lp-stage-caption">
                <div>
                  <span className="lp-stage-kicker">{heroDish?.category || 'Signature Steaks'}</span>
                  <strong className="lp-stage-name">{heroDish?.name || 'Japanese A5 Wagyu Ribeye'}</strong>
                </div>
                <span className="lp-stage-price">{heroDish ? fmt(heroDish.price) : ''}</span>
              </div>
            </div>
          </motion.div>
        </div>

        <div className="lp-hero-bottom">
          <div className="container lp-stats-row" aria-label="Restaurant highlights">
            {stats.map(({ value, label }) => (
              <div key={label} className="lp-stat">
                <span className="lp-stat-value">{value}</span>
                <span className="lp-stat-label">{label}</span>
              </div>
            ))}
            <a href="#lp-story" className="lp-scroll-anchor" aria-label={t('lpScroll')}>
              <span>{t('lpScroll')}</span>
              <ArrowDown size={14} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* ── PRESS & ACCLAIM BAND ────────────────────────────────── */}
      <section className="lp-quote-band" aria-label={t('quoteAria')}>
        <div className="container lp-quote-shell">
          <div className="lp-quote-mark" aria-hidden="true">“</div>
          <div className="lp-quote-wrap">
            {QUOTES.map((q, i) => (
              <blockquote
                key={q.author}
                className={`lp-quote ${i === quoteIdx ? 'lp-quote--active' : ''}`}
                aria-hidden={i !== quoteIdx}
              >
                <p>{q.text}</p>
                <footer>— {q.author}</footer>
              </blockquote>
            ))}
          </div>
          <div className="lp-quote-dots" role="tablist" aria-label={t('quoteAria')}>
            {QUOTES.map((q, i) => (
              <button
                key={q.author}
                type="button"
                role="tab"
                aria-selected={i === quoteIdx}
                className={`lp-qdot ${i === quoteIdx ? 'lp-qdot--active' : ''}`}
                onClick={() => setQuoteIdx(i)}
                aria-label={`Quote ${i + 1}`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ── EDITORIAL STORYTELLING (WARM IVORY CONTRAST) ────────── */}
      <section id="lp-story" className="lp-story-band" aria-labelledby="story-heading">
        <div className="container lp-story-grid">
          <motion.div
            className="lp-story-text"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="eyebrow-dark">{t('storyEyebrow')}</p>
            <h2 id="story-heading" className="editorial-h2">
              {t('storyTitleA')}<br /><em>{t('storyTitleB')}</em>
            </h2>
            <p className="editorial-body">{t('storyBodyA')}</p>
            <p className="editorial-body">{t('storyBodyB')}</p>
            <div className="lp-story-actions">
              <button type="button" className="btn btn-burgundy" onClick={onEnter}>
                <span>{t('seeFullMenu')}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          </motion.div>

          <motion.div
            className="lp-story-media"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.75, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          >
            <figure className="lp-editorial-frame">
              <img
                src={restaurant?.heroImage || imageFor(menu[1] || heroDish, 1, 1200)}
                alt={t('chefImageAlt')}
                loading="lazy"
                width="900"
                height="650"
                onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
              />
              <figcaption className="lp-editorial-plaque">
                <span className="lp-plaque-dot" aria-hidden="true" />
                <span>{t('estLabel')}</span>
              </figcaption>
            </figure>
          </motion.div>
        </div>
      </section>

      {/* ── CULINARY CRAFTSMANSHIP PILLARS ──────────────────────── */}
      <section className="lp-craft-band" aria-labelledby="features-heading">
        <div className="container">
          <div className="lp-craft-head">
            <div>
              <p className="hero-eyebrow">{t('featuresEyebrow')}</p>
              <h2 id="features-heading" className="h2">{t('featuresTitle')}</h2>
            </div>
            <p className="lede">{isId ? 'Api, garam Himalaya, dan pemilihan potongan daging paling langka.' : 'Live fire, Himalayan salt air, and provenance traced to a single pasture.'}</p>
          </div>
          <ul className="lp-craft-grid" role="list">
            {features.map(({ Icon, num, title, desc }) => (
              <li key={title} className="lp-craft-card">
                <div className="lp-craft-top">
                  <span className="lp-craft-num">{num}</span>
                  <span className="lp-craft-icon" aria-hidden="true"><Icon size={18} strokeWidth={1.6} /></span>
                </div>
                <h3 className="lp-craft-title">{title}</h3>
                <p className="lp-craft-desc">{desc}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── SIGNATURE CUTS TEASER ───────────────────────────────── */}
      <section id="lp-menu" className="lp-signature-band" aria-labelledby="menu-heading">
        <div className="container lp-signature-grid">
          <div className="lp-signature-intro">
            <p className="hero-eyebrow">{t('menuTeaserEyebrow')}</p>
            <h2 id="menu-heading" className="h2">
              {t('menuTitleA')}<br /><em>{t('menuTitleB')}</em>
            </h2>
            <p className="lede">{t('menuBodyA')}</p>
            <p className="lede">{t('menuBodyB')}</p>
            <div className="lp-signature-cta">
              <button type="button" className="btn btn-primary btn-pill" onClick={onEnter}>
                <span>{t('exploreMenu')}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
              <span className="meta">{t('menuNote')}</span>
            </div>
          </div>

          <div className="lp-signature-list">
            {signatureDishes.map((dish, idx) => (
              <button
                key={dish.id}
                type="button"
                className="lp-signature-row"
                onClick={() => (onInspectDish ? onInspectDish(dish) : onEnter())}
              >
                <img
                  className="lp-signature-thumb"
                  src={imageFor(dish, idx, 360)}
                  alt=""
                  width="96"
                  height="72"
                  loading="lazy"
                  onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
                />
                <div className="lp-signature-meta">
                  <span className="lp-signature-tag">{dish.chefRecommended ? t('tagChef') : dish.category}</span>
                  <strong className="lp-signature-name">{dish.name}</strong>
                  <span className="lp-signature-provenance">{dish.provenance}</span>
                </div>
                <div className="lp-signature-right">
                  <span className="lp-signature-price">{fmt(dish.price)}</span>
                  <span className="lp-signature-arrow" aria-hidden="true">↗</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
