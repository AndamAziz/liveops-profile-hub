import { describe, expect, it } from "vitest";
import { facingOfLabel, isSideLens, pickCamera, tuneCamera } from "@/lib/camera-facing";

const cam = (deviceId: string, label: string) => ({ deviceId, label, kind: "videoinput" as const });

describe("camera facing", () => {
  it("reads front and back from camera labels", () => {
    expect(facingOfLabel("Back Camera")).toBe("environment");
    expect(facingOfLabel("camera2 0, facing back")).toBe("environment");
    expect(facingOfLabel("Front Camera")).toBe("user");
    expect(facingOfLabel("camera2 1, facing front")).toBe("user");
    expect(facingOfLabel("HD Webcam")).toBeNull();
  });

  it("picks the back camera by label, the main lens first", () => {
    const list = [
      cam("f", "Front Camera"),
      cam("b1", "Back Camera"),
      cam("b2", "Back Ultra Wide Camera"),
    ];
    expect(pickCamera(list, "environment", "f")).toBe("b1");
    expect(pickCamera(list, "user", "b1")).toBe("f");
  });

  it("never picks a telephoto, ultra-wide or virtual lens before the main one", () => {
    const iphone = [
      cam("f", "Front Camera"),
      cam("t", "Back Telephoto Camera"),
      cam("u", "Back Ultra Wide Camera"),
      cam("tri", "Back Triple Camera"),
      cam("m", "Back Camera"),
    ];
    expect(pickCamera(iphone, "environment", "f")).toBe("m");
    const android = [
      cam("x2", "camera2 2, facing back"),
      cam("x1", "camera2 1, facing front"),
      cam("x0", "camera2 0, facing back"),
    ];
    expect(pickCamera(android, "environment", "x1")).toBe("x0");
  });

  it("falls back to the other camera when labels say nothing", () => {
    expect(pickCamera([cam("a", ""), cam("b", "")], "environment", "a")).toBe("b");
  });

  it("gives nothing with a single camera", () => {
    expect(pickCamera([cam("a", "HD Webcam")], "environment", "a")).toBeUndefined();
    expect(
      pickCamera([cam("a", "x"), { deviceId: "m", label: "Mic", kind: "audioinput" }], "user"),
    ).toBeUndefined();
  });
});

describe("flipLocalCamera", () => {
  it("switches by deviceId when the phone ignores the facingMode hint", async () => {
    const { flipLocalCamera, getFacing } = await import("@/lib/camera-facing");
    let settings: MediaTrackSettings = { deviceId: "f", facingMode: "user" };
    const calls: unknown[] = [];
    const track = {
      getSourceTrackSettings: () => settings,
      restartTrack: async (o: { facingMode?: string; deviceId?: string }) => {
        calls.push(o);
        // The hint is ignored: only an explicit deviceId moves to the back camera.
        if (o.deviceId === "b") settings = { deviceId: "b", facingMode: "environment" };
      },
    };
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        enumerateDevices: async () => [cam("f", "Front Camera"), cam("b", "Back Camera")],
      },
    });
    const got = await flipLocalCamera(track as never);
    // Every restart keeps the full LIVE size (a restart without it opened 640x480: zoomed, soft).
    const resolution = { width: 1280, height: 720, frameRate: 30 };
    expect(calls).toEqual([
      { facingMode: "environment", resolution },
      { deviceId: "b", resolution },
    ]);
    expect(got).toBe("environment");
    expect(getFacing()).toBe("environment");
  });

  it("asks for the back camera even when the published track is the filter's canvas", async () => {
    const { flipLocalCamera } = await import("@/lib/camera-facing");
    let settings: MediaTrackSettings = { deviceId: "b", facingMode: "environment" };
    const track = {
      // The processed (canvas) track would report no facingMode; the source still does.
      mediaStreamTrack: { getSettings: () => ({}) },
      getSourceTrackSettings: () => settings,
      restartTrack: async (o: { facingMode?: string }) => {
        if (o.facingMode === "user") settings = { deviceId: "f", facingMode: "user" };
      },
    };
    expect(await flipLocalCamera(track as never)).toBe("user");
  });
});

describe("tuneCamera", () => {
  it("turns on continuous focus and exposure and undoes a leftover zoom", async () => {
    const applied: unknown[] = [];
    const track = {
      readyState: "live",
      getCapabilities: () => ({
        focusMode: ["manual", "continuous"],
        exposureMode: ["continuous"],
        zoom: { min: 1, max: 8 },
      }),
      getSettings: () => ({ zoom: 2 }),
      applyConstraints: async (c: unknown) => void applied.push(c),
    };
    await tuneCamera(track as never);
    expect(applied).toEqual([
      { advanced: [{ focusMode: "continuous" }] },
      { advanced: [{ exposureMode: "continuous" }] },
      { advanced: [{ zoom: 1 }] },
    ]);
  });

  it("leaves a camera without those settings alone, and survives a refusal", async () => {
    const plain = { readyState: "live", getCapabilities: () => ({}), getSettings: () => ({}) };
    await expect(tuneCamera(plain as never)).resolves.toBeUndefined();
    const refuses = {
      readyState: "live",
      getCapabilities: () => ({ focusMode: ["continuous"] }),
      getSettings: () => ({}),
      applyConstraints: async () => {
        throw new Error("OverconstrainedError");
      },
    };
    await expect(tuneCamera(refuses as never)).resolves.toBeUndefined();
  });

  it("knows the side lenses", () => {
    expect(isSideLens("Back Telephoto Camera")).toBe(true);
    expect(isSideLens("Back Ultra Wide Camera")).toBe(true);
    expect(isSideLens("Back Camera")).toBe(false);
    expect(isSideLens("camera2 0, facing back")).toBe(false);
  });
});
