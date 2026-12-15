import { describe, expect, it } from "vitest";
import { pkScore } from "@/lib/pk-score";

describe("pkScore", () => {
  it("writes millions with M and keeps smaller scores whole", () => {
    expect(pkScore(360701726)).toBe("360.7M");
    expect(pkScore(81640150)).toBe("81.6M");
    expect(pkScore(1000000)).toBe("1M");
    expect(pkScore(1999999)).toBe("1.9M");
    expect(pkScore(999999)).toBe("999,999");
    expect(pkScore(0)).toBe("0");
    expect(pkScore(2500000000)).toBe("2.5B");
  });
});
