import { describe, expect, it } from "vitest";
import { extractHashtags, rankScore, videoRequestSchema } from "@/lib/videos-schemas";

const base = {
  likes_count: 0,
  comments_count: 0,
  shares_count: 0,
  saves_count: 0,
  views_count: 0,
};

describe("short-video rules", () => {
  it("extracts unique, lower-case hashtags including Kurdish script", () => {
    expect(extractHashtags("Newroz! #Newroz #kurdistan #newroz #هەولێر")).toEqual([
      "newroz",
      "kurdistan",
      "هەولێر",
    ]);
  });
  it("caps hashtags at thirty", () => {
    const caption = Array.from({ length: 40 }, (_, i) => `#t${i}`).join(" ");
    expect(extractHashtags(caption)).toHaveLength(30);
  });
  it("ranks engaging recent videos above stale ones and demotes seen videos", () => {
    const now = Date.now();
    const opts = { now, following: false, seen: false, jitter: 0.5 };
    const fresh = { ...base, likes_count: 50, created_at: new Date(now - 3_600_000).toISOString() };
    const old = {
      ...base,
      likes_count: 50,
      created_at: new Date(now - 30 * 86_400_000).toISOString(),
    };
    expect(rankScore(fresh, opts)).toBeGreaterThan(rankScore(old, opts));
    expect(rankScore(fresh, { ...opts, seen: true })).toBeLessThan(rankScore(fresh, opts));
    expect(rankScore(fresh, { ...opts, following: true })).toBeGreaterThan(rankScore(fresh, opts));
  });
  it("only accepts uploads stored under a user folder in the videos bucket", () => {
    const ok = videoRequestSchema.safeParse({
      op: "publish",
      videoPath: "11111111-1111-4111-8111-111111111111/clip.mp4",
      thumbPath: null,
      durationSeconds: 12,
      width: 1080,
      height: 1920,
    });
    expect(ok.success).toBe(true);
    const bad = videoRequestSchema.safeParse({
      op: "publish",
      videoPath: "../other/clip.mp4",
      thumbPath: null,
      durationSeconds: 12,
      width: null,
      height: null,
    });
    expect(bad.success).toBe(false);
  });
});
