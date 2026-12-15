import { describe, expect, it } from "vitest";
import {
  RACK_COLS,
  RACK_SLOTS,
  emptyRack,
  moveInRack,
  sortedRack,
  syncRack,
} from "@/lib/konkan-rack";

const tiles = (r: (number | null)[]) =>
  r.filter((c): c is number => c !== null).sort((a, b) => a - b);

describe("konkan rack", () => {
  it("sorts every tile into the two rows with gaps between colours", () => {
    const hand = [0, 1, 2, 13, 14, 15, 26, 27, 39, 40, 41, 42, 104, 5, 18];
    const r = sortedRack(hand, "suit");
    expect(r).toHaveLength(RACK_SLOTS);
    expect(tiles(r)).toEqual([...hand].sort((a, b) => a - b));
    expect(r.filter((c) => c === null).length).toBe(RACK_SLOTS - hand.length);
  });

  it("keeps every tile when sorting by number (many groups)", () => {
    const hand = [0, 14, 28, 42, 3, 17, 31, 45, 6, 20, 34, 48, 9, 23, 37];
    expect(tiles(sortedRack(hand, "rank"))).toEqual([...hand].sort((a, b) => a - b));
  });

  it("puts a new tile where it was dropped, else the first free place", () => {
    const r = emptyRack();
    r[0] = 1;
    r[1] = 2;
    expect(syncRack(r, [1, 2, 3], 7)[7]).toBe(3);
    expect(syncRack(r, [1, 2, 3])[2]).toBe(3);
    expect(syncRack(r, [1, 2, 3], 1)[2]).toBe(3);
    expect(syncRack(r, [2])).toEqual([null, 2, ...Array(RACK_SLOTS - 2).fill(null)]);
  });

  it("moves into a free place or swaps", () => {
    const r = emptyRack();
    r[0] = 1;
    r[1] = 2;
    expect(moveInRack(r, 1, RACK_COLS)[RACK_COLS]).toBe(1);
    const s = moveInRack(r, 1, 1);
    expect([s[0], s[1]]).toEqual([2, 1]);
  });
});
