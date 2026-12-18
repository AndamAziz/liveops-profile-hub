import { describe, expect, it } from "vitest";
import {
  ROUNDS,
  activePlayers,
  cardPoints,
  currentPlayer,
  dealRound,
  isSun,
  isWild,
  jokerFor,
  openNeed,
  gameOver,
  gameWinners,
  meldInfo,
  newGame,
  play,
  canRejoin,
  deadJoker,
  jokerSwap,
  meldFaces,
  meldProblem,
  rejoinPlayer,
  removePlayer,
  roundOver,
  timeoutTurn,
  viewFor,
  suggestMelds,
  type KonkanState,
} from "@/lib/konkan";

/** Tile id from number (1–13), colour (0 black, 1 red, 2 yellow, 3 blue) and copy (0/1). */
const c = (rank: number, suit: number, deck = 0) => deck * 52 + suit * 13 + rank - 1;
/** This test round's joker: blue 5 (so the turned-over tile was blue 6). */
const JK = c(5, 3);
const W1 = c(5, 3);
const W2 = c(5, 3, 1);
const SUN = 104;
let seed = 1;
const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const m = (cards: number[]) => meldInfo(cards, JK);

describe("konkan joker", () => {
  it("is one number below the turned-over tile, same colour", () => {
    expect(jokerFor(c(9, 1))).toBe(c(8, 1));
    expect(jokerFor(c(1, 0, 1))).toBe(c(13, 0));
    expect(jokerFor(c(6, 3))).toBe(JK);
  });
  it("both copies are wild; a sun tile is the joker's own tile", () => {
    expect(isWild(W1, JK) && isWild(W2, JK)).toBe(true);
    expect(isWild(SUN, JK)).toBe(false);
    // The sun tile stands for blue 5: it fits 4-5-6 blue, not a red run.
    expect(m([c(4, 3), SUN, c(6, 3)])).toMatchObject({ kind: "run", value: 15 });
    expect(m([c(4, 1), SUN, c(6, 1)])).toBeNull();
  });
});

describe("konkan jokers on the table", () => {
  const f = (cards: number[]) => meldFaces(cards, JK);
  it("show the tile they stand for, not their own number", () => {
    // Red 6, joker, red 8: the joker is the red 7 (it used to show its own blue 5).
    expect(f([c(6, 1), W2, c(8, 1)]).faces).toEqual([null, { rank: 7, colours: [1] }, null]);
    // At the end of a run it is the next number up, and after a king it is the ace.
    expect(f([c(6, 1), c(7, 1), W1]).faces[2]).toEqual({ rank: 8, colours: [1] });
    expect(f([c(12, 2), c(13, 2), W1]).faces[2]).toEqual({ rank: 1, colours: [2] });
    // Two jokers in a long run each show their own place.
    const two = f([c(9, 0), W2, c(5, 0), W1, c(7, 0)]);
    expect(two.order).toEqual([c(5, 0), W2, c(7, 0), W1, c(9, 0)]);
    expect(two.faces).toEqual([
      null,
      { rank: 6, colours: [0] },
      null,
      { rank: 8, colours: [0] },
      null,
    ]);
  });
  it("in a set show the number and the colours still missing", () => {
    expect(f([c(12, 1), c(12, 2), W1]).faces[2]).toEqual({ rank: 12, colours: [0, 3] });
    expect(f([c(11, 1), c(11, 2), c(11, 3), W1]).faces[3]).toEqual({ rank: 11, colours: [0] });
  });
  it("leave tiles that make no group as they are", () => {
    expect(f([c(2, 1), W1, c(9, 3)])).toEqual({
      order: [c(2, 1), W1, c(9, 3)],
      faces: [null, null, null],
    });
  });
  it("say a sun tile is not a joker when it would only fit as one", () => {
    // Black 7, red 7 and a sun (blue 5 this round) make no set: as a joker it would.
    expect(meldProblem([c(7, 0), c(7, 1), SUN], JK)).toBe("sun_tile");
    expect(() =>
      play(
        fixed(
          { a: [c(7, 0), c(7, 1), SUN, c(2, 2), c(3, 2)], b: [c(9, 2)] },
          { phase: "play", opened: ["a"] },
        ),
        "a",
        {
          type: "lay",
          melds: [[c(7, 0), c(7, 1), SUN]],
        },
      ),
    ).toThrow("sun_tile");
    // As its own tile it is fine, and tiles that fit nothing say nothing about the sun.
    expect(meldProblem([c(4, 3), SUN, c(6, 3)], JK)).toBeNull();
    expect(meldProblem([c(2, 1), c(9, 0), SUN], JK)).toBeNull();
    expect(meldProblem([c(6, 1), W1, W2], JK)).toBe("joker_three");
  });
});

