import { useId } from "react";
import type { StageReaction } from "@/lib/stage-reactions";

/**
 * The stage reaction emojis: our own SVG art in the glossy style of the PK emojis. Happy and sad
 * faces, plus special ones (a heart, the Kurdish sun, a Kurdistan heart, fire and a crown).
 * Groups marked `kt-se-*` move only while the emoji is shown on the stage (styles: .kt-react).
 */

const HEART =
  "M60 104 C60 104 14 76 14 44 C14 28 26 16 40 16 C49 16 56 21 60 29 C64 21 71 16 80 16 C94 16 106 28 106 44 C106 76 60 104 60 104 Z";
/** A small heart in a 24×24 box. */
const SMALL_HEART =
  "M12 21 C12 21 2 14.5 2 8.2 C2 4.8 4.6 2.5 7.6 2.5 C9.6 2.5 11.2 3.6 12 5.2 C12.8 3.6 14.4 2.5 16.4 2.5 C19.4 2.5 22 4.8 22 8.2 C22 14.5 12 21 12 21 Z";
/** A tear drop pointing up, centred on its round end. */
const DROP = "M0 -12 C5 -4 8 1 8 5 A8 8 0 0 1 -8 5 C-8 1 -5 -4 0 -12 Z";
/** The crack through the broken heart (top to bottom). */
const CRACK = "60,29 53,46 66,60 55,76 63,90 60,104";

/** 21 rays around a centre: the sun of the Kurdistan flag. */
function rays(cx: number, cy: number, inner: number, outer: number, half: number) {
  let d = "";
  for (let i = 0; i < 21; i += 1) {
    const a = (i * 2 * Math.PI) / 21;
    const p = (r: number, t: number) =>
      `${(cx + r * Math.sin(t)).toFixed(2)} ${(cy - r * Math.cos(t)).toFixed(2)}`;
    d += `M${p(outer, a)} L${p(inner, a - half)} L${p(inner, a + half)} Z `;
  }
  return d.trim();
}
const SUN_RAYS = rays(60, 60, 28, 54, 0.13);
const FLAG_RAYS = rays(60, 60, 8.5, 16, 0.12);

function Defs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={`${id}-f`} cx="38%" cy="30%" r="75%">
        <stop offset="0" stopColor="#fff6b8" />
        <stop offset=".35" stopColor="#ffd84a" />
        <stop offset=".8" stopColor="#ffb21f" />
        <stop offset="1" stopColor="#f08c0c" />
      </radialGradient>
      <radialGradient id={`${id}-a`} cx="38%" cy="30%" r="75%">
        <stop offset="0" stopColor="#ffd6a6" />
        <stop offset=".4" stopColor="#ff8a3d" />
        <stop offset=".85" stopColor="#f0441f" />
        <stop offset="1" stopColor="#c92a12" />
      </radialGradient>
      <radialGradient id={`${id}-s`} cx="50%" cy="50%" r="50%">
        <stop offset=".75" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#b25a00" stopOpacity=".35" />
      </radialGradient>
      <linearGradient id={`${id}-t`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#bdf0ff" />
        <stop offset="1" stopColor="#2f9bff" />
      </linearGradient>
      <radialGradient id={`${id}-m`} cx="50%" cy="35%" r="70%">
        <stop offset="0" stopColor="#7a2a1a" />
        <stop offset="1" stopColor="#3a0d08" />
      </radialGradient>
      <radialGradient id={`${id}-h`} cx="35%" cy="28%" r="80%">
        <stop offset="0" stopColor="#ffb3c1" />
        <stop offset=".35" stopColor="#ff3d64" />
        <stop offset="1" stopColor="#b80f2e" />
      </radialGradient>
      <radialGradient id={`${id}-g`} cx="38%" cy="30%" r="78%">
        <stop offset="0" stopColor="#fff7c2" />
        <stop offset=".4" stopColor="#ffd34a" />
        <stop offset=".85" stopColor="#f2a10c" />
        <stop offset="1" stopColor="#c27300" />
      </radialGradient>
      <linearGradient id={`${id}-fire`} x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#ffb21f" />
        <stop offset=".55" stopColor="#ff5a1f" />
        <stop offset="1" stopColor="#e3172b" />
      </linearGradient>
      <linearGradient id={`${id}-core`} x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#fffbe0" />
        <stop offset="1" stopColor="#ffd23a" />
      </linearGradient>
    </defs>
  );
}

