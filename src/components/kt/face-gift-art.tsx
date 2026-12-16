import type { ReactNode } from "react";

/**
 * Original drawings for the face gifts (Kiss Heart, Cool Glasses, Top Hat, Flower Crown,
 * Royal Crown, Heart Eyes, Cat Face, Tango Rose, Big Beard, Jamana, Angel Halo, Magic Kiss). Each one is drawn in its own viewBox and used twice: small in the gift panel
 * (GiftArt) and large on the LIVE, where FaceGiftScene puts it on the person's face.
 * `id` makes gradient ids unique per copy on the page.
 */
type Id = (name: string) => string;

/** Magic Kiss: glossy red lips with a gold sparkle. */
export function magicLipsArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <linearGradient id={id("ml-up")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff5c8a" />
          <stop offset="1" stopColor="#d1003a" />
        </linearGradient>
        <radialGradient id={id("ml-lo")} cx=".45" cy=".3" r=".8">
          <stop offset="0" stopColor="#ff7aa3" />
          <stop offset=".55" stopColor="#e3104c" />
          <stop offset="1" stopColor="#a8002c" />
        </radialGradient>
      </defs>
      <path
        d="M8 40C20 30 34 14 48 16c6 1 10 6 12 8 2-2 6-7 12-8 14-2 28 14 40 24-16 2-34 4-52 3-18 1-36-1-52-3Z"
        fill={`url(#${id("ml-up")})`}
      />
      <path
        d="M8 42c16 4 34 5 52 4 18 1 36 0 52-4-8 18-28 30-52 30S16 60 8 42Z"
        fill={`url(#${id("ml-lo")})`}
      />
      <path
        d="M10 41c30 5 70 5 100 0"
        stroke="#6e0019"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
        opacity=".7"
      />
      <ellipse cx="50" cy="58" rx="15" ry="4.2" fill="#fff" opacity=".55" />
      <ellipse cx="72" cy="61" rx="5" ry="2" fill="#fff" opacity=".4" />
      <ellipse
        cx="40"
        cy="25"
        rx="8"
        ry="2.6"
        fill="#fff"
        opacity=".45"
        transform="rotate(-18 40 25)"
      />
      <path d="M102 6l2.6 7.4L112 16l-7.4 2.6L102 26l-2.6-7.4L92 16l7.4-2.6Z" fill="#ffe27a" />
      <path d="M14 58l1.6 4.4L20 64l-4.4 1.6L14 70l-1.6-4.4L8 64l4.4-1.6Z" fill="#fff3b8" />
    </>
  );
}

/** Magic Kiss: the big glossy heart that bursts out when the person kisses back. */
export function magicHeartArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <radialGradient id={id("mh-b")} cx=".35" cy=".28" r=".9">
          <stop offset="0" stopColor="#ff9dbb" />
          <stop offset=".45" stopColor="#ff2f66" />
          <stop offset="1" stopColor="#b3002e" />
        </radialGradient>
      </defs>
      <path
        d="M62 106C24 82 6 60 8 36 10 16 26 5 42 7c10 1 17 7 20 14 3-7 10-13 20-14 16-2 32 9 34 29 2 24-16 46-54 70Z"
        fill={`url(#${id("mh-b")})`}
        stroke="#ffd36b"
        strokeWidth="3.5"
      />
      <ellipse
        cx="34"
        cy="28"
        rx="13"
        ry="6.5"
        fill="#fff"
        opacity=".6"
        transform="rotate(-32 34 28)"
      />
      <circle cx="23" cy="42" r="3" fill="#fff" opacity=".55" />
      <g transform="translate(32 44) scale(.5)">{magicLipsArt((n) => id(`l${n}`))}</g>
    </>
  );
}

/** The Magic Kiss tile: glossy lips on a pink glow with gold sparkles. */
export function magicKissIconArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <radialGradient id={id("mi-g")} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#ff8fc0" stopOpacity=".9" />
          <stop offset=".6" stopColor="#ff4f8b" stopOpacity=".35" />
          <stop offset="1" stopColor="#ff4f8b" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill={`url(#${id("mi-g")})`} />
      <path
        d="M50 84C26 68 14 54 15 38c1-12 11-19 21-18 6 1 11 4 14 9 3-5 8-8 14-9 10-1 20 6 21 18 1 16-11 30-35 46Z"
        fill="#ff2f66"
        opacity=".5"
      />
      <g transform="translate(8 27) scale(.7)">{magicLipsArt((n) => id(`l${n}`))}</g>
      <path d="M84 12l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2Z" fill="#ffe27a" />
      <path d="M16 74l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5Z" fill="#ffe27a" />
    </>
  );
}

