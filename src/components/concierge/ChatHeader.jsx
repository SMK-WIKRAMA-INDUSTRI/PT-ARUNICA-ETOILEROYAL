import { LANGUAGES, useI18n } from '../../i18n.jsx';
import SommelierAvatar from './SommelierAvatar.jsx';

export default function ChatHeader({ lang, onLang, providerLabel, callStatus, typing, userTyping, onPhone, onClose }) {
  const { t } = useI18n();
  const liveSub = typing
    ? (lang === 'ID' ? 'Sedang mengetik balasan…' : 'Composing reply…')
    : userTyping
      ? (lang === 'ID' ? 'Mengetik pesan…' : 'Typing message…')
      : providerLabel;

  return (
    <header className="concierge-head">
      <div className="concierge-head-inner">
        <div className="concierge-identity">
          <SommelierAvatar size={38} typing={typing} userTyping={userTyping} showStatus />
          <div className="concierge-brand">
            <p className="concierge-kicker">ÉTOILE ROYALE · AI SOMMELIER</p>
            <h2 className="concierge-title">{t('chatTitle')}</h2>
            <p className={`concierge-sub ${(typing || userTyping) ? 'is-live-typing' : ''}`}>{liveSub}</p>
          </div>
        </div>
        <div className="concierge-tools">
          <div className="concierge-langs" role="group" aria-label={t('language') || 'Language'}>
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                className="concierge-tool-btn"
                aria-pressed={lang === l.code}
                onClick={() => onLang(l.code)}
              >
                {l.short}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`concierge-tool-btn ${callStatus !== 'off' ? 'is-active' : ''}`}
            onClick={onPhone}
            aria-label="Telepon"
            title="Telepon"
          >
            {callStatus !== 'off' ? '📞' : '☎'}
          </button>
          <button type="button" className="concierge-tool-btn" onClick={onClose}>
            {t('close')}
          </button>
        </div>
      </div>
    </header>
  );
}
