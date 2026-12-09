import type { ReactNode } from "react";

/**
 * Original drawings for the face gifts (Kiss Heart, Cool Glasses, Top Hat, Flower Crown,
 * Royal Crown). Each one is drawn in its own viewBox and used twice: small in the gift panel
 * (GiftArt) and large on the LIVE, where FaceGiftScene puts it on the person's face.
 * `id` makes gradient ids unique per copy on the page.
 */
type Id = (name: string) => string;

export const FACE_ART_BOX: Record<string, string> = {
  kiss_heart: "0 0 124 112",
  kiss_mark: "0 0 100 64",
  top_hat: "0 0 120 100",
  cool_glasses: "0 0 200 64",
  flower_crown: "0 0 220 92",
  royal_crown: "0 0 140 108",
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

export const FACE_ART: Record<string, (id: Id) => ReactNode> = {
  kiss_heart: kissHeartArt,
  kiss_mark: kissMarkArt,
  top_hat: topHatArt,
  cool_glasses: coolGlassesArt,
  flower_crown: flowerCrownArt,
  royal_crown: royalCrownArt,
};