export const FACE_ART_BOX: Record<string, string> = {
  kiss_heart: "0 0 124 112",
  kiss_mark: "0 0 100 64",
  top_hat: "0 0 120 100",
  cool_glasses: "0 0 200 64",
  flower_crown: "0 0 220 92",
  royal_crown: "0 0 140 108",
  heart_eye: "0 0 100 90",
  heart_eyes_icon: "0 0 100 100",
  cat_ears: "0 0 200 90",
  cat_nose: "0 0 200 80",
  cat_icon: "0 0 100 100",
  mouth_rose: "0 0 210 64",
  mustache: "0 0 120 34",
  beard: "0 0 140 150",
  beard_icon: "0 0 100 100",
  jamana: "0 0 160 124",
  halo: "0 0 140 50",
  wing: "0 0 100 100",
  halo_icon: "0 0 100 100",
  magic_lips: "0 0 120 80",
  magic_heart: "0 0 124 112",
  magic_kiss_icon: "0 0 100 100",
};

const SUN_RAYS = Array.from({ length: 21 }, (_, i) => (i * 360) / 21);

function sun(x: number, y: number, r: number, color = "#ffd23f") {
  return (
    <g transform={`translate(${x} ${y})`}>
      {SUN_RAYS.map((a) => (
        <path
          key={a}
          d={`M0 ${-r * 2} ${r * 0.3} ${-r}h${-r * 0.6}Z`}
          fill={color}
          transform={`rotate(${a})`}
        />
      ))}
      <circle r={r} fill={color} />
    </g>
  );
}

/** A round pink heart with a face: open eyes and a smile, closed eyes and puckered lips for the kiss. */
export function kissHeartArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <radialGradient id={id("kh-body")} cx=".36" cy=".28" r=".85">
          <stop offset="0" stopColor="#ffd3e6" />
          <stop offset=".42" stopColor="#ff86bd" />
          <stop offset="1" stopColor="#e8337f" />
        </radialGradient>
        <radialGradient id={id("kh-cheek")} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#ff3d7f" stopOpacity=".7" />
          <stop offset="1" stopColor="#ff3d7f" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Waving arm behind the body. */}
      <path
        className="kt-fx-arm"
        d="M104 58c8-3 13-10 14-19"
        stroke="#f05a9c"
        strokeWidth="10"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M62 106C24 82 6 60 8 36 10 16 26 5 42 7c10 1 17 7 20 14 3-7 10-13 20-14 16-2 32 9 34 29 2 24-16 46-54 70Z"
        fill={`url(#${id("kh-body")})`}
      />
      <ellipse
        cx="34"
        cy="26"
        rx="13"
        ry="6.5"
        fill="#fff"
        opacity=".6"
        transform="rotate(-32 34 26)"
      />
      <circle cx="24" cy="40" r="3" fill="#fff" opacity=".55" />
      <ellipse cx="38" cy="64" rx="10" ry="6" fill={`url(#${id("kh-cheek")})`} />
      <ellipse cx="86" cy="64" rx="10" ry="6" fill={`url(#${id("kh-cheek")})`} />
      <g className="kt-fx-eyes-open">
        <ellipse cx="46" cy="50" rx="5.2" ry="7" fill="#2b0f1f" />
        <ellipse cx="78" cy="50" rx="5.2" ry="7" fill="#2b0f1f" />
        <circle cx="47.8" cy="46.6" r="2" fill="#fff" />
        <circle cx="79.8" cy="46.6" r="2" fill="#fff" />
      </g>
      <g
        className="kt-fx-eyes-shut"
        fill="none"
        stroke="#2b0f1f"
        strokeWidth="3.2"
        strokeLinecap="round"
      >
        <path d="M39.5 52q6.5-6 13 0" />
        <path d="M71.5 52q6.5-6 13 0" />
      </g>
      <g className="kt-fx-mouth-smile">
        <path d="M52 64q10 11 20 0q-10 4-20 0Z" fill="#7d0f37" />
        <path d="M57 68.5q5 3 10 0q-5 4.5-10 0Z" fill="#ff6f9e" />
      </g>
      <g className="kt-fx-mouth-kiss">
        <ellipse cx="62" cy="64.5" rx="6.2" ry="4.6" fill="#e5003f" />
        <ellipse cx="62" cy="69.6" rx="5.4" ry="3.8" fill="#c20035" />
        <path d="M56.6 67.2h10.8" stroke="#80001f" strokeWidth="1.3" strokeLinecap="round" />
        <ellipse cx="60" cy="63" rx="2.2" ry="1.1" fill="#fff" opacity=".55" />
      </g>
    </>
  );
}

