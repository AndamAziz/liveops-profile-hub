import { describe, expect, it } from "vitest";
import {
  activePlayers,
  cardPoints,
  currentPlayer,
  gameOver,
  gameWinners,
  meldInfo,
  newGame,
  play,
  removePlayer,
  roundOver,
  timeoutTurn,
  viewFor,
  type KonkanState,
} from "@/lib/konkan";

/** Card id from rank (1–13), suit (0 ♠, 1 ♥, 2 ♦, 3 ♣) and deck (0/1). */
const c = (rank: number, suit: number, deck = 0) => deck * 52 + suit * 13 + rank - 1;
const J1 = 104;
const J2 = 105;
let seed = 1;
const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe("konkan melds", () => {
  it("accepts sets and runs and values them", () => {
    expect(meldInfo([c(7, 0), c(7, 1), c(7, 2)])).toMatchObject({ kind: "set", value: 21 });
    expect(meldInfo([c(1, 0), c(1, 1), c(1, 2), c(1, 3)])?.value).toBe(44);
    expect(meldInfo([c(5, 1), c(6, 1), c(7, 1)])).toMatchObject({ kind: "run", value: 18 });
    expect(meldInfo([c(1, 1), c(2, 1), c(3, 1)])?.value).toBe(6);
    expect(meldInfo([c(12, 1), c(13, 1), c(1, 1)])?.value).toBe(36);
    expect(meldInfo([c(10, 3), c(11, 3), c(12, 3), c(13, 3)])?.value).toBe(46);
  });
  it("refuses bad melds", () => {
    expect(meldInfo([c(7, 0), c(7, 0, 1), c(7, 2)])).toBeNull(); // same suit twice
    expect(meldInfo([c(5, 1), c(6, 2), c(7, 1)])).toBeNull();
    expect(meldInfo([c(13, 1), c(1, 1), c(2, 1)])).toBeNull(); // no wrapping
    expect(meldInfo([c(5, 1), c(6, 1)])).toBeNull();
    expect(meldInfo([c(5, 1), J1, J2])).toBeNull(); // one joker per meld
    expect(meldInfo([c(7, 0), c(7, 1), c(7, 2), c(7, 3), J1])).toBeNull();
  });
  it("places the joker", () => {
    const gap = meldInfo([c(5, 1), J1, c(7, 1)])!;
    expect(gap.order).toEqual([c(5, 1), J1, c(7, 1)]);
    expect(gap.value).toBe(18);
    const end = meldInfo([c(5, 1), c(6, 1), J1])!;
    expect(end.order).toEqual([c(5, 1), c(6, 1), J1]);
    expect(end.value).toBe(18);
    const set = meldInfo([c(9, 0), J1, c(9, 3)])!;
    expect(set).toMatchObject({ kind: "set", value: 27 });
  });
  it("counts penalties", () => {
    expect(cardPoints(J1)).toBe(25);
    expect(cardPoints(c(1, 0))).toBe(11);
    expect(cardPoints(c(12, 0))).toBe(12);
    expect(cardPoints(c(4, 0))).toBe(4);
  });
});

function fixed(hands: Record<string, number[]>, extra: Partial<KonkanState> = {}): KonkanState {
  const g = newGame(Object.keys(hands), rng);
  return {
    ...g,
    hands,
    turn: 0,
    phase: "play",
    stock: [c(2, 3, 1), c(3, 3, 1), c(4, 3, 1)],
    discard: [],
    ...extra,
  };
}

