import { replaceEqualDeep } from "@tanstack/react-query";
import { BUSY_MESSAGE, authenticatedApi } from "@/lib/community-queries";

type Answer = { serverTime: string; game: { id: string; version: number } | null };

/**
 * Konkan answers of one game only move forward: a table read that left before a move was saved
 * but came back after it (polls run every few seconds) would otherwise put the old table back for
 * a moment, so a tile just drawn vanished and the deck lit up again. Used as the query's
 * structural sharing, so it also keeps unchanged parts of the table as the same objects.
 */
export function newerKonkan(old: unknown, next: unknown): unknown {
  const o = old as Answer | undefined;
  const n = next as Answer | undefined;
  if (o?.game && n?.game && o.game.id === n.game.id && o.game.version > n.game.version)
    return { serverTime: n.serverTime, game: o.game };
  return replaceEqualDeep(old, next);
}

/**
 * One Konkan request (live/interactions op konkan). It gives up after `ms` with the busy message
 * and aborts the fetch: a phone's stalled connection, or a slow sign-in refresh, once left a read
 * or a move hanging, so the table froze (the deck never lit up for the player whose turn it was,
 * or every button stayed busy) until the turn ran out. The caller reads or tries again.
 */
export async function konkanRequest(
  body: Record<string, unknown>,
  ms: number,
  signal?: AbortSignal,
): Promise<unknown> {
  const ctl = new AbortController();
  const stop = () => ctl.abort();
  if (signal?.aborted) stop();
  signal?.addEventListener("abort", stop, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      authenticatedApi("live/interactions", body, { signal: ctl.signal }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          stop();
          reject(new Error(BUSY_MESSAGE));
        }, ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
}
