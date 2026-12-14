import { describe, expect, it } from "vitest";
import { parseRange, safeMediaName } from "@/lib/ranged-file";
import { VIDEO_GIFTS } from "@/lib/video-gifts";

describe("byte ranges for gift clips (Safari needs 206)", () => {
  it("reads the ranges browsers send", () => {
    expect(parseRange(null, 100)).toBeNull();
    expect(parseRange("bytes=0-1", 100)).toEqual({ start: 0, end: 1 });
    expect(parseRange("bytes=10-", 100)).toEqual({ start: 10, end: 99 });
    expect(parseRange("bytes=-30", 100)).toEqual({ start: 70, end: 99 });
    expect(parseRange("bytes=90-500", 100)).toEqual({ start: 90, end: 99 });
    expect(parseRange("bytes=100-", 100)).toBe("invalid");
    expect(parseRange("bytes=5-2", 100)).toBe("invalid");
    // An unknown unit is ignored: the whole file is sent.
    expect(parseRange("items=0-1", 100)).toBeNull();
  });

  it("serves only clip and poster names", () => {
    expect(safeMediaName("golden-eagle.mp4")).toBe("golden-eagle.mp4");
    expect(safeMediaName("big-lion.jpg")).toBe("big-lion.jpg");
    for (const bad of ["../x.mp4", "a/b.mp4", ".mp4", "x.mp4.exe", "X.mp4", "a--b.mp4"])
      expect(safeMediaName(bad)).toBeNull();
  });

  it("points every clip at the ranged route", () => {
    for (const g of Object.values(VIDEO_GIFTS)) {
      expect(g.src.startsWith("/api/public/gift-video/")).toBe(true);
      expect(safeMediaName(g.src.split("/").pop()!)).not.toBeNull();
    }
  });
});