function Face({ id, angry = false }: { id: string; angry?: boolean }) {
  return (
    <>
      <ellipse cx="60" cy="111" rx="30" ry="4.5" fill="#000" opacity=".22" />
      <circle
        cx="60"
        cy="60"
        r="46"
        fill={`url(#${id}-${angry ? "a" : "f"})`}
        stroke="#8a4300"
        strokeOpacity=".35"
        strokeWidth="2"
      />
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

const line = {
  stroke: "#3b2208",
  fill: "none",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** A wide open smile with teeth and tongue. */
function OpenSmile({ id, big = false }: { id: string; big?: boolean }) {
  return big ? (
    <>
      <path d="M32 64 Q60 106 88 64 Q60 74 32 64 Z" fill={`url(#${id}-m)`} />
      <path d="M35 65.5 Q60 75 85 65.5 L83 71 Q60 81 37 71 Z" fill="#fff" />
      <path d="M46 92 Q60 82 74 92 Q68 100 60 100 Q52 100 46 92 Z" fill="#ff6b7a" />
    </>
  ) : (
    <>
      <path d="M38 67 Q60 98 82 67 Q60 75 38 67 Z" fill={`url(#${id}-m)`} />
      <path d="M40.5 68 Q60 75.5 79.5 68 L78 72.5 Q60 80 42 72.5 Z" fill="#fff" />
      <path d="M49 88 Q60 80 71 88 Q66 94 60 94 Q54 94 49 88 Z" fill="#ff6b7a" />
    </>
  );
}

function Blush() {
  return (
    <>
      <ellipse cx="33" cy="68" rx="8" ry="5" fill="#ff5d6c" opacity=".4" />
      <ellipse cx="87" cy="68" rx="8" ry="5" fill="#ff5d6c" opacity=".4" />
    </>
  );
}

function Smile({ id }: { id: string }) {
  return (
    <g className="kt-se-body kt-se-bob">
      <Face id={id} />
      <path d="M35 55 Q44 43 53 55" {...line} strokeWidth="5" />
      <path d="M67 55 Q76 43 85 55" {...line} strokeWidth="5" />
      <Blush />
      <OpenSmile id={id} />
    </g>
  );
}

function Laugh({ id }: { id: string }) {
  return (
    <g className="kt-se-body kt-se-shake">
      <Face id={id} />
      <path d="M34 36 Q42 30 50 34" {...line} stroke="#6b3a12" strokeWidth="4" />
      <path d="M86 36 Q78 30 70 34" {...line} stroke="#6b3a12" strokeWidth="4" />
      <path d="M33 45 L48 52 L33 59" {...line} strokeWidth="5" />
      <path d="M87 45 L72 52 L87 59" {...line} strokeWidth="5" />
      <OpenSmile id={id} big />
      <g className="kt-se-joy">
        <path d={DROP} transform="translate(22 62) rotate(-38)" fill={`url(#${id}-t)`} />
        <path d={DROP} transform="translate(98 62) rotate(38)" fill={`url(#${id}-t)`} />
      </g>
    </g>
  );
}

function Love({ id }: { id: string }) {
  return (
    <g className="kt-se-body kt-se-bob">
      <Face id={id} />
      <g className="kt-se-beat">
        <path d={SMALL_HEART} transform="translate(29.6 37) scale(1.2)" fill={`url(#${id}-h)`} />
        <path d={SMALL_HEART} transform="translate(61.6 37) scale(1.2)" fill={`url(#${id}-h)`} />
        <ellipse cx="38" cy="44" rx="3.2" ry="2.2" fill="#fff" opacity=".75" />
        <ellipse cx="70" cy="44" rx="3.2" ry="2.2" fill="#fff" opacity=".75" />
      </g>
      <OpenSmile id={id} />
    </g>
  );
}

function Kiss({ id }: { id: string }) {
  return (
    <g className="kt-se-body kt-se-bob">
      <Face id={id} />
      <path d="M35 53 Q44 59 53 53" {...line} strokeWidth="5" />
      <ellipse cx="76" cy="52" rx="5.5" ry="7" fill="#3b2208" />
      <circle cx="78" cy="49" r="1.8" fill="#fff" />
      <Blush />
      <path
        d="M57 69 C66 68 68 76 60 77.5 C68 79 66 88 57 87"
        {...line}
        stroke="#7a2a1a"
        strokeWidth="5"
      />
      <g className="kt-se-float">
        <path d={SMALL_HEART} transform="translate(76 62) scale(1.05)" fill={`url(#${id}-h)`} />
      </g>
    </g>
  );
}

function Cool({ id }: { id: string }) {
  const glasses =
    "M24 45 H96 L94 51 C94 64 84 69 75 67 C66 65 63 59 62 54 H58 C57 59 54 65 45 67 C36 69 26 64 26 51 Z";
  return (
    <g className="kt-se-body kt-se-bob">
      <Face id={id} />
      <clipPath id={`${id}-lens`}>
        <path d={glasses} />
      </clipPath>
      <path d={glasses} fill="#141018" />
      <g clipPath={`url(#${id}-lens)`}>
        <polygon className="kt-se-shine" points="14,40 24,40 14,72 4,72" fill="#fff" opacity=".6" />
      </g>
      <path d="M34 49 L44 49 L38 58 Z" fill="#fff" opacity=".3" />
      <path d="M70 49 L80 49 L74 58 Z" fill="#fff" opacity=".3" />
      <path d="M42 81 Q62 94 82 77" {...line} strokeWidth="5" />
    </g>
  );
}

function Sad({ id }: { id: string }) {
  return (
    <g className="kt-se-body kt-se-droop">
      <Face id={id} />
      <path d="M33 40 Q41 33 50 37" {...line} stroke="#6b3a12" strokeWidth="4" />
      <path d="M87 40 Q79 33 70 37" {...line} stroke="#6b3a12" strokeWidth="4" />
      <ellipse cx="44" cy="55" rx="5.5" ry="7" fill="#3b2208" />
      <ellipse cx="76" cy="55" rx="5.5" ry="7" fill="#3b2208" />
      <circle cx="46" cy="52" r="1.8" fill="#fff" />
      <circle cx="78" cy="52" r="1.8" fill="#fff" />
      <path d="M43 87 Q60 73 77 87" {...line} strokeWidth="5" />
      <g className="kt-se-fall">
        <path d={DROP} transform="translate(40 74) scale(.8)" fill={`url(#${id}-t)`} />
      </g>
    </g>
  );
}

function Cry({ id }: { id: string }) {
  return (
    <g className="kt-se-body kt-se-droop">
      <ellipse className="kt-se-puddle" cx="60" cy="110" rx="40" ry="6" fill={`url(#${id}-t)`} />
      <Face id={id} />
      <path d="M33 38 Q42 31 50 36" {...line} stroke="#6b3a12" strokeWidth="4" />
      <path d="M87 38 Q78 31 70 36" {...line} stroke="#6b3a12" strokeWidth="4" />
      <path d="M34 50 L46 54 L34 58" {...line} strokeWidth="4.5" />
      <path d="M86 50 L74 54 L86 58" {...line} strokeWidth="4.5" />
      <path
        className="kt-se-stream"
        d="M38 60 C30 72 26 86 28 106 L40 106 C40 88 42 74 44 62 Z"
        fill={`url(#${id}-t)`}
      />
      <path
        className="kt-se-stream is-r"
        d="M82 60 C90 72 94 86 92 106 L80 106 C80 88 78 74 76 62 Z"
        fill={`url(#${id}-t)`}
      />
      <path d="M46 78 Q60 66 74 78 Q76 92 60 94 Q44 92 46 78 Z" fill={`url(#${id}-m)`} />
      <path d="M50 88 Q60 82 70 88 Q66 94 60 94 Q54 94 50 88 Z" fill="#ff6b7a" />
    </g>
  );
}

function Angry({ id }: { id: string }) {
  return (
    <g className="kt-se-body kt-se-shiver">
      <Face id={id} angry />
      <path d="M30 40 L52 50" {...line} strokeWidth="6.5" />
      <path d="M90 40 L68 50" {...line} strokeWidth="6.5" />
      <ellipse cx="44" cy="59" rx="5" ry="5.5" fill="#3b1206" />
      <ellipse cx="76" cy="59" rx="5" ry="5.5" fill="#3b1206" />
      <path d="M42 88 Q60 72 78 88" {...line} stroke="#3b1206" strokeWidth="6" />
      <g className="kt-se-puff" fill="#fff" opacity=".9">
        <circle cx="16" cy="30" r="6" />
        <circle cx="10" cy="22" r="4.5" />
      </g>
      <g className="kt-se-puff is-r" fill="#fff" opacity=".9">
        <circle cx="104" cy="30" r="6" />
        <circle cx="110" cy="22" r="4.5" />
      </g>
    </g>
  );
}

function Wow({ id }: { id: string }) {
  return (
    <g className="kt-se-body kt-se-jump">
      <Face id={id} />
      <path d="M33 34 Q42 25 52 31" {...line} stroke="#6b3a12" strokeWidth="4" />
      <path d="M87 34 Q78 25 68 31" {...line} stroke="#6b3a12" strokeWidth="4" />
      <circle cx="44" cy="52" r="10" fill="#fff" stroke="#3b2208" strokeWidth="2.5" />
      <circle cx="76" cy="52" r="10" fill="#fff" stroke="#3b2208" strokeWidth="2.5" />
      <circle cx="44" cy="53" r="5" fill="#3b2208" />
      <circle cx="76" cy="53" r="5" fill="#3b2208" />
      <ellipse cx="60" cy="84" rx="9.5" ry="12" fill={`url(#${id}-m)`} />
    </g>
  );
}

function HeartShape({ id }: { id: string }) {
  return (
    <>
      <path d={HEART} fill={`url(#${id}-h)`} stroke="#7d0a20" strokeOpacity=".35" strokeWidth="2" />
      <ellipse
        cx="38"
        cy="36"
        rx="12"
        ry="7"
        fill="#fff"
        opacity=".5"
        transform="rotate(-35 38 36)"
      />
    </>
  );
}

function Broken({ id }: { id: string }) {
  return (
    <g className="kt-se-body">
      <ellipse cx="60" cy="111" rx="28" ry="4.5" fill="#000" opacity=".22" />
      <clipPath id={`${id}-bl`}>
        <polygon points={`0,0 60,0 ${CRACK} 60,120 0,120`} />
      </clipPath>
      <clipPath id={`${id}-br`}>
        <polygon points={`120,0 60,0 ${CRACK} 60,120 120,120`} />
      </clipPath>
      <g className="kt-se-split is-l">
        <g clipPath={`url(#${id}-bl)`}>
          <HeartShape id={id} />
        </g>
      </g>
      <g className="kt-se-split is-r">
        <g clipPath={`url(#${id}-br)`}>
          <HeartShape id={id} />
        </g>
      </g>
      <polyline points={CRACK} fill="none" stroke="#7d0a20" strokeOpacity=".5" strokeWidth="2" />
    </g>
  );
}

function Heart({ id }: { id: string }) {
  return (
    <g className="kt-se-body kt-se-beat">
      <ellipse cx="60" cy="111" rx="28" ry="4.5" fill="#000" opacity=".22" />
      <HeartShape id={id} />
      <circle cx="84" cy="34" r="3" fill="#fff" opacity=".85" />
    </g>
  );
}

function Sun({ id }: { id: string }) {
  return (
    <g className="kt-se-body">
      <ellipse cx="60" cy="112" rx="26" ry="4" fill="#000" opacity=".2" />
      <g className="kt-se-spin">
        <path d={SUN_RAYS} fill={`url(#${id}-g)`} stroke="#b86b00" strokeOpacity=".35" />
      </g>
      <g className="kt-se-glow">
        <circle
          cx="60"
          cy="60"
          r="27"
          fill={`url(#${id}-g)`}
          stroke="#b86b00"
          strokeOpacity=".4"
          strokeWidth="1.5"
        />
        <circle
          cx="60"
          cy="60"
          r="20"
          fill="none"
          stroke="#fff"
          strokeOpacity=".35"
          strokeWidth="2"
        />
        <ellipse
          cx="51"
          cy="49"
          rx="9"
          ry="5"
          fill="#fff"
          opacity=".55"
          transform="rotate(-30 51 49)"
        />
      </g>
    </g>
  );
}

function Kurdistan({ id }: { id: string }) {
  return (
    <g className="kt-se-body kt-se-beat">
      <ellipse cx="60" cy="111" rx="28" ry="4.5" fill="#000" opacity=".22" />
      <clipPath id={`${id}-kh`}>
        <path d={HEART} />
      </clipPath>
      <g clipPath={`url(#${id}-kh)`}>
        <rect x="0" y="0" width="120" height="45" fill="#ed2024" />
        <rect x="0" y="45" width="120" height="30" fill="#fff" />
        <rect x="0" y="75" width="120" height="45" fill="#278e43" />
        <g className="kt-se-spin is-flag">
          <path d={FLAG_RAYS} fill="#febd11" />
        </g>
        <circle cx="60" cy="60" r="9" fill="#febd11" />
        <ellipse
          cx="38"
          cy="34"
          rx="13"
          ry="7"
          fill="#fff"
          opacity=".35"
          transform="rotate(-35 38 34)"
        />
      </g>
      <path d={HEART} fill="none" stroke="#000" strokeOpacity=".22" strokeWidth="2" />
    </g>
  );
}

function Fire({ id }: { id: string }) {
  return (
    <g className="kt-se-body">
      <ellipse cx="60" cy="112" rx="26" ry="4" fill="#000" opacity=".22" />
      <g className="kt-se-flicker">
        <path
          d="M60 6 C65 24 86 34 89 58 C92 84 78 107 60 108 C42 107 28 91 30 68 C31 54 40 46 44 33 C48 44 52 48 56 51 C56 36 54 21 60 6 Z"
          fill={`url(#${id}-fire)`}
        />
        <path
          d="M60 47 C64 60 77 66 77 83 C77 97 69 105 60 105 C51 105 43 97 45 85 C46 75 53 70 56 61 C58 68 60 70 62 73 C63 64 61 56 60 47 Z"
          fill={`url(#${id}-core)`}
        />
      </g>
    </g>
  );
}

function Crown({ id }: { id: string }) {
  return (
    <g className="kt-se-body kt-se-drop">
      <ellipse cx="60" cy="110" rx="40" ry="4.5" fill="#000" opacity=".22" />
      <path
        d="M16 90 L21 40 L42 62 L60 28 L78 62 L99 40 L104 90 Z"
        fill={`url(#${id}-g)`}
        stroke="#9a5a00"
        strokeOpacity=".45"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect
        x="14"
        y="86"
        width="92"
        height="17"
        rx="6"
        fill="#e39a0b"
        stroke="#9a5a00"
        strokeOpacity=".45"
        strokeWidth="2"
      />
      <circle cx="21" cy="38" r="6" fill={`url(#${id}-g)`} />
      <circle cx="60" cy="25" r="7" fill={`url(#${id}-g)`} />
      <circle cx="99" cy="38" r="6" fill={`url(#${id}-g)`} />
      <circle cx="60" cy="94.5" r="5.5" fill="#e3172b" stroke="#fff" strokeOpacity=".6" />
      <circle cx="37" cy="94.5" r="4.5" fill="#1f8bff" stroke="#fff" strokeOpacity=".6" />
      <circle cx="83" cy="94.5" r="4.5" fill="#21b35a" stroke="#fff" strokeOpacity=".6" />
      <path
        d="M30 56 L34 82"
        stroke="#fff"
        strokeOpacity=".55"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <g className="kt-se-twinkle" fill="#fff">
        <path d="M100 12 L102.5 19 L109 21.5 L102.5 24 L100 31 L97.5 24 L91 21.5 L97.5 19 Z" />
        <path
          className="is-late"
          d="M18 14 L19.6 18.4 L24 20 L19.6 21.6 L18 26 L16.4 21.6 L12 20 L16.4 18.4 Z"
        />
      </g>
    </g>
  );
}

const ART: Record<StageReaction, (p: { id: string }) => React.ReactElement> = {
  smile: Smile,
  laugh: Laugh,
  love: Love,
  kiss: Kiss,
  cool: Cool,
  sad: Sad,
  cry: Cry,
  angry: Angry,
  wow: Wow,
  broken: Broken,
  heart: Heart,
  sun: Sun,
  kurdistan: Kurdistan,
  fire: Fire,
  crown: Crown,
};

export function StageEmoji({ kind, className = "" }: { kind: StageReaction; className?: string }) {
  const id = `se${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const Art = ART[kind];
  return (
    <svg
      viewBox="0 0 120 120"
      className={`kt-se is-${kind} ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <Defs id={id} />
      <Art id={id} />
    </svg>
  );
}
