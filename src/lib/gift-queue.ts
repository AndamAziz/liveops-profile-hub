import type { SceneGift } from "@/components/kt/gift-scene";

/**
 * The LIVE's gift scene queue. One scene plays at a time, but a big gift never waits behind
 * a pile of cheap ones:
 * - big gifts (video gifts and gifts of COMBO_MAX_COINS or more) go ahead of every cheap one
 *   and cut a cheap scene that is playing;
 * - cheap gifts (the ones people send as a combo) merge into one scene per sender, gift and
 *   recipient (×N), keep at most MAX_WAITING_CHEAP waiting and are dropped after STALE_MS
 *   (their banner and chat line already showed), so a combo never builds a minute-long backlog;
 * - while others wait, scenes play shorter.
 */
export type QueuedScene = SceneGift & {
  /** Cheap, combo-able gift: merged, shortened and dropped when stale. */
  combo: boolean;
  queuedAt: number;
};

export const STALE_MS = 6000;
export const MAX_WAITING_CHEAP = 3;

/** Whether a gift is a cheap one: under the combo limit and not a video gift. */
export function isComboScene(type: string, price: number | undefined, comboMax: number) {
  if (type === "video") return false;
  if (typeof price === "number") return price < comboMax;
  return type !== "fullscreen";
}

function sameGift(a: SceneGift, b: SceneGift) {
  return (
    a.type === b.type &&
    a.art === b.art &&
    (a.senderId ?? a.sender) === (b.senderId ?? b.sender) &&
    (a.target ?? "") === (b.target ?? "")
  );
}

const rank = (s: { combo: boolean }) => (s.combo ? 1 : 2);

export type EnqueueResult =
  /** Same cheap gift as the one playing: raise the playing scene's ×N. */
  | { kind: "current"; quantity: number }
  /** Added to a waiting scene, or queued. */
  | { kind: "queued" }
  /** A big gift while a cheap scene plays: start the next scene now. */
  | { kind: "preempt" };

export function enqueueScene(
  queue: QueuedScene[],
  item: QueuedScene,
  current: (SceneGift & { combo?: boolean }) | null,
): EnqueueResult {
  if (item.combo && current?.combo && sameGift(current, item))
    return { kind: "current", quantity: current.quantity + item.quantity };
  if (item.combo) {
    const waiting = queue.find((q) => q.combo && sameGift(q, item));
    if (waiting) {
      waiting.quantity += item.quantity;
      waiting.queuedAt = item.queuedAt;
      return { kind: "queued" };
    }
  }
  let at = queue.length;
  while (at > 0 && rank(queue[at - 1]!) < rank(item)) at--;
  queue.splice(at, 0, item);
  const cheap = queue.filter((q) => q.combo);
  if (cheap.length > MAX_WAITING_CHEAP) {
    const oldest = cheap.reduce((a, b) => (b.queuedAt < a.queuedAt ? b : a));
    queue.splice(queue.indexOf(oldest), 1);
  }
  if (!item.combo && current?.combo) return { kind: "preempt" };
  return { kind: "queued" };
}

/** The next scene to play; cheap ones that waited too long are skipped. */
export function takeScene(queue: QueuedScene[], now: number): QueuedScene | null {
  while (queue.length) {
    const next = queue.shift()!;
    if (next.combo && now - next.queuedAt > STALE_MS) continue;
    return next;
  }
  return null;
}

/** How long a medium/fullscreen scene stays (video and face scenes end themselves). */
export function sceneDuration(type: string, waiting: number) {
  if (type === "fullscreen") return waiting ? 3200 : 4600;
  return waiting ? 1800 : 3000;
}
