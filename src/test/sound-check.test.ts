import { describe, expect, it } from "vitest";
import { createSoundWatch, deviceKind, micGuardAction } from "@/lib/sound-check";

describe("LIVE sound watch", () => {
  it("leaves mics whose sound keeps arriving alone", () => {
    const watch = createSoundWatch(3);
    for (let i = 0; i < 10; i++)
      expect(
        watch([
          { key: "a", bytes: i * 100 },
          { key: "b", bytes: i * 50 },
        ]),
      ).toEqual([]);
  });

  it("resubscribes a mic that stays silent, and never reconnects for one person alone", () => {
    const watch = createSoundWatch(3);
    const actions = [];
    for (let i = 0; i < 12; i++)
      actions.push(
        ...watch([
          { key: "a", bytes: i * 100 },
          { key: "b", bytes: 5 },
        ]),
      );
    expect(actions.filter((a) => a.kind === "resubscribe")).toEqual([
      { kind: "resubscribe", key: "b" },
    ]);
    expect(actions.some((a) => a.kind === "reconnect")).toBe(false);
  });

  it("reconnects when every mic stays silent even after resubscribing", () => {
    const watch = createSoundWatch(3);
    const actions = [];
    for (let i = 0; i < 8; i++)
      actions.push(
        ...watch([
          { key: "a", bytes: 10 },
          { key: "b", bytes: 20 },
        ]),
      );
    expect(actions.filter((a) => a.kind === "resubscribe")).toHaveLength(2);
    expect(actions.filter((a) => a.kind === "reconnect")).toHaveLength(1);
  });

  it("never reconnects for a single silent mic (it could be that person's own problem)", () => {
    const watch = createSoundWatch(3);
    const actions = [];
    for (let i = 0; i < 20; i++) actions.push(...watch([{ key: "a", bytes: 10 }]));
    expect(actions).toEqual([{ kind: "resubscribe", key: "a" }]);
  });

  it("remembers a repaired mic while it is briefly missing (being resubscribed)", () => {
    const watch = createSoundWatch(2);
    const actions = [];
    const both = [
      { key: "a", bytes: 10 },
      { key: "b", bytes: 20 },
    ];
    for (let i = 0; i < 3; i++) actions.push(...watch(both));
    actions.push(...watch([{ key: "b", bytes: 20 }])); // "a" resubscribing
    for (let i = 0; i < 3; i++) actions.push(...watch(both));
    expect(actions.filter((a) => a.kind === "resubscribe")).toHaveLength(2);
    expect(actions.filter((a) => a.kind === "reconnect")).toHaveLength(1);
  });

  it("forgets a stall once the sound comes back", () => {
    const watch = createSoundWatch(2, 0);
    watch([{ key: "a", bytes: 1 }]);
    watch([{ key: "a", bytes: 1 }]);
    expect(watch([{ key: "a", bytes: 1 }])).toEqual([{ kind: "resubscribe", key: "a" }]);
    expect(watch([{ key: "a", bytes: 9 }])).toEqual([]);
    watch([{ key: "a", bytes: 9 }]);
    expect(watch([{ key: "a", bytes: 9 }])).toEqual([{ kind: "resubscribe", key: "a" }]);
  });

  it("resubscribes one mic at most once per cooldown, and a new receiver's lower count is no stall", () => {
    const watch = createSoundWatch(2, 10);
    const actions = [];
    for (let i = 0; i < 3; i++) actions.push(...watch([{ key: "a", bytes: 50 }]));
    expect(actions).toEqual([{ kind: "resubscribe", key: "a" }]);
    // the renewed subscription counts from zero again
    expect(watch([{ key: "a", bytes: 3 }])).toEqual([]);
    expect(watch([{ key: "a", bytes: 9 }])).toEqual([]);
    // silent again soon after: no second cut within the cooldown
    const later = [];
    for (let i = 0; i < 4; i++) later.push(...watch([{ key: "a", bytes: 9 }]));
    expect(later).toEqual([]);
    for (let i = 0; i < 6; i++) later.push(...watch([{ key: "a", bytes: 9 }]));
    expect(later).toEqual([{ kind: "resubscribe", key: "a" }]);
  });

  it("gives an iPhone mic longer to come back by itself before restarting it", () => {
    const s = {
      wanted: true,
      hostMuted: false,
      hasTrack: true,
      muted: false,
      ended: false,
      paused: true,
      osMutedMs: 8000,
    };
    expect(micGuardAction(s)).toBe("restart");
    expect(micGuardAction(s, true)).toBe("none");
    expect(micGuardAction({ ...s, osMutedMs: 21000 }, true)).toBe("restart");
    expect(micGuardAction({ ...s, ended: true, osMutedMs: 0 }, true)).toBe("restart");
  });

  it("names the device", () => {
    expect(deviceKind("Mozilla/5.0 (Linux; Android 17; wv) KurdTikAndroid/1.0.8")).toBe(
      "android-app 1.0.8",
    );
    expect(deviceKind("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)")).toBe("ios");
    expect(deviceKind("Mozilla/5.0 (Windows NT 10.0)")).toBe("computer");
  });
});

describe("sound notices", () => {
  it("finds Android app versions older than the sound fixes", async () => {
    const { androidAppBelow } = await import("@/lib/sound-check");
    expect(androidAppBelow("x KurdTikAndroid/1.0.6", "1.0.9")).toBe(true);
    expect(androidAppBelow("x KurdTikAndroid/1.0.9", "1.0.9")).toBe(false);
    expect(androidAppBelow("x KurdTikAndroid/1.0.10", "1.0.9")).toBe(false);
    expect(androidAppBelow("x KurdTikAndroid/1.1", "1.0.9")).toBe(false);
    expect(androidAppBelow("Mozilla/5.0 (Android 14) Chrome", "1.0.9")).toBe(false);
  });

  it("reads a media volume of 0 from the app's audio state", async () => {
    const { mediaVolumeOff } = await import("@/lib/sound-check");
    expect(mediaVolumeOff({ music: "0/15" })).toBe(true);
    expect(mediaVolumeOff({ music: "10/15" })).toBe(false);
    expect(mediaVolumeOff(null)).toBe(false);
  });
});

describe("mic guard", () => {
  const ok = {
    wanted: true,
    hostMuted: false,
    hasTrack: true,
    muted: false,
    ended: false,
    paused: false,
    osMutedMs: 0,
  };
  it("leaves a healthy, a switched-off or a host-muted mic alone", () => {
    expect(micGuardAction(ok)).toBe("none");
    expect(micGuardAction({ ...ok, wanted: false, muted: true })).toBe("none");
    expect(micGuardAction({ ...ok, hostMuted: true, hasTrack: false })).toBe("none");
  });
  it("brings back a mic the phone stopped or muted by itself", () => {
    expect(micGuardAction({ ...ok, hasTrack: false })).toBe("enable");
    expect(micGuardAction({ ...ok, muted: true })).toBe("enable");
    expect(micGuardAction({ ...ok, ended: true })).toBe("restart");
    expect(micGuardAction({ ...ok, osMutedMs: 3000 })).toBe("none");
    expect(micGuardAction({ ...ok, osMutedMs: 7000 })).toBe("restart");
    expect(micGuardAction({ ...ok, paused: true })).toBe("resume");
    expect(micGuardAction({ ...ok, paused: true, osMutedMs: 2000 })).toBe("none");
  });
});
