import { describe, expect, it } from "vitest";
import { adminCommunitySchema } from "@/lib/community-schemas";
import { groupByPlace, resellerListSchema } from "@/lib/reseller";

describe("resellers by city", () => {
  it("groups resellers in the fixed city order, then the ones without a city", () => {
    const people = [
      { id: "a", place: "europe" },
      { id: "b", place: null },
      { id: "c", place: "erbil" },
      { id: "d", place: "duhok" },
      { id: "e", place: "erbil" },
      { id: "f", place: "mars" },
    ];
    expect(groupByPlace(people).map((g) => [g.place, g.people.map((p) => p.id)])).toEqual([
      ["erbil", ["c", "e"]],
      ["duhok", ["d"]],
      ["europe", ["a"]],
      ["other", ["b", "f"]],
    ]);
    expect(groupByPlace([])).toEqual([]);
  });

  it("reads lists from older servers without a city", () => {
    const l = resellerListSchema.parse({
      me: false,
      resellers: [{ id: "1", username: "kurdtik" }],
    });
    expect(l.resellers[0]!.place).toBeNull();
  });

  it("lets the admin set or clear a known city only", () => {
    const id = "1fda8749-e5a4-44b6-a7af-86c7758dc3ed";
    expect(
      adminCommunitySchema.safeParse({ op: "reseller_place", userId: id, place: "kirkuk" }).success,
    ).toBe(true);
    expect(
      adminCommunitySchema.safeParse({ op: "reseller_place", userId: id, place: "" }).success,
    ).toBe(true);
    expect(
      adminCommunitySchema.safeParse({ op: "reseller_place", userId: id, place: "paris" }).success,
    ).toBe(false);
  });
});
