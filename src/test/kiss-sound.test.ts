import { describe, expect, it } from "vitest";
import { kissSamples } from "@/lib/kiss-sound";

const rate = 48000;
const loudestAt = (s: Float32Array, from = 0, to = s.length) => {
  let at = from;
  for (let i = from; i < to; i++) if (Math.abs(s[i]!) > Math.abs(s[at]!)) at = i;
  return at / rate;
};

describe("kiss sound", () => {
  it("is a short mwah: soft hum, then the smack as its loudest moment, then a fading tail", () => {
    const s = kissSamples(rate, "soft");
    expect(s.length).toBe(0.6 * rate);
    const peak = Math.max(...Array.from(s, Math.abs));
    expect(peak).toBeCloseTo(0.9, 5);
    // The lips part 80 ms in: the smack is the peak.
    expect(loudestAt(s)).toBeGreaterThan(0.079);
    expect(loudestAt(s)).toBeLessThan(0.09);
    // The hum before is quiet and the end is silent (no click).
    const hum = Math.max(...Array.from(s.subarray(0, Math.round(0.075 * rate)), Math.abs));
    expect(hum).toBeGreaterThan(0.02);
    expect(hum).toBeLessThan(0.45);
    expect(Math.abs(s[s.length - 1]!)).toBeLessThan(1e-3);
  });

  it("sounds the same on every device and at any sample rate", () => {
    expect(kissSamples(rate, "smack")).toBe(kissSamples(rate, "smack"));
    const a = kissSamples(44100, "soft");
    expect(a.length).toBe(Math.round(0.6 * 44100));
    expect(a.every((v) => Number.isFinite(v) && Math.abs(v) <= 0.9 + 1e-9)).toBe(true);
    const low = kissSamples(24000, "double");
    expect(low.every((v) => Number.isFinite(v))).toBe(true);
  });

  it("the double kiss has a quick kiss and then a fuller one", () => {
    const s = kissSamples(rate, "double");
    const first = loudestAt(s, 0, Math.round(0.25 * rate));
    const second = loudestAt(s, Math.round(0.3 * rate));
    expect(first).toBeGreaterThan(0.07);
    expect(first).toBeLessThan(0.1);
    expect(second).toBeGreaterThan(0.37);
    expect(second).toBeLessThan(0.4);
    expect(Math.abs(s[Math.round(second * rate)]!)).toBeGreaterThan(
      Math.abs(s[Math.round(first * rate)]!),
    );
  });
});
