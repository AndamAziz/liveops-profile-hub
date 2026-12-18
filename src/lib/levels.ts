/**
 * Gifter level curve, mirrored from PostgreSQL level_threshold / level_for_coins.
 * Going from level k to k + 1 costs rate(k) · k² coins; the rate doubles every ten levels.
 * Earned levels go up to 69 (51–60 cost 20× the royal rate, 61–69 another 3×: 1.44 billion to
 * 8 billion coins per level, 81.7 billion for level 69); 70+ (golden) levels are owner-only grants.
 * The curve became three times harder, then twice that again, then three times again (Dec 2026):
 * profiles.level_floor keeps the level people had before each change, so nobody dropped.
 */
export const MAX_LEVEL = 69;
/** From this level a person may ask the owner for the blue tick. */
export const VERIFY_LEVEL = 69;

export const LEVEL_BANDS = [
  { group: "bronze", from: 1, to: 10, rate: 1800, perk: "Level badge in chat and profile" },
  {
    group: "silver",
    from: 11,
    to: 20,
    rate: 3600,
    perk: "Your entrance is announced in LIVE rooms",
  },
  { group: "gold", from: 21, to: 30, rate: 7200, perk: "Entrance chime for everyone in the room" },
  { group: "diamond", from: 31, to: 40, rate: 14400, perk: "Grand royal entrance with fanfare" },
  { group: "royal", from: 41, to: 50, rate: 28800, perk: "Shining royal badge everywhere" },
  {
    group: "mythic",
    from: 51,
    to: 60,
    rate: 576000,
    perk: "Star badge with its own colour at every level",
  },
  { group: "supreme", from: 61, to: 69, rate: 1728000, perk: "Level 69: ask for the blue tick" },
] as const;

// The steps out of 50 and out of 60 already use the next band's rate (50→51 costs 1.44 billion).
const rateFor = (level: number): number =>
  level >= 60
    ? 1728000
    : level >= 50
      ? 576000
      : (LEVEL_BANDS.find((b) => level <= b.to)?.rate ?? 28800);

/**
 * A level badge's colours: `a` light, `b` main and `c` deep (the badge's gradient and the gem's
 * shaded side), `gem` the gem itself, `glow` its glow and, on the light badges, a dark number.
 */
export type BadgeColors = {
  a: string;
  b: string;
  c: string;
  gem: string;
  glow: string;
  text?: string;
};

/** Levels 1–49 get a new colour every five levels (40–49 royal purple); 50 is black and gold. */
const BAND_COLORS: BadgeColors[] = [
  { a: "#c6ffb0", b: "#2fd27a", c: "#0b6e5a", gem: "#e4ffe9", glow: "#2fd27a" }, // 1–5 green
  { a: "#b8fff4", b: "#16c6c0", c: "#0b5c86", gem: "#dcfffb", glow: "#16c6c0" }, // 6–10 teal
  { a: "#b9e6ff", b: "#3d8bff", c: "#2a2fb8", gem: "#e0f0ff", glow: "#3d8bff" }, // 11–15 blue
  { a: "#d9d2ff", b: "#7062ff", c: "#3a1aa8", gem: "#ebe7ff", glow: "#7062ff" }, // 16–20 indigo
  { a: "#ffd6fb", b: "#b15cff", c: "#5a1aa6", gem: "#f8eaff", glow: "#b15cff" }, // 21–25 purple
  { a: "#ffd9c9", b: "#ff4f9b", c: "#a3125f", gem: "#ffeaf2", glow: "#ff4f9b" }, // 26–30 pink
  { a: "#ffc7b0", b: "#ff3b4e", c: "#8f0a2e", gem: "#ffe8e4", glow: "#ff3b4e" }, // 31–35 red
  { a: "#fff0a0", b: "#ff8a1f", c: "#c22a0a", gem: "#fff4d6", glow: "#ff8a1f" }, // 36–39 orange
  { a: "#f6e8ff", b: "#a35cff", c: "#3b0f9e", gem: "#fbf4ff", glow: "#a35cff" }, // 40–49 royal
  { a: "#4a4a55", b: "#18181d", c: "#000000", gem: "#ffd24a", glow: "#ffcc33", text: "#ffe08a" }, // 50
];