/** A lipstick kiss print left on the cheek. */
export function kissMarkArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <linearGradient id={id("km-lip")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff2a5c" />
          <stop offset="1" stopColor="#c4002f" />
        </linearGradient>
      </defs>
      <g fill={`url(#${id("km-lip")})`} opacity=".92">
        <path d="M6 30C18 18 30 8 40 14c5 3 8 6 10 8 2-2 5-5 10-8 10-6 22 4 34 16-14 2-30 4-44 3-14 1-30-1-44-3Z" />
        <path d="M6 33c14 4 30 5 44 4 14 1 30 0 44-4-10 18-28 27-44 27S16 51 6 33Z" />
      </g>
      <g stroke="#7d001c" strokeWidth="1.1" strokeLinecap="round" opacity=".35" fill="none">
        <path d="M24 20v8M34 15v12M44 19v9M56 19v9M66 15v12M76 20v8" />
        <path d="M22 40v10M32 41v13M42 42v14M58 42v14M68 41v13M78 40v10" />
      </g>
      <ellipse
        cx="30"
        cy="22"
        rx="7"
        ry="2.5"
        fill="#fff"
        opacity=".35"
        transform="rotate(-18 30 22)"
      />
    </>
  );
}

/** A classic top hat with a red band and the golden Kurdish sun on it. */
export function topHatArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <linearGradient id={id("th-crown")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3b3b47" />
          <stop offset=".3" stopColor="#1b1b22" />
          <stop offset=".72" stopColor="#0d0d12" />
          <stop offset="1" stopColor="#2e2e38" />
        </linearGradient>
        <linearGradient id={id("th-band")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff3b52" />
          <stop offset="1" stopColor="#b5122b" />
        </linearGradient>
        <linearGradient id={id("th-brim")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#30303a" />
          <stop offset="1" stopColor="#0a0a0e" />
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="83" rx="57" ry="14" fill={`url(#${id("th-brim")})`} />
      <path d="M8 80c10 7 30 11 52 11s42-4 52-11" stroke="#55555f" strokeWidth="1.5" fill="none" />
      <path d="M30 14q30-8 60 0l-4 66q-26 7-52 0Z" fill={`url(#${id("th-crown")})`} />
      <ellipse cx="60" cy="13" rx="30" ry="7" fill="#24242c" stroke="#4d4d58" strokeWidth="1.2" />
      <path d="M33.6 60q26.4 6 52.8 0l-.7 13q-25.7 6.5-51.4 0Z" fill={`url(#${id("th-band")})`} />
      <path d="M33.6 60q26.4 6 52.8 0" stroke="#ffd23f" strokeWidth="1.2" fill="none" />
      <path d="M34.3 73q25.7 6.5 51.4 0" stroke="#ffd23f" strokeWidth="1.2" fill="none" />
      {sun(60, 67.5, 2.6)}
      <path
        d="M38 18q-2 28 0 56"
        stroke="#fff"
        strokeWidth="5"
        opacity=".12"
        strokeLinecap="round"
      />
      <path
        d="M44 16q-1 24 0 40"
        stroke="#fff"
        strokeWidth="2"
        opacity=".14"
        strokeLinecap="round"
      />
    </>
  );
}

/** Dark sunglasses with a pink/cyan reflection; `.kt-fx-shine` sweeps across the lenses. */
export function coolGlassesArt(id: Id): ReactNode {
  const left = "M14 14h72q6 0 4 8l-6 24q-4 10-16 10H34q-14 0-18-12l-6-22q-2-8 4-8Z";
  const right = "M186 14h-72q-6 0-4 8l6 24q4 10 16 10h32q14 0 18-12l6-22q2-8-4-8Z";
  return (
    <>
      <defs>
        <linearGradient id={id("cg-lens")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3d2b63" />
          <stop offset=".55" stopColor="#140f22" />
          <stop offset="1" stopColor="#07060c" />
        </linearGradient>
        <linearGradient id={id("cg-edge")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ff3b6b" />
          <stop offset="1" stopColor="#25d7e6" />
        </linearGradient>
        <linearGradient id={id("cg-shine")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={id("cg-clip")}>
          <path d={left} />
          <path d={right} />
        </clipPath>
      </defs>
      <path d="M8 17 1 21M192 17l7 4" stroke="#111" strokeWidth="5" strokeLinecap="round" />
      <path d={left} fill={`url(#${id("cg-lens")})`} />
      <path d={right} fill={`url(#${id("cg-lens")})`} />
      <g clipPath={`url(#${id("cg-clip")})`}>
        <path d="M20 50 46 14h10L30 50Z M124 50l26-36h10l-26 36Z" fill="#fff" opacity=".16" />
        <path d="M14 52h180" stroke={`url(#${id("cg-edge")})`} strokeWidth="6" opacity=".45" />
        <rect
          className="kt-fx-shine"
          x="-60"
          y="0"
          width="40"
          height="64"
          fill={`url(#${id("cg-shine")})`}
          transform="skewX(-20)"
        />
      </g>
      <path d="M86 22q14-9 28 0" stroke="#111" strokeWidth="5" fill="none" strokeLinecap="round" />
      <rect x="8" y="9" width="184" height="8" rx="4" fill="#111" />
      <path d={left} fill="none" stroke="#111" strokeWidth="3.5" />
      <path d={right} fill="none" stroke="#111" strokeWidth="3.5" />
      <path d="M14 12h172" stroke="#fff" strokeWidth="1.2" opacity=".25" strokeLinecap="round" />
    </>
  );
}

/** Points along the crown's arc (a quadratic curve), with the tangent angle at each. */
function arc(t: number) {
  const a = [16, 74];
  const c = [110, 6];
  const b = [204, 74];
  const u = 1 - t;
  const x = u * u * a[0]! + 2 * u * t * c[0]! + t * t * b[0]!;
  const y = u * u * a[1]! + 2 * u * t * c[1]! + t * t * b[1]!;
  const dx = 2 * u * (c[0]! - a[0]!) + 2 * t * (b[0]! - c[0]!);
  const dy = 2 * u * (c[1]! - a[1]!) + 2 * t * (b[1]! - c[1]!);
  return { x, y, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
}

const PETALS5 = [0, 72, 144, 216, 288];
const PETALS6 = [0, 60, 120, 180, 240, 300];

function flower(kind: number, i: number, x: number, y: number, scale: number): ReactNode {
  const inner =
    kind === 0 ? (
      // Nergiz (narcissus): six white petals around a yellow cup.
      <>
        {PETALS6.map((a) => (
          <ellipse
            key={a}
            cx="0"
            cy="-7"
            rx="4.2"
            ry="7.2"
            fill="#fffdf4"
            stroke="#f1e4c2"
            strokeWidth=".6"
            transform={`rotate(${a})`}
          />
        ))}
        <circle r="4.6" fill="#ffb800" />
        <circle r="2.4" fill="#ff8a00" />
      </>
    ) : kind === 1 ? (
      // Red rose.
      <>
        <circle r="9.5" fill="#d3123a" />
        <path d="M-6-2q6-8 12 0-6 7-12 0Z" fill="#ff3b5f" />
        <path d="M-3.5 1q3.5-5 7 0-3.5 4-7 0Z" fill="#a50e2d" />
        <path d="M-8 3q8 9 16 0" stroke="#8e0a26" strokeWidth="1.2" fill="none" />
      </>
    ) : kind === 2 ? (
      // Pink blossom.
      <>
        {PETALS5.map((a) => (
          <ellipse
            key={a}
            cx="0"
            cy="-6.5"
            rx="5"
            ry="6.6"
            fill="#ff8fc0"
            transform={`rotate(${a})`}
          />
        ))}
        <circle r="3.4" fill="#fff2a8" />
      </>
    ) : (
      // Small golden flower.
      <>
        {PETALS5.map((a) => (
          <ellipse
            key={a}
            cx="0"
            cy="-4.6"
            rx="3.2"
            ry="4.8"
            fill="#ffd23f"
            transform={`rotate(${a})`}
          />
        ))}
        <circle r="2.4" fill="#ff8a00" />
      </>
    );
  return (
    <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale})`}>
      <g className="kt-fx-bloom" style={{ ["--i" as string]: i }}>
        {inner}
      </g>
    </g>
  );
}

const CROWN_FLOWERS = [0.03, 0.15, 0.27, 0.39, 0.5, 0.61, 0.73, 0.85, 0.97].map((t, i) => ({
  t,
  i,
  kind: [3, 1, 0, 2, 1, 2, 0, 1, 3][i]!,
  big: i === 4 ? 1.35 : i === 2 || i === 6 ? 1.12 : 1,
}));
const CROWN_LEAVES = [0.09, 0.21, 0.33, 0.445, 0.555, 0.67, 0.79, 0.91];

/** A Newroz flower crown: nergiz, roses and blossoms along a green vine. */
export function flowerCrownArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <linearGradient id={id("fc-leaf")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6fdc7c" />
          <stop offset="1" stopColor="#1f8f3a" />
        </linearGradient>
      </defs>
      <path
        className="kt-fx-vine"
        d="M16 74Q110 6 204 74"
        stroke="#2f9e44"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
      {CROWN_LEAVES.map((t, i) => {
        const p = arc(t);
        const side = i % 2 ? 1 : -1;
        return (
          <g
            key={t}
            transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${(p.angle + side * 35).toFixed(1)})`}
          >
            <g className="kt-fx-bloom" style={{ ["--i" as string]: i + 0.5 }}>
              <path
                d="M0 0q9-8 18 0-9 8-18 0Z"
                fill={`url(#${id("fc-leaf")})`}
                transform={`scale(1 ${side})`}
              />
            </g>
          </g>
        );
      })}
      {CROWN_FLOWERS.map((f) => {
        const p = arc(f.t);
        return flower(f.kind, f.i, p.x, p.y, f.big);
      })}
    </>
  );
}

