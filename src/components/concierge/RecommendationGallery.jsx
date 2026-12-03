import { useCatalog } from '../../lib/catalog.jsx';
import FoodRecommendation from './FoodRecommendation.jsx';

export default function RecommendationGallery({ recommendedIds, lang, currency, onPickDish, onAddDish, onAddToCart }) {
  const { products, localizeDish } = useCatalog();
  if (!recommendedIds?.length) return null;

  const dishes = recommendedIds
    .slice(0, 3)
    .map((id) => localizeDish(products.find((d) => d.id === id), lang, currency))
    .filter((dish) => dish?.name);

  if (!dishes.length) return null;

  return (
    <div className="recommendation-grid">
      {dishes.map((dish, index) => (
        <FoodRecommendation
          key={dish.id}
          dish={dish}
          index={index}
          onPickDish={onPickDish}
          onAddDish={onAddDish}
          onAddToCart={onAddToCart}
        />
      ))}
    </div>
  );
}
