import { useId, type ReactNode } from "react";
import { videoGift } from "@/lib/video-gifts";
import { PHOTO_ART, photoArt } from "@/lib/gift-photos";
import { FACE_ART, FACE_ART_BOX } from "./kt/face-gift-art";

/**
 * Original Kurdish heritage gift illustrations, drawn for Kurd Tik as inline SVG (no external
 * artwork). Each art key is validated in the database; unknown keys fall back to the gift box.
 */
type Draw = (id: (name: string) => string) => ReactNode;

const SUN_RAYS = Array.from({ length: 21 }, (_, i) => (i * 360) / 21);

/** A face gift's own drawing, fitted into the 64×64 gift tile. */
function faceIcon(key: string, x: number, y: number, w: number, h: number): Draw {
  return (id) => (
    <svg x={x} y={y} width={w} height={h} viewBox={FACE_ART_BOX[key]}>
      {FACE_ART[key]!(id)}
    </svg>
  );
}

const art: Record<string, Draw> = {
  kiss_heart: faceIcon("kiss_heart", 3, 4, 58, 56),
  cool_glasses: faceIcon("cool_glasses", 2, 20, 60, 22),
  top_hat: faceIcon("top_hat", 4, 6, 56, 52),
  flower_crown: faceIcon("flower_crown", 1, 14, 62, 32),
  royal_crown: faceIcon("royal_crown", 5, 6, 54, 50),
  heart_eyes: faceIcon("heart_eyes_icon", 4, 4, 56, 56),
  cat_face: faceIcon("cat_icon", 4, 4, 56, 56),
  mouth_rose: faceIcon("mouth_rose", 1, 18, 62, 20),
  big_beard: faceIcon("beard_icon", 4, 4, 56, 56),
  jamana: faceIcon("jamana", 4, 8, 56, 44),
  angel_halo: faceIcon("halo_icon", 4, 4, 56, 56),
  magic_kiss: faceIcon("magic_kiss_icon", 2, 2, 60, 60),
  gift: (id) => (
    <>
      <defs>
        <linearGradient id={id("box")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff5a7a" />
          <stop offset="1" stopColor="#d91a4a" />
        </linearGradient>
      </defs>
      <rect x="11" y="27" width="42" height="29" rx="4" fill={`url(#${id("box")})`} />
      <rect x="8" y="19" width="48" height="11" rx="3" fill="#ff7a93" />
      <rect x="28" y="19" width="8" height="37" fill="#ffd34d" />
      <path
        d="M32 19c-14 0-16-13-7-11 4 1 7 11 7 11Zm0 0c14 0 16-13 7-11-4 1-7 11-7 11Z"
        fill="#ffc21a"
      />
    </>
  ),
  rose: (id) => (
    <>
      <defs>
        <radialGradient id={id("petal")} cx=".45" cy=".35" r=".7">
          <stop offset="0" stopColor="#ff6b81" />
          <stop offset="1" stopColor="#c8102e" />
        </radialGradient>
      </defs>
      <path d="M32 36v22" stroke="#2f9e44" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M32 50c-9 1-14-4-14-9 7-1 13 2 14 9Zm0-4c8-1 12-6 12-10-7 0-11 4-12 10Z"
        fill="#40c057"
      />
      <path
        d="M32 38c-11 0-16-8-15-16 1-7 7-13 15-13s14 6 15 13c1 8-4 16-15 16Z"
        fill={`url(#${id("petal")})`}
      />
      <path
        d="M24 20c4-6 13-6 16 0-3 6-13 6-16 0Zm2 7c3 3 9 3 12 0"
        stroke="#8f0b22"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  nergiz: () => (
    <>
      <path d="M32 40v20" stroke="#2f9e44" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M32 58c-6-6-13-8-16-16 8 1 14 6 16 16Zm0 0c5-7 10-10 11-18-7 3-11 9-11 18Z"
        fill="#51cf66"
      />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <ellipse
          key={a}
          cx="32"
          cy="15"
          rx="7"
          ry="11"
          fill="#fffdf2"
          stroke="#e9e3c8"
          strokeWidth=".8"
          transform={`rotate(${a} 32 26)`}
        />
      ))}
      <circle cx="32" cy="26" r="8" fill="#ffb000" />
      <circle cx="32" cy="26" r="5" fill="#ff7a00" />
      <circle cx="32" cy="26" r="2.2" fill="#ffd43b" />
    </>
  ),
  mota: (id) => (
    <>
      <defs>
        <linearGradient id={id("cone")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2b765" />
          <stop offset="1" stopColor="#c47a2c" />
        </linearGradient>
        <radialGradient id={id("pista")} cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#d3f2b0" />
          <stop offset="1" stopColor="#7fbf4a" />
        </radialGradient>
        <radialGradient id={id("berry")} cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#ffd1e0" />
          <stop offset="1" stopColor="#f2709c" />
        </radialGradient>
      </defs>
      {/* Cone with a waffle pattern */}
      <path d="M19 33h26L33.6 60.5a1.8 1.8 0 0 1-3.2 0Z" fill={`url(#${id("cone")})`} />
      <path
        d="M22 37l15 15M27 34l14 14M33 34l10 10M42 37L27 52M37 34L23 48M31 34l-8 8"
        stroke="#9a5a1c"
        strokeWidth="1.1"
        opacity=".55"
      />
      {/* Pistachio scoop with a drip */}
      <circle cx="32" cy="29" r="13" fill={`url(#${id("pista")})`} />
      <path
        d="M19.5 32c2 3 4 2 5 0 1 4 4 4 5 1 1 3 4 3 5 0 1 2 3 3 5 1 1 2 3 2 4 0"
        fill="none"
        stroke="#7fbf4a"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Rose-water strawberry scoop on top */}
      <circle cx="32" cy="17" r="10" fill={`url(#${id("berry")})`} />
      <circle cx="28" cy="13.5" r="2.4" fill="#fff" opacity=".55" />
      {/* Pistachio crumbs and a cherry */}
      <path
        d="M26 24l1.5-1M37 22l1.2 1.2M30 25.5l1.6.4M34.5 26l.6-1.4"
        stroke="#4f8f2a"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M33 7.5c1-2.5 3-4 5.5-4.5"
        stroke="#3b7a2a"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="32.5" cy="8.5" r="3.4" fill="#e0192f" />
      <circle cx="31.4" cy="7.4" r="1" fill="#fff" opacity=".7" />
    </>
  ),
  tea: (id) => (
    <>
      <defs>
        <linearGradient id={id("tea")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e8590c" />
          <stop offset="1" stopColor="#a52a00" />
        </linearGradient>
      </defs>
      <path
        d="M27 6c-3 4 3 6 0 10m10-10c-3 4 3 6 0 10"
        stroke="#dee2e6"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        opacity=".8"
      />
      <ellipse cx="32" cy="54" rx="22" ry="5" fill="#e9ecef" />
      <ellipse cx="32" cy="53" rx="15" ry="3" fill="#ced4da" />
      <path
        d="M21 20h22c-1 8-5 11-5 17s5 9 3 14H23c-2-5 3-8 3-14s-4-9-5-17Z"
        fill="#f1f3f5"
        opacity=".55"
        stroke="#adb5bd"
        strokeWidth="1.2"
      />
      <path
        d="M22.5 25h19c-1 5-4 8-4 12s4 8 2.5 12H24c-1.5-4 2.5-8 2.5-12s-3-7-4-12Z"
        fill={`url(#${id("tea")})`}
      />
      <path
        d="M26 27c1 3 2 5 2 9"
        stroke="#fff"
        strokeWidth="1.4"
        opacity=".5"
        strokeLinecap="round"
      />
    </>
  ),
  pomegranate: (id) => (
    <>
      <defs>
        <radialGradient id={id("fruit")} cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#ff6b6b" />
          <stop offset="1" stopColor="#a61e4d" />
        </radialGradient>
      </defs>
      <path d="m25 13-2-7 6 3 3-4 3 4 6-3-2 7Z" fill="#c2255c" />
      <circle cx="32" cy="36" r="22" fill={`url(#${id("fruit")})`} />
      <path d="M32 26c9 0 15 6 15 12s-6 12-15 12-15-6-15-12 6-12 15-12Z" fill="#ffe3e3" />
      {(
        [
          [24, 34],
          [29, 31],
          [35, 31],
          [40, 34],
          [22, 40],
          [28, 38],
          [34, 38],
          [40, 40],
          [26, 45],
          [32, 44],
          [38, 45],
        ] as const
      ).map(([x, y]) => (
        <ellipse
          key={`${x}-${y}`}
          cx={x}
          cy={y}
          rx="2.6"
          ry="3"
          fill="#e03131"
          stroke="#fff"
          strokeWidth=".6"
        />
      ))}
    </>
  ),
  kew: () => (
    <>
      <ellipse cx="33" cy="40" rx="20" ry="14" fill="#c9b79c" />
      <path d="M18 44c6 6 22 8 31 0" stroke="#8d7b63" strokeWidth="1.5" fill="none" />
      {[24, 29, 34, 39].map((x) => (
        <path key={x} d={`M${x} 36l3 9`} stroke="#1b1b1b" strokeWidth="1.6" strokeLinecap="round" />
      ))}
      {[24, 29, 34, 39].map((x) => (
        <path
          key={`r${x}`}
          d={`M${x + 1.5} 36l3 9`}
          stroke="#c0532a"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      ))}
      <circle cx="18" cy="24" r="9" fill="#bfae95" />
      <path d="M12 21c4-2 9-2 13 2-1 6-6 9-10 8" fill="#f8f1e5" />
      <path
        d="M10 20c4 5 10 6 15 3"
        stroke="#111"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="16" cy="21" r="1.8" fill="#111" />
      <circle cx="16" cy="21" r="3" fill="none" stroke="#e03131" strokeWidth="1.2" />
      <path d="m9 24-5 2 5 1Z" fill="#e03131" />
      <path d="M50 34c6-3 9-1 10 2-4 0-7 2-10 4Z" fill="#8d7b63" />
      <path d="M26 54v6m10-6v6" stroke="#e03131" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  klaw: () => (
    <>
      <ellipse cx="32" cy="50" rx="25" ry="7" fill="#212529" />
      <path d="M14 46c0-20 8-34 18-34s18 14 18 34Z" fill="#343a40" />
      <path d="M12 44c4-7 36-7 40 0v6c-4 6-36 6-40 0Z" fill="#f8f9fa" />
      {[16, 22, 28, 34, 40, 46].map((x) => (
        <g key={x}>
          <rect x={x - 2} y="42" width="4" height="4" fill="#212529" />
          <rect x={x + 1} y="47" width="4" height="4" fill="#212529" />
        </g>
      ))}
      {[14, 19, 24, 29, 34, 39, 44, 49].map((x) => (
        <path
          key={`f${x}`}
          d={`M${x} 53v6`}
          stroke="#212529"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      ))}
      <path d="M24 20c4-4 12-4 16 0" stroke="#495057" strokeWidth="1.5" fill="none" />
    </>
  ),
  daf: (id) => (
    <>
      <defs>
        <radialGradient id={id("skin")} cx=".4" cy=".35" r=".75">
          <stop offset="0" stopColor="#fff4d6" />
          <stop offset="1" stopColor="#e9c98a" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="27" fill="#8a4b20" />
      <circle cx="32" cy="32" r="23" fill={`url(#${id("skin")})`} />
      <circle
        cx="32"
        cy="32"
        r="13"
        fill="none"
        stroke="#c0392b"
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
      <path d="M32 21l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z" fill="#c0392b" opacity=".85" />
      {SUN_RAYS.slice(0, 12).map((a) => (
        <circle
          key={a}
          cx="32"
          cy="7"
          r="2.2"
          fill="#ffd43b"
          stroke="#7a4a00"
          strokeWidth=".6"
          transform={`rotate(${a * 1.75} 32 32)`}
        />
      ))}
    </>
  ),
  tembur: (id) => (
    <>
      <defs>
        <linearGradient id={id("wood")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d9480f" />
          <stop offset="1" stopColor="#7c2d12" />
        </linearGradient>
      </defs>
      <path d="m36 30 18-24 4 3-18 24Z" fill="#a0522d" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={`m${41 + i * 2.4} ${23 - i * 3.2} 4 3`} stroke="#f1d39b" strokeWidth="1" />
      ))}
      <path d="M54 6c2-2 5 0 4 3l-3 1Z" fill="#5c2c0c" />
      <ellipse
        cx="24"
        cy="42"
        rx="17"
        ry="14"
        transform="rotate(-37 24 42)"
        fill={`url(#${id("wood")})`}
      />
      <ellipse cx="25" cy="41" rx="11" ry="9" transform="rotate(-37 25 41)" fill="#f4d9a6" />
      <circle cx="26" cy="40" r="3" fill="#5c2c0c" />
      <path d="M19 48 56 8" stroke="#fff" strokeWidth=".7" opacity=".9" />
      <path d="M21 50 57 10" stroke="#fff" strokeWidth=".7" opacity=".9" />
    </>
  ),
  dress: (id) => (
    <>
      <defs>
        <linearGradient id={id("silk")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#be4bdb" />
          <stop offset=".5" stopColor="#f06595" />
          <stop offset="1" stopColor="#fab005" />
        </linearGradient>
      </defs>
      <path
        d="m24 8 8 5 8-5 15 16-9 6-4-7-1 11 13 28H11l13-28-1-11-4 7-9-6Z"
        fill={`url(#${id("silk")})`}
      />
      <rect x="22" y="31" width="20" height="4" rx="2" fill="#ffd43b" />
      {(
        [
          [20, 44],
          [32, 48],
          [44, 44],
          [26, 54],
          [38, 54],
          [30, 40],
          [36, 22],
          [28, 22],
        ] as const
      ).map(([x, y]) => (
        <path
          key={`${x}-${y}`}
          d={`M${x} ${y - 2}l1 2 2 0-2 1 1 2-2-1-2 1 1-2-2-1 2 0Z`}
          fill="#fff9db"
        />
      ))}
      <path d="M32 13v18" stroke="#fff" strokeWidth="1" opacity=".6" />
    </>
  ),
  dance: () => (
    <>
      {[
        { x: 14, c: "#e03131" },
        { x: 32, c: "#2f9e44" },
        { x: 50, c: "#f08c00" },
      ].map(({ x, c }, i) => (
        <g key={x}>
          <circle cx={x} cy="14" r="5" fill="#f2c9a0" />
          <path d={`M${x - 4} 10c2-4 7-4 8 0`} fill="#343a40" />
          <path d={`M${x - 6} 22h12l3 26h-18Z`} fill={c} />
          <path d={`M${x - 6} 48h5v10h-5Zm7 0h5v10h-5Z`} fill="#495057" />
          <path
            d={`M${x - 6} 24l-6 10m${18} -10 6 10`}
            stroke={c}
            strokeWidth="4"
            strokeLinecap="round"
          />
          {i === 0 && <path d="M2 34c-2 6 2 8 6 4" fill="#ffd43b" stroke="#f59f00" />}
        </g>
      ))}
      <path d="M19 34h8m10 0h8" stroke="#f2c9a0" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  newroz: (id) => (
    <>
      <defs>
        <linearGradient id={id("flame")} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ff6b00" />
          <stop offset=".6" stopColor="#ffb000" />
          <stop offset="1" stopColor="#fff3bf" />
        </linearGradient>
      </defs>
      <path d="M0 64 22 34l10 8 12-14 20 36Z" fill="#5c940d" />
      <path d="M22 34l10 8 12-14 6 11-14 6-14-4Z" fill="#74b816" />
      <path
        d="M38 30c-6-6-4-14 2-22 0 6 6 8 6 15 2-3 3-5 2-9 6 6 6 14 0 18-3 2-7 2-10-2Z"
        fill={`url(#${id("flame")})`}
      />
      <path d="M34 31h16" stroke="#5c2c0c" strokeWidth="3" strokeLinecap="round" />
      <circle cx="12" cy="12" r="1.4" fill="#ffd43b" />
      <circle cx="52" cy="8" r="1.4" fill="#ffd43b" />
    </>
  ),
  fire: (id) => (
    <>
      <defs>
        <linearGradient id={id("f")} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#e8590c" />
          <stop offset=".55" stopColor="#ffa94d" />
          <stop offset="1" stopColor="#fff3bf" />
        </linearGradient>
      </defs>
      <path
        d="M32 6c3 10 16 14 16 31a16 16 0 0 1-32 0c0-9 5-16 11-21-1 8 1 11 5 13 4-7 3-15 0-23Z"
        fill={`url(#${id("f")})`}
      />
      <path d="M33 34c-2 6-9 9-8 15a7 7 0 0 0 14 0c0-5-5-8-6-15Z" fill="#fff3bf" />
    </>
  ),
  waterfall: (id) => (
    <>
      <defs>
        <linearGradient id={id("water")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a5d8ff" />
          <stop offset="1" stopColor="#1c7ed6" />
        </linearGradient>
      </defs>
      <path d="M0 8h20l2 50H0Zm44 0h20v50H42Z" fill="#868e96" />
      <path
        d="M0 8c6-4 14-4 20 0M44 8c6-4 14-4 20 0"
        stroke="#2f9e44"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M20 8h24l-2 48H22Z" fill={`url(#${id("water")})`} />
      {[25, 30, 35, 40].map((x) => (
        <path key={x} d={`M${x} 10v40`} stroke="#e7f5ff" strokeWidth="1.4" strokeDasharray="6 5" />
      ))}
      <ellipse cx="32" cy="57" rx="22" ry="6" fill="#4dabf7" />
      <path
        d="M14 56c4-3 8-3 10 0m16 0c4-3 8-3 10 0"
        stroke="#fff"
        strokeWidth="1.5"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  halgurd: (id) => (
    <>
      <defs>
        <linearGradient id={id("sky")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#74c0fc" />
          <stop offset="1" stopColor="#e7f5ff" />
        </linearGradient>
      </defs>
      <rect x="2" y="4" width="60" height="56" rx="10" fill={`url(#${id("sky")})`} />
      <path d="M2 56 22 22l10 14 10-24 20 44Z" fill="#495057" />
      <path d="m22 22 5 7-3 2-4-2Zm20-10 5 11-4 3-4-3-3 3Z" fill="#fff" />
      <path d="M2 56 16 40l10 10 12-8 24 14v4H2Z" fill="#2f9e44" />
      <circle cx="50" cy="14" r="4" fill="#ffd43b" />
    </>
  ),
  castle: (id) => (
    <>
      <defs>
        <linearGradient id={id("stone")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f1d39b" />
          <stop offset="1" stopColor="#c08a43" />
        </linearGradient>
      </defs>
      <path d="M2 60c4-12 10-14 30-14s26 2 30 14Z" fill="#a9773a" />
      <path d="M8 48V24h48v24Z" fill={`url(#${id("stone")})`} />
      {[8, 16, 24, 32, 40, 48].map((x) => (
        <rect key={x} x={x} y="19" width="5" height="6" fill="#d9a55e" />
      ))}
      <path d="M8 24v24m48-24v24" stroke="#a9773a" strokeWidth="3" />
      <path d="M27 48V36a5 5 0 0 1 10 0v12Z" fill="#5c2c0c" />
      <path d="M32 19V5" stroke="#495057" strokeWidth="1.5" />
      <path d="M32 5h12v8H32Z" fill="#fff" />
      <path d="M32 5h12v2.7H32Z" fill="#e03131" />
      <path d="M32 10.3h12V13H32Z" fill="#2f9e44" />
      <circle cx="38" cy="9" r="1.3" fill="#ffd43b" />
      {[14, 46].map((x) => (
        <rect key={x} x={x} y="30" width="4" height="6" rx="2" fill="#5c2c0c" />
      ))}
    </>
  ),
  lalish: (id) => (
    <>
      <defs>
        <linearGradient id={id("cone")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff9db" />
          <stop offset="1" stopColor="#e6c98b" />
        </linearGradient>
      </defs>
      <path d="M0 60h64v-8H0Z" fill="#82c91e" />
      {[
        { x: 20, h: 40, w: 9 },
        { x: 44, h: 32, w: 8 },
        { x: 32, h: 46, w: 10 },
      ].map(({ x, h, w }) => (
        <g key={x}>
          <path d={`M${x - w} 52 ${x} ${52 - h} ${x + w} 52Z`} fill={`url(#${id("cone")})`} />
          {[-0.6, -0.2, 0.2, 0.6].map((k) => (
            <path key={k} d={`M${x} ${52 - h} ${x + k * w} 52`} stroke="#c9a96b" strokeWidth=".9" />
          ))}
          <circle cx={x} cy={52 - h - 2} r="1.6" fill="#ffd43b" />
        </g>
      ))}
      <rect x="10" y="48" width="44" height="6" fill="#f1d39b" />
    </>
  ),
  eagle: (id) => (
    <>
      <defs>
        <linearGradient id={id("gold")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe066" />
          <stop offset="1" stopColor="#d9480f" />
        </linearGradient>
      </defs>
      <path
        d="M32 30C24 16 12 14 2 10l6 18 14 8-6 12 16-7 16 7-6-12 14-8 6-18c-10 4-22 6-30 20Z"
        fill={`url(#${id("gold")})`}
      />
      <path d="M8 18l14 10m34-10L42 28M14 24l10 6m26-6-10 6" stroke="#8a4b20" strokeWidth="1.4" />
      <circle cx="32" cy="24" r="6" fill="#fff4d6" />
      <circle cx="33.5" cy="23" r="1.3" fill="#111" />
      <path d="m36 25 5 2-5 2Z" fill="#f59f00" />
      <path d="M28 50h8l-4 8Z" fill="#8a4b20" />
    </>
  ),
  peshmerga: () => (
    <>
      <path d="M8 60c2-14 12-20 24-20s22 6 24 20Z" fill="#6b705c" />
      <path d="M24 42 32 56l8-14" fill="#a5a58d" />
      <path d="M14 50h36" stroke="#e03131" strokeWidth="3" />
      <path d="M14 53h36" stroke="#fff" strokeWidth="2" />
      <path d="M14 56h36" stroke="#2f9e44" strokeWidth="3" />
      <circle cx="32" cy="27" r="11" fill="#f2c9a0" />
      <path d="M20 24c0-10 6-15 12-15s12 5 12 15c-4-3-20-3-24 0Z" fill="#fff" />
      {[22, 26, 30, 34, 38, 42].map((x) => (
        <g key={x}>
          <rect x={x - 1.5} y="13" width="3" height="3" fill="#e03131" />
          <rect x={x} y="17" width="3" height="3" fill="#e03131" />
        </g>
      ))}
      <path
        d="M20 24c-2 6 0 10 2 12m22-12c2 6 0 10-2 12"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M27 29h3m4 0h3" stroke="#343a40" strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M28 34c2 2 6 2 8 0"
        stroke="#343a40"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M4 40c4 4 8 4 10 0M60 40c-4 4-8 4-10 0"
        stroke="#40c057"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  sun_flag: (id) => (
    <>
      <defs>
        <clipPath id={id("flag")}>
          <path d="M10 10c14-6 26 6 44 0v36c-18 6-30-6-44 0Z" />
        </clipPath>
      </defs>
      <path d="M10 6v54" stroke="#868e96" strokeWidth="3" strokeLinecap="round" />
      <g clipPath={`url(#${id("flag")})`}>
        <rect x="10" y="0" width="44" height="22" fill="#ed2024" />
        <rect x="10" y="22" width="44" height="12" fill="#fff" />
        <rect x="10" y="34" width="44" height="20" fill="#278e43" />
      </g>
      <g transform="translate(32 28)">
        {SUN_RAYS.map((a) => (
          <path key={a} d="M0-9 1.3-4.5h-2.6Z" fill="#febd11" transform={`rotate(${a})`} />
        ))}
        <circle r="4.6" fill="#febd11" />
      </g>
    </>
  ),
};

/** Original Kurdish gift art (video gifts show a still of their clip); `animate` adds a gentle idle motion used in rooms and panels. */
export function GiftArt({
  artKey,
  rarity,
  animate = false,
}: {
  artKey: string;
  rarity: string;
  animate?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const video = videoGift(artKey);
  if (video)
    return (
      <span
        className={`gift-art rarity-${rarity} is-video ${animate ? "is-animated" : ""}`}
        data-art={artKey}
      >
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <defs>
            <clipPath id={`${uid}-clip`}>
              <rect x="3" y="3" width="58" height="58" rx="16" />
            </clipPath>
            <linearGradient id={`${uid}-ring`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffe9a3" />
              <stop offset=".5" stopColor="#f5b301" />
              <stop offset="1" stopColor="#a86a00" />
            </linearGradient>
          </defs>
          <image
            href={video.poster}
            x="3"
            y="3"
            width="58"
            height="58"
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${uid}-clip)`}
          />
          <rect
            x="3"
            y="3"
            width="58"
            height="58"
            rx="16"
            fill="none"
            stroke={`url(#${uid}-ring)`}
            strokeWidth="3"
          />
        </svg>
      </span>
    );
  if (PHOTO_ART.has(artKey))
    return (
      <span
        className={`gift-art rarity-${rarity} is-photo ${animate ? "is-animated" : ""}`}
        data-art={artKey}
      >
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <image href={photoArt(artKey)} x="-3" y="-4" width="70" height="70" />
        </svg>
      </span>
    );
  const draw = art[artKey] ?? art["gift"]!;
  return (
    <span className={`gift-art rarity-${rarity} ${animate ? "is-animated" : ""}`} data-art={artKey}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        {draw((name) => `${uid}-${name}`)}
      </svg>
    </span>
  );
}

export const GIFT_ART_KEYS = Object.keys(art);