/** A golden crown with Kurdistan's red, white and green jewels and the sun on its top point. */
export function royalCrownArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <linearGradient id={id("rc-gold")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff4b8" />
          <stop offset=".35" stopColor="#ffd04a" />
          <stop offset=".75" stopColor="#e09a12" />
          <stop offset="1" stopColor="#9c6405" />
        </linearGradient>
        <linearGradient id={id("rc-band")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe27a" />
          <stop offset="1" stopColor="#b77a08" />
        </linearGradient>
        <linearGradient id={id("rc-shine")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".8" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={id("rc-clip")}>
          <path d="M20 82 14 34l14 22 14-32 14 26 14-40 14 40 14-26 14 32 14-22-6 48q-50 10-100 0Z" />
        </clipPath>
      </defs>
      <path
        d="M20 82 14 34l14 22 14-32 14 26 14-40 14 40 14-26 14 32 14-22-6 48q-50 10-100 0Z"
        fill={`url(#${id("rc-gold")})`}
        stroke="#8a5a04"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <g clipPath={`url(#${id("rc-clip")})`}>
        <rect
          className="kt-fx-shine"
          x="-60"
          y="0"
          width="36"
          height="108"
          fill={`url(#${id("rc-shine")})`}
          transform="skewX(-18)"
        />
      </g>
      <path
        d="M22 84q48 10 96 0l-2 16q-46 9-92 0Z"
        fill={`url(#${id("rc-band")})`}
        stroke="#8a5a04"
        strokeWidth="1.2"
      />
      {[30, 42, 54, 66, 78, 90, 102].map((x) => (
        <circle key={x} cx={x} cy={x === 66 ? 87.6 : 86.5} r="1.9" fill="#fffbe8" />
      ))}
      <ellipse cx="70" cy="93" rx="6" ry="4.4" fill="#e3123a" stroke="#fff3c4" strokeWidth="1" />
      <ellipse cx="46" cy="92" rx="4.6" ry="3.6" fill="#1fa64a" stroke="#fff3c4" strokeWidth="1" />
      <ellipse cx="94" cy="92" rx="4.6" ry="3.6" fill="#1fa64a" stroke="#fff3c4" strokeWidth="1" />
      <path d="M70 52q6 8 0 16-6-8 0-16Z" fill="#e3123a" stroke="#fff3c4" strokeWidth="1" />
      <circle cx="14" cy="34" r="4.4" fill="#fffbe8" />
      <circle cx="42" cy="24" r="4.4" fill="#fffbe8" />
      <circle cx="98" cy="24" r="4.4" fill="#fffbe8" />
      <circle cx="126" cy="34" r="4.4" fill="#fffbe8" />
      {sun(70, 13, 4.4)}
      <circle cx="68" cy="69" r="1.4" fill="#fff" opacity=".8" />
    </>
  );
}

const HEART =
  "M50 86C16 62 2 44 4 26 6 10 18 2 32 3c8 1 14 6 18 12 4-6 10-11 18-12 14-1 26 7 28 23 2 18-12 36-46 60Z";

/** One glossy heart, laid over each eye for Heart Eyes. */
export function heartEyeArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <radialGradient id={id("he")} cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#ff9ab0" />
          <stop offset=".45" stopColor="#ff2d55" />
          <stop offset="1" stopColor="#b8002e" />
        </radialGradient>
      </defs>
      <path d={HEART} fill={`url(#${id("he")})`} stroke="#fff" strokeWidth="3" />
      <ellipse
        cx="28"
        cy="22"
        rx="10"
        ry="5.5"
        fill="#fff"
        opacity=".65"
        transform="rotate(-30 28 22)"
      />
      <circle cx="20" cy="34" r="2.6" fill="#fff" opacity=".6" />
    </>
  );
}