describe("konkan melds", () => {
  it("accepts sets and runs and values them (1 and 10–13 count 10)", () => {
    expect(m([c(7, 0), c(7, 1), c(7, 2)])).toMatchObject({ kind: "set", value: 21 });
    expect(m([c(1, 0), c(1, 1), c(1, 2), c(1, 3)])?.value).toBe(40);
    expect(m([c(6, 1), c(7, 1), c(8, 1)])).toMatchObject({ kind: "run", value: 21 });
    expect(m([c(1, 1), c(2, 1), c(3, 1)])?.value).toBe(15);
    expect(m([c(12, 1), c(13, 1), c(1, 1)])?.value).toBe(30);
    expect(m([c(10, 2), c(11, 2), c(12, 2), c(13, 2)])?.value).toBe(40);
  });
  it("refuses bad melds", () => {
    expect(m([c(7, 0), c(7, 0, 1), c(7, 2)])).toBeNull(); // same colour twice
    expect(m([c(6, 1), c(7, 2), c(8, 1)])).toBeNull();
    expect(m([c(13, 1), c(1, 1), c(2, 1)])).toBeNull(); // no 13-1-2
    expect(m([c(6, 1), c(7, 1)])).toBeNull();
    expect(m([c(6, 1), W1, W2])).toBeNull(); // two jokers in three tiles
    expect(m([c(7, 0), c(7, 1), c(7, 2), c(7, 3), W1])).toBeNull(); // a set holds 4
    expect(m([c(6, 1), c(8, 1), W1, W2])).toBeNull(); // the second joker's place is unclear
  });
  it("places jokers", () => {
    const gap = m([c(6, 1), W1, c(8, 1)])!;
    expect(gap.order).toEqual([c(6, 1), W1, c(8, 1)]);
    expect(gap.value).toBe(21);
    const end = m([c(6, 1), c(7, 1), W1])!;
    expect(end.order).toEqual([c(6, 1), c(7, 1), W1]);
    expect(m([c(9, 0), W1, c(9, 3)])).toMatchObject({ kind: "set", value: 27 });
    // Two jokers in four or more tiles when their places are certain.
    expect(m([c(6, 1), W1, W2, c(9, 1)])?.order).toEqual([c(6, 1), W1, W2, c(9, 1)]);
    expect(m([c(9, 0), c(9, 1), W1, W2])).toMatchObject({ kind: "set", value: 36 });
  });
  it("counts penalties", () => {
    expect(cardPoints(W1, JK)).toBe(25);
    expect(cardPoints(W1, JK, [W1])).toBe(2);
    expect(cardPoints(SUN, JK)).toBe(5);
    expect(cardPoints(c(1, 0), JK)).toBe(10);
    expect(cardPoints(c(12, 0), JK)).toBe(10);
    expect(cardPoints(c(4, 0), JK)).toBe(4);
  });
});

function fixed(hands: Record<string, number[]>, extra: Partial<KonkanState> = {}): KonkanState {
  const g = newGame(Object.keys(hands), rng);
  return {
    ...g,
    hands,
    turn: 0,
    starter: 0,
    joker: JK,
    phase: "play",
    stock: [c(2, 3, 1), c(3, 3, 1), c(4, 3, 1)],
    discard: [],
    discardBy: [],
    ...extra,
  };
}
const open81 = [
  [c(10, 0), c(11, 0), c(12, 0), c(13, 0)], // 40
  [c(9, 1), c(9, 2), c(9, 3)], // 27
  [c(7, 1), c(7, 2), c(7, 3)], // 21
];