/** Levels 51–69 each have their own colours (63 snow, 64 platinum, 69 the rainbow). */
export const HIGH_LEVEL_COLORS: Record<number, BadgeColors> = {
  51: { a: "#c4fbff", b: "#1fc8ea", c: "#035a8c", gem: "#ecfeff", glow: "#22d3ee" },
  52: { a: "#c2e2ff", b: "#3b82f6", c: "#1c2f86", gem: "#e5f1ff", glow: "#3b82f6" },
  53: { a: "#dfe2ff", b: "#6366f1", c: "#29217a", gem: "#eef0ff", glow: "#7c80ff" },
  54: { a: "#f3e4ff", b: "#a855f7", c: "#4b1280", gem: "#f7eeff", glow: "#b26bff" },
  55: { a: "#ffdcf8", b: "#d946ef", c: "#6f1478", gem: "#ffecfc", glow: "#e45cf5" },
  56: { a: "#ffd9e6", b: "#ec4899", c: "#86123f", gem: "#ffe9f1", glow: "#f0559f" },
  57: { a: "#ffcbd1", b: "#e11d48", c: "#6a0015", gem: "#ffe6e9", glow: "#f0334f" },
  58: { a: "#ffdcc2", b: "#f9733b", c: "#9e1f0c", gem: "#fff2e9", glow: "#ff7a45" },
  59: {
    a: "#fff6cc",
    b: "#f5b70a",
    c: "#93460a",
    gem: "#fffbe6",
    glow: "#ffc21a",
    text: "#3a1f00",
  },
  60: {
    a: "#f4ffcc",
    b: "#8ad11a",
    c: "#365a0e",
    gem: "#fbffe6",
    glow: "#a3e635",
    text: "#1d3300",
  },
  61: { a: "#ccffe6", b: "#10b981", c: "#055443", gem: "#eafff4", glow: "#34d399" },
  62: { a: "#c8fff6", b: "#14b8a6", c: "#0d4e4a", gem: "#e8fffb", glow: "#2dd4bf" },
  63: {
    a: "#ffffff",
    b: "#bfe3ff",
    c: "#3f80bd",
    gem: "#ffffff",
    glow: "#9fd3ff",
    text: "#0d2f4a",
  },
  64: {
    a: "#ffffff",
    b: "#dcdfe8",
    c: "#6f768c",
    gem: "#ffffff",
    glow: "#c9cfe0",
    text: "#20232e",
  },
  65: { a: "#ffe0b3", b: "#ff6a4d", c: "#c40f63", gem: "#fff1e3", glow: "#ff5a7a" },
  66: { a: "#aefff0", b: "#6a7dff", c: "#33199c", gem: "#eefffa", glow: "#7c8cff" },
  67: { a: "#ffc2f0", b: "#b62fd6", c: "#250b58", gem: "#ffe8f8", glow: "#d24bf0" },
  68: {
    a: "#a88cff",
    b: "#3b1786",
    c: "#0b0418",
    gem: "#e9dcff",
    glow: "#8b5cf6",
    text: "#f3e9ff",
  },
  69: { a: "#ffe66b", b: "#a16bff", c: "#5b2bbf", gem: "#ffffff", glow: "#ff5fa2" },
};

/** 70 and up: the owner's gold. */
const OWNER_COLORS: BadgeColors = {
  a: "#fff6cf",
  b: "#ffd24a",
  c: "#8a5a00",
  gem: "#fff8d6",
  glow: "#ffc21a",
  text: "#3a2400",
};

const wholeLevel = (level: number) => (Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1);

/** The colours of the badge for `level` (LevelBadge, LevelGem and the level bars). */
export function badgeColors(level: number): BadgeColors {
  const v = wholeLevel(level);
  if (v >= 70) return OWNER_COLORS;
  return HIGH_LEVEL_COLORS[v] ?? BAND_COLORS[v >= 50 ? 9 : v >= 40 ? 8 : Math.ceil(v / 5) - 1]!;
}

/**
 * A level's gem: a new shape every ten levels, a star for 51–60, a winged diamond for 61–69 and
 * the owner's crown from 70.
 */
export type BadgeShape = "tri" | "rho" | "kite" | "bri" | "hex" | "star" | "wing" | "crown";

export function badgeShape(level: number): BadgeShape {
  return level <= 10
    ? "tri"
    : level <= 20
      ? "rho"
      : level <= 30
        ? "kite"
        : level <= 40
          ? "bri"
          : level <= 50
            ? "hex"
            : level <= 60
              ? "star"
              : level <= 69
                ? "wing"
                : "crown";
}

/** Coins it takes to go from `level` to `level + 1`. */
export const stepCost = (level: number) => rateFor(level) * level * level;

const THRESHOLDS: number[] = [0, 0];
for (let level = 2, total = 0; level <= MAX_LEVEL; level += 1) {
  total += stepCost(level - 1);
  THRESHOLDS.push(total);
}

/** Lifetime coins sent needed to reach `level` (1 → 0). */
export const coinsFor = (level: number): number =>
  THRESHOLDS[Math.min(MAX_LEVEL, Math.max(1, Math.floor(level)))] ?? 0;

/** Progress from the shown level to the next: coins still needed and the bar's 0–100. */
export function levelProgress(level: number | null, total: number) {
  const current = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level ?? 1)));
  if (current >= MAX_LEVEL) return { current, next: null, need: 0, pct: 100 };
  const from = coinsFor(current);
  const to = coinsFor(current + 1);
  // A level kept from before a curve change can sit above what the coins earn: the bar starts at 0.
  const pct = Math.min(100, Math.max(0, ((total - from) / (to - from)) * 100));
  // TikTok's "sent / needed": lifetime coins against the next level's total, which also
  // reads right for a level kept from before a curve change.
  const sent = Math.max(0, total);
  const overall = Math.min(100, Math.max(0, (sent / to) * 100));
  return { current, next: current + 1, need: Math.max(0, to - total), pct, sent, to, overall };
}

/**
 * A level badge's main and light colour (badgeColors), so a progress bar or the person card's
 * level card fills in the colour of that level; 50 and the owner's 70+ read as gold.
 */
export function levelColors(level: number): [string, string] {
  const v = wholeLevel(level);
  if (v === 50 || v >= 70) return ["#e7b53a", "#ffd24a"];
  const { a, b } = badgeColors(v);
  return [b, a];
}

/** The band (I–V) a level belongs to, 0-based. */
export const bandIndex = (level: number) =>
  Math.max(
    0,
    LEVEL_BANDS.findIndex((b) => Math.min(MAX_LEVEL, Math.max(1, level)) <= b.to),
  );

/** The earned level for lifetime coins sent (level_for_coins). */
export function levelForCoins(total: number): number {
  let level = 1;
  while (level < MAX_LEVEL && coinsFor(level + 1) <= total) level += 1;
  return level;
}
