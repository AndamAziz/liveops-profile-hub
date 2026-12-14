import { describe, expect, it } from "vitest";
import { feedSlides, orderLives, type LiveRank } from "@/lib/live-rank";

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
