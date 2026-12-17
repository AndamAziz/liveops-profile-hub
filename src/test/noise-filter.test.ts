import { describe, expect, it, vi } from "vitest";

vi.mock("@sapphi-red/web-noise-suppressor", () => ({
  loadRnnoise: vi.fn(),
  RnnoiseWorkletNode: class {},
}));
vi.mock("@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url", () => ({ default: "/w.js" }));
vi.mock("@sapphi-red/web-noise-suppressor/rnnoise.wasm?url", () => ({ default: "/r.wasm" }));
vi.mock("@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url", () => ({ default: "/s.wasm" }));

describe("LIVE noise filter", () => {
  it("runs on computers and Android, never on iPhone (its echo cancellation)", async () => {
    (globalThis as { AudioWorkletNode?: unknown }).AudioWorkletNode ??= class {};
    const { noiseFilterSupported } = await import("@/lib/noise-filter");
    expect(noiseFilterSupported("Mozilla/5.0 (Linux; Android 14) KurdTikAndroid/1.0.11")).toBe(
      true,
    );
    expect(noiseFilterSupported("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131")).toBe(true);
    expect(noiseFilterSupported("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)")).toBe(
      false,
    );
  });
  it("hands a stopped filter back to the plain mic within 1.5s", async () => {
    const { FilterWatch } = await import("@/lib/noise-filter");
    const w = new FilterWatch();
    expect(w.step(0, 0, true, 0.1, 0.05)).toBeNull();
    expect(w.step(500, 0.5, false, 0, 0)).toBeNull();
    expect(w.step(1500, 0.5, false, 0, 0)).toBeNull();
    expect(w.step(2000, 0.5, false, 0, 0)).toBe("context-stopped");
  });
  it("notices a stalled audio clock (a starved worklet on a busy phone)", async () => {
    const { FilterWatch } = await import("@/lib/noise-filter");
    const w = new FilterWatch();
    expect(w.step(0, 10, true, 0.1, 0.05)).toBeNull();
    expect(w.step(1500, 11.4, true, 0.1, 0.05)).toBeNull();
    expect(w.step(3000, 11.8, true, 0.1, 0.05)).toBe("stalled");
  });
  it("notices a clock that keeps running slow (crackle), not a healthy one in bursts", async () => {
    const { FilterWatch } = await import("@/lib/noise-filter");
    // 92% of real time: a twelfth of the voice is dropped.
    const slow = new FilterWatch();
    let reason: string | null = null;
    for (let t = 0; t <= 5000 && !reason; t += 500)
      reason = slow.step(t, t * 0.00092, true, 0.1, 0.05);
    expect(reason).toBe("slow");
    // A healthy "playback" context whose clock moves in 170ms bursts never trips it.
    const bursty = new FilterWatch();
    for (let t = 0; t <= 20000; t += 500) {
      const clock = Math.floor(t / 170) * 0.17;
      expect(bursty.step(t, clock, true, 0.1, 0.05)).toBeNull();
    }
    // 97% (a clock that drifts a little) is left alone too.
    const drift = new FilterWatch();
    for (let t = 0; t <= 20000; t += 500)
      expect(drift.step(t, t * 0.00097, true, 0.1, 0.05)).toBeNull();
  });
  it("waits for a new context's clock to start, but not forever", async () => {
    const { FilterWatch } = await import("@/lib/noise-filter");
    // The clock starts 900ms after "running" (the phone opening its sound output): no alarm.
    const late = new FilterWatch();
    for (let t = 0; t <= 12000; t += 500) {
      const clock = Math.max(0, (t - 900) / 1000);
      expect(late.step(t, clock, true, 0.1, 0.05)).toBeNull();
    }
    // A clock that never moves sends nothing: plain mic after 3s.
    const dead = new FilterWatch();
    expect(dead.step(0, 0, true, 0, 0)).toBeNull();
    expect(dead.step(2500, 0, true, 0, 0)).toBeNull();
    expect(dead.step(3000, 0, true, 0, 0)).toBe("stalled");
  });
  it("notices digital silence while the mic carries sound, but not a quiet room", async () => {
    const { FilterWatch } = await import("@/lib/noise-filter");
    const w = new FilterWatch();
    let t = 0;
    for (; t <= 3000; t += 500) expect(w.step(t, t / 1000, true, 0.005, 0)).toBeNull();
    for (; t < 5500; t += 500) expect(w.step(t, t / 1000, true, 0.2, 0)).toBeNull();
    expect(w.step(5500, 5.5, true, 0.2, 0)).toBe("silent-output");
    const ok = new FilterWatch();
    for (let s = 0; s <= 6000; s += 500) expect(ok.step(s, s / 1000, true, 0.2, 0.0004)).toBeNull();
  });
  it("never blocks the mic: a track without a processor API is left alone", async () => {
    const { applyNoiseFilter } = await import("@/lib/noise-filter");
    await expect(applyNoiseFilter(undefined)).resolves.toBeUndefined();
  });
});
