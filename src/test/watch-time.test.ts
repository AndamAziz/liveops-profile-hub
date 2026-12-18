import { describe, expect, it } from "vitest";
import { newWatch, watchPause, watchStep, type WatchState } from "@/lib/watch-time";

const play = (s: WatchState, from: number, to: number, d: number, step = 0.25) => {
  let w = s;
  for (let t = from; t <= to + 1e-9; t += step) w = watchStep(w, Math.round(t * 1000) / 1000, d);
  return w;
};

describe("watch time", () => {
  it("adds normal playback", () => {
    const w = play(newWatch(), 0, 5, 20);
    expect(Math.round(w.ms)).toBe(5000);
    expect(w.completed).toBe(false);
  });

  it("counts a loop and marks the view completed", () => {
    let w = play(newWatch(), 0, 9.9, 10);
    w = watchStep(w, 0.15, 10);
    expect(w.completed).toBe(true);
    expect(Math.round(w.ms)).toBe(10150);
    w = play(w, 0.4, 3, 10);
    expect(Math.round(w.ms)).toBe(12900);
  });

  it("does not count a seek to the end as watched or completed", () => {
    let w = play(newWatch(), 0, 1, 30);
    w = watchStep(w, 29.9, 30);
    expect(Math.round(w.ms)).toBe(1000);
    expect(w.completed).toBe(false);
    w = watchStep(w, 0.1, 30);
    expect(w.completed).toBe(false);
  });

  it("counts reaching the end after watching most of it", () => {
    const w = play(newWatch(), 0, 19.75, 20);
    expect(w.completed).toBe(true);
  });

  it("starts fresh after a pause without losing time", () => {
    let w = play(newWatch(), 0, 4, 20);
    w = watchPause(w);
    w = watchStep(w, 12, 20);
    expect(Math.round(w.ms)).toBe(4000);
    w = play(w, 12.25, 13, 20);
    expect(Math.round(w.ms)).toBe(5000);
  });

  it("ignores unknown positions", () => {
    const w = watchStep(newWatch(), Number.NaN, 10);
    expect(w).toEqual(newWatch());
  });
});
