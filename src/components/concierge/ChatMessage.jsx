import RecommendationGallery from './RecommendationGallery.jsx';
import SommelierAvatar from './SommelierAvatar.jsx';

export default function ChatMessage({
  message,
  lang,
  currency,
  cartCount = 0,
  onPickDish,
  onAddDish,
  onAddToCart,
  onOpenCart,
  onOpenCheckout,
  onSelectChoice,
}) {
  const isAssistant = message.role === 'assistant';
  const isId = lang === 'ID';

  if (!isAssistant) {
    return (
      <div className={`msg msg-${message.role}`}>
        <p className="msg-body">{message.content}</p>
      </div>
    );
  }

  const showCheckoutActions = message.action === 'checkout' || message.action === 'open_cart';
  const choices = Array.isArray(message.choices) ? message.choices : [];

  return (
    <div className="msg msg-assistant">
      <div className="msg-assistant-row">
        <SommelierAvatar size={30} />
        <div className="msg-assistant-content">
          <p className="msg-body">{message.content}</p>

          {showCheckoutActions && (
            <div className="chat-checkout-bar">
              {cartCount > 0 ? (
                <>
                  <button type="button" className="concierge-action-btn concierge-action-primary" onClick={onOpenCheckout}>
                    {isId ? `Buka Checkout (${cartCount}) →` : `Proceed to Checkout (${cartCount}) →`}
                  </button>
                  <button type="button" className="concierge-action-btn" onClick={onOpenCart}>
                    {isId ? 'Lihat Keranjang' : 'View Cart'}
                  </button>
                </>
              ) : (
                <span className="chat-checkout-hint">
                  {isId
                    ? 'Keranjang masih kosong — klik "+ Keranjang" pada hidangan di bawah lalu lanjut Checkout.'
                    : 'Your cart is empty — click "+ Cart" on any dish below, then proceed to Checkout.'}
                </span>
              )}
            </div>
          )}

          {choices.length > 0 && (
            <div className="chat-choices" role="group" aria-label={isId ? 'Pilihan aksi' : 'Suggested choices'}>
              {choices.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  className="chip chat-choice-btn"
                  onClick={() => onSelectChoice?.(choice)}
                >
                  {choice}
                </button>
              ))}
            </div>
          )}

          <RecommendationGallery
            recommendedIds={message.recommendedIds}
            lang={lang}
            currency={currency}
            onPickDish={onPickDish}
            onAddDish={onAddDish}
            onAddToCart={onAddToCart}
          />
        </div>
      </div>
    </div>
  );
}