describe("konkan game", () => {
  it("deals 15 to the starter and 14 to the others", () => {
    const g = newGame(["a", "b", "c"], rng);
    expect(g.hands["a"]).toHaveLength(15);
    expect(g.hands["b"]).toHaveLength(14);
    expect(g.stock).toHaveLength(106 - 43);
    expect(currentPlayer(g)).toBe("a");
    expect(g.phase).toBe("play");
  });
  it("needs 51 to open, then allows adding", () => {
    const hand = [
      c(10, 0),
      c(11, 0),
      c(12, 0),
      c(13, 0),
      c(9, 1),
      c(9, 2),
      c(9, 3),
      c(2, 2),
      c(9, 0),
    ];
    let s = fixed({ a: hand, b: [c(5, 2), c(6, 2), c(7, 2)] });
    expect(() => play(s, "a", { type: "lay", melds: [[c(9, 1), c(9, 2), c(9, 3)]] })).toThrow(
      "open_51",
    );
    s = play(s, "a", {
      type: "lay",
      melds: [
        [c(10, 0), c(11, 0), c(12, 0), c(13, 0)],
        [c(9, 1), c(9, 2), c(9, 3)],
      ],
    });
    expect(s.opened).toEqual(["a"]);
    s = play(s, "a", { type: "add", meld: s.melds[0]!.id, cards: [c(9, 0)] });
    expect(s.melds[0]!.cards[0]).toBe(c(9, 0));
    expect(() => play(s, "b", { type: "draw" })).toThrow("not_your_turn");
    s = play(s, "a", { type: "discard", card: c(2, 2) });
    expect(roundOver(s)).toBe(true);
    expect(s.rounds[0]).toMatchObject({ winner: "a", penalties: { a: 0, b: 100 } });
  });
  it("a taken discard must be used", () => {
    let s = fixed({ a: [c(3, 0), c(4, 0)], b: [c(5, 0), c(6, 0), c(9, 1), c(10, 1)] });
    s = play(s, "a", { type: "discard", card: c(4, 0) });
    expect(currentPlayer(s)).toBe("b");
    s = play(s, "b", { type: "take" });
    expect(() => play(s, "b", { type: "discard", card: c(9, 1) })).toThrow("use_taken");
    s = play(s, "b", { type: "return" });
    expect(s.discard).toEqual([c(4, 0)]);
    s = play(s, "b", { type: "draw" });
    expect(s.hands["b"]).toHaveLength(5);
  });
  it("swaps a joker for the real card", () => {
    let s = fixed(
      { a: [c(7, 1), c(2, 3), c(3, 2)], b: [c(5, 0)] },
      {
        opened: ["a"],
        melds: [{ id: 1, owner: "b", cards: [c(5, 1), c(6, 1), J1] }],
      },
    );
    s = play(s, "a", { type: "swap", meld: 1, card: c(7, 1) });
    expect(s.melds[0]!.cards).toEqual([c(5, 1), c(6, 1), c(7, 1)]);
    expect(s.hands["a"]).toContain(J1);
  });
  it("times out, then removes after three misses", () => {
    let s = fixed({ a: [c(3, 0), c(4, 0), c(8, 2)], b: [c(5, 0), c(9, 1)] });
    s = play(s, "a", { type: "discard", card: c(4, 0) });
    for (let k = 0; k < 3; k++) {
      expect(currentPlayer(s)).toBe("b");
      s = timeoutTurn(s);
      if (k < 2) {
        s = play(s, "a", { type: "draw" });
        s = play(s, "a", { type: "discard", card: s.hands["a"]![0]! });
      }
    }
    expect(s.out).toEqual(["b"]);
    expect(gameOver(s)).toBe(true);
    expect(gameWinners(s)).toEqual(["a"]);
  });
  it("leaving keeps the game going for the rest", () => {
    let s = newGame(["a", "b", "c"], rng);
    s = removePlayer(s, "a");
    expect(activePlayers(s)).toEqual(["b", "c"]);
    expect(currentPlayer(s)).toBe("b");
    expect(s.totals["a"]).toBe(100);
    expect(viewFor(s, "c").hand).toHaveLength(14);
    expect(viewFor(s, "a").hand).toBeNull();
    expect(viewFor(s, "viewer").hand).toBeNull();
  });
});

describe("konkan levels", () => {
  it("match the database curve (konkan_level_for_xp)", async () => {
    const { konkanLevel, konkanProgress, konkanTier } = await import("@/lib/konkan");
    expect([0, 49, 50, 149, 150, 21749, 21750, 99999].map(konkanLevel)).toEqual([
      1, 1, 2, 2, 3, 29, 30, 30,
    ]);
    expect(konkanProgress(100)).toMatchObject({ level: 2, need: 50 });
    expect(konkanTier(1).name).toBe("Beginner");
    expect(konkanTier(30).name).toBe("Konkan Legend");
    expect(konkanTier(27).name).toBe("Konkan King");
  });
});