/** Gift-panel picture for Heart Eyes: a smiling face with heart eyes. */
export function heartEyesIconArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <radialGradient id={id("hf")} cx=".4" cy=".35" r=".75">
          <stop offset="0" stopColor="#fff1a6" />
          <stop offset=".6" stopColor="#ffc93c" />
          <stop offset="1" stopColor="#f09400" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="52" r="44" fill={`url(#${id("hf")})`} />
      <g transform="translate(16 22) scale(.36)">{heartEyeArt((n) => id(`a${n}`))}</g>
      <g transform="translate(52 22) scale(.36)">{heartEyeArt((n) => id(`b${n}`))}</g>
      <path d="M28 62q22 26 44 0q-22 9-44 0Z" fill="#7a2a12" />
      <path d="M38 70q12 8 24 0q-12 5-24 0Z" fill="#ff6f6f" />
    </>
  );
}

/** Cat ears for the top of the head; each ear twitches on its own. */
export function catEarsArt(id: Id): ReactNode {
  const ear = (
    <>
      <path
        d="M12 86C14 50 22 20 40 4c18 14 30 42 36 76Z"
        fill={`url(#${id("ce")})`}
        stroke="#c0652a"
        strokeWidth="2"
      />
      <path d="M26 78c2-26 8-46 16-58 10 12 18 32 22 54Z" fill="#ffb3c7" />
      <path
        d="M34 70c2-14 5-24 8-30M44 68c0-12-1-20-2-26"
        stroke="#fff"
        strokeWidth="1.6"
        opacity=".7"
        strokeLinecap="round"
      />
    </>
  );
  return (
    <>
      <defs>
        <linearGradient id={id("ce")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd09a" />
          <stop offset="1" stopColor="#ee8a3c" />
        </linearGradient>
      </defs>
      <g className="kt-fx-ear-l">{ear}</g>
      <g transform="translate(200 0) scale(-1 1)">
        <g className="kt-fx-ear-r">{ear}</g>
      </g>
    </>
  );
}

/** A pink cat nose, little mouth and whiskers, centred on the nose tip. */
export function catNoseArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <radialGradient id={id("cn")} cx=".4" cy=".3" r=".8">
          <stop offset="0" stopColor="#ffc2d4" />
          <stop offset="1" stopColor="#ff5c8a" />
        </radialGradient>
      </defs>
      <g stroke="#fff" strokeWidth="2.4" strokeLinecap="round" className="kt-fx-whiskers">
        <path d="M74 34 8 22M74 40 4 42M76 46 12 62M126 34l66-12M126 40l70 2M124 46l64 16" />
      </g>
      <g fill="#5a2a3a">
        <circle cx="68" cy="42" r="1.8" />
        <circle cx="62" cy="36" r="1.8" />
        <circle cx="132" cy="42" r="1.8" />
        <circle cx="138" cy="36" r="1.8" />
      </g>
      <path d="M86 24q14-8 28 0 1 7-14 18-15-11-14-18Z" fill={`url(#${id("cn")})`} />
      <ellipse cx="96" cy="25" rx="4" ry="2" fill="#fff" opacity=".7" />
      <path
        d="M100 42v6m0 0q-7 8-13 2m13-2q7 8 13 2"
        stroke="#5a2a3a"
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
    </>
  );
}

