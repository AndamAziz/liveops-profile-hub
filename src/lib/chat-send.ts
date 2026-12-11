import { BUSY_MESSAGE, OFFLINE_MESSAGE, RATE_MESSAGE } from "./community-queries";

/**
 * LIVE comments go out one after another, never faster than the server's rolling limit
 * (send_room_message: one per second, five per ten seconds). The comment is already on the
 * screen when Send is tapped, so a quick second comment simply waits its turn, and a refused
 * or dropped one is sent again with the same idempotency key (posted once, never twice).
 */
export type ChatPost = (body: string, key: string) => Promise<unknown>;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Answers that pass by themselves: the rate limit, a busy server, a dropped network. */
export function retryableChatError(e: unknown) {
  const message = e instanceof Error ? e.message : "";
  return message === RATE_MESSAGE || message === BUSY_MESSAGE || message === OFFLINE_MESSAGE;
}

export function createChatSender(
  post: ChatPost,
  {
    gap = 1100,
    waits = [1200, 2000, 3000, 4000, 5000],
    wait = sleep,
    now = () => Date.now(),
  }: {
    /** Least time between two comments, counted from the previous answer. */
    gap?: number;
    /** Pauses before each retry of a passing failure; past the last one the error is final. */
    waits?: number[];
    wait?: (ms: number) => Promise<unknown>;
    now?: () => number;
  } = {},
) {
  let chain: Promise<unknown> = Promise.resolve();
  let last = Number.NEGATIVE_INFINITY;
  return (body: string, key: string) => {
    const run = async () => {
      for (let attempt = 0; ; attempt++) {
        const left = last + gap - now();
        if (left > 0) await wait(left);
        try {
          const result = await post(body, key);
          last = now();
          return result;
        } catch (e) {
          last = now();
          const pause = waits[attempt];
          if (!retryableChatError(e) || pause === undefined) throw e;
          await wait(pause);
        }
      }
    };
    const result = chain.then(run, run);
    chain = result.catch(() => undefined);
    return result;
  };
}
