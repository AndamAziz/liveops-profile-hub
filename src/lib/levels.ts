/**
 * Gifter level curve, mirrored from PostgreSQL level_threshold / level_for_coins.
 * Going from level k to k + 1 costs rate(k) · k² coins; the rate doubles every ten levels.
 * Earned levels stop at 50; higher (golden) levels are owner-only grants. The curve became
 * three times harder, then twice that again: profiles.level_floor keeps the level people had
 * before each change, so nobody dropped.
 */
export const MAX_LEVEL = 50;

export const LEVEL_BANDS = [
  { group: "bronze", from: 1, to: 10, rate: 600, perk: "Level badge in chat and profile" },
  {
    group: "silver",
    from: 11,
    to: 20,
    rate: 1200,
    perk: "Your entrance is announced in LIVE rooms",
  },
  { group: "gold", from: 21, to: 30, rate: 2400, perk: "Entrance chime for everyone in the room" },
  { group: "diamond", from: 31, to: 40, rate: 4800, perk: "Grand royal entrance with fanfare" },
  { group: "royal", from: 41, to: 50, rate: 9600, perk: "Shining royal badge everywhere" },
] as const;

const rateFor = (level: number): number => LEVEL_BANDS.find((b) => level <= b.to)?.rate ?? 9600;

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
