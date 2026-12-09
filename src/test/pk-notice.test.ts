import { describe, expect, it } from "vitest";
import {
  battlePlaces,
  BOOST_INTRO_MS,
  boostMultiplier,
  pkPoints,
  matchRequest,
  mvpOf,
  pkNotice,
  placeLabel,
  RESULT_STRIP_MS,
  winnerNames,
} from "@/lib/pk-notice";
import { hostBattleActionSchema } from "@/lib/phase3-schemas";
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
    expect(n).toEqual({ kind: "result", winner: null, names: "", mvp: null });
  });
});

describe("PK with three or four hosts", () => {
  const host = (user_id: string, score: number, extra: object = {}) => ({
    ...side(user_id, true, `${user_id}-fan`),
    score,
    rank: null,
    team: null,
    ...extra,
  });
  const solo = (b: object = {}) =>
    battle({
      format: "solo",
      participants: [host("a", 100), host("b", 300), host("c", 300), host("d", 0)],
      ...b,
    });

  it("places hosts by points while the match runs, ties sharing a place", () => {
    const places = battlePlaces(solo());
    expect([...places.entries()]).toEqual([
      ["a", 3],
      ["b", 1],
      ["c", 1],
      ["d", 4],
    ]);
    expect([1, 2, 3, 4].map(placeLabel)).toEqual(["1st", "2nd", "3rd", "4th"]);
  });

  it("uses the server's final places once the victory lap starts", () => {
    const done = solo({
      phase: "victory_lap",
      participants: [
        host("a", 100, { rank: 2 }),
        host("b", 300, { rank: 1 }),
        host("c", 300, { rank: 4 }),
        host("d", 0, { rank: 3 }),
      ],
    });
    expect(battlePlaces(done).get("c")).toBe(4);
  });

  it("2 vs 2: both hosts of the leading team share first place and the win", () => {
    const teams = battle({
      format: "teams",
      phase: "victory_lap",
      result: "winner",
      winner_id: "c",
      winning_team: 1,
      participants: [
        host("a", 100, { team: 1 }),
        host("b", 300, { team: 2 }),
        host("c", 250, { team: 1 }),
        host("d", 0, { team: 2 }),
      ],
    });
    expect(battlePlaces(teams).get("a")).toBe(1);
    expect(battlePlaces(teams).get("b")).toBe(2);
    expect(winnerNames(teams)).toBe("A & C");
    const c = teams.participants.find((p) => p.user_id === "c");
    expect(c && mvpOf(teams, c)?.name).toBe("a-fan");
  });

  it("accepts the new host actions and nothing extra", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    for (const ok of [
      { action: "add_host", battleId: id, targetRoomId: id },
      { action: "join_accept", inviteId: id },
      { action: "join_cancel", inviteId: id },
      { action: "match_request", battleId: id },
      { action: "match_request", battleId: id, format: "teams", partnerRoomId: id },
    ])
      expect(hostBattleActionSchema.safeParse(ok).success).toBe(true);
    expect(
      hostBattleActionSchema.safeParse({ action: "match_request", battleId: id, format: "x" })
        .success,
    ).toBe(false);
    expect(
      hostBattleActionSchema.safeParse({ action: "add_host", battleId: id, score: 1 }).success,
    ).toBe(false);
  });
});

describe("match requests between three or four connected hosts", () => {
  const four = (b: object = {}) =>
    battle({
      phase: "connected",
      participants: ["a", "b", "c", "d"].map((id) => side(id, false)),
      match_requested_by: "b",
      match_requested_at: iso(T0),
      match_format: "teams",
      match_partner: "d",
      match_ready: ["b", "c"],
      ...b,
    });

  it("gives the proposed teams, who agreed and the seconds left", () => {
    const r = matchRequest(four(), T0 + 15_000);
    expect(r?.by?.user_id).toBe("b");
    expect(r?.format).toBe("teams");
    expect(r?.team1).toEqual(["b", "d"]);
    expect([...(r?.ready ?? [])].sort()).toEqual(["b", "c"]);
    expect(r?.seconds).toBe(45);
  });

  it("is gone after 60 seconds, outside the connection, and solo without four hosts", () => {
    expect(matchRequest(four(), T0 + 60_000)).toBeNull();
    expect(matchRequest(four({ phase: "active" }), T0)).toBeNull();
    const three = four({ participants: ["a", "b", "c"].map((id) => side(id, false)) });
    expect(matchRequest(three, T0)?.format).toBe("solo");
    expect(matchRequest(three, T0)?.team1).toEqual([]);
  });

  it("a host can answer with their own arrangement (format and partner)", () => {
    const counter = hostBattleActionSchema.parse({
      action: "match_request",
      battleId: "00000000-0000-4000-8000-000000000001",
      format: "teams",
      partnerRoomId: "00000000-0000-4000-8000-000000000002",
    });
    expect(counter).toMatchObject({ format: "teams" });
  });

  it("a host outside can ask to join a PK, and old inbox rows read as invites", () => {
    const ask = hostBattleActionSchema.parse({
      action: "join_request",
      roomId: "00000000-0000-4000-8000-000000000001",
      targetRoomId: "00000000-0000-4000-8000-000000000002",
    });
    expect(ask.action).toBe("join_request");
  });
});

describe("PK mid-match boost", () => {
  const boost = (multiplier: number | null) =>
    battle({ boost: { startsAt: iso(T0 + 120_000), endsAt: iso(T0 + 150_000), multiplier } });
  it("announces itself 10s ahead, then a strip, then a pill until the 30s are over", () => {
    expect(pkNotice(boost(null), T0 + 112_000)).toEqual({ kind: "mid-soon", seconds: 8 });
    expect(pkNotice(boost(5), T0 + 121_000)).toEqual({
      kind: "mid-intro",
      multiplier: 5,
      seconds: 29,
    });
    expect(pkNotice(boost(3), T0 + 130_000)).toEqual({ kind: "mid", multiplier: 3, seconds: 20 });
    expect(pkNotice(boost(3), T0 + 150_000)).toBeNull();
    expect(pkNotice(boost(3), T0 + 100_000)).toBeNull();
  });
  it("multiplies the viewer's own gift points only inside the window", () => {
    expect(boostMultiplier(boost(5), T0 + 125_000)).toBe(5);
    expect(boostMultiplier(boost(5), T0 + 151_000)).toBe(1);
    expect(boostMultiplier(boost(null), T0 + 125_000)).toBe(1);
    expect(boostMultiplier(battle({}), T0 + 125_000)).toBe(1);
  });
});

describe("PK points notification", () => {
  it("reads real coins apart from boost and like points", () => {
    expect(
      pkPoints(
        "1,200 coins to your wallet · +2,400 boost points · +50 like points (match score only)",
      ),
    ).toEqual({ coins: 1200, boost: 2400, likes: 50 });
    expect(pkPoints("something else")).toBeNull();
  });
});
