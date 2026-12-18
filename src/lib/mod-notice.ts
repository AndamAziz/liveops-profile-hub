/**
 * Moderation notices in a LIVE (owner request, 18 Dec 2026): when the host, a LIVE admin or the
 * Kurd Tik team mutes, blocks, takes someone off the mic, … everyone in the LIVE sees who did what
 * to whom for 3 seconds at the top, and a quiet line stays in the chat. The server writes a
 * `mod_action` live event (room_mod_notice / app_mod_notice) and sends it on the room channel.
 */
export const MOD_KINDS = [
  "chat_mute",
  "chat_unmute",
  "block",
  "unblock",
  "seat_kick",
  "mic_mute",
  "mic_unmute",
  "comment_hidden",
  "admin_add",
  "admin_remove",
  "comments_off",
  "comments_on",
  "app_ban",
  "app_unban",
  "app_mute",
] as const;
export type ModKind = (typeof MOD_KINDS)[number];

/** How long a notice stays at the top, and how late one may arrive and still be shown there. */
export const MOD_NOTICE_MS = 3000;
export const MOD_NOTICE_LATE_MS = 8000;

/** English templates (translated by i18n): {a} who did it, {t} to whom, {m} minutes. */
export const MOD_TEXT: Record<ModKind, string> = {
  chat_mute: "{a} muted {t}'s comments · {m} min",
  chat_unmute: "{a} unmuted {t}'s comments",
  block: "{a} blocked {t} from the LIVE",
  unblock: "{a} unblocked {t}",
  seat_kick: "{a} took {t} off the mic",
  mic_mute: "{a} closed {t}'s mic",
  mic_unmute: "{a} opened {t}'s mic",
  comment_hidden: "{a} deleted a comment by {t}",
  admin_add: "{a} made {t} a LIVE admin",
  admin_remove: "{a} removed {t} as LIVE admin",
  comments_off: "{a} turned comments off",
  comments_on: "{a} turned comments on",
  app_ban: "{a} banned {t}",
  app_unban: "{a} lifted {t}'s ban",
  app_mute: "{a} muted {t} · {m} min",
};

/** The name shown for the Kurd Tik team (never the admin's own name). */
export const STAFF_NAME = "Kurd Tik admin";

export type ModTone = "red" | "amber" | "green" | "staff";
export function modTone(kind: ModKind, staff: boolean): ModTone {
  if (staff) return "staff";
  if (["chat_unmute", "unblock", "mic_unmute", "admin_add", "comments_on"].includes(kind))
    return "green";
  if (["block", "seat_kick", "comment_hidden", "admin_remove"].includes(kind)) return "red";
  return "amber";
}

export type ModNotice = {
  id: string;
  kind: ModKind;
  staff: boolean;
  actorId: string | null;
  actorName: string;
  actorAvatar: string | null;
  targetId: string | null;
  targetName: string;
  targetAvatar: string | null;
  minutes: number | null;
  /** Server time of the action (ms). */
  at: number;
};

const text = (v: unknown) => (typeof v === "string" ? v : "");
const isKind = (v: unknown): v is ModKind => MOD_KINDS.includes(v as ModKind);

/** A `mod_action` event's payload as a notice, or null when it is not one. */
export function modNotice(id: string, payload: Record<string, unknown>, createdAt: string) {
  if (!isKind(payload["kind"])) return null;
  const at = Date.parse(text(payload["serverTime"]) || createdAt);
  const minutes = Number(payload["minutes"]);
  const n: ModNotice = {
    id,
    kind: payload["kind"],
    staff: payload["staff"] === true,
    actorId: text(payload["actorId"]) || null,
    actorName: text(payload["actorName"]),
    actorAvatar: text(payload["actorAvatar"]) || null,
    targetId: text(payload["targetId"]) || null,
    targetName: text(payload["targetName"]),
    targetAvatar: text(payload["targetAvatar"]) || null,
    minutes: Number.isFinite(minutes) && minutes > 0 ? minutes : null,
    at: Number.isFinite(at) ? at : Date.now(),
  };
  return n;
}

/** The pieces of a translated template: plain text and the two names, in the language's order. */
export type ModPart = { text: string } | { who: "a" | "t" };
export function modParts(template: string, minutes: number | null): ModPart[] {
  const parts: ModPart[] = [];
  const filled = template.replace("{m}", String(minutes ?? 10));
  for (const piece of filled.split(/(\{a\}|\{t\})/)) {
    if (piece === "{a}") parts.push({ who: "a" });
    else if (piece === "{t}") parts.push({ who: "t" });
    else if (piece) parts.push({ text: piece });
  }
  return parts;
}

/** The notice for a room_control action that went through, if it gets one. */
export function controlNotice(action: string, enabled: boolean): ModKind | null {
  return (
    (
      {
        mute: "chat_mute",
        unmute: "chat_unmute",
        block: "block",
        unblock: "unblock",
        hide_message: "comment_hidden",
        moderator_add: "admin_add",
        moderator_remove: "admin_remove",
      } as Record<string, ModKind>
    )[action] ?? (action === "comments" ? (enabled ? "comments_on" : "comments_off") : null)
  );
}

/** The notice for a seat_action done to someone else (a guest's own actions get none). */
export function seatNotice(action: string): ModKind | null {
  return (
    ({ kick: "seat_kick", mute: "mic_mute", unmute: "mic_unmute" } as Record<string, ModKind>)[
      action
    ] ?? null
  );
}

/** Admin -> LIVE moderation actions. */
export function appNotice(action: string): ModKind | null {
  return (
    ({ ban: "app_ban", unban: "app_unban", mute: "app_mute" } as Record<string, ModKind>)[action] ??
    null
  );
}

/** Adds a notice to the waiting line: once per id, oldest first, never more than five waiting. */
export function queueModNotice(queue: ModNotice[], n: ModNotice) {
  if (queue.some((q) => q.id === n.id)) return queue;
  return [...queue, n].slice(-5);
}
