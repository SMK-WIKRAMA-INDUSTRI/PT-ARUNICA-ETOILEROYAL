import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { useI18n } from './i18n.jsx';
import { imageFallbackUrl, imageFor } from './foodImages.js';

export default function MenuFlipbook({ items, page, onPage, onDetails, onReserve, onAdd, onClearFilters, fmt }) {
  const { t } = useI18n();
  const [direction, setDirection] = useState('');
  const touchStart = useRef(null);
  const pageCount = Math.max(1, Math.ceil(items.length / 2));
  const currentPage = Math.min(page, pageCount - 1);
  const shown = items.slice(currentPage * 2, currentPage * 2 + 2);

  const flip = (next) => {
    const target = Math.max(0, Math.min(pageCount - 1, next));
    if (target === currentPage) return;
    setDirection(target > currentPage ? 'flip-forward' : 'flip-back');
    onPage(target);
    window.setTimeout(() => setDirection(''), 480);
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      flip(currentPage + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      flip(currentPage - 1);
    }
  };

  return (
    <div className="flipbook-shell" aria-label="Interactive steakhouse menu" onKeyDown={onKeyDown}>
      <div
        className={`flipbook-spread ${direction}`}
        onPointerDown={(event) => {
          if (event.target instanceof Element && event.target.closest('button, a, input')) return;
          touchStart.current = event.clientX;
          try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* synthetic events */ }
        }}
        onPointerUp={(event) => {
          if (touchStart.current === null) return;
          const delta = event.clientX - touchStart.current;
          if (Math.abs(delta) > 45) flip(currentPage + (delta < 0 ? 1 : -1));
          touchStart.current = null;
        }}
      >
        {shown.length ? shown.map((dish, index) => {
          const absoluteIndex = currentPage * 2 + index;
          return (
            <article className="book-page" key={dish.id}>
              <div className="book-image" onClick={() => onDetails(dish)}>
                <img
                  src={imageFor(dish, absoluteIndex, 1100)}
                  alt={`${dish.name}, Étoile Royale`}
                  width="1100"
                  height="730"
                  loading="lazy"
                  onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
                />
                <span className="receipt-stamp">
                  {dish.chefRecommended ? (
                    <><Sparkles size={10} aria-hidden="true" /> CHEF PICK</>
                  ) : dish.category}
                </span>
                <span className="image-index">{String(absoluteIndex + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}</span>
              </div>
              <div className="book-copy">
                <p className="book-kicker">{dish.provenance}</p>
                <div className="row-head">
                  <h3 className="book-title">{dish.name}</h3>
                  <span className="book-price">{fmt(dish.price)}</span>
                </div>
                <p className="book-description">{dish.description}</p>
                <div className="book-specs">
                  <span>{dish.weight}</span>
                  <span>{dish.recommendedTemp}</span>
                  <span>{dish.flavorProfile}</span>
                </div>
                <div className="book-actions">
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => onDetails(dish)}>{t('tastingNotes')}</button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => onReserve(dish)}>{t('addToBooking')}</button>
                  <button type="button" className="btn btn-quiet btn-sm cart-add" onClick={() => onAdd(dish)} aria-label={`${t('addToCart')}: ${dish.name}`}>+ {t('addToCart')}</button>
                </div>
              </div>
            </article>
          );
        }) : (
          <div className="book-empty">
            <p>{t('noCuts')}</p>
            <button type="button" className="btn btn-primary" onClick={onClearFilters}>{t('clearFilters')}</button>
          </div>
        )}
        <button type="button" className="page-corner page-corner-left" aria-label={t('previous')} onClick={() => flip(currentPage - 1)} disabled={currentPage === 0}>
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <button type="button" className="page-corner page-corner-right" aria-label={t('next')} onClick={() => flip(currentPage + 1)} disabled={currentPage >= pageCount - 1}>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="flipbook-controls">
        <button type="button" className="btn btn-quiet btn-sm" onClick={() => flip(currentPage - 1)} disabled={currentPage === 0}>← {t('previous')}</button>
        <div className="flipbook-progress" aria-live="polite">
          <span>{t('carte')} · {String(currentPage + 1).padStart(2, '0')} / {String(pageCount).padStart(2, '0')}</span>
          <div className="progress-track"><span style={{ width: `${((currentPage + 1) / pageCount) * 100}%` }} /></div>
        </div>
        <button type="button" className="btn btn-quiet btn-sm" onClick={() => flip(currentPage + 1)} disabled={currentPage >= pageCount - 1}>{t('next')} →</button>
      </div>
      <p className="flipbook-hint">{t('swipeHint')}</p>
    </div>
  );
}
