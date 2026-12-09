import { describe, expect, it } from "vitest";
import { DICE_ROLL_MS, diceFace, diceWinners, mergeDiceRound } from "@/lib/dice-game";

const ends = (ms: number) => new Date(ms).toISOString();
const ev = (userId: string, d1: number, d2: number, endsAt: number, rolls: unknown[] = []) => ({
  roundId: "r1",
  endsAt: ends(endsAt),
  userId,
  name: userId,
  d1,
  d2,
  players: 2,
  rolls,
});

describe("dice game", () => {
  it("starts a round, tumbles only the new roller and keeps the earliest end", () => {
    const now = 1_000_000;
    const a = mergeDiceRound(null, ev("a", 3, 4, now + 20000), now, 0)!;
    expect(a.rolls).toHaveLength(1);
    expect(a.rolls[0]!.at).toBe(now);
    const b = mergeDiceRound(
      a,
      ev("b", 6, 5, now + 4500, [
        { userId: "a", d1: 3, d2: 4 },
        { userId: "b", d1: 6, d2: 5 },
      ]),
      now + 1000,
      0,
    )!;
    expect(b.rolls.map((r) => [r.userId, r.total, r.at])).toEqual([
      ["a", 7, now],
      ["b", 11, now + 1000],
    ]);
    expect(b.endsAt).toBe(now + 4500);
    // The same event again (signal, then pull) changes nothing.
    expect(mergeDiceRound(b, ev("b", 6, 5, now + 4500), now + 1200, 0)!.rolls).toHaveLength(2);
    expect(diceWinners(b)).toMatchObject({ top: 11, winners: [{ userId: "b" }] });
  });
  it("shows rolls it missed as landed, ignores old rounds and bad dice", () => {
    const now = 2_000_000;
    const r = mergeDiceRound(
      null,
      ev("b", 2, 2, now + 3000, [{ userId: "a", d1: 1, d2: 3 }]),
      now,
      0,
    )!;
    expect(r.rolls.find((x) => x.userId === "a")!.at).toBe(now - DICE_ROLL_MS);
    expect(
      diceWinners(r)!
        .winners.map((w) => w.userId)
        .sort(),
    ).toEqual(["a", "b"]);
    expect(mergeDiceRound(null, ev("a", 1, 1, now - 60000), now, 0)).toBeNull();
    expect(mergeDiceRound(null, ev("a", 7, 1, now + 1000), now, 0)).toBeNull();
    // The server clock is 5s ahead: the end moves 5s earlier on this device.
    expect(mergeDiceRound(null, ev("a", 1, 1, now + 20000), now, 5000)!.endsAt).toBe(now + 15000);
  });
  it("needs two rollers for a winner and turns the right face forward", () => {
    const one = mergeDiceRound(null, ev("a", 6, 6, 3_000_000), 2_999_000, 0)!;
    expect(diceWinners(one)).toBeNull();
    expect(diceFace(6)).toEqual({ x: 0, y: 180 });
    expect(diceFace(3)).toEqual({ x: -90, y: 0 });
  });
});
