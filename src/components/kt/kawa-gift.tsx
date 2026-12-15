import { useEffect, useMemo, useRef } from "react";
import { Avatar } from "./avatar";
import { playGiftSound } from "@/lib/gift-sound";
import type { SceneGift } from "./gift-scene";

/** How long the Newroz Fire (Kawa the blacksmith) scene runs, in ms. */
export const KAWA_MS = 10_000;

/** Bonfires on the peaks, lit one after another after Kawa's torch: [x, y, scale, delay s]. */
const FIRES: [number, number, number, number][] = [
  [42, 446, 0.8, 3.1],
  [318, 436, 0.85, 3.5],
  [96, 492, 1, 3.9],
  [266, 486, 1, 4.3],
];

/** One flickering flame drawn upward from (0,0); the three layers flicker out of step. */
function Flame({ scale = 1, delay = 0 }: { scale?: number; delay?: number }) {
  return (
    <g className="kw-flame" style={{ ["--d" as string]: `${delay}s` }}>
      <g transform={`scale(${scale})`}>
        <circle className="kw-glow" r="34" cy="-12" fill="url(#kw-glow)" />
        <path
          className="kw-fl kw-fl-a"
          fill="url(#kw-fire-a)"
          d="M0 0C-13-1-16-13-9-24-7-16-3-15-4-27 2-21 4-29 3-40 12-30 15-17 12-7 10-2 6 0 0 0Z"
        />
        <path
          className="kw-fl kw-fl-b"
          fill="url(#kw-fire-b)"
          d="M0 0C-8-1-10-9-6-16-4-11-2-11-2-19 3-14 5-20 4-26 10-18 10-9 8-4 6-1 3 0 0 0Z"
        />
        <path
          className="kw-fl kw-fl-c"
          fill="#fff8d6"
          d="M0 0C-4 0-5-5-3-9-2-7-1-8 0-13 3-9 4-5 3-2 2 0 1 0 0 0Z"
        />
      </g>
    </g>
  );
}

/**
 * Newroz Fire, a level-51+ gift: at night Kawa the blacksmith climbs the mountain with his
 * hammer and raises a torch; bonfires catch on every peak, the sky turns to fire, the golden
 * Kurdish sun rises behind him and the sender's name is written in flame. Original SVG art,
 * drawn over the lower part of the LIVE so the host's face stays clear. Ends itself (`onDone`).
 */
