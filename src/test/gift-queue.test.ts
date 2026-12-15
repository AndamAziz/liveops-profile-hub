import { describe, expect, it } from "vitest";
import {
  enqueueScene,
  isComboScene,
  MAX_WAITING_CHEAP,
  type QueuedScene,
  sceneDuration,
  STALE_MS,
  takeScene,
} from "@/lib/gift-queue";

let n = 0;
const scene = (over: Partial<QueuedScene> = {}): QueuedScene => ({
  id: `s${n++}`,
  name: "Rose",
  art: "rose_big",
  sender: "Aram Kurdi",
  senderId: "u1",
  type: "medium",
  quantity: 1,
  target: "host",
  combo: true,
  queuedAt: 1000,
  ...over,
});

describe("gift scene queue", () => {
  it("knows cheap gifts from big ones", () => {
    expect(isComboScene("medium", 99, 1000)).toBe(true);
    expect(isComboScene("fullscreen", 999, 1000)).toBe(true);
    expect(isComboScene("fullscreen", 5000, 1000)).toBe(false);
    expect(isComboScene("video", 300, 1000)).toBe(false);
    expect(isComboScene("medium", undefined, 1000)).toBe(true);
    expect(isComboScene("fullscreen", undefined, 1000)).toBe(false);
  });

  it("merges a combo into one scene instead of one scene per tap", () => {
    const q: QueuedScene[] = [];
    const playing = scene({ id: "playing" });
    for (let i = 0; i < 30; i++) {
      expect(enqueueScene(q, scene(), playing)).toEqual({ kind: "current", quantity: 2 });
    }
    expect(q).toHaveLength(0);
    const other = scene({ art: "tea_big", name: "Tea" });
    for (let i = 0; i < 5; i++) enqueueScene(q, { ...other, id: `t${i}` }, playing);
    expect(q).toHaveLength(1);
    expect(q[0]!.quantity).toBe(5);
  });

  it("puts a big gift ahead of every cheap one and cuts a cheap scene that plays", () => {
    const q: QueuedScene[] = [];
    const playing = scene({ id: "playing" });
    enqueueScene(q, scene({ senderId: "u2" }), playing);
    enqueueScene(q, scene({ senderId: "u3" }), playing);
    const lion = scene({ type: "video", art: "big_lion", combo: false, senderId: "u4" });
    expect(enqueueScene(q, lion, playing)).toEqual({ kind: "preempt" });
    expect(takeScene(q, 1000)?.art).toBe("big_lion");
  });

  it("never cuts a big scene and keeps big gifts in order", () => {
    const q: QueuedScene[] = [];
    const video = scene({ type: "video", art: "big_lion", combo: false });
    const wolf = scene({ type: "video", art: "big_wolf", combo: false });
    const phoenix = scene({ type: "video", art: "phoenix", combo: false });
    expect(enqueueScene(q, wolf, video)).toEqual({ kind: "queued" });
    enqueueScene(q, scene({ senderId: "u9" }), video);
    expect(enqueueScene(q, phoenix, video)).toEqual({ kind: "queued" });
    expect(q.map((s) => s.art)).toEqual(["big_wolf", "phoenix", "rose_big"]);
  });

  it("keeps few cheap scenes waiting and drops stale ones", () => {
    const q: QueuedScene[] = [];
    const playing = scene({ type: "video", art: "big_lion", combo: false });
    for (let i = 0; i < 8; i++)
      enqueueScene(q, scene({ senderId: `p${i}`, queuedAt: 1000 + i }), playing);
    expect(q).toHaveLength(MAX_WAITING_CHEAP);
    expect(q.map((s) => s.senderId)).toEqual(["p5", "p6", "p7"]);
    expect(takeScene(q, 1007 + STALE_MS + 1)).toBeNull();
    const big = scene({ type: "fullscreen", combo: false, queuedAt: 0 });
    q.push(big);
    expect(takeScene(q, 999_999)).toBe(big);
  });

  it("plays shorter while others wait", () => {
    expect(sceneDuration("medium", 0)).toBe(3000);
    expect(sceneDuration("medium", 2)).toBe(1800);
    expect(sceneDuration("fullscreen", 0)).toBe(4600);
    expect(sceneDuration("fullscreen", 1)).toBe(3200);
  });
});
