/**
 * Emoji reactions on the LIVE stage: the host and the mic guests answer with one emoji, shown
 * small by their name for a few seconds to everyone in the LIVE (and in the other rooms of a
 * PK). The server checks the seat and the pace and only broadcasts it (`stage_react`); nothing
 * is stored. Keep STAGE_REACTIONS equal to the list in deploy/live/stage-reactions.sql.
 */
export const STAGE_REACTIONS = [
  "smile",
  "laugh",
  "love",
  "kiss",
  "cool",
  "sad",
  "cry",
  "angry",
  "wow",
  "broken",
  "heart",
  "sun",
  "kurdistan",
  "fire",
  "crown",
] as const;
export type StageReaction = (typeof STAGE_REACTIONS)[number];

/** The picker's three rows: happy faces, sad ones, and our special ones. */
export const REACTION_ROWS: { id: "happy" | "sad" | "special"; keys: StageReaction[] }[] = [
  { id: "happy", keys: ["smile", "laugh", "love", "kiss", "cool"] },
  { id: "sad", keys: ["sad", "cry", "angry", "wow", "broken"] },
  { id: "special", keys: ["heart", "sun", "kurdistan", "fire", "crown"] },
];

/** English names (i18n keys) for screen readers and titles. */
export const REACTION_NAMES: Record<StageReaction, string> = {
  smile: "Smile",
  laugh: "Laugh",
  love: "Love",
  kiss: "Kiss",
  cool: "Sunglasses",
  sad: "Sad",
  cry: "Cry",
  angry: "Angry",
  wow: "Wow",
  broken: "Broken heart",
  heart: "Heart",
  sun: "Kurdish sun",
  kurdistan: "Kurdistan heart",
  fire: "Fire",
  crown: "Crown",
};

/** How long a reaction stays on the stage (its animation ends with it). */
export const REACT_MS = 3200;
/** A signal older than this (server clock) is not shown any more. */
const STALE_MS = 6000;

export function isStageReaction(v: unknown): v is StageReaction {
  return typeof v === "string" && (STAGE_REACTIONS as readonly string[]).includes(v);
}

export type ReactSignal = {
  userId: string;
  emoji: StageReaction;
  nonce: string;
  serverTime: number;
};

/** A `stage_react` broadcast, or null when it is not one we can show. */
export function reactSignal(payload: unknown): ReactSignal | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  const userId = p["userId"];
  const emoji = p["emoji"];
  if (typeof userId !== "string" || !userId || !isStageReaction(emoji)) return null;
  const at = typeof p["serverTime"] === "string" ? Date.parse(p["serverTime"]) : NaN;
  return {
    userId,
    emoji,
    nonce: typeof p["nonce"] === "string" ? p["nonce"].slice(0, 24) : "",
    serverTime: Number.isFinite(at) ? at : 0,
  };
}

/** Reactions showing right now, one per person (a new one replaces theirs). */
export type ShownReactions = Record<string, { emoji: StageReaction; key: string; at: number }>;

/**
 * Adds a reaction for `userId` (shown from `now`), unless it is the same one already showing
 * (the sender's own copy comes back in the broadcast) or a late signal. `serverNow` is this
 * device's clock moved to the server's (now + offset).
 */
export function addReaction(
  cur: ShownReactions,
  r: { userId: string; emoji: StageReaction; nonce: string; serverTime?: number },
  now: number,
  serverNow = now,
): ShownReactions {
  const key = `${r.userId}:${r.nonce}`;
  if (r.nonce && cur[r.userId]?.key === key) return cur;
  if (r.serverTime && serverNow - r.serverTime > STALE_MS) return cur;
  return { ...cur, [r.userId]: { emoji: r.emoji, key: r.nonce ? key : `${key}${now}`, at: now } };
}

/** The reactions still on the stage at `now` (the same object when nothing ended). */
export function liveReactions(cur: ShownReactions, now: number): ShownReactions {
  const left = Object.entries(cur).filter(([, r]) => now - r.at < REACT_MS);
  return left.length === Object.keys(cur).length ? cur : Object.fromEntries(left);
}

/** A short id that marks this device's own reaction (its broadcast copy is not shown twice). */
export function reactNonce() {
  return Math.random().toString(36).slice(2, 10);
}
