import type { SupabaseClient } from "@supabase/supabase-js";
import type { ModKind } from "@/lib/mod-notice";

/**
 * Tells the LIVE who did what to whom (room_mod_notice: a `mod_action` live event plus its room
 * signal). Best effort: the action itself already went through, so a failed notice is dropped.
 */
export async function sendModNotice(
  db: unknown,
  args: {
    actor: string;
    room: string;
    kind: ModKind;
    target?: string | null;
    minutes?: number | null;
  },
) {
  try {
    await (db as SupabaseClient).rpc("room_mod_notice", {
      _actor: args.actor,
      _room: args.room,
      _kind: args.kind,
      _target: args.target ?? null,
      _minutes: args.minutes ?? null,
    });
  } catch {
    /* the action stands without its notice */
  }
}

/** Admin -> LIVE moderation: the notice goes to every LIVE the person is in (app_mod_notice). */
export async function sendAppModNotice(
  db: unknown,
  args: { actor: string; target: string; kind: ModKind; minutes?: number | null },
) {
  try {
    await (db as SupabaseClient).rpc("app_mod_notice", {
      _actor: args.actor,
      _target: args.target,
      _kind: args.kind,
      _minutes: args.minutes ?? null,
    });
  } catch {
    /* the action stands without its notice */
  }
}