/** Gift-panel picture for Cat Face. */
export function catIconArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <radialGradient id={id("cf")} cx=".4" cy=".35" r=".8">
          <stop offset="0" stopColor="#ffe0bd" />
          <stop offset="1" stopColor="#f0913f" />
        </radialGradient>
      </defs>
      <g transform="translate(0 2) scale(.5)">{catEarsArt((n) => id(`e${n}`))}</g>
      <ellipse cx="50" cy="58" rx="40" ry="34" fill={`url(#${id("cf")})`} />
      <ellipse cx="35" cy="52" rx="5" ry="7" fill="#2b1a12" />
      <ellipse cx="65" cy="52" rx="5" ry="7" fill="#2b1a12" />
      <circle cx="36.5" cy="49.5" r="1.8" fill="#fff" />
      <circle cx="66.5" cy="49.5" r="1.8" fill="#fff" />
      <g transform="translate(14 46) scale(.36)">{catNoseArt((n) => id(`n${n}`))}</g>
    </>
  );
}

/** A long-stemmed red rose held across the mouth (the stem crosses the mouth at x≈60). */
export function mouthRoseArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <radialGradient id={id("mr")} cx=".45" cy=".35" r=".75">
          <stop offset="0" stopColor="#ff5c7a" />
          <stop offset=".7" stopColor="#d1002f" />
          <stop offset="1" stopColor="#8e001f" />
        </radialGradient>
        <linearGradient id={id("ms")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5fd06b" />
          <stop offset="1" stopColor="#1f7a32" />
        </linearGradient>
      </defs>
      <path
        d="M6 44q70-6 150-14"
        stroke={`url(#${id("ms")})`}
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M34 42l-3-7M84 38l-2-7M118 34l4 6"
        stroke="#1f7a32"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path d="M98 36q8-22 30-18-6 18-30 18Z" fill={`url(#${id("ms")})`} />
      <path d="M70 40q-6 20-28 20 4-18 28-20Z" fill={`url(#${id("ms")})`} />
      <path d="M150 34q4-8 12-6-2 8-12 6Zm6 6q10 2 12 10-10 0-12-10Z" fill="#2f9e44" />
      <g transform="translate(180 30)">
        <circle r="26" fill={`url(#${id("mr")})`} />
        <path d="M-16-6q16-18 32 0-16 16-32 0Z" fill="#ff3b5f" opacity=".9" />
        <path d="M-9 0q9-12 18 0-9 10-18 0Z" fill="#a8002a" />
        <path d="M-20 8q20 22 40 0" stroke="#7d001c" strokeWidth="2" fill="none" />
        <path
          d="M-22-10q-4 12 4 22M22-10q4 12-4 22"
          stroke="#7d001c"
          strokeWidth="1.6"
          fill="none"
          opacity=".7"
        />
        <ellipse
          cx="-8"
          cy="-14"
          rx="7"
          ry="3"
          fill="#fff"
          opacity=".35"
          transform="rotate(-25 -8 -14)"
        />
      </g>
    </>
  );
}

