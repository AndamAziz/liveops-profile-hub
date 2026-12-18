import { describe, expect, it } from "vitest";
import { CITIES, citySections, isCity, type City } from "@/lib/cities";
import { communityRequestSchema } from "@/lib/community-schemas";
import { liveRankSchema } from "@/lib/live-rank";

describe("city LIVEs", () => {
  it("knows only the five cities", () => {
    expect(CITIES).toEqual(["erbil", "sulaymaniyah", "duhok", "kirkuk", "europe"]);
    expect(isCity("duhok")).toBe(true);
    expect(isCity("paris")).toBe(false);
    expect(isCity(null)).toBe(false);
  });

  it("lists only cities with a LIVE on, in the fixed order, with counts", () => {
    const rooms = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    const cityOf = new Map<string, City>([
      ["a", "europe"],
      ["b", "erbil"],
      ["c", "europe"],
    ]);
    expect(citySections(rooms, cityOf)).toEqual([
      { city: "erbil", count: 1 },
      { city: "europe", count: 2 },
    ]);
    expect(citySections(rooms, new Map())).toEqual([]);
  });

  it("accepts choosing or clearing a city, nothing else", () => {
    expect(communityRequestSchema.safeParse({ op: "set_city", city: "kirkuk" }).success).toBe(true);
    expect(communityRequestSchema.safeParse({ op: "set_city", city: null }).success).toBe(true);
    expect(communityRequestSchema.safeParse({ op: "set_city", city: "paris" }).success).toBe(false);
    expect(communityRequestSchema.safeParse({ op: "city" }).success).toBe(true);
  });

  it("reads the host's city from live_rank, also from older answers without it", () => {
    const row = {
      id: "r",
      host_id: "h",
      following: false,
      friend: false,
      viewers: 1,
      likes: 0,
      coins: 0,
      score: 3,
    };
    expect(liveRankSchema.parse([{ ...row, city: "sulaymaniyah" }])[0]?.city).toBe("sulaymaniyah");
    expect(liveRankSchema.parse([{ ...row, city: null }])[0]?.city).toBeNull();
    expect(liveRankSchema.parse([row])[0]?.city).toBeUndefined();
  });
});
