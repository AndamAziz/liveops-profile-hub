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
 * Levels 51–69 each have their own colour: [light, dark, gem, text]. 69 is the rainbow diamond.
 */
export const HIGH_LEVEL_COLORS: Record<number, [string, string, string, string]> = {
  51: ["#5ef0ff", "#0a9fc4", "#e6fdff", "#fff"],
  52: ["#4fc3ff", "#1459e6", "#dff1ff", "#fff"],
  53: ["#8fa8ff", "#2a2fc0", "#e5e9ff", "#fff"],
  54: ["#cf9dff", "#6a1fd1", "#f3e6ff", "#fff"],
  55: ["#ff9cf0", "#ad2bbf", "#ffe6fb", "#fff"],
  56: ["#ff8fb8", "#d0185c", "#ffe3ee", "#fff"],
  57: ["#ff6b7f", "#99001b", "#ffd9de", "#fff"],
  58: ["#ffa47a", "#d9401f", "#ffe7dc", "#fff"],
  59: ["#ffd76b", "#d97c00", "#fff6d6", "#3a1f00"],
  60: ["#d8ff66", "#4e9a00", "#f6ffd9", "#1f3300"],
  61: ["#6dffb8", "#008a55", "#e0fff0", "#fff"],
  62: ["#5cffe3", "#00807c", "#dffffa", "#fff"],
  63: ["#eaf7ff", "#5fa6db", "#ffffff", "#0d2f4a"],
  64: ["#f7f7fb", "#8e94a8", "#ffffff", "#20232e"],
  65: ["#ffb86b", "#ff2d87", "#fff0e0", "#fff"],
  66: ["#6bffd9", "#7546ff", "#effffb", "#fff"],
  67: ["#ff6fd8", "#3a1ca6", "#ffe3f7", "#fff"],
  68: ["#7b3fd6", "#120526", "#e4cfff", "#f1e4ff"],
  69: ["#ff5fa2", "#3d7bff", "#ffffff", "#fff"],
};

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
 * The two colours of a level's badge (LevelBadge: lb-s1…lb-s8 every five levels, lb-tt for
 * 40–49, black and gold at 50), so a progress bar can fill in the colour of the level ahead.
 */
export function levelColors(level: number): [string, string] {
  const v = Math.max(1, Math.floor(level));
  const high = HIGH_LEVEL_COLORS[v];
  if (high) return [high[1], high[0]];
  if (v >= 50) return ["#e7b53a", "#ffd24a"];
  if (v >= 40) return ["#8b3dff", "#c08bff"];
  const shades: [string, string][] = [
    ["#1a9255", "#34c77b"],
    ["#0b8a86", "#1cc2b0"],
    ["#1f5fe0", "#4b9bff"],
    ["#4636d6", "#7c7bff"],
    ["#7a22d0", "#b46cff"],
    ["#c81a72", "#ff5fae"],
    ["#c01c2c", "#ff5a5a"],
    ["#d9480f", "#ff9a3c"],
  ];
  return shades[Math.min(shades.length, Math.ceil(v / 5)) - 1] ?? shades[0]!;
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
