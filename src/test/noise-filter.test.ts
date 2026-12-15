import { describe, expect, it, vi } from "vitest";

vi.mock("@sapphi-red/web-noise-suppressor", () => ({
  loadRnnoise: vi.fn(),
  RnnoiseWorkletNode: class {},
}));
vi.mock("@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url", () => ({ default: "/w.js" }));
vi.mock("@sapphi-red/web-noise-suppressor/rnnoise.wasm?url", () => ({ default: "/r.wasm" }));
vi.mock("@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url", () => ({ default: "/s.wasm" }));

describe("LIVE noise filter", () => {
  it("runs on computers, leaves iPhone and Android to their own voice processing", async () => {
    (globalThis as { AudioWorkletNode?: unknown }).AudioWorkletNode ??= class {};
    const { noiseFilterSupported } = await import("@/lib/noise-filter");
    expect(noiseFilterSupported("Mozilla/5.0 (Linux; Android 14) KurdTikAndroid/1.0.11")).toBe(
      false,
    );
    expect(noiseFilterSupported("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131")).toBe(true);
    expect(noiseFilterSupported("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)")).toBe(
      false,
    );
  });
  it("never blocks the mic: a track without a processor API is left alone", async () => {
    const { applyNoiseFilter } = await import("@/lib/noise-filter");
    await expect(applyNoiseFilter(undefined)).resolves.toBeUndefined();
  });
});
