import { useI18n } from '../../i18n.jsx';

export default function ChatInput({
  formRef,
  inputRef,
  draft,
  onDraftChange,
  onSubmit,
  onMic,
  typing,
  voiceStatus,
  voiceError
}) {
  const { t } = useI18n();
  const isRecording = voiceStatus === 'recording';
  const isBusyVoice = voiceStatus === 'connecting' || voiceStatus === 'transcribing';
  const isUserTyping = Boolean(draft.trim()) && !typing && !isRecording;

  return (
    <div className="concierge-input-wrap">
      <form ref={formRef} className={`concierge-composer-inner chat-form ${isUserTyping ? 'is-user-typing' : ''}`} onSubmit={onSubmit}>
        <label htmlFor="concierge-input" className="sr-only">{t('messageLabel')}</label>
        <input
          id="concierge-input"
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          placeholder={t('placeholder')}
          autoComplete="off"
          readOnly={isRecording || voiceStatus === 'transcribing'}
        />
        <button
          type="button"
          className={`mic-btn ${isRecording ? 'is-recording' : ''}`}
          onClick={onMic}
          disabled={isBusyVoice || typing}
          aria-label={isRecording ? 'Stop recording' : 'Record voice'}
          title={isRecording ? 'Stop' : 'Mic'}
        >
          {isRecording ? (
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
              <rect x="6" y="6" width="12" height="12" rx="2" />
            </svg>
          ) : (
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="9" y="2.5" width="6" height="12" rx="3" />
              <path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V22M8 22h8" />
            </svg>
          )}
        </button>
        <button
          type="submit"
          className="chat-send-btn"
          disabled={typing || !draft.trim() || isRecording}
        >
          {t('send')}
        </button>
      </form>

      {(voiceStatus !== 'idle' || voiceError) && (
        <p className="concierge-composer-inner chat-status voice-feedback" role="status" aria-live="polite">
          {voiceError || (
            voiceStatus === 'connecting'
              ? (t('voiceConnecting') || 'Menyambungkan ke Deepgram…')
              : voiceStatus === 'recording'
                ? (t('voiceRecording') || 'Merekam… tekan mic untuk berhenti.')
                : voiceStatus === 'transcribing'
                  ? (t('voiceTranscribing') || 'Menunggu teks terakhir…')
                  : ''
          )}
        </p>
      )}
    </div>
  );
}