describe("konkan game", () => {
  it("deals 15 to the starter and 14 to the others, and turns over the cap", () => {
    const g = newGame(["a", "b", "c"], rng);
    const first = currentPlayer(g);
    expect(g.hands[first]).toHaveLength(15);
    for (const p of ["a", "b", "c"].filter((p) => p !== first)) expect(g.hands[p]).toHaveLength(14);
    expect(g.stock).toHaveLength(106 - 43 - 1);
    expect(isSun(g.cap)).toBe(false);
    expect(g.joker).toBe(jokerFor(g.cap));
    expect(g.teams).toBeNull();
    expect(newGame(["a", "b", "c", "d"], rng).teams).toEqual([0, 1, 0, 1]);
  });
  it("needs 81 to open, then allows adding", () => {
    const hand = [...open81.flat(), c(9, 0), c(2, 2), c(3, 2)];
    let s = fixed({ a: hand, b: [c(5, 2), c(6, 2), c(7, 0)] });
    expect(() => play(s, "a", { type: "lay", melds: open81.slice(0, 2) })).toThrow("open_min");
    s = play(s, "a", { type: "lay", melds: open81 });
    expect(s.opened).toEqual(["a"]);
    expect(s.openValue["a"]).toBe(88);
    s = play(s, "a", { type: "add", meld: s.melds[0]!.id, cards: [c(9, 0)] });
    expect(s.melds[0]!.cards[0]).toBe(c(9, 0));
    expect(() => play(s, "b", { type: "draw" })).toThrow("not_your_turn");
    s = play(s, "a", { type: "discard", card: c(2, 2) });
    expect(currentPlayer(s)).toBe("b");
    // The only opponent opened with 88: b now needs 89.
    expect(openNeed(s, "b")).toBe(89);
  });
  it("finishing the whole hand at once needs no minimum", () => {
    let s = fixed({ a: [c(2, 1), c(3, 1), c(4, 1), c(8, 0)], b: [c(5, 2), c(6, 2)] });
    s = play(s, "a", { type: "lay", melds: [[c(2, 1), c(3, 1), c(4, 1)]] });
    s = play(s, "a", { type: "discard", card: c(8, 0) });
    expect(roundOver(s)).toBe(true);
    expect(s.rounds[0]).toMatchObject({ winner: "a", penalties: { a: 0, b: 100 } });
  });
  it("a round always ends with a throw: one tile stays in the hand", () => {
    let s = fixed({ a: [c(2, 1), c(3, 1), c(4, 1)], b: [c(5, 2), c(6, 2)] });
    expect(() => play(s, "a", { type: "lay", melds: [[c(2, 1), c(3, 1), c(4, 1)]] })).toThrow(
      "keep_one",
    );
    s = fixed(
      { a: [c(5, 1)], b: [c(5, 2), c(6, 2)] },
      {
        opened: ["a"],
        openValue: { a: 90 },
        melds: [{ id: 1, owner: "a", cards: [c(2, 1), c(3, 1), c(4, 1)] }],
      },
    );
    expect(() => play(s, "a", { type: "add", meld: 1, cards: [c(5, 1)] })).toThrow("keep_one");
    // The groups finder never uses the last tile either.
    const hand = [c(2, 1), c(3, 1), c(4, 1), c(7, 0), c(7, 1), c(7, 2)];
    expect(suggestMelds(hand, JK).melds.flat()).toHaveLength(3);
  });
  it("a pile tile taken before opening must be in the opening groups", () => {
    let s = fixed(
      { a: [...open81.flat(), c(9, 0), c(2, 2)], b: [c(5, 2), c(6, 2)] },
      {
        phase: "draw",
        discard: [c(13, 0, 1)],
        discardBy: ["b"],
      },
    );
    s = play(s, "a", { type: "take" });
    expect(() => play(s, "a", { type: "lay", melds: open81 })).toThrow("use_taken");
  });
  it("everyone sees every tile in the pool and who threw it", () => {
    const s = fixed(
      { a: [c(2, 1), c(9, 0)], b: [c(5, 2)] },
      {
        discard: [c(13, 0), c(4, 2)],
        discardBy: ["b", "a"],
      },
    );
    expect(viewFor(s, "b").pool).toEqual([
      { card: c(13, 0), by: "b" },
      { card: c(4, 2), by: "a" },
    ]);
  });
  it("partners: 61 once the partner opened", () => {
    const c13 = [c(13, 0), c(13, 1), c(13, 2), c(13, 3)]; // 40
    const c7 = [c(7, 0), c(7, 1), c(7, 2)]; // 21
    let s = fixed(
      {
        a: [c(2, 0), c(3, 0), c(4, 0), c(8, 2)],
        b: [c(6, 2), c(9, 3)],
        c: [...c13, ...c7, c(11, 0)],
        d: [c(3, 2), c(12, 0)],
      },
      { opened: ["a"], openValue: { a: 90 } },
    );
    expect(openNeed(s, "c")).toBe(61);
    expect(openNeed(s, "b")).toBe(81);
    s = play(s, "a", { type: "discard", card: c(8, 2) });
    s = play(s, "b", { type: "draw" });
    s = play(s, "b", { type: "discard", card: c(9, 3) });
    s = play(s, "c", { type: "draw" });
    expect(() => play(s, "c", { type: "lay", melds: [c13] })).toThrow("open_min");
    s = play(s, "c", { type: "lay", melds: [c13, c7] });
    expect(s.openValue["c"]).toBe(61);
  });
  it("cannot take the partner's discard", () => {
    let s = fixed({
      a: [c(2, 0), c(8, 2)],
      b: [c(6, 2), c(9, 3)],
      c: [c(1, 1), c(4, 1)],
      d: [c(3, 2)],
    });
    s = play(s, "a", { type: "discard", card: c(8, 2) });
    s = play(s, "b", { type: "draw" });
    s = play(s, "b", { type: "discard", card: c(9, 3) });
    s = play(s, "c", { type: "draw" });
    s = play(s, "c", { type: "discard", card: c(4, 1) });
    // d's partner is b; c is an opponent, so d may take c's tile.
    expect(() => play(s, "d", { type: "take" })).not.toThrow();
    s = { ...s, discardBy: [...s.discardBy.slice(0, -1), "b"] };
    expect(() => play(s, "d", { type: "take" })).toThrow("partner_discard");
  });
  it("the winner's partner pays nothing", () => {
    let s = fixed(
      { a: [c(2, 1), c(3, 1), c(4, 1), c(8, 0)], b: [c(6, 2)], c: [c(9, 1)], d: [c(5, 2)] },
      { opened: ["b", "c", "d"], openValue: { b: 81, c: 81, d: 81 } },
    );
    s = play(s, "a", { type: "lay", melds: [[c(2, 1), c(3, 1), c(4, 1)]] });
    s = play(s, "a", { type: "discard", card: c(8, 0) });
    expect(s.rounds[0]!.penalties).toEqual({ a: 0, b: 6, c: 0, d: 5 });
  });
  it("a taken discard must open the hand this turn", () => {
    let s = fixed({ a: [c(3, 0), c(4, 0)], b: [c(5, 0), c(6, 0), c(9, 1), c(10, 1)] });
    s = play(s, "a", { type: "discard", card: c(4, 0) });
    s = play(s, "b", { type: "take" });
    expect(() => play(s, "b", { type: "discard", card: c(9, 1) })).toThrow("use_taken");
    s = play(s, "b", { type: "return" });
    expect(s.discard).toEqual([c(4, 0)]);
    expect(s.discardBy).toEqual(["a"]);
    s = play(s, "b", { type: "draw" });
    expect(s.hands["b"]).toHaveLength(5);
  });
  it("after opening a discard can be taken freely", () => {
    let s = fixed(
      { a: [c(3, 0), c(4, 0)], b: [c(5, 0), c(6, 0), c(9, 1)] },
      { opened: ["b"], openValue: { b: 81 } },
    );
    s = play(s, "a", { type: "discard", card: c(4, 0) });
    s = play(s, "b", { type: "take" });
    s = play(s, "b", { type: "discard", card: c(9, 1) });
    expect(currentPlayer(s)).toBe("a");
  });
  it("swaps a joker for the exact tile; a joker in a set of four is dead", () => {
    let s = fixed(
      { a: [c(8, 1), c(7, 1), c(3, 2)], b: [c(5, 0)] },
      {
        opened: ["a"],
        melds: [
          { id: 1, owner: "b", cards: [c(6, 1), c(7, 1, 1), W1] },
          { id: 2, owner: "b", cards: [c(9, 0), c(9, 1), c(9, 2), W2] },
        ],
      },
    );
    expect(() => play(s, "a", { type: "swap", meld: 2, card: c(9, 3) })).toThrow("dead_joker");
    s = play(s, "a", { type: "swap", meld: 1, card: c(8, 1) });
    expect(s.melds[0]!.cards).toEqual([c(6, 1), c(7, 1, 1), c(8, 1)]);
    expect(s.hands["a"]).toContain(W1);
    expect(s.stolen).toEqual([W1]);
  });
  it("takes a joker back from a set of three with a missing colour (it never turns dead first)", () => {
    const set3 = [c(7, 0), c(7, 1), W2];
    // Yellow 7 could also be added (a set of four), but it takes the joker: the set stays three.
    expect(m([...set3, c(7, 2)])).toBeTruthy();
    expect(jokerSwap(set3, c(7, 2), JK)).toEqual({ joker: W2, order: [c(7, 0), c(7, 1), c(7, 2)] });
    expect(jokerSwap(set3, c(7, 0, 1), JK)).toBeNull(); // black 7 is already there
    let s = fixed(
      { a: [c(7, 2), c(3, 2), c(9, 0)], b: [c(5, 0)] },
      { opened: ["a"], melds: [{ id: 4, owner: "b", cards: set3 }] },
    );
    s = play(s, "a", { type: "swap", meld: 4, card: c(7, 2) });
    expect(s.melds[0]!.cards).toEqual([c(7, 0), c(7, 1), c(7, 2)]);
    expect(s.hands["a"]).toContain(W2);
  });
  it("a joker is taken only by the exact number it stands for in a run", () => {
    const run = m([c(6, 1), c(7, 1), W1])!.order; // the joker stands for red 8
    expect(jokerSwap(run, c(8, 1), JK)?.joker).toBe(W1);
    expect(jokerSwap(run, c(5, 1), JK)).toBeNull(); // red 5 is added instead
    expect(jokerSwap([c(6, 1), W1, c(8, 1)], c(7, 1, 1), JK)?.order).toEqual([
      c(6, 1),
      c(7, 1, 1),
      c(8, 1),
    ]);
  });
  it("only a joker next to three real tiles of a set is dead", () => {
    expect(deadJoker([c(9, 0), c(9, 1), c(9, 2), W1], JK)).toBe(true);
    expect(deadJoker([c(9, 0), c(9, 1), W1, W2], JK)).toBe(false);
    expect(deadJoker([c(6, 1), c(7, 1), c(8, 1), W1], JK)).toBe(false);
    expect(jokerSwap([c(9, 0), c(9, 1), W1, W2], c(9, 2), JK)?.order).toHaveLength(4);
  });
  it("says why two jokers did not make a group", () => {
    expect(meldProblem([c(6, 1), W1, W2], JK)).toBe("joker_three");
    expect(meldProblem([c(6, 1), c(7, 1), W1, W2], JK)).toBe("joker_place");
    expect(meldProblem([c(6, 1), W1, c(8, 1), W2, c(10, 1)], JK)).toBeNull(); // a good group
    expect(meldProblem([c(6, 1), c(7, 2), W1], JK)).toBeNull(); // not about jokers
    const s = fixed({ a: [c(6, 1), W1, W2, c(9, 0)], b: [c(5, 0)] });
    expect(() => play(s, "a", { type: "lay", melds: [[c(6, 1), W1, W2]] })).toThrow("joker_three");
  });
  it("a turn that runs out never throws away a joker the player just drew", () => {
    let s = fixed({ a: [c(3, 0), c(4, 0)], b: [c(5, 0), c(9, 1)] }, { stock: [W1, c(2, 2)] });
    s = play(s, "a", { type: "discard", card: c(4, 0) });
    s = timeoutTurn(s);
    expect(s.hands["b"]).toContain(W1);
    expect(s.discard[s.discard.length - 1]).toBe(c(9, 1));
  });
  it("an empty stock is refilled three times, then the round is dealt again", () => {
    let s = fixed({ a: [c(3, 0), c(4, 0)], b: [c(5, 0), c(6, 0)] }, { stock: [], reshuffles: 3 });
    s = play(s, "a", { type: "discard", card: c(4, 0) });
    s = play(s, "b", { type: "draw" });
    expect(roundOver(s)).toBe(true);
    expect(s.rounds[0]).toMatchObject({ cancelled: true, winner: null });
    const again = dealRound(s, rng);
    expect(again.round).toBe(1);
    expect(again.deal).toBe(2);
  });
  it("plays five rounds", () => {
    let s = fixed({ a: [c(3, 0)], b: [c(5, 0), c(6, 0)] });
    for (let k = 0; k < ROUNDS; k++) {
      expect(gameOver(s)).toBe(false);
      s = { ...s, hands: { a: [c(3, 0)], b: [c(5, 0), c(6, 0)] }, turn: 0, phase: "play" };
      s = play(s, "a", { type: "discard", card: c(3, 0) });
      if (k < ROUNDS - 1) s = dealRound(s, rng);
    }
    expect(ROUNDS).toBe(5);
    expect(gameOver(s)).toBe(true);
    expect(gameWinners(s)).toEqual(["a"]);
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
    let s = fixed({ a: [c(3, 0)], b: [c(4, 0)], c: [c(5, 0)] });
    s = removePlayer(s, "a");
    expect(activePlayers(s)).toEqual(["b", "c"]);
    expect(currentPlayer(s)).toBe("b");
    expect(s.totals["a"]).toBe(100);
    expect(viewFor(s, "c").hand).toHaveLength(1);
    expect(viewFor(s, "a").hand).toBeNull();
    expect(viewFor(s, "viewer").hand).toBeNull();
    // People watching see every player's tiles; players never see each other's.
    expect(viewFor(s, "viewer").hands?.["b"]).toEqual([c(4, 0)]);
    expect(viewFor(s, "c").hands).toBeNull();
    expect(viewFor(s, "a").hands).toBeNull();
  });
  it("a player who went out comes back with a fresh hand while the game is on", () => {
    const stock = Array.from({ length: 30 }, (_, i) => i + 52);
    let s = fixed({ a: [c(3, 0)], b: [c(4, 0)], c: [c(5, 0)] }, { stock, opened: ["a"] });
    s = { ...s, openValue: { a: 81 } };
    s = removePlayer(s, "a");
    expect(canRejoin(s, "a")).toBe(true);
    expect(viewFor(s, "a").rejoin).toBe(true);
    expect(viewFor(s, "b").rejoin).toBe(false);
    s = rejoinPlayer(s, "a");
    expect(s.out).toEqual([]);
    expect(s.hands["a"]).toHaveLength(14);
    expect(s.stock).toHaveLength(16);
    // The 100 points for leaving stay, and the fresh hand has to open again.
    expect(s.totals["a"]).toBe(100);
    expect(s.opened).not.toContain("a");
    expect(viewFor(s, "a").hand).toHaveLength(14);
    expect(activePlayers(s)).toEqual(["a", "b", "c"]);
  });
  it("coming back waits for the next round when the stock is too small", () => {
    let s = fixed({ a: [c(3, 0)], b: [c(4, 0)], c: [c(5, 0)] });
    s = removePlayer(s, "a");
    expect(canRejoin(s, "a")).toBe(false);
    expect(() => rejoinPlayer(s, "a")).toThrow("cannot_rejoin");
    expect(canRejoin(s, "b")).toBe(false);
  });
  it("nobody comes back into a game that is over", () => {
    let s = fixed(
      { a: [c(3, 0)], b: [c(4, 0)] },
      { stock: Array.from({ length: 30 }, (_, i) => i) },
    );
    s = removePlayer(s, "a");
    expect(gameOver(s)).toBe(true);
    expect(canRejoin(s, "a")).toBe(false);
  });
  it("a whole team leaving ends the game for the other team", () => {
    let s = fixed({ a: [c(3, 0)], b: [c(4, 0)], c: [c(5, 0)], d: [c(6, 0)] });
    s = removePlayer(s, "b");
    expect(gameOver(s)).toBe(false);
    s = removePlayer(s, "d");
    expect(gameOver(s)).toBe(true);
    expect(gameWinners(s)).toEqual(["a", "c"]);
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

/** Black 1–10 in a row: the run of a Konkan (worth 64). */
const run10 = Array.from({ length: 10 }, (_, i) => c(i + 1, 0));
/** Four 7s (the black one is the second copy, since the run holds the first). */
const four7 = [c(7, 0, 1), c(7, 1), c(7, 2), c(7, 3)];

describe("konkan finish (10 or more in a row, the whole hand in one turn)", () => {
  it("makes those who never opened pay 200 and the others 100 + their tiles", () => {
    let s = fixed(
      { a: [...run10, ...four7, c(2, 2)], b: [c(5, 2), c(6, 2)], c: [c(9, 1), c(3, 1)] },
      { opened: ["c"], openValue: { c: 85 } },
    );
    s = play(s, "a", { type: "lay", melds: [run10, four7] });
    expect(roundOver(s)).toBe(false);
    s = play(s, "a", { type: "discard", card: c(2, 2) });
    expect(roundOver(s)).toBe(true);
    expect(s.rounds[0]).toEqual({
      round: s.round,
      winner: "a",
      konkan: true,
      penalties: { a: 0, b: 200, c: 112 },
    });
    expect(s.totals).toMatchObject({ a: 0, b: 200, c: 112 });
    expect(viewFor(s, "b").rounds[0]?.konkan).toBe(true);
  });

  it("two against two: the partner pays nothing, at most 400 for the other team", () => {
    let s = fixed({
      a: [...run10, ...four7, c(2, 2)],
      b: [c(5, 2), c(6, 2)],
      c: [c(9, 1)],
      d: [c(11, 2), c(12, 1)],
    });
    s = play(s, "a", { type: "lay", melds: [run10, four7] });
    s = play(s, "a", { type: "discard", card: c(2, 2) });
    expect(s.rounds[0]!.penalties).toEqual({ a: 0, b: 200, c: 0, d: 200 });
  });

  it("also counts when the run and the other group go down one after the other", () => {
    // 5-6-…-13-1 black is worth 85, enough to open on its own.
    const high = [5, 6, 7, 8, 9, 10, 11, 12, 13, 1].map((r) => c(r, 0));
    const threes = [c(3, 0), c(3, 1), c(3, 2), c(3, 3)];
    let s = fixed({ a: [...high, ...threes, c(9, 2)], b: [c(4, 2)] });
    s = play(s, "a", { type: "lay", melds: [high] });
    s = play(s, "a", { type: "lay", melds: [threes] });
    s = play(s, "a", { type: "discard", card: c(9, 2) });
    expect(s.rounds[0]).toMatchObject({ konkan: true, penalties: { a: 0, b: 200 } });
  });

  it("allows one tile on another group (a lock), never more", () => {
    const yellow = [c(11, 2), c(12, 2), c(13, 2)];
    const sevens = [c(7, 0, 1), c(7, 1), c(7, 2)];
    let s = fixed(
      { a: [...run10, ...sevens, c(10, 2), c(2, 1)], b: [c(4, 2)], c: [c(9, 3)] },
      { opened: ["c"], openValue: { c: 81 }, melds: [{ id: 1, owner: "c", cards: yellow }] },
    );
    s = play(s, "a", { type: "lay", melds: [run10, sevens] });
    s = play(s, "a", { type: "add", meld: 1, cards: [c(10, 2)] });
    s = play(s, "a", { type: "discard", card: c(2, 1) });
    expect(s.rounds[0]).toMatchObject({ konkan: true, penalties: { a: 0, b: 200, c: 109 } });

    // The run alone, the rest added to other groups: an ordinary finish.
    const high = [5, 6, 7, 8, 9, 10, 11, 12, 13, 1].map((r) => c(r, 0));
    s = fixed(
      { a: [...high, c(10, 2), c(5, 1), c(8, 0, 1), c(2, 3)], b: [c(4, 2)] },
      {
        melds: [
          { id: 1, owner: "b", cards: yellow },
          { id: 2, owner: "b", cards: [c(2, 1), c(3, 1), c(4, 1)] },
          { id: 3, owner: "b", cards: [c(8, 1), c(8, 2), c(8, 3)] },
        ],
      },
    );
    s = play(s, "a", { type: "lay", melds: [high] });
    s = play(s, "a", { type: "add", meld: 1, cards: [c(10, 2)] });
    s = play(s, "a", { type: "add", meld: 2, cards: [c(5, 1)] });
    s = play(s, "a", { type: "add", meld: 3, cards: [c(8, 0, 1)] });
    s = play(s, "a", { type: "discard", card: c(2, 3) });
    expect(s.rounds[0]).toMatchObject({ winner: "a", penalties: { a: 0, b: 100 } });
    expect(s.rounds[0]!.konkan).toBeUndefined();
  });

  it("is an ordinary finish with only 9 in a row, or a hand opened in an earlier turn", () => {
    const nine = run10.slice(0, 9);
    let s = fixed({ a: [...nine, ...four7, c(2, 2)], b: [c(4, 2)] });
    s = play(s, "a", { type: "lay", melds: [nine, four7] });
    s = play(s, "a", { type: "discard", card: c(2, 2) });
    expect(s.rounds[0]).toMatchObject({ winner: "a", penalties: { a: 0, b: 100 } });
    expect(s.rounds[0]!.konkan).toBeUndefined();

    s = fixed(
      { a: [...run10, ...four7, c(2, 2)], b: [c(4, 2)] },
      { opened: ["a"], openValue: { a: 90 } },
    );
    s = play(s, "a", { type: "lay", melds: [run10, four7] });
    s = play(s, "a", { type: "discard", card: c(2, 2) });
    expect(s.rounds[0]).toMatchObject({ winner: "a", penalties: { a: 0, b: 100 } });
    expect(s.rounds[0]!.konkan).toBeUndefined();
  });

  it("is not carried into the next turn", () => {
    const high = [5, 6, 7, 8, 9, 10, 11, 12, 13, 1].map((r) => c(r, 0));
    const threes = [c(3, 0), c(3, 1), c(3, 2), c(3, 3)];
    let s = fixed({ a: [...high, ...threes, c(6, 2)], b: [c(4, 2), c(11, 1)] });
    s = play(s, "a", { type: "lay", melds: [high] });
    expect(s.fresh).toEqual({ player: "a", from: s.melds[0]!.id });
    s = play(s, "a", { type: "discard", card: c(6, 2) });
    expect(s.fresh).toBeNull();
    s = play(s, "b", { type: "draw" });
    s = play(s, "b", { type: "discard", card: c(11, 1) });
    s = play(s, "a", { type: "draw" });
    const drawn = s.drew!;
    s = play(s, "a", { type: "lay", melds: [threes] });
    s = play(s, "a", { type: "discard", card: drawn });
    expect(s.rounds[0]).toMatchObject({ winner: "a" });
    expect(s.rounds[0]!.konkan).toBeUndefined();
  });

  it("Find groups keeps the run whole and says it is a Konkan", () => {
    const hand = [c(2, 2), ...four7, ...run10];
    const found = suggestMelds(hand, JK);
    expect(found.konkan).toBe(true);
    expect(found.melds.map((m) => m.length).sort((x, y) => x - y)).toEqual([4, 10]);
    expect(suggestMelds([...run10.slice(0, 9), ...four7, c(2, 2)], JK).konkan).toBe(false);
  });
});
