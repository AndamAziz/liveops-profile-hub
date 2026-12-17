import type { SupabaseClient } from "@supabase/supabase-js";

/** How the gift endpoint answers an error from process_gift. */
export type GiftRefusal = "rejected" | "forbidden" | "failed";

/**
 * 22023 is a normal refusal (no coins, the LIVE or the match is over, the gift is gone) and 42501
 * means banned, blocked or no access to the room. Anything else is a failure the app did not
 * expect, so the gift endpoint reports it (reportGiftFailure).
 */
export function giftRefusal(code: string | null | undefined): GiftRefusal {
  if (code === "22023") return "rejected";
  if (code === "42501") return "forbidden";
  return "failed";
}

/**
 * Reports an unexpected gift failure to the service-only note_gift_failure: it is logged in
 * gift_failures and the admins get one "gift_failing" notification at most every 30 minutes
 * (busy moments only when 30 pile up in 10 minutes). Never waits and never throws.
 */
export function reportGiftFailure(
  db: unknown,
  error: { code?: string | null; message?: string | null },
  sender: string,
) {
  try {
    void (db as SupabaseClient)
      .rpc("note_gift_failure", {
        _source: "refused",
        _step: "process_gift",
        _code: (error.code ?? "").slice(0, 10),
        _message: (error.message ?? "").slice(0, 500),
        _sender: sender,
      })
      .then(
        () => undefined,
        () => undefined,
      );
  } catch {
    // Reporting must never change the gift's own answer.
  }
}

/** "12 · process_gift · 23514" (gift_failing notification, written by the server) → 12. */
export function giftFailCount(body: string | null | undefined) {
  const m = /^(\d+) · /.exec(body ?? "");
  return m ? Number(m[1]) : null;
}
