import type { CSSProperties, ReactNode } from "react";
import { badgeForLevel } from "@/lib/phase2-schemas";
import { badgeColors, badgeShape, type BadgeShape } from "@/lib/levels";
import { useHiddenLevels } from "@/components/kt/verified";

/** The gem's parts: a soft shadow under it, the stone, its lit and shaded sides, facet lines and the rim. */
function gem(base: string, parts: ReactNode) {
  return (
    <>
      <path className="nb-ds" d={base} transform="translate(0 1)" />
      <path className="nb-bs" d={base} />
      {parts}
      <path className="nb-ol" d={base} />
    </>
  );
}

/** Kurd Tik's own gems, each with a lit and a shaded side. */
const GEMS: Record<Exclude<BadgeShape, "wing"> | "dia", ReactNode> = {
  tri: gem(
    "M8 1.6 14.6 13.8H1.4Z",
    <>
      <path className="nb-hl" d="M8 1.6 8 9.7 1.4 13.8Z" opacity=".55" />
      <path className="nb-sh" d="M1.4 13.8 8 9.7 14.6 13.8Z" opacity=".32" />
    </>,
  ),
  rho: gem(
    "M8 1 15 8 8 15 1 8Z",
    <>
      <path className="nb-hl" d="M8 1 8 8 1 8Z" opacity=".6" />
      <path className="nb-sh" d="M15 8 8 8 8 15Z" opacity=".32" />
    </>,
  ),
  kite: gem(
    "M8 1 14.5 6 8 15 1.5 6Z",
    <>
      <path className="nb-hl" d="M1.5 6 8 1 5 6Z" opacity=".7" />
      <path className="nb-hl" d="M5 6 8 1 11 6Z" opacity=".3" />
      <path className="nb-sh" d="M11 6 14.5 6 8 15Z" opacity=".34" />
      <path className="nb-ln" d="M1.5 6h13M8 1 5 6l3 9 3-9" opacity=".85" />
    </>,
  ),
  bri: gem(
    "M4 2h8l3 4-7 9-7-9Z",
    <>
      <path className="nb-hl" d="M4 2 5.5 6H1Z" opacity=".7" />
      <path className="nb-hl" d="M4 2h8l-1.5 4h-5Z" opacity=".35" />
      <path className="nb-sh" d="M10.5 6H15L8 15Z" opacity=".34" />
      <path className="nb-ln" d="M1 6h14M4 2l1.5 4L8 15l2.5-9L12 2" opacity=".85" />
    </>,
  ),
  hex: gem(
    "M8 .8 14.5 4.5v7L8 15.2 1.5 11.5v-7Z",
    <>
      <path className="nb-hl" d="M8 .8 14.5 4.5 8 8.2 1.5 4.5Z" opacity=".6" />
      <path className="nb-sh" d="M14.5 4.5v7L8 15.2V8.2Z" opacity=".3" />
      <path className="nb-ln" d="M1.5 4.5 8 8.2l6.5-3.7M8 8.2v7" opacity=".8" />
    </>,
  ),
  star: gem(
    "M8 .9 10 5.6 15.1 6 11.2 9.3 12.4 14.4 8 11.7 3.6 14.4 4.8 9.3.9 6 6 5.6Z",
    <>
      <path
        className="nb-hl"
        d="M8 8.2 6 5.6 8 .9ZM8 8.2 10 5.6 15.1 6ZM8 8.2 11.2 9.3 12.4 14.4ZM8 8.2 8 11.7 3.6 14.4ZM8 8.2 4.8 9.3.9 6Z"
        opacity=".6"
      />
      <path
        className="nb-sh"
        d="M8 8.2 8 .9 10 5.6ZM8 8.2 15.1 6 11.2 9.3ZM8 8.2 12.4 14.4 8 11.7ZM8 8.2 3.6 14.4 4.8 9.3ZM8 8.2 .9 6 6 5.6Z"
        opacity=".26"
      />
    </>,
  ),
  dia: gem(
    "M8 2.2 11 6.4 8 14 5 6.4Z",
    <>
      <path className="nb-hl" d="M8 2.2 5 6.4H8Z" opacity=".75" />
      <path className="nb-hl" d="M8 2.2 11 6.4H8Z" opacity=".3" />
      <path className="nb-sh" d="M8 6.4H11L8 14Z" opacity=".34" />
      <path className="nb-ln" d="M5 6.4h6M8 2.2V14" opacity=".85" />
    </>,
  ),
  crown: gem(
    "M1.5 5.5 4.8 8 8 2.2 11.2 8l3.3-2.5-1.6 8.3H3.1Z",
    <>
      <path className="nb-hl" d="M1.5 5.5 4.8 8 8 2.2V13.8H3.1Z" opacity=".5" />
      <path className="nb-sh" d="M3.4 11.4h9.2l-.4 2.4H3.8Z" opacity=".35" />
      <circle className="nb-dot" cx="8" cy="2.2" r="1.1" />
      <circle className="nb-dot" cx="1.5" cy="5.5" r=".9" />
      <circle className="nb-dot" cx="14.5" cy="5.5" r=".9" />
    </>,
  ),
};

/** One white feathered wing (61–69), drawn pointing left in an 8×8 box. */
const WING = (
  <>
    <path d="M8 4.6C7 2.4 4.3.9.5.8c1 .8 1.6 1.5 1.8 2.2C1.5 3.2.8 3.7.3 4.4c1.2-.1 2.2.1 3 .6-.7.4-1.2 1-1.5 1.8 2.3-.1 4.5-.8 6.2-2.2Z" />
    <path className="nb-wf" d="M7.4 4.4C5.9 3.2 4.1 2.6 2.3 3M6.9 4.9C5.7 4.6 4.5 4.6 3.3 5" />
  </>
);