/** A curled handlebar moustache; each half lifts when the person smiles. */
export function mustacheArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <linearGradient id={id("mu")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7a4a24" />
          <stop offset="1" stopColor="#3a2010" />
        </linearGradient>
      </defs>
      <g className="kt-fx-must-l">
        <path
          d="M60 14C50 6 30 4 18 14 10 20 4 18 2 12c0 12 12 20 28 16 12-2 22-6 30-10Z"
          fill={`url(#${id("mu")})`}
        />
      </g>
      <g className="kt-fx-must-r">
        <path
          d="M60 14c10-8 30-10 42 0 8 6 14 4 16-2 0 12-12 20-28 16-12-2-22-6-30-10Z"
          fill={`url(#${id("mu")})`}
        />
      </g>
      <path
        d="M24 16q14-6 30 0M66 16q16-6 30 0"
        stroke="#a5703f"
        strokeWidth="1.4"
        fill="none"
        opacity=".7"
      />
    </>
  );
}

/** A long full beard hanging from the chin (chin at about y=46). */
export function beardArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <linearGradient id={id("bd")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6e4220" />
          <stop offset=".6" stopColor="#4a2a12" />
          <stop offset="1" stopColor="#2e1808" />
        </linearGradient>
      </defs>
      <path
        d="M4 6c4 34 14 56 26 76 10 30 26 58 40 66 14-8 30-36 40-66 12-20 22-42 26-76-14 22-36 32-66 32S18 28 4 6Z"
        fill={`url(#${id("bd")})`}
      />
      <path
        d="M58 38q-4 10 0 16M82 38q4 10 0 16"
        stroke="#2e1808"
        strokeWidth="2"
        fill="none"
        opacity=".6"
      />
      <g stroke="#a06a3a" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".55">
        <path d="M24 50q6 24 18 44M40 60q4 30 16 60M70 66v70M100 60q-4 30-16 60M116 50q-6 24-18 44" />
        <path d="M30 76q4 10 2 18M110 76q-4 10-2 18M56 100q2 14-2 26M84 100q-2 14 2 26" />
      </g>
    </>
  );
}

/** Gift-panel picture for Big Beard: moustache and beard together. */
export function beardIconArt(id: Id): ReactNode {
  return (
    <>
      <g transform="translate(18 34) scale(.46)">{beardArt((n) => id(`b${n}`))}</g>
      <g transform="translate(13 18) scale(.62)">{mustacheArt((n) => id(`m${n}`))}</g>
    </>
  );
}

