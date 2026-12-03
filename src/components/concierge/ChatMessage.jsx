import RecommendationGallery from './RecommendationGallery.jsx';
import SommelierAvatar from './SommelierAvatar.jsx';

export default function ChatMessage({ message, lang, currency, onPickDish, onAddDish }) {
  const isAssistant = message.role === 'assistant';

  if (!isAssistant) {
    return (
      <div className={`msg msg-${message.role}`}>
        <p className="msg-body">{message.content}</p>
      </div>
    );
  }

  return (
    <div className="msg msg-assistant">
      <div className="msg-assistant-row">
        <SommelierAvatar size={30} />
        <div className="msg-assistant-content">
          <p className="msg-body">{message.content}</p>
          <RecommendationGallery
            recommendedIds={message.recommendedIds}
            lang={lang}
            currency={currency}
            onPickDish={onPickDish}
            onAddDish={onAddDish}
          />
        </div>
      </div>
    </div>
  );
}
