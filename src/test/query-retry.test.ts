import { describe, expect, it } from "vitest";
import { queryRetryDelay, shouldRetryQuery } from "@/lib/query-retry";

describe("query retry", () => {
  it("retries passing failures twice", () => {
    const err = new TypeError("Failed to fetch");
    expect(shouldRetryQuery(0, err)).toBe(true);
    expect(shouldRetryQuery(1, err)).toBe(true);
    expect(shouldRetryQuery(2, err)).toBe(false);
    expect(shouldRetryQuery(0, new Error("Service is not configured or unavailable"))).toBe(true);
  });
  it("never retries answers that will not change", () => {
    for (const m of ["Room access denied", "LIVE ended", "Unauthorized", "Host required"])
      expect(shouldRetryQuery(0, new Error(m))).toBe(false);
  });
  it("backs off quickly and caps the wait", () => {
    expect(queryRetryDelay(0)).toBe(600);
    expect(queryRetryDelay(1)).toBe(1200);
    expect(queryRetryDelay(5)).toBe(3000);
  });
});
