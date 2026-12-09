import { useId } from "react";

/**
 * Original PK reaction emojis (our own SVG art, glossy 3D style): a sobbing face for a lost
 * match, a proud face blowing a party horn for a win, an angry boxer for the match start
 * (`glove` sets the glove colour; mirror it for the other side) and a cool face for the bar.
 */
export type PkEmojiKind = "cry" | "win" | "clash" | "cool";

function Face({ id }: { id: string }) {
  return (
    <>
      <defs>
        <radialGradient id={`${id}-f`} cx="38%" cy="30%" r="75%">
          <stop offset="0" stopColor="#fff6b8" />
          <stop offset=".35" stopColor="#ffd84a" />
          <stop offset=".8" stopColor="#ffb21f" />
          <stop offset="1" stopColor="#f08c0c" />
        </radialGradient>
        <radialGradient id={`${id}-s`} cx="50%" cy="50%" r="50%">
          <stop offset=".75" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#b25a00" stopOpacity=".35" />
        </radialGradient>
        <linearGradient id={`${id}-t`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9fe6ff" />
          <stop offset="1" stopColor="#2f9bff" />
        </linearGradient>
        <radialGradient id={`${id}-m`} cx="50%" cy="35%" r="70%">
          <stop offset="0" stopColor="#7a2a1a" />
          <stop offset="1" stopColor="#3a0d08" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="46" fill={`url(#${id}-f)`} />
      <circle cx="60" cy="60" r="46" fill={`url(#${id}-s)`} />
      <ellipse
        cx="44"
        cy="32"
        rx="16"
        ry="9"
        fill="#fff"
        opacity=".45"
        transform="rotate(-24 44 32)"
      />
    </>
  );
}

function Cry({ id }: { id: string }) {
  return (
    <>
      {/* tear puddle */}
      <ellipse
        className="kt-emo-puddle"
        cx="60"
        cy="110"
        rx="40"
        ry="6"
        fill={`url(#${id}-t)`}
        opacity=".85"
      />
      <Face id={id} />
      {/* worried brows */}
      <path
        d="M33 38 Q42 31 50 36"
        stroke="#6b3a12"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M87 38 Q78 31 70 36"
        stroke="#6b3a12"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
      {/* squeezed eyes */}
      <path
        d="M34 50 L46 54 L34 58"
        stroke="#3b2208"
        strokeWidth="4.5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M86 50 L74 54 L86 58"
        stroke="#3b2208"
        strokeWidth="4.5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* tear streams */}
      <path
        className="kt-emo-tear"
        d="M38 60 C30 72 26 86 28 106 L40 106 C40 88 42 74 44 62 Z"
        fill={`url(#${id}-t)`}
      />
      <path
        className="kt-emo-tear is-r"
        d="M82 60 C90 72 94 86 92 106 L80 106 C80 88 78 74 76 62 Z"
        fill={`url(#${id}-t)`}
      />
      <path
        d="M33 70 C31 80 30 90 31 100"
        stroke="#fff"
        strokeWidth="2"
        opacity=".7"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M87 70 C89 80 90 90 89 100"
        stroke="#fff"
        strokeWidth="2"
        opacity=".7"
        fill="none"
        strokeLinecap="round"
      />
      {/* wailing mouth */}
      <path d="M46 78 Q60 66 74 78 Q76 92 60 94 Q44 92 46 78 Z" fill={`url(#${id}-m)`} />
      <path d="M50 88 Q60 82 70 88 Q66 94 60 94 Q54 94 50 88 Z" fill="#ff6b7a" />
      <path
        d="M50 76 Q60 71 70 76"
        stroke="#fff"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </>
  );
}

function Win({ id }: { id: string }) {
  return (
    <>
      <Face id={id} />
      <defs>
        <linearGradient id={`${id}-h`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ff3d6e" />
          <stop offset=".5" stopColor="#ff8db0" />
          <stop offset="1" stopColor="#25d4e6" />
        </linearGradient>
      </defs>
      {/* one proud raised brow, one relaxed */}
      <path
        d="M32 40 Q42 30 52 38"
        stroke="#6b3a12"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M70 42 Q80 40 88 44"
        stroke="#6b3a12"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
      {/* happy closed eyes */}
      <path
        d="M34 56 Q42 46 50 56"
        stroke="#3b2208"
        strokeWidth="4.5"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M70 56 Q78 46 86 56"
        stroke="#3b2208"
        strokeWidth="4.5"
        fill="none"
        strokeLinecap="round"
      />
      <ellipse cx="36" cy="70" rx="8" ry="5" fill="#ff6b6b" opacity=".45" />
      <ellipse cx="86" cy="70" rx="8" ry="5" fill="#ff6b6b" opacity=".45" />
      {/* puffed lips blowing the horn */}
      <ellipse cx="58" cy="80" rx="7" ry="6" fill="#c2410c" />
      <g className="kt-emo-horn">
        <path
          d="M60 80 L104 62 L112 92 Z"
          fill={`url(#${id}-h)`}
          stroke="#fff"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M76 73 L82 89 M90 68 L97 90" stroke="#fff" strokeWidth="3" opacity=".75" />
        <ellipse
          cx="108"
          cy="77"
          rx="5"
          ry="15"
          fill="#25d4e6"
          stroke="#fff"
          strokeWidth="1.5"
          transform="rotate(-16 108 77)"
        />
      </g>
      <g className="kt-emo-confetti">
        <rect
          x="112"
          y="46"
          width="5"
          height="9"
          rx="1.5"
          fill="#ffd84a"
          transform="rotate(25 114 50)"
        />
        <rect
          x="114"
          y="96"
          width="5"
          height="9"
          rx="1.5"
          fill="#ff3d6e"
          transform="rotate(-30 116 100)"
        />
        <circle cx="104" cy="44" r="3" fill="#25d4e6" />
        <circle cx="116" cy="74" r="2.5" fill="#fff" />
      </g>
    </>
  );
}

function Clash({ id, glove }: { id: string; glove: string }) {
  return (
    <>
      <defs>
        <radialGradient id={`${id}-g`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#fff" stopOpacity=".9" />
          <stop offset=".25" stopColor={glove} />
          <stop offset="1" stopColor={glove} stopOpacity=".75" />
        </radialGradient>
      </defs>
      <Face id={id} />
      {/* angry brows */}
      <path d="M30 38 L52 48" stroke="#3b2208" strokeWidth="6" strokeLinecap="round" />
      <path d="M90 38 L68 48" stroke="#3b2208" strokeWidth="6" strokeLinecap="round" />
      {/* glaring eyes */}
      <ellipse cx="43" cy="57" rx="7" ry="6" fill="#fff" />
      <ellipse cx="77" cy="57" rx="7" ry="6" fill="#fff" />
      <circle cx="46" cy="58" r="3.6" fill="#2b1606" />
      <circle cx="80" cy="58" r="3.6" fill="#2b1606" />
      {/* gritted teeth */}
      <rect
        x="42"
        y="74"
        width="36"
        height="14"
        rx="6"
        fill="#fff"
        stroke="#3b2208"
        strokeWidth="3"
      />
      <path d="M51 74 V88 M60 74 V88 M69 74 V88 M42 81 H78" stroke="#3b2208" strokeWidth="2" />
      {/* boxing glove */}
      <g className="kt-emo-glove">
        <path
          d="M84 72 C84 56 100 50 110 58 C120 66 118 84 108 90 C100 96 88 94 84 86 Z"
          fill={`url(#${id}-g)`}
          stroke="#fff"
          strokeWidth="1.5"
        />
        <path
          d="M86 80 C92 74 98 74 102 78"
          stroke="#fff"
          strokeWidth="2.5"
          opacity=".6"
          fill="none"
          strokeLinecap="round"
        />
        <rect
          x="76"
          y="80"
          width="12"
          height="14"
          rx="3"
          fill="#fff"
          transform="rotate(-20 82 87)"
        />
      </g>
    </>
  );
}

function Cool({ id }: { id: string }) {
  return (
    <>
      <Face id={id} />
      {/* sunglasses */}
      <path
        d="M26 46 H94 L92 52 C92 64 82 68 74 66 C66 64 63 58 62 54 H58 C57 58 54 64 46 66 C38 68 28 64 28 52 Z"
        fill="#141018"
      />
      <path d="M34 50 L44 50 L38 60 Z" fill="#fff" opacity=".35" />
      <path d="M68 50 L78 50 L72 60 Z" fill="#fff" opacity=".35" />
      {/* smirk with tongue */}
      <path
        d="M42 80 Q62 94 82 76"
        stroke="#3b2208"
        strokeWidth="4.5"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M66 86 Q72 98 80 90 Q78 82 72 84 Z"
        fill="#ff6b7a"
        stroke="#c0394a"
        strokeWidth="1.5"
      />
    </>
  );
}

export function PkEmoji({
  kind,
  glove = "#ff3d6e",
  mirror = false,
  className = "",
}: {
  kind: PkEmojiKind;
  glove?: string;
  /** Drawn facing the other way (the right-hand boxer). */
  mirror?: boolean;
  className?: string;
}) {
  const id = `pk${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg
      viewBox="0 0 124 124"
      className={`kt-pk-emoji is-${kind} ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <g transform={mirror ? "matrix(-1 0 0 1 124 0)" : undefined}>
        {kind === "cry" ? (
          <Cry id={id} />
        ) : kind === "win" ? (
          <Win id={id} />
        ) : kind === "clash" ? (
          <Clash id={id} glove={glove} />
        ) : (
          <Cool id={id} />
        )}
      </g>
    </svg>
  );
}
