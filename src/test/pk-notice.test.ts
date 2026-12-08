import { describe, expect, it } from "vitest";
import { BOOST_INTRO_MS, pkNotice, RESULT_STRIP_MS } from "@/lib/pk-notice";
import type { LiveSnapshot } from "@/lib/phase3-schemas";

type Battle = NonNullable<LiveSnapshot["battle"]>;
const T0 = Date.parse("2026-12-08T10:00:00Z");
const iso = (ms: number) => new Date(ms).toISOString();
const side = (user_id: string, first_gift: boolean, mvp?: string) => ({
  user_id,
  name: user_id.toUpperCase(),
  first_gift,
  top_supporters: mvp
    ? [{ user_id: mvp, name: mvp, level: 1, badge_tier: "bronze", avatar_url: null, points: 9 }]
    : [],
});
const battle = (b: object) =>
  ({
    id: "b1",
    phase: "active",
    starts_at: iso(T0),
    boost_ends_at: iso(T0 + 30_000),
    victory_ends_at: iso(T0 + 360_000),
    victory_seconds: 60,
    result: null,
    winner_id: null,
    participants: [side("a", false), side("b", false)],
    ...b,
  }) as unknown as Battle;

describe("PK first-gift ×3 notice", () => {
  it("shows the wide strip first, then a pill counting down to the end of the 30s", () => {
    expect(pkNotice(battle({}), T0 + 1000)).toEqual({ kind: "boost-intro", seconds: 29 });
    expect(pkNotice(battle({}), T0 + BOOST_INTRO_MS + 500)).toEqual({ kind: "boost", seconds: 24 });
  });

  it("goes away after 30s, once both hosts had a gift, or without the booster", () => {
    expect(pkNotice(battle({}), T0 + 30_000)).toBeNull();
    const both = battle({ participants: [side("a", true), side("b", true)] });
    expect(pkNotice(both, T0 + 10_000)).toBeNull();
    const one = battle({ participants: [side("a", true), side("b", false)] });
    expect(pkNotice(one, T0 + 10_000)?.kind).toBe("boost");
    expect(pkNotice(battle({ boost_ends_at: null }), T0 + 1000)).toBeNull();
  });
});

describe("PK result notice", () => {
  const lap = (b: object) =>
    battle({
      phase: "victory_lap",
      participants: [side("a", true, "fan"), side("b", true, "other")],
      ...b,
    });
  const lapStart = T0 + 300_000;

  it("names the winner and the winning side's MVP for a few seconds", () => {
    const n = pkNotice(lap({ result: "winner", winner_id: "a" }), lapStart + 1000);
    expect(n?.kind === "result" && n.winner?.name).toBe("A");
    expect(n?.kind === "result" && n.mvp?.name).toBe("fan");
    expect(
      pkNotice(lap({ result: "winner", winner_id: "a" }), lapStart + RESULT_STRIP_MS),
    ).toBeNull();
  });

  it("says draw with no winner and no MVP", () => {
    const n = pkNotice(lap({ result: "draw" }), lapStart + 1000);
    expect(n).toEqual({ kind: "result", winner: null, mvp: null });
  });
});