/** A Kurdish jamana: a black-and-white checked turban with a red edge and hanging tassels. */
export function jamanaArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <pattern
          id={id("jc")}
          width="9"
          height="9"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="9" height="9" fill="#f4f1ea" />
          <rect width="4.5" height="4.5" fill="#1b1b1f" />
          <rect x="4.5" y="4.5" width="4.5" height="4.5" fill="#1b1b1f" />
        </pattern>
        <linearGradient id={id("js")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".25" />
          <stop offset=".5" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".35" />
        </linearGradient>
      </defs>
      <g className="kt-fx-tassels">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <path
            key={i}
            d={`M${128 + i * 3.4} 86l${1 + i * 0.6} ${30 + (i % 3) * 6}`}
            stroke={i % 2 ? "#1b1b1f" : "#f4f1ea"}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        ))}
      </g>
      <path
        d="M14 84C10 50 40 14 80 12c40 2 70 38 66 72-26 12-106 12-132 0Z"
        fill={`url(#${id("jc")})`}
      />
      <path
        d="M14 84C10 50 40 14 80 12c40 2 70 38 66 72-26 12-106 12-132 0Z"
        fill={`url(#${id("js")})`}
      />
      <g fill="none" stroke="#1b1b1f" strokeWidth="2.2" opacity=".5" strokeLinecap="round">
        <path d="M22 70q50-40 110-24M18 56q40-36 100-34M34 34q40-14 80 4" />
      </g>
      <path d="M12 80c26 14 110 14 136 0v12c-26 14-110 14-136 0Z" fill={`url(#${id("jc")})`} />
      <path d="M12 80c26 14 110 14 136 0" stroke="#d81e3a" strokeWidth="2.4" fill="none" />
      <path d="M12 92c26 14 110 14 136 0" stroke="#d81e3a" strokeWidth="2.4" fill="none" />
      <path d="M12 80c26 14 110 14 136 0v12c-26 14-110 14-136 0Z" fill={`url(#${id("js")})`} />
    </>
  );
}

/** A glowing golden halo ring. */
export function haloArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <linearGradient id={id("ha")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffbe0" />
          <stop offset=".5" stopColor="#ffd84a" />
          <stop offset="1" stopColor="#d99a00" />
        </linearGradient>
      </defs>
      <ellipse
        cx="70"
        cy="25"
        rx="60"
        ry="14"
        fill="none"
        stroke="#fff4b0"
        strokeWidth="16"
        opacity=".25"
      />
      <ellipse
        cx="70"
        cy="25"
        rx="60"
        ry="14"
        fill="none"
        stroke={`url(#${id("ha")})`}
        strokeWidth="8"
      />
      <ellipse cx="54" cy="12.5" rx="14" ry="2" fill="#fff" opacity=".8" />
    </>
  );
}

/** A white feathered angel wing (the screen-left wing; the right one is mirrored). */
export function wingArt(id: Id): ReactNode {
  return (
    <>
      <defs>
        <linearGradient id={id("wg")} x1="1" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d9e2ff" />
        </linearGradient>
      </defs>
      <path
        d="M96 96C70 90 30 76 10 40 4 28 6 14 14 6c6 24 26 38 46 46-10-12-16-22-16-34 12 16 26 28 42 36-6-10-8-18-6-28 8 18 16 34 18 54Z"
        fill={`url(#${id("wg")})`}
        stroke="#b9c6f2"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M22 30q20 26 60 40M34 22q14 20 40 32M64 46q12 10 26 16"
        stroke="#b9c6f2"
        strokeWidth="1.4"
        fill="none"
      />
    </>
  );
}

/** Gift-panel picture for Angel Halo. */
export function haloIconArt(id: Id): ReactNode {
  return (
    <>
      <g transform="translate(2 34) scale(.42)">{wingArt((n) => id(`l${n}`))}</g>
      <g transform="translate(98 34) scale(-.42 .42)">{wingArt((n) => id(`r${n}`))}</g>
      <g transform="translate(15 8) scale(.5)">{haloArt((n) => id(`h${n}`))}</g>
      <circle cx="50" cy="62" r="18" fill="#ffe6c8" />
      <path
        d="M42 60q3-3 6 0M52 60q3-3 6 0M43 68q7 6 14 0"
        stroke="#6b3a1f"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
    </>
  );
}

export const FACE_ART: Record<string, (id: Id) => ReactNode> = {
  kiss_heart: kissHeartArt,
  kiss_mark: kissMarkArt,
  top_hat: topHatArt,
  cool_glasses: coolGlassesArt,
  flower_crown: flowerCrownArt,
  royal_crown: royalCrownArt,
  heart_eye: heartEyeArt,
  heart_eyes_icon: heartEyesIconArt,
  cat_ears: catEarsArt,
  cat_nose: catNoseArt,
  cat_icon: catIconArt,
  mouth_rose: mouthRoseArt,
  mustache: mustacheArt,
  beard: beardArt,
  beard_icon: beardIconArt,
  jamana: jamanaArt,
  halo: haloArt,
  wing: wingArt,
  halo_icon: haloIconArt,
  magic_lips: magicLipsArt,
  magic_heart: magicHeartArt,
  magic_kiss_icon: magicKissIconArt,
};
