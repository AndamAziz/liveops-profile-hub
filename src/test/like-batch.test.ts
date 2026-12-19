import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLikeBatcher, createLikeCount } from "@/lib/like-batch";

describe("like count store", () => {
  it("shows the server total plus waiting taps and never goes back", () => {
    const c = createLikeCount(100);
    const seen: number[] = [];
    c.subscribe(() => seen.push(c.get()));
    c.setPending(3);
    c.setServer(102);
    c.setServer(90); // an older read
    c.setPending(0);
    expect(seen).toEqual([103, 105, 102]);
  });
});

describe("like batcher", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("sends one request at a time and never counts a tap twice", async () => {
    const sent: number[] = [];
    let release: (() => void) | null = null;
    const b = createLikeBatcher({
      now: () => Date.now(),
      send: (count) => {
        sent.push(count);
        return new Promise((resolve) => {
          release = () => resolve({ accepted: count, likes: 0 });
        });
      },
    });
    for (let i = 0; i < 5; i++) b.tap();
    await vi.advanceTimersByTimeAsync(300);
    expect(sent).toEqual([5]);
    // More taps while the first batch is still out: no second request yet.
    for (let i = 0; i < 4; i++) b.tap();
    await vi.advanceTimersByTimeAsync(2000);
    expect(sent).toEqual([5]);
    release!();
    await vi.advanceTimersByTimeAsync(0);
    expect(b.pending()).toBe(4);
    await vi.advanceTimersByTimeAsync(10);
    expect(sent).toEqual([5, 4]);
    release!();
    await vi.advanceTimersByTimeAsync(0);
    expect(b.pending()).toBe(0);
  });

  it("waits out the server's 400ms window, keeps refused taps and retries errors", async () => {
    const answers: Array<number | Error> = [0, new Error("network"), 30, 10];
    const sent: Array<[number, number]> = [];
    const start = Date.now();
    const b = createLikeBatcher({
      now: () => Date.now(),
      send: async (count) => {
        sent.push([count, Date.now() - start]);
        const a = answers.shift();
        if (a instanceof Error) throw a;
        return { accepted: a };
      },
    });
    for (let i = 0; i < 40; i++) b.tap();
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent.map((s) => s[0])).toEqual([30, 30, 30, 10]);
    expect(sent[1]![1] - sent[0]![1]).toBeGreaterThanOrEqual(450);
    expect(sent[2]![1] - sent[1]![1]).toBeGreaterThanOrEqual(1500);
    expect(b.pending()).toBe(0);
  });

  it("drops waiting taps on a final refusal and hands back the rest when stopped", async () => {
    const b = createLikeBatcher({
      send: async () => {
        throw new Error("ended");
      },
      isFinal: () => true,
    });
    b.tap();
    await vi.advanceTimersByTimeAsync(400);
    expect(b.pending()).toBe(0);
    const c = createLikeBatcher({ send: async (n) => ({ accepted: n }) });
    for (let i = 0; i < 7; i++) c.tap();
    expect(c.stop()).toBe(7);
    await vi.advanceTimersByTimeAsync(1000);
    expect(c.pending()).toBe(7);
  });
});
