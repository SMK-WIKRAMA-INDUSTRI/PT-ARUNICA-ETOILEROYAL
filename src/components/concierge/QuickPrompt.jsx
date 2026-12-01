export default function QuickPrompt({ prompts, disabled, onSelect }) {
  if (!prompts?.length) return null;

  return (
    <div className="quick-prompts">
      <div className="concierge-composer-inner quick-prompts-list">
        {prompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="chip"
            disabled={disabled}
            onClick={() => onSelect(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}
