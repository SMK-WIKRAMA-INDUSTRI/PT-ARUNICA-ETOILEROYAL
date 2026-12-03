import { useRef } from 'react';
import { Sparkles, X } from 'lucide-react';
import { imageFallbackUrl, imageFor } from './foodImages.js';
import { useI18n } from './i18n.jsx';
import { useDialog } from './hooks.js';

export default function DishModal({ dish, onClose, onReserve, onAdd, onAsk }) {
  const { t, fmt } = useI18n();
  const ref = useRef(null);
  const closeRef = useRef(null);
  useDialog({ open: Boolean(dish), onClose, containerRef: ref, initialRef: closeRef, trap: true });
  if (!dish) return null;

  return (
    <div className="overlay" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dish-title"
        className="modal dish-editorial-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dish-modal-media">
          <img
            src={imageFor(dish, dish.tableIndex || 0, 1200)}
            alt={dish.name}
            width="900"
            height="720"
            onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
          />
          <div className="dish-modal-media-overlay" />
          <div className="dish-modal-badges">
            <span className="dish-modal-cat">{dish.category}</span>
            {dish.chefRecommended && (
              <span className="dish-modal-chef">
                <Sparkles size={12} aria-hidden="true" />
                {t('chefsChoice')}
              </span>
            )}
          </div>
          <div className="dish-modal-media-foot">
            <span>{dish.weight}</span>
            <span>·</span>
            <span>{dish.recommendedTemp}</span>
          </div>
        </div>

        <div className="dish-modal-body">
          <div className="modal-top">
            <p className="meta">{dish.provenance}</p>
            <button ref={closeRef} type="button" className="dialog-close-inline" onClick={onClose} aria-label={t('close')}>
              <X size={16} aria-hidden="true" />
              <span>{t('close')}</span>
            </button>
          </div>

          <div className="row-head">
            <h3 id="dish-title" className="modal-title">{dish.name}</h3>
            <span className="price">{fmt(dish.price)}</span>
          </div>

          <p className="modal-copy">{dish.description}</p>

          <div>
            <h4 className="label">{t('ingredients')}</h4>
            <ul className="ingredients">
              {(dish.ingredients || []).map((ing) => (
                <li key={ing}>{ing}</li>
              ))}
            </ul>
          </div>

          <dl className="facts">
            <div><dt>{t('flavour')}</dt><dd>{dish.flavorProfile}</dd></div>
            <div><dt>{t('preparation')}</dt><dd>{dish.recommendedTemp}</dd></div>
            <div><dt>{t('pairing')}</dt><dd>{dish.pairing}</dd></div>
            <div><dt>{t('allergens')}</dt><dd>{dish.allergens}</dd></div>
          </dl>

          <div className="actions">
            <button type="button" className="btn btn-primary" onClick={() => onAdd(dish)}>
              {t('addToCart')} · {fmt(dish.price)}
            </button>
            <button type="button" className="btn" onClick={() => onReserve(dish)}>
              {t('bookWithDish')}
            </button>
            {onAsk && (
              <button type="button" className="btn btn-quiet" onClick={() => onAsk(dish)}>
                {t('askConcierge')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
