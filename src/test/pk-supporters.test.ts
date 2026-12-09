import { describe, expect, it } from "vitest";
import { teamSupporters } from "@/lib/pk-supporters";

const s = (user_id: string, points: number) => ({
  user_id,
  name: user_id,
  avatar_url: null,
  points,
});

describe("teamSupporters", () => {
  it("merges both teammates' gifters, adds up someone who supported both, and keeps the top 3", () => {
    const top = teamSupporters([
      [s("a", 50), s("b", 30), s("c", 5)],
      [s("d", 40), s("b", 25), s("e", 1)],
    ]);
    expect(top.map((x) => [x.user_id, x.points])).toEqual([
      ["b", 55],
      ["a", 50],
      ["d", 40],
    ]);
  });

  it("handles an empty team", () => {
    expect(teamSupporters([[], []])).toEqual([]);
  });
});

describe("teamSupporters top 10", () => {
  it("adds gift counts and keeps ten", () => {
    const list = Array.from({ length: 12 }, (_, i) => ({
      user_id: `u${i}`,
      name: `n${i}`,
      avatar_url: null,
      points: 100 - i,
      gifts: 1,
    }));
    const merged = teamSupporters([list, [{ ...list[11]!, points: 50, gifts: 2 }]], 10);
    expect(merged).toHaveLength(10);
    expect(merged[0]).toMatchObject({ user_id: "u11", points: 139, gifts: 3 });
  });
});
