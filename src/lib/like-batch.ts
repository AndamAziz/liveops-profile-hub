/**
 * LIVE tap likes, kept out of React's way.
 *
 * Every tap used to set room state (the shown count), and every other person's like batch did
 * too (likes_updated), so a busy LIVE re-rendered the whole room many times a second and taps on
 * a phone felt slow and "stuck". The count now lives in a tiny store read only by LikeCount, and
 * the batches are sent one at a time: a new tap never starts a second request while one is out
 * (which sent the same taps twice and was mostly refused by the server's 400ms window).
 */

export type LikeAnswer = {
  accepted?: number | undefined;
  likes?: number | undefined;
  mine?: number | undefined;
};

/** The shown like count: the server's total plus your taps not counted by it yet. */
export function createLikeCount(initial = 0) {
  let server = initial;
  let pending = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  return {
    get: () => server + pending,
    server: () => server,
    /** A newer total from the server (room read, own batch answer or someone's signal). */
    setServer(total: number) {
      if (!(total > server)) return;
      server = total;
      emit();
    },
    setPending(n: number) {
      if (n === pending) return;
      pending = n;
      emit();
    },
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
  };
}
export type LikeCount = ReturnType<typeof createLikeCount>;

type Timer = ReturnType<typeof setTimeout>;

export type LikeBatchOptions = {
  send: (count: number) => Promise<LikeAnswer>;
  /** After every answer (null after a final refusal), with the taps still waiting. */
  onAnswer?: (answer: LikeAnswer | null, pending: number) => void;
  /** A refusal that will not change (LIVE ended, no access): the waiting taps are dropped. */
  isFinal?: (e: unknown) => boolean;
  online?: () => boolean;
  now?: () => number;
  /** Wait after the first tap, so a quick burst goes in one batch. */
  first?: number;
  /** The server takes one batch per person every 400ms; the next one leaves after this. */
  gap?: number;
  max?: number;
  cap?: number;
};

export function createLikeBatcher(o: LikeBatchOptions) {
  const now = o.now ?? (() => Date.now());
  const first = o.first ?? 300;
  const gap = o.gap ?? 450;
  const max = o.max ?? 30;
  const cap = o.cap ?? 300;
  let pending = 0;
  let flying = false;
  let timer: Timer | null = null;
  let sentAt = 0;
  let sentCount = 0;
  let stopped = false;

  function schedule(ms: number) {
    if (stopped || timer || flying || pending <= 0) return;
    timer = setTimeout(() => void run(), Math.max(0, ms));
  }
  async function run() {
    timer = null;
    if (flying || pending <= 0 || stopped) return;
    const count = Math.min(max, pending);
    flying = true;
    sentAt = now();
    sentCount = count;
    let retry: number | null = null;
    try {
      const answer = await o.send(count);
      pending = Math.max(0, pending - Math.max(0, answer.accepted ?? 0));
      o.onAnswer?.(answer, pending);
    } catch (e) {
      // A weak network or a busy moment keeps the likes (and their PK points) and sends them
      // again; only a final answer drops them.
      if (o.isFinal?.(e)) {
        pending = 0;
        o.onAnswer?.(null, 0);
      } else retry = (o.online?.() ?? true) ? 1500 : 3000;
    } finally {
      flying = false;
    }
    schedule(retry ?? gap - (now() - sentAt));
  }

  return {
    /** One tap; returns the taps waiting (shown on top of the server's count). */
    tap() {
      pending = Math.min(cap, pending + 1);
      schedule(first);
      return pending;
    },
    pending: () => pending,
    /** Send what waits soon (back online). */
    nudge(ms = 300) {
      schedule(ms);
    },
    /** The room closes: no more sends; returns the taps that still wait (sent once by the caller). */
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
      timer = null;
      return Math.max(0, Math.min(max, pending - (flying ? sentCount : 0)));
    },
  };
}
export type LikeBatcher = ReturnType<typeof createLikeBatcher>;
