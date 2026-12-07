/** Original filled icons for the LIVE room bar, sized like lucide icons. */
type P = { size?: number };

export function GuestsIcon({ size = 24 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="9" cy="7.5" r="3.6" fill="#ff3b6b" />
      <path
        d="M2.5 19.5c0-3.9 2.9-6.5 6.5-6.5s6.5 2.6 6.5 6.5c0 .6-.4 1-1 1h-11c-.6 0-1-.4-1-1Z"
        fill="#ff3b6b"
      />
      <circle cx="16.5" cy="9" r="3" fill="#25e2e6" />
      <path
        d="M13.6 14.2c.9-.5 1.9-.7 2.9-.7 3 0 5.5 2.2 5.5 5.5 0 .6-.4 1-1 1h-3.6c0-2.3-1.4-4.5-3.8-5.8Z"
        fill="#25e2e6"
      />
    </svg>
  );
}

export function GiftBoxIcon({ size = 24 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="10.5" width="17" height="10" rx="2" fill="#ff2d55" />
      <rect x="2.5" y="7" width="19" height="4.5" rx="1.5" fill="#ff5a7a" />
      <rect x="10.8" y="7" width="2.4" height="13.5" fill="#ffd34d" />
      <path
        d="M12 7c-5 0-6.2-4.6-3.2-4.2C10.5 3 12 7 12 7Zm0 0c5 0 6.2-4.6 3.2-4.2C13.5 3 12 7 12 7Z"
        fill="#ffc21a"
      />
    </svg>
  );
}

export function ShareArrowIcon({ size = 24 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M13.2 3.6a1 1 0 0 1 1.7-.7l7 7.2a1.3 1.3 0 0 1 0 1.8l-7 7.2a1 1 0 0 1-1.7-.7V15c-4.6 0-7.9 1.4-10.3 4.6-.4.5-1.1.2-1-.4.8-5.9 4.3-10.3 11.3-11.2Z"
        fill="#fff"
      />
    </svg>
  );
}

export function WaveIcon({ size = 16 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M7.5 11.5 5 9a1.6 1.6 0 0 1 2.3-2.3l4.2 4.2M9 8.2 7.6 6.8a1.6 1.6 0 1 1 2.3-2.3l4.6 4.6M11.5 6.6a1.6 1.6 0 0 1 2.3-2.3l4.4 4.4c2.6 2.6 2.6 6.8 0 9.4s-6.8 2.6-9.4 0L4.3 13.7A1.6 1.6 0 0 1 6.6 11.4l2.1 2.1M18 3c1.2.4 2.3 1.4 2.8 2.7M3.2 17.5c.4 1.3 1.5 2.4 2.8 2.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** PK match: a pink and a cyan half with a white bolt between them. */
export function MatchIcon({ size = 24 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M11.2 3.05A9 9 0 0 0 11.2 20.95Z" fill="#ff3b6b" />
      <path d="M12.8 3.05A9 9 0 0 1 12.8 20.95Z" fill="#25d7e6" />
      <path
        d="M13.6 4.6 8.4 12.9h3.4l-1.1 6.5 5.4-8.4h-3.5l1-6.4Z"
        fill="#fff"
        stroke="#14141c"
        strokeWidth=".9"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Screen sharing for gaming: a phone/monitor frame with an upward arrow. */
export function ScreenShareIcon({ size = 24 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none">
      <rect
        x="2.75"
        y="4.25"
        width="18.5"
        height="12.5"
        rx="2.4"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path d="M8.5 20.25h7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M12 13.4V7.6m0 0-2.4 2.4M12 7.6l2.4 2.4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
