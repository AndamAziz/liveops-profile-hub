import { describe, expect, it } from "vitest";

import { withOwnGifts } from "@/lib/pk-own-points";

const side = (user_id: string, score: number) => ({
  id: `p-${user_id}`,
  user_id,
  room_id: "00000000-0000-4000-8000-000000000001",
  score,
  name: user_id,
  level: 1,
  badge_tier: "none",
  wins: 0,
  top_supporters: [],
});
const battle = (phase: string, a: number, b: number) =>
  ({
    id: "b1",
    phase,
    participants: [side("a", a), side("b", b)],
  }) as unknown as Parameters<typeof withOwnGifts>[0];

describe("PK points of your own gifts", () => {
  const own = [{ battle: "b1", user: "a", target: 150, until: 2000 }];

  it("shows a tapped gift at once on that side only", () => {
    const shown = withOwnGifts(battle("active", 100, 40), own, 1000)!;
    expect(shown.participants.map((p) => p.score)).toEqual([150, 40]);
  });

  it("never shows less than the server: a higher server score wins", () => {
    const shown = withOwnGifts(battle("active", 180, 40), own, 1000)!;
    expect(shown.participants[0]!.score).toBe(180);
  });

  it("stops after its time, outside a running match, or for another match", () => {
    expect(withOwnGifts(battle("active", 100, 40), own, 2500)!.participants[0]!.score).toBe(100);
    expect(withOwnGifts(battle("victory_lap", 100, 40), own, 1000)!.participants[0]!.score).toBe(
      100,
    );
    const other = [{ ...own[0]!, battle: "b2" }];
    expect(withOwnGifts(battle("active", 100, 40), other, 1000)!.participants[0]!.score).toBe(100);
  });
});