let badgeWatch: IntersectionObserver | null | undefined;

/**
 * Badges move only while they are on screen: one shared observer marks them `data-on`, and the
 * CSS runs their motion only then, so a long chat or list never keeps hundreds of moving parts.
 */
function watchBadge(el: HTMLSpanElement | null) {
  if (!el) return;
  if (badgeWatch === undefined) {
    badgeWatch =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(
            (entries) => {
              for (const e of entries) e.target.toggleAttribute("data-on", e.isIntersecting);
            },
            { rootMargin: "32px" },
          )
        : null;
  }
  const watch = badgeWatch;
  if (!watch) {
    el.setAttribute("data-on", "");
    return;
  }
  watch.observe(el);
  return () => watch.unobserve(el);
}

/**
 * Tapping a badge opens the level guide (see LevelInfoHost). With `userId`, the badge is left
 * out when that person turned "Show my level" off in Settings.
 *
 * The look (owner-approved, Dec 2026): a glossy pill in three tones of the level's colour, a
 * faceted gem that moves in its own way (bob, coin flip, breath, heartbeat, an orbiting light),
 * a passing glint and twinkles; 51–69 add a metallic frame with a light running round it, star
 * rays (51–60) or flapping wings (61–69), 64 is platinum, 69 a flowing rainbow and 70+ the
 * owner's molten gold. The motion is transform and opacity only (styles.css "Level badges v2").
 */
export function LevelBadge({
  level,
  userId,
}: {
  level: number | null | undefined;
  userId?: string | null | undefined;
}) {
  const hidden = useHiddenLevels(Boolean(userId));
  if (userId && hidden?.has(userId)) return null;
  const value = level ?? 1;
  const v = Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1;
  const group = v >= 51 && v <= 69 ? (v <= 60 ? "mythic" : "supreme") : badgeForLevel(v);
  const shape = badgeShape(v);
  // Colour classes for the special touches: k1–k8 every five levels, k9 royal (40–49, a gold
  // orbit), k10 black and gold (50), m51–m69 one per level and m70 the owner's gold.
  const tone =
    v >= 70
      ? "m70"
      : v >= 51
        ? `m${v}`
        : v === 50
          ? "k10"
          : v >= 40
            ? "k9"
            : `k${Math.ceil(v / 5)}`;
  const framed = shape === "star" || shape === "wing" || shape === "crown";
  const sparks = framed || tone === "k8";
  const c = badgeColors(v);
  const style = {
    "--a": c.a,
    "--b": c.b,
    "--c": c.c,
    "--gem": c.gem,
    "--glow": c.glow,
    ...(c.text ? { color: c.text } : null),
  } as CSSProperties;
  return (
    <span
      ref={watchBadge}
      style={style}
      className={`level-badge nb g-${shape} ${tone} d${v % 5}`}
      data-level={value}
      title={`${group} · Level ${value}`}
      aria-label={`${group} level ${value}`}
    >
      <span className="nb-fx" aria-hidden="true">
        {v >= 69 && <i className="nb-rb" />}
        {sparks && (
          <>
            <i className="nb-p p1" />
            {shape !== "star" && <i className="nb-p p2" />}
            <i className="nb-p p3" />
          </>
        )}
        {(v === 63 || v === 68 || v === 69) && (
          <>
            <i className="nb-st s1" />
            <i className="nb-st s2" />
            <i className="nb-st s3" />
          </>
        )}
      </span>
      <span className="nb-g" aria-hidden="true">
        {shape === "star" && <i className="nb-ray" />}
        {shape === "hex" && <i className="nb-orb" />}
        {shape === "wing" && (
          <>
            <svg className="nb-wl" viewBox="0 0 8 8">
              {WING}
            </svg>
            <svg className="nb-wr" viewBox="0 0 8 8">
              <g transform="matrix(-1 0 0 1 8 0)">{WING}</g>
            </svg>
          </>
        )}
        <svg className="nb-gi" viewBox="0 0 16 16">
          {GEMS[shape === "wing" ? "dia" : shape]}
        </svg>
        <i className="nb-tw" />
        {shape !== "tri" && shape !== "rho" && shape !== "hex" && <i className="nb-tw t2" />}
      </span>
      <b>{value}</b>
      {(framed || v === 50) && (
        <span className="nb-ring" aria-hidden="true">
          <i />
        </span>
      )}
    </span>
  );
}

/** The level's gem on its own, large (TikTok's level card on the person card). */
export function LevelGem({ level, size = 40 }: { level: number; size?: number }) {
  const v = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  const shape = badgeShape(v);
  // 50's badge is a gold gem on black: its big gem is gold.
  const c = v === 50 ? { a: "#fff3b0", b: "#ffd24a", c: "#8a5a00" } : badgeColors(v);
  const wing = shape === "wing";
  const id = `lg-${v}`;
  return (
    <svg
      className={`kt-level-gem g-${shape}`}
      viewBox={wing ? "-3.5 0 23 16" : "0 0 16 16"}
      width={wing ? Math.round((size * 23) / 16) : size}
      height={size}
      style={{ "--c": c.c } as CSSProperties}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c.a} />
          <stop offset=".5" stopColor={c.b} />
          <stop offset="1" stopColor={c.c} />
        </linearGradient>
      </defs>
      {wing && (
        <>
          <g className="kt-lg-wing" transform="translate(-3.5 .3) scale(1.16)">
            {WING}
          </g>
          <g className="kt-lg-wing" transform="matrix(-1.16 0 0 1.16 19.5 .3)">
            {WING}
          </g>
        </>
      )}
      <g fill={`url(#${id})`}>{GEMS[wing ? "dia" : shape]}</g>
    </svg>
  );
}
