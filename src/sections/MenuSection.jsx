import { useEffect, useMemo, useRef, useState } from 'react';
import { Decor } from '../components/Garnish.jsx';
import { imageFallbackUrl, imageFor } from '../foodImages.js';
import { useI18n } from '../i18n.jsx';

const DECOR = [
  { type: 'basil', x: '2%', y: '8%', size: 70, rot: -20, depth: 1.6, spin: 50 },
  { type: 'garlic', x: '3%', y: '74%', size: 84, rot: 18, depth: 1.1, spin: -30, hideSm: true },
  { type: 'pepper', x: '88%', y: '6%', size: 96, rot: -12, depth: 0.9, spin: 30 },
  { type: 'thyme', x: '94%', y: '58%', size: 70, rot: 24, depth: 1.5, spin: -40, hideSm: true },
  { type: 'gold', x: '78%', y: '90%', size: 30, rot: -10, depth: 2.4, spin: 140, hideSm: true }
];

// Circular distance from the selected dish, so the carousel wraps both ways.
function offsetOf(index, selected, count) {
  if (count < 3) return index - selected;
  const half = Math.floor(count / 2);
  return ((index - selected + count + half) % count) - half;
}

export default function MenuSection({ menu, categories, onAdd, onReserve, onAsk }) {
  const { t, fmt } = useI18n();
  const [category, setCategory] = useState('All');
  const [selectedId, setSelectedId] = useState(null);
  const swipeStart = useRef(null);

  const list = useMemo(
    () => (category === 'All' ? menu : menu.filter((dish) => dish.categoryKey === category)),
    [menu, category]
  );
  const foundIndex = list.findIndex((dish) => dish.id === selectedId);
  const selected = foundIndex < 0 ? 0 : foundIndex;
  const dish = list[selected];

  useEffect(() => {
    if (list.length && foundIndex < 0) setSelectedId(list[0].id);
  }, [list, foundIndex]);

  const go = (delta) => {
    if (list.length < 2) return;
    setSelectedId(list[(selected + delta + list.length) % list.length].id);
  };

  const tabs = [{ value: 'All', label: t('all') }, ...categories];

  return (
    <section id="menu" className="scene menu-scene" data-scene aria-labelledby="menu-title">
      <Decor items={DECOR} />
      <div className="container">
        <header className="scene-head center" data-reveal>
          <p className="eyebrow">{t('menuKicker')}</p>
          <h2 id="menu-title" className="h2">{t('menuHeading')}</h2>
          <p className="lede">{t('menuIntro')}</p>
        </header>

        <div className="menu-tabs" role="group" aria-label={t('menuKicker')} data-reveal style={{ '--d': 1 }}>
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              className="menu-tab"
              aria-pressed={category === tab.value}
              onClick={() => setCategory(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {dish ? (
          <div className="menu-stage" data-reveal style={{ '--d': 2 }}>
            <ol className="menu-index">
              {list.map((item, i) => (
                <li key={item.id}>
                  <button type="button" aria-pressed={item.id === dish.id} onClick={() => setSelectedId(item.id)}>
                    <span className="menu-index-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                    <span className="menu-index-name">
                      {item.name}
                      {item.chefRecommended && <span className="menu-index-star" title={t('chefMark')}> ✦</span>}
                    </span>
                    <span className="menu-index-price">{fmt(item.price)}</span>
                  </button>
                </li>
              ))}
            </ol>

            <div
              className="menu-carousel"
              onPointerDown={(event) => { swipeStart.current = event.clientX; }}
              onPointerUp={(event) => {
                if (swipeStart.current == null) return;
                const dx = event.clientX - swipeStart.current;
                swipeStart.current = null;
                if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
              }}
            >
              <div className="menu-plates" aria-hidden="true">
                <span className="menu-plates-ring" />
                {list.map((item, i) => {
                  const offset = offsetOf(i, selected, list.length);
                  const distance = Math.abs(offset);
                  return (
                    <div
                      key={item.id}
                      className={`menu-plate ${offset === 0 ? 'is-current' : ''} ${distance > 1 ? 'is-hidden' : ''}`}
                      style={{ '--o': offset, '--abs': Math.min(distance, 2) }}
                      onClick={() => offset !== 0 && go(offset)}
                    >
                      <img
                        src={imageFor(item, Math.max(0, menu.indexOf(item)), 800)}
                        alt=""
                        width="800"
                        height="800"
                        loading={distance <= 1 ? 'eager' : 'lazy'}
                        draggable="false"
                        onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="menu-nav">
                <button type="button" className="round-btn round-btn-ghost" onClick={() => go(-1)} aria-label={t('lpPrevDish')} disabled={list.length < 2}>
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
                </button>
                <span className="menu-count" aria-hidden="true">
                  {String(selected + 1).padStart(2, '0')} <i>/</i> {String(list.length).padStart(2, '0')}
                </span>
                <button type="button" className="round-btn" onClick={() => go(1)} aria-label={t('lpNextDish')} disabled={list.length < 2}>
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </button>
              </div>
            </div>

            <article className="menu-detail" key={dish.id} aria-live="polite">
              <p className="menu-detail-kicker">{dish.category}{dish.provenance ? ` · ${dish.provenance}` : ''}</p>
              <div className="menu-detail-head">
                <h3 className="menu-detail-title">{dish.name}</h3>
                <span className="price">{fmt(dish.price)}</span>
              </div>
              <p className="menu-detail-copy">{dish.description}</p>

              {dish.ingredients?.length > 0 && (
                <>
                  <h4 className="label">{t('ingredients')}</h4>
                  <ul className="ingredients">
                    {dish.ingredients.map((ingredient) => <li key={ingredient}>{ingredient}</li>)}
                  </ul>
                </>
              )}

              <dl className="facts">
                {dish.weight && <div><dt>{t('portion')}</dt><dd>{dish.weight}</dd></div>}
                {dish.recommendedTemp && <div><dt>{t('preparation')}</dt><dd>{dish.recommendedTemp}</dd></div>}
                {dish.pairing && <div><dt>{t('pairing')}</dt><dd>{dish.pairing}</dd></div>}
                {dish.allergens && <div><dt>{t('allergens')}</dt><dd>{dish.allergens}</dd></div>}
              </dl>

              <div className="menu-detail-actions">
                <button type="button" className="btn btn-primary btn-lg" onClick={() => onAdd(dish)}>
                  + {t('addToCart')}
                </button>
                <button type="button" className="btn btn-outline" onClick={() => onReserve(dish)}>{t('bookWithDish')}</button>
                <button type="button" className="link-button" onClick={() => onAsk(dish)}>{t('askConcierge')} →</button>
              </div>
            </article>
          </div>
        ) : (
          <p className="empty-title">{t('noCuts')}</p>
        )}
      </div>
    </section>
  );
}
