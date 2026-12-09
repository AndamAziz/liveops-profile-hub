import { describe, expect, it } from "vitest";
import { giftHeat } from "@/lib/gift-heat";

describe("giftHeat", () => {
  it("stays cold under 50 coins", () => {
    expect(giftHeat(0)).toBe(0);
    expect(giftHeat(49)).toBe(0);
  });
  it("heats up step by step", () => {
    expect(giftHeat(50)).toBe(1);
    expect(giftHeat(199)).toBe(1);
    expect(giftHeat(200)).toBe(2);
    expect(giftHeat(500)).toBe(3);
    expect(giftHeat(1000)).toBe(4);
    expect(giftHeat(3000)).toBe(5);
    expect(giftHeat(1_000_000)).toBe(5);
  });
});
