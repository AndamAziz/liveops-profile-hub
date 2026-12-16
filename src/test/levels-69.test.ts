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

// Mirrors PostgreSQL level_threshold / level_for_coins (levels_51_cheaper).
describe("levels up to 69", () => {
  it("keeps the old curve up to 50, then 10 million for 51 and a little more each level", () => {
    expect(MAX_LEVEL).toBe(69);
    expect(coinsFor(50)).toBe(255_441_000);
    expect(coinsFor(51)).toBe(265_441_000);
    expect(coinsFor(52)).toBe(275_845_000);
    expect(coinsFor(61)).toBe(417_781_000);
    expect(coinsFor(69)).toBe(817_669_000);
    expect(stepCost(50)).toBe(10_000_000);
    expect(stepCost(68)).toBe(55_488_000);
    for (let l = 50; l < 68; l += 1) expect(stepCost(l + 1)).toBeGreaterThan(stepCost(l));
  });
  it("reads the level from lifetime coins like the database", () => {
    expect(levelForCoins(265_440_999)).toBe(50);
    expect(levelForCoins(265_441_000)).toBe(51);
    expect(levelForCoins(300_000_000)).toBe(54);
    expect(levelForCoins(817_669_000)).toBe(69);
    expect(levelProgress(68, 800_000_000).next).toBe(69);
    expect(levelProgress(69, 900_000_000).next).toBeNull();
  });
  it("gives every level from 51 to 69 its own colour", () => {
    const seen = new Set<string>();
    for (let l = 51; l <= 69; l += 1) {
      const c = HIGH_LEVEL_COLORS[l];
      expect(c).toBeDefined();
      seen.add(`${c![0]}${c![1]}`);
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