export function KawaScene({ gift, onDone }: { gift: SceneGift; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  const embers = useMemo(
    () =>
      Array.from({ length: 34 }, (_, i) => ({
        i,
        left: Math.round(Math.random() * 100),
        delay: 3000 + Math.round(Math.random() * 4800),
        dur: 1800 + Math.round(Math.random() * 1800),
        size: 4 + Math.round(Math.random() * 7),
      })),
    [gift.id],
  );
  useEffect(() => {
    playGiftSound("kawa", "legendary");
    const timer = window.setTimeout(() => done.current(), KAWA_MS);
    return () => window.clearTimeout(timer);
  }, [gift.id]);

  return (
    <div className="kt-kawa" role="status" aria-live="polite" data-art="kawa">
      <div className="kw-night" />
      <div className="kw-blaze" />
      <svg
        className="kw-svg"
        viewBox="0 0 360 640"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="kw-fire-a" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ff3d00" />
            <stop offset=".55" stopColor="#ff7a00" />
            <stop offset="1" stopColor="#ffb300" stopOpacity=".9" />
          </linearGradient>
          <linearGradient id="kw-fire-b" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ffb300" />
            <stop offset="1" stopColor="#ffe36b" />
          </linearGradient>
          <radialGradient id="kw-glow">
            <stop offset="0" stopColor="#ffb547" stopOpacity=".75" />
            <stop offset=".45" stopColor="#ff6a00" stopOpacity=".3" />
            <stop offset="1" stopColor="#ff3d00" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="kw-sun" cx=".5" cy=".5" r=".5">
            <stop offset="0" stopColor="#fff6c2" />
            <stop offset=".55" stopColor="#ffd23f" />
            <stop offset="1" stopColor="#ff9f1c" />
          </radialGradient>
          <linearGradient id="kw-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3a1f4a" />
            <stop offset="1" stopColor="#1a0f26" />
          </linearGradient>
          <linearGradient id="kw-mid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#24122e" />
            <stop offset="1" stopColor="#120914" />
          </linearGradient>
          <linearGradient id="kw-rim" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ff8a1f" stopOpacity="0" />
            <stop offset=".5" stopColor="#ff8a1f" />
            <stop offset="1" stopColor="#ff8a1f" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* stars, fading as the fires take the sky */}
        <g className="kw-stars" fill="#fff">
          {[
            [30, 250, 1.2],
            [80, 215, 0.9],
            [140, 262, 1],
            [215, 228, 1.3],
            [262, 270, 0.8],
            [320, 240, 1.1],
            [52, 320, 0.8],
            [300, 330, 1],
            [120, 345, 0.7],
            [240, 352, 0.9],
          ].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} style={{ animationDelay: `${(i % 5) * 0.35}s` }} />
          ))}
        </g>

        {/* the golden Kurdish sun (21 rays) rises behind Kawa's peak */}
        <g className="kw-sun">
          <g className="kw-sun-rays">
            {Array.from({ length: 21 }, (_, i) => (
              <path
                key={i}
                d="M-5-58 0-96 5-58Z"
                fill="#ffd23f"
                transform={`rotate(${(360 / 21) * i})`}
              />
            ))}
          </g>
          <circle r="50" fill="url(#kw-sun)" />
        </g>

        {/* far ridge */}
        <path
          className="kw-ridge kw-ridge-far"
          fill="url(#kw-far)"
          d="M0 470 42 446 78 470 118 452 150 476 210 458 250 474 290 450 318 436 345 452 360 446V640H0Z"
        />
        {FIRES.slice(0, 2).map(([x, y, s, d], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <Flame scale={s} delay={d} />
          </g>
        ))}
        {/* mid ridge */}
        <path
          className="kw-ridge kw-ridge-mid"
          fill="url(#kw-mid)"
          d="M0 520 52 508 96 492 130 514 160 530 200 528 236 504 266 486 306 506 360 498V640H0Z"
        />
        {FIRES.slice(2).map(([x, y, s, d], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <Flame scale={s} delay={d} />
          </g>
        ))}
        {/* Kawa's mountain in front */}
        <path
          className="kw-ridge kw-ridge-front"
          fill="#0b0609"
          d="M0 600 60 566 118 520 160 452 180 432 200 452 240 516 300 566 360 590V640H0Z"
        />
        <path
          className="kw-rimlight"
          fill="none"
          stroke="url(#kw-rim)"
          strokeWidth="1.6"
          d="M118 520 160 452 180 432 200 452 240 516"
        />

        {/* Kawa the blacksmith: leather apron, hammer down, torch raised */}
        <g className="kw-kawa">
          <g transform="translate(180 432) scale(1.22) translate(-180 -432)">
            {/* his cloak, blowing in the mountain wind */}
            <path
              className="kw-cloak"
              fill="#160a0c"
              d="M165 345Q148 356 136 394Q146 390 150 398Q154 388 160 392Q162 372 172 356Z"
            />
            <path
              className="kw-cloak kw-edge"
              fill="none"
              stroke="#ff9a3c"
              strokeWidth="1"
              d="M136 394Q146 390 150 398Q154 388 160 392"
            />
            <g className="kw-body" fill="#0b0609" stroke="#0b0609" strokeLinecap="round">
              <path strokeWidth="9" d="M176 386 170 432M186 386 192 432" />
              <path strokeWidth="0" d="M161 347Q180 336 199 347L193 392H169Z" />
              <path
                strokeWidth="8.5"
                fill="none"
                strokeLinejoin="round"
                d="M193 349 205 326 209 301"
              />
              <path
                strokeWidth="8"
                fill="none"
                strokeLinejoin="round"
                d="M166 350 158 370 156 386"
              />
              <circle cx="180" cy="330" r="9.5" strokeWidth="0" />
              <path strokeWidth="0" d="M172 333Q180 352 188 333Q184 340 180 340Q176 340 172 333Z" />
              <path strokeWidth="4" fill="none" d="M155 384 150 408" />
              <rect x="142" y="404" width="16" height="9" rx="1.5" strokeWidth="0" />
            </g>
            {/* fire-side light on his edges and the leather apron */}
            <path className="kw-apron" fill="#3b1d10" d="M171 360H191L195 414Q181 418 167 414Z" />
            <path
              className="kw-edge"
              fill="none"
              stroke="#ff9a3c"
              strokeWidth="1.3"
              strokeLinecap="round"
              d="M189 323Q191 331 187 338M196 347 192 392M196 386 193 432M206 328 210 302"
            />
            <path className="kw-stick" stroke="#5a3418" strokeWidth="3.4" d="M208 306 212 278" />
            <g transform="translate(212 280)">
              <circle className="kw-torch-flash" r="30" fill="url(#kw-glow)" />
              <Flame scale={1.15} delay={2.3} />
            </g>
          </g>
        </g>
      </svg>

      <div className="kw-embers" aria-hidden="true">
        {embers.map((p) => (
          <i
            key={p.i}
            style={{
              left: `${p.left}%`,
              width: p.size,
              height: p.size,
              animationDelay: `${p.delay}ms`,
              animationDuration: `${p.dur}ms`,
            }}
          />
        ))}
      </div>

      <div className="kw-title">
        <strong className="kw-name" dir="auto">
          {gift.sender}
        </strong>
        <span className="kw-pill">
          <Avatar src={gift.avatar ?? null} name={gift.sender} size={26} />
          <span dir="auto">
            {gift.name}
            {gift.quantity > 1 ? ` ×${gift.quantity}` : ""}
            {gift.to ? <em> → {gift.to}</em> : null}
          </span>
        </span>
      </div>
    </div>
  );
}
