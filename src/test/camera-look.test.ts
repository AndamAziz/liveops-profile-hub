import { beforeEach, describe, expect, it, vi } from "vitest";
import { maskPose } from "@/lib/camera-masks";

async function fresh() {
  vi.resetModules();
  return import("@/lib/beauty");
}

describe("camera look (beauty + masks)", () => {
  beforeEach(() => localStorage.clear());

  it("defaults to the natural look with no mask", async () => {
    const { getCameraLook } = await fresh();
    expect(getCameraLook()).toEqual({ beauty: "natural", mask: "none", filter: "none" });
  });

  it("reads the old on switch as natural and keeps off as off", async () => {
    localStorage.setItem("kt-beauty", "1");
    expect((await fresh()).getCameraLook().beauty).toBe("natural");
    localStorage.setItem("kt-beauty", "off");
    expect((await fresh()).getCameraLook().beauty).toBe("off");
  });

  it("remembers glow and a mask, and ignores an unknown mask", async () => {
    const m = await fresh();
    m.setCameraLook({ beauty: "glow", mask: "panda" });
    expect((await fresh()).getCameraLook()).toEqual({ beauty: "glow", mask: "panda", filter: "none" });
    localStorage.setItem("kt-mask", "nope");
    expect((await fresh()).getCameraLook().mask).toBe("none");
  });
});

describe("maskPose", () => {
  it("covers the whole face and follows tilt, blink and mouth", () => {
    const p = maskPose({
      cx: 100,
      cy: 120,
      w: 80,
      h: 100,
      roll: 0.2,
      blink: 0.5,
      jaw: 0.3,
    } as unknown as Parameters<typeof maskPose>[0]);
    expect(p.x).toBe(100);
    expect(p.r).toBeGreaterThan(100 / 2);
    expect(p.roll).toBe(0.2);
    expect(p.blink).toBe(0.5);
    expect(p.jaw).toBe(0.3);
  });
});
