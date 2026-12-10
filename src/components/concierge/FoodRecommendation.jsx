import { useI18n } from '../../i18n.jsx';
import { imageFallbackUrl, imageFor } from '../../foodImages.js';

export default function FoodRecommendation({ dish, index, onPickDish, onAddDish, onAddToCart }) {
  const { t, fmt, lang } = useI18n();

  return (
    <article className="recommendation-card">
      <div className="recommendation-main">
        <div className="recommendation-image">
          <img
            src={imageFor(dish, index, 400)}
            alt={dish.name}
            width="400"
            height="300"
            loading="lazy"
            onError={(event) => { event.currentTarget.src = imageFallbackUrl(); }}
          />
        </div>
        <div className="recommendation-copy">
          <div className="recommendation-title">
            <h3>{dish.name}</h3>
            <b>{fmt(dish.price)}</b>
          </div>
          <span className="recommendation-temp">{t('bestAt')} · {dish.recommendedTemp}</span>
          <p>{dish.flavorProfile}</p>
        </div>
      </div>
      <div className="recommendation-actions">
        <button type="button" className="concierge-action-btn" onClick={() => onPickDish(dish)}>
          {t('explore')}
        </button>
        {onAddToCart && (
          <button type="button" className="concierge-action-btn" onClick={() => onAddToCart(dish)}>
            {lang === 'ID' ? '+ Keranjang' : '+ Cart'}
          </button>
        )}
        <button type="button" className="concierge-action-btn concierge-action-primary" onClick={() => onAddDish(dish)}>
          {t('addToReservation')}
        </button>
      </div>
    </article>
  );
}
