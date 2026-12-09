import { describe, expect, it } from "vitest";
import { applyScoreSignal, giftSignal, likesSignal, scoreSignal } from "@/lib/live-signals";
import type { LiveSnapshot } from "@/lib/phase3-schemas";

type Battle = NonNullable<LiveSnapshot["battle"]>;
const side = (user_id: string, score: number) => ({
  id: `p-${user_id}`,
  user_id,
  room_id: `r-${user_id}`,
  score,
  name: user_id,
  level: 1,
  badge_tier: "bronze",
  wins: 0,
  top_supporters: [],
});
const battle = (serverTime: string, a: number, b: number) =>
  ({
    id: "b1",
    phase: "active",
    serverTime,
    participants: [side("a", a), side("b", b)],
  }) as unknown as Battle;

describe("PK score signal", () => {
  it("shows the signal's scores at once when it is newer", () => {
    const signal = scoreSignal({
      battleId: "b1",
      serverTime: "2026-12-08T09:00:02Z",
      scores: { a: 40, b: 5 },
    })!;
    const next = applyScoreSignal(battle("2026-12-08T09:00:01Z", 10, 5), signal)!;
    expect(next.participants.map((p) => p.score)).toEqual([40, 5]);
    expect(next.serverTime).toBe("2026-12-08T09:00:02Z");
  });

  it("never takes points back with an older or other-battle signal", () => {
    const now = battle("2026-12-08T09:00:05Z", 90, 5);
    const old = scoreSignal({
      battleId: "b1",
      serverTime: "2026-12-08T09:00:02Z",
      scores: { a: 40 },
    })!;
    expect(applyScoreSignal(now, old)).toBe(now);
    const other = scoreSignal({
      battleId: "b2",
      serverTime: "2026-12-08T09:00:09Z",
      scores: { a: 1 },
    })!;
    expect(applyScoreSignal(now, other)).toBe(now);
  });

  it("ignores signals without scores (older servers send none)", () => {
    expect(scoreSignal({})).toBeNull();
    expect(scoreSignal(undefined)).toBeNull();
  });
});

describe("gift signal", () => {
  it("turns the broadcast into the same event the pull returns", () => {
    const g = giftSignal({ liveEventId: 812, artKey: "rose", giftName: "Rose", quantity: 1 });
    expect(g?.id).toBe(812);
    expect(g?.event_type).toBe("gift_sent");
    expect(g?.payload["giftName"]).toBe("Rose");
  });

  it("ignores an empty signal", () => {
    expect(giftSignal({})).toBeNull();
    expect(giftSignal(null)).toBeNull();
  });
});

describe("PK snapshot mic guests", () => {
  const base = (extra: object) => ({
    id: "00000000-0000-4000-8000-000000000001",
    user_id: "00000000-0000-4000-8000-000000000002",
    room_id: "00000000-0000-4000-8000-000000000003",
    score: 0,
    name: "Host",
    level: 1,
    badge_tier: "bronze",
    top_supporters: [],
    ...extra,
  });
  it("reads the other host's guests, and older servers without them", async () => {
    const { battleSnapshotSchema } = await import("@/lib/phase3-schemas");
    const participant = battleSnapshotSchema.shape.participants.element;
    const guest = {
      user_id: "00000000-0000-4000-8000-000000000004",
      name: "K",
      avatar_url: null,
      host_muted: false,
    };
    expect(participant.parse(base({ guests: [guest] })).guests).toEqual([guest]);
    expect(participant.parse(base({})).guests).toEqual([]);
    // Each side's LIVE background picture (older servers send none).
    const bg = "https://example.test/live-bg-1.webp";
    expect(participant.parse(base({ background_url: bg })).background_url).toBe(bg);
    expect(participant.parse(base({})).background_url).toBeNull();
  });
});

describe("likesSignal", () => {
  it("reads the room total, batch size and sender", () => {
    expect(likesSignal({ likes: 513, n: 4, userId: "u1", serverTime: "x" })).toEqual({
      likes: 513,
      n: 4,
      userId: "u1",
    });
  });
  it("ignores a malformed payload", () => {
    expect(likesSignal({ likes: "5", n: 1, userId: "u" })).toBeNull();
    expect(likesSignal({ likes: 5, n: 0, userId: "u" })).toBeNull();
    expect(likesSignal(undefined)).toBeNull();
  });
});
