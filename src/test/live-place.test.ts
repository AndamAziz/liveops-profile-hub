import { afterEach, describe, expect, it, vi } from "vitest";
import { countryName, nearestKurdishCity, placeKey, placeSections } from "@/lib/live-place";
import { placeFromPosition } from "@/lib/live-place.server";
import { askPosition } from "@/lib/live-position";
import { communityRequestSchema } from "@/lib/community-schemas";
import { liveRankSchema } from "@/lib/live-rank";

describe("LIVE place from GPS", () => {
  it("finds the country anywhere in the world, offline", () => {
    expect(placeFromPosition(51.5, -0.12)).toEqual({ country: "GB", city: null });
    expect(placeFromPosition(52.52, 13.4)).toEqual({ country: "DE", city: null });
    expect(placeFromPosition(59.33, 18.07)).toEqual({ country: "SE", city: null });
    expect(placeFromPosition(37.91, 40.22)).toEqual({ country: "TR", city: null });
  });

  it("names the Kurdish city inside the Kurdistan region, else only Iraq", () => {
    expect(placeFromPosition(36.2, 44.02)).toEqual({ country: "IQ", city: "erbil" });
    expect(placeFromPosition(35.56, 45.43)).toEqual({ country: "IQ", city: "sulaymaniyah" });
    expect(placeFromPosition(36.87, 42.99)).toEqual({ country: "IQ", city: "duhok" });
    expect(placeFromPosition(33.31, 44.36)).toEqual({ country: "IQ", city: null });
    expect(nearestKurdishCity(35.19, 45.98)).toBe("halabja");
    expect(nearestKurdishCity(51.5, -0.12)).toBeNull();
  });

  it("has no place in the open sea", () => {
    expect(placeFromPosition(-40, -150)).toBeNull();
  });

  it("groups LIVEs by city or country, busiest first", () => {
    expect(placeKey({ country: "IQ", place: "erbil" })).toBe("erbil");
    expect(placeKey({ country: "GB", place: null })).toBe("GB");
    expect(placeKey({ country: "IQ", place: "paris" })).toBe("IQ");
    expect(placeKey({})).toBeNull();
    const keyOf = new Map([
      ["a", "GB"],
      ["b", "erbil"],
      ["c", "GB"],
      ["d", "DE"],
    ]);
    const rooms = ["a", "b", "c", "d", "e"].map((id) => ({ id }));
    expect(placeSections(rooms, keyOf)).toEqual([
      { key: "GB", count: 2 },
      { key: "erbil", count: 1 },
      { key: "DE", count: 1 },
    ]);
  });

  it("writes country names in the app language", () => {
    expect(countryName("GB", "en")).toBe("United Kingdom");
    expect(countryName("DE", "ar")).toBe("ألمانيا");
  });

  it("takes only a valid position for the host's LIVE", () => {
    const room = "7b0e1c52-6a45-4a5e-9f3e-6a2b9b1d2c11";
    expect(
      communityRequestSchema.safeParse({ op: "live_place", room, lat: 36.2, lon: 44 }).success,
    ).toBe(true);
    expect(
      communityRequestSchema.safeParse({ op: "live_place", room, lat: 99, lon: 44 }).success,
    ).toBe(false);
    expect(
      communityRequestSchema.safeParse({ op: "live_place", room: "x", lat: 1, lon: 1 }).success,
    ).toBe(false);
  });

  it("reads the place from live_rank, also from older answers without it", () => {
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
    expect(liveRankSchema.parse([{ ...row, country: "IQ", place: "erbil" }])[0]?.place).toBe(
      "erbil",
    );
    expect(liveRankSchema.parse([row])[0]?.country).toBeUndefined();
  });
});

describe("askPosition", () => {
  afterEach(() => vi.unstubAllGlobals());
  const stub = (geo: unknown) =>
    vi.stubGlobal("navigator", { ...globalThis.navigator, geolocation: geo });

  it("rounds the position before it leaves the phone", async () => {
    stub({
      getCurrentPosition: (ok: (p: unknown) => void) =>
        ok({ coords: { latitude: 51.507351, longitude: -0.127758 } }),
    });
    await expect(askPosition()).resolves.toEqual({ lat: 51.51, lon: -0.13 });
  });

  it("gives nothing when the person says no or there is no GPS", async () => {
    stub({ getCurrentPosition: (_ok: unknown, no: () => void) => no() });
    await expect(askPosition()).resolves.toBeNull();
    stub(undefined);
    await expect(askPosition()).resolves.toBeNull();
  });
});
