import { describe, expect, it } from "vitest";
import { feedSlides, orderLives, type LiveRank, nextLive, swipeLive } from "@/lib/live-rank";

const rank = (id: string, extra: Partial<LiveRank[number]> = {}): LiveRank[number] => ({
  id,
  host_id: `h-${id}`,
  following: false,
  friend: false,
  viewers: 0,
  likes: 0,
  coins: 0,
  score: 0,
  ...extra,
});
const rooms = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
const ranked: LiveRank = [
  rank("c", { score: 300, following: true }),
  rank("a", { score: 200, following: true, friend: true }),
  rank("b", { score: 10 }),
];

describe("LIVE order in the home feed", () => {
  it("For you: most active first, unranked rooms last", () => {
    expect(orderLives(rooms, ranked, "for_you").map((r) => r.id)).toEqual(["c", "a", "b", "d"]);
  });
  it("Following and Friends keep only people you follow / friends, most active first", () => {
    expect(orderLives(rooms, ranked, "following").map((r) => r.id)).toEqual(["c", "a"]);
    expect(orderLives(rooms, ranked, "friends").map((r) => r.id)).toEqual(["a"]);
    expect(orderLives(rooms, undefined, "following")).toEqual([]);
  });
  it("lead puts every LIVE before the videos; interleave puts the top LIVE second", () => {
    const kinds = (x: { kind: string }[]) => x.map((s) => s.kind[0]).join("");
    expect(kinds(feedSlides([1, 2, 3], ["x", "y"], "lead"))).toBe("llvvv");
    expect(kinds(feedSlides([1, 2, 3, 4, 5], ["x", "y", "z"], "interleave"))).toBe("vlvvvlv");
    expect(kinds(feedSlides([], ["x", "y"], "interleave"))).toBe("ll");
  });
});

describe("nextLive", () => {
  const rooms = [
    { id: "a", host_id: "ha" },
    { id: "b", host_id: "hb" },
    { id: "c", host_id: "me" },
  ];
  const rank = [
    {
      id: "c",
      host_id: "me",
      following: false,
      friend: false,
      viewers: 9,
      likes: 0,
      coins: 0,
      score: 90,
    },
    {
      id: "a",
      host_id: "ha",
      following: false,
      friend: false,
      viewers: 5,
      likes: 0,
      coins: 0,
      score: 50,
    },
    {
      id: "b",
      host_id: "hb",
      following: false,
      friend: false,
      viewers: 1,
      likes: 0,
      coins: 0,
      score: 10,
    },
  ];
  it("moves to the most active other LIVE, never the ended one or your own", () => {
    expect(nextLive(rooms, rank, "b", "me")?.id).toBe("a");
    expect(nextLive(rooms, rank, "a", "me")?.id).toBe("b");
  });
  it("has nothing when no other LIVE is on", () => {
    expect(nextLive([{ id: "a", host_id: "ha" }], rank, "a", "me")).toBeNull();
  });
});

describe("swipeLive", () => {
  const rooms = ["a", "b", "c"].map((id) => ({ id, host_id: `h-${id}` }));
  const order = [rank("b"), rank("a"), rank("c")];
  it("moves up to the next LIVE and down to the one before, going round", () => {
    expect(swipeLive(rooms, order, "a", "me", 1)?.id).toBe("c");
    expect(swipeLive(rooms, order, "a", "me", -1)?.id).toBe("b");
    expect(swipeLive(rooms, order, "c", "me", 1)?.id).toBe("b");
  });
  it("never offers your own LIVE, and gives null when no other LIVE is on", () => {
    expect(swipeLive(rooms, order, "a", "h-c", 1)?.id).toBe("b");
    expect(swipeLive([rooms[0]!], order, "a", "me", 1)).toBeNull();
  });
});
