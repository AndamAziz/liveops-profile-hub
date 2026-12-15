import { describe, expect, it } from "vitest";
import { meldInfo, suggestMelds } from "@/lib/konkan";

describe("suggestMelds", () => {
  it("finds the 99-point opening a real player missed", () => {
    // Joker red 9 (face 21): blue 3-4-5-[wild]-7-8-9, 9s of black/blue/sun, 11s of three colours.
    const hand = [77, 21, 75, 104, 45, 47, 42, 95, 36, 101, 99, 46, 60, 41];
    const { melds, value } = suggestMelds(hand, 21);
    expect(value).toBeGreaterThanOrEqual(99);
    const flat = melds.flat();
    expect(new Set(flat).size).toBe(flat.length);
    for (const m of melds) expect(meldInfo(m, 21)).toBeTruthy();
    expect(melds.reduce((s, m) => s + meldInfo(m, 21)!.value, 0)).toBe(value);
  });

  it("finds nothing in a hand without groups", () => {
    expect(suggestMelds([0, 15, 30, 45, 5], 51).value).toBe(0);
  });

  it("uses the taken tile when one must be used", () => {
    // 10-11-12 black and 10-11-12 red; the taken tile is red 12 (face 24).
    const hand = [9, 10, 11, 22, 23, 24];
    const { melds } = suggestMelds(hand, 51, 24);
    expect(melds.flat()).toContain(24);
  });
});
