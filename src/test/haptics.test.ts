import { afterEach, describe, expect, it, vi } from "vitest";
import { haptic, HAPTIC_PATTERN } from "@/lib/haptics";

type W = Window & { KurdTikNative?: { haptic?: (k: string) => void } };

function pointer(coarse: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (q: string) => ({ matches: q.includes("coarse") ? coarse : !coarse, media: q }),
  });
}
function vibrate() {
  const fn = vi.fn(() => true);
  Object.defineProperty(navigator, "vibrate", { configurable: true, value: fn });
  return fn;
}

describe("A light touch for likes, gifts and wins", () => {
  afterEach(() => {
    delete (window as W).KurdTikNative;
  });

  it("uses the Android app's own haptic feedback when it has one", () => {
    const native = vi.fn();
    (window as W).KurdTikNative = { haptic: native };
    const v = vibrate();
    pointer(true);
    haptic("send", 10_000);
    haptic("success", 10_001);
    expect(native.mock.calls).toEqual([["send"], ["success"]]);
    expect(v).not.toHaveBeenCalled();
  });

  it("vibrates briefly in phone browsers and never on a computer", () => {
    const v = vibrate();
    pointer(true);
    haptic("send", 20_000);
    expect(v).toHaveBeenCalledWith(HAPTIC_PATTERN.send);
    v.mockClear();
    pointer(false);
    haptic("send", 30_000);
    expect(v).not.toHaveBeenCalled();
  });

  it("turns a burst of like taps into one steady tick", () => {
    const v = vibrate();
    pointer(true);
    haptic("tap", 40_000);
    haptic("tap", 40_030);
    haptic("tap", 40_060);
    expect(v).toHaveBeenCalledTimes(1);
    haptic("tap", 40_080);
    expect(v).toHaveBeenCalledTimes(2);
    expect(v).toHaveBeenLastCalledWith(HAPTIC_PATTERN.tap);
  });

  it("never throws, even when the phone refuses", () => {
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value: () => {
        throw new Error("blocked");
      },
    });
    pointer(true);
    expect(() => haptic("success", 50_000)).not.toThrow();
  });
});
