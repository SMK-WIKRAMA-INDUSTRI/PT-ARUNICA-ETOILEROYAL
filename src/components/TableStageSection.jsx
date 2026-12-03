import { lazy, Suspense } from 'react';
import { Sparkles } from 'lucide-react';
import { imageFallbackUrl, imageFor } from '../foodImages.js';
import { useI18n } from '../i18n.jsx';

const InteractiveTastingTable = lazy(() => import('../three/InteractiveTastingTable.jsx'));

export default function TableStageSection({
  restaurant,
  spotlightDishes,
  spotlight,
  spotlightIdx,
  onSelectDish,
  webglOk,
  reducedMotion,
  tableViewMode,
  onSetTableViewMode,
  onOpenChat,
  onAddToCart,
  onReserveWith,
  onAskAbout
}) {
  const { t, fmt } = useI18n();
  const show3DTable = webglOk && !reducedMotion && tableViewMode === '3d';

  return (
    <section id="table" className="section table-section">
      <div className="container">
        <div className="table-header-row">
          <div>
            <p className="hero-eyebrow">{t('heroEyebrow')}</p>
            <h2 className="display-md">{t('heroTitleA')} <em>{t('heroTitleB')} {t('heroTitleEm')}</em></h2>
          </div>
          <div className="table-header-side">
            <p className="lede">{restaurant.tagline} {t('heroLede')}</p>
            <div className="table-header-actions">
              {webglOk && !reducedMotion && (
                <div className="view-switch" role="group" aria-label="View mode">
                  <button
                    type="button"
                    className={`view-switch-btn ${tableViewMode === '3d' ? 'is-active' : ''}`}
                    onClick={() => onSetTableViewMode('3d')}
                  >
                    {t('view3d')}
                  </button>
                  <button
                    type="button"
                    className={`view-switch-btn ${tableViewMode === 'gallery' ? 'is-active' : ''}`}
                    onClick={() => onSetTableViewMode('gallery')}
                  >
                    {t('viewGallery')}
                  </button>
                </div>
              )}
              <button type="button" className="sommelier-teaser" onClick={onOpenChat}>
                <span className="sommelier-teaser-mark" aria-hidden="true"><Sparkles size={15} /></span>
                <span><b>{t('teaserTitle')}</b><small>{t('teaserSub')}</small></span>
                <span className="sommelier-teaser-arrow" aria-hidden="true">↗</span>
              </button>
            </div>
          </div>
        </div>

        <div className="hero-main">
          <div className="table-visual-col">
            {show3DTable && (
              <Suspense fallback={<div className="dining-stage-skeleton" aria-hidden="true" />}>
                <InteractiveTastingTable
                  dishes={spotlightDishes}
                  activeIndex={spotlightIdx}
                  onSelectDish={onSelectDish}
                />
              </Suspense>
            )}

            <div className="dish-showcase" role="group" aria-label={t('showcaseAria')}>
              {spotlightDishes.map((dish, i) => (
                <button
                  key={dish.id}
                  type="button"
                  className={`showcase-card ${i === spotlightIdx ? 'is-active' : ''}`}
                  aria-pressed={i === spotlightIdx}
                  onClick={() => onSelectDish(i)}
                >
                  <img
                    src={imageFor(dish, i)}
                    alt=""
                    width="700"
                    height="470"
                    loading="lazy"
                    onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
                  />
                  <span className="showcase-card-copy">
                    <small>{String(i + 1).padStart(2, '0')}</small>
                    <b>{dish.name}</b>
                    <span>{fmt(dish.price)}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          {spotlight && (
            <article className="spotlight" aria-label={t('showcaseAria')}>
              <div className="spotlight-image-wrap">
                <img
                  src={imageFor(spotlight, spotlightIdx, 1000)}
                  alt={spotlight.name}
                  width="800"
                  height="520"
                  loading="lazy"
                  onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
                />
                <span className="spotlight-badge">{spotlight.category}</span>
              </div>
              <div className="spotlight-body">
                <p className="meta">{spotlight.provenance}</p>
                <div className="row-head">
                  <h3 className="spot-title">{spotlight.name}</h3>
                  <span className="price">{fmt(spotlight.price)}</span>
                </div>
                <p className="spot-copy">{spotlight.description}</p>
                <dl className="facts">
                  <div><dt>{t('portion')}</dt><dd>{spotlight.weight}</dd></div>
                  <div><dt>{t('preparation')}</dt><dd>{spotlight.recommendedTemp}</dd></div>
                  <div><dt>{t('pairing')}</dt><dd>{spotlight.pairing}</dd></div>
                </dl>
                <div className="actions">
                  <button type="button" className="btn btn-primary" onClick={() => onAddToCart(spotlight)}>+ {t('addToCart')}</button>
                  <button type="button" className="btn" onClick={() => onReserveWith(spotlight)}>{t('bookWithDish')}</button>
                  <button type="button" className="btn btn-quiet" onClick={() => onAskAbout(spotlight)}>{t('askConcierge')}</button>
                </div>
              </div>
            </article>
          )}
        </div>
      </div>
    </section>
  );
}
