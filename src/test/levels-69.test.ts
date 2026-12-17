import { describe, expect, it } from "vitest";
import {
  HIGH_LEVEL_COLORS,
  MAX_LEVEL,
  coinsFor,
  levelForCoins,
  levelProgress,
  stepCost,
} from "@/lib/levels";
import { verifyState } from "@/lib/verify-request";

// Mirrors PostgreSQL level_threshold / level_for_coins (levels_three_times_harder).
describe("levels up to 69", () => {
  it("is three times the old curve and climbs steeply after 50", () => {
    expect(MAX_LEVEL).toBe(69);
    expect(coinsFor(50)).toBe(766_323_000);
    expect(coinsFor(51)).toBe(2_206_323_000);
    expect(coinsFor(52)).toBe(3_704_499_000);
    expect(coinsFor(61)).toBe(24_143_283_000);
    expect(coinsFor(69)).toBe(81_727_155_000);
    for (let l = 50; l < 69; l += 1) expect(stepCost(l)).toBeGreaterThanOrEqual(1_440_000_000);
  });
  it("reads the level from lifetime coins like the database", () => {
    expect(levelForCoins(2_206_322_999)).toBe(50);
    expect(levelForCoins(2_206_323_000)).toBe(51);
    expect(levelForCoins(13_319_025_162)).toBe(57);
    expect(levelForCoins(81_727_155_000)).toBe(69);
    expect(levelProgress(68, 78_000_000_000).next).toBe(69);
    expect(levelProgress(69, 90_000_000_000).next).toBeNull();
  });
  it("gives every level from 51 to 69 its own colour", () => {
    const seen = new Set<string>();
    for (let l = 51; l <= 69; l += 1) {
      const c = HIGH_LEVEL_COLORS[l];
      expect(c).toBeDefined();
      seen.add(`${c!.a}${c!.b}${c!.c}`);
    }
    expect(seen.size).toBe(19);
  });
});

describe("blue tick request state", () => {
  const base = { verified: false, level: 69, request: null };
  it("follows level, request and verification", () => {
    expect(verifyState(undefined)).toBe("loading");
    expect(verifyState({ ...base, level: 60 })).toBe("locked");
    expect(verifyState(base)).toBe("can");
    expect(verifyState({ ...base, verified: true })).toBe("verified");
    const req = { id: "r", created_at: new Date().toISOString() };
    expect(verifyState({ ...base, request: { ...req, status: "pending", decided_at: null } })).toBe(
      "pending",
    );
    expect(
      verifyState({
        ...base,
        request: { ...req, status: "rejected", decided_at: new Date().toISOString() },
      }),
    ).toBe("rejected");
    expect(
      verifyState({
        ...base,
        request: { ...req, status: "rejected", decided_at: "2020-01-01T00:00:00Z" },
      }),
    ).toBe("can");
  });
});
