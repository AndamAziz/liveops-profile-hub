import { z } from "zod";
import type { LiveSnapshot } from "@/lib/phase3-schemas";

type BattleSnapshot = NonNullable<LiveSnapshot["battle"]>;

/** `score_updated` signal: the server's PK scores at `serverTime` (public, server-computed). */
export type ScoreSignal = { battleId: string; serverTime: string; scores: Record<string, number> };

export function scoreSignal(payload: unknown): ScoreSignal | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  if (typeof p["battleId"] !== "string" || typeof p["serverTime"] !== "string") return null;
  const raw = p["scores"];
  if (!raw || typeof raw !== "object") return null;
  const scores: Record<string, number> = {};
  for (const [user, score] of Object.entries(raw))
    if (typeof score === "number" && Number.isFinite(score)) scores[user] = score;
  return { battleId: p["battleId"], serverTime: p["serverTime"], scores };
}

export function newerOrSame(a: BattleSnapshot, b: BattleSnapshot) {
  return Date.parse(a.serverTime) >= Date.parse(b.serverTime);
}

/**
 * The battle with the signal's scores, when the signal is newer than what the screen holds
 * (an older or out-of-order signal never takes points back); otherwise the battle unchanged.
 */
export function applyScoreSignal(
  battle: BattleSnapshot | null,
  signal: ScoreSignal,
): BattleSnapshot | null {
  if (!battle || battle.id !== signal.battleId) return battle;
  if (Date.parse(signal.serverTime) <= Date.parse(battle.serverTime)) return battle;
  return {
    ...battle,
    serverTime: signal.serverTime,
    participants: battle.participants.map((p) => ({
      ...p,
      score: signal.scores[p.user_id] ?? p.score,
    })),
  };
}

/** `gift_sent` signal: the same row the event pull returns later (same id), or null. */
export function giftSignal(payload: unknown) {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  const id = Number(p["liveEventId"]);
  if (!Number.isSafeInteger(id) || typeof p["artKey"] !== "string") return null;
  return {
    id,
    event_type: "gift_sent",
    created_at: typeof p["createdAt"] === "string" ? p["createdAt"] : new Date().toISOString(),
    payload: p,
  };
}

/** `dice_rolled` signal: the stage dice game's roll, the same row the event pull returns later. */
export function diceSignal(payload: unknown) {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  const id = Number(p["liveEventId"]);
  if (!Number.isSafeInteger(id) || typeof p["roundId"] !== "string") return null;
  return {
    id,
    event_type: "dice_rolled",
    created_at: typeof p["createdAt"] === "string" ? p["createdAt"] : new Date().toISOString(),
    payload: p,
  };
}

const likesSignalSchema = z.object({
  likes: z.number().int().nonnegative(),
  n: z.number().int().positive(),
  userId: z.string(),
});
/** A `likes_updated` signal: the room's new like total, the batch size and who sent it. */
export function likesSignal(payload: unknown) {
  const r = likesSignalSchema.safeParse(payload);
  return r.success ? r.data : null;
}

/** `mod_action` signal: a moderation notice, the same row the event pull returns later. */
export function modSignal(payload: unknown) {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  const id = Number(p["liveEventId"]);
  if (!Number.isSafeInteger(id) || typeof p["kind"] !== "string") return null;
  return {
    id,
    event_type: "mod_action",
    created_at: typeof p["createdAt"] === "string" ? p["createdAt"] : new Date().toISOString(),
    payload: p,
  };
}
