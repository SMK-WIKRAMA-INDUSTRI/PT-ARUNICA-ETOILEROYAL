export default function SommelierAvatar({ size = 32, typing = false, userTyping = false, showStatus = false }) {
  const stateClass = typing ? 'is-ai-typing' : userTyping ? 'is-user-typing' : '';
  return (
    <span
      className={`sommelier-profile-wrap ${stateClass}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span className="sommelier-halo" />
      <span className="sommelier-avatar" style={{ width: size, height: size }}>
        <svg viewBox="0 0 40 40" width={size} height={size} fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="20" cy="20" r="19" fill="#F1EEE6" stroke="#D8C5A0" strokeWidth="1.2" />
        <g className="avatar-head">
          {/* Left & right fox ears */}
          <path
            className="avatar-ear-left"
            d="M11.5 18.5L10.5 9.5L17.2 14.2Z"
            fill="#B49A63"
            stroke="#25231F"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path
            className="avatar-ear-right"
            d="M28.5 18.5L29.5 9.5L22.8 14.2Z"
            fill="#B49A63"
            stroke="#25231F"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          {/* Inner ear accents */}
          <path d="M12.3 16.5L11.8 11.7L15.6 14.4Z" fill="#FCFAF6" />
          <path d="M27.7 16.5L28.2 11.7L24.4 14.4Z" fill="#FCFAF6" />
          {/* Fox face */}
          <path
            d="M11 19.5C11 15.2 15 13 20 13C25 13 29 15.2 29 19.5C29 24.4 24.2 28.8 20 30.2C15.8 28.8 11 24.4 11 19.5Z"
            fill="#B49A63"
            stroke="#25231F"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          {/* Ivory cheek / muzzle */}
          <path
            d="M12.2 21.8C14.5 21.2 17.5 23.2 20 26.8C22.5 23.2 25.5 21.2 27.8 21.8C26.4 25.6 23 28.8 20 30.2C17 28.8 13.6 25.6 12.2 21.8Z"
            fill="#FCFAF6"
          />
          {/* Eyes with subtle blink */}
          <g className="avatar-eyes">
            <circle cx="16.2" cy="19.6" r="1.25" fill="#25231F" />
            <circle cx="23.8" cy="19.6" r="1.25" fill="#25231F" />
          </g>
          {/* Nose */}
          <ellipse cx="20" cy="25.2" rx="1.6" ry="1.15" fill="#25231F" />
        </g>
      </svg>
      </span>
      {showStatus && <span className="sommelier-status-dot" />}
    </span>
  );
}
