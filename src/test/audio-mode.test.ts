// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.resetModules();
  delete (window as unknown as { KurdTikNative?: unknown }).KurdTikNative;
  delete (navigator as unknown as { audioSession?: unknown }).audioSession;
});

describe("audio mode while the microphone is live", () => {
  it("switches the Android app to call audio once and back when every stage gave the mic up", async () => {
    const audio = vi.fn();
    (window as unknown as { KurdTikNative: unknown }).KurdTikNative = { audio };
    const { setMicLive, micLive } = await import("@/lib/audio-mode");
    setMicLive("a", true);
    setMicLive("b", true);
    setMicLive("a", true);
    expect(audio.mock.calls).toEqual([["call"]]);
    expect(micLive()).toBe(true);
    setMicLive("a", false);
    expect(audio.mock.calls).toEqual([["call"]]);
    setMicLive("b", false);
    expect(audio.mock.calls).toEqual([["call"], ["media"]]);
    expect(micLive()).toBe(false);
  });

  it("keeps an iPhone in play-and-record while the mic is live, and gift taps do not undo it", async () => {
    const session = { type: "auto" };
    (navigator as unknown as { audioSession: unknown }).audioSession = session;
    const { setMicLive } = await import("@/lib/audio-mode");
    await import("@/lib/gift-sound");
    setMicLive("room", true);
    expect(session.type).toBe("play-and-record");
    window.dispatchEvent(new Event("pointerdown"));
    expect(session.type).toBe("play-and-record");
    setMicLive("room", false);
    expect(session.type).toBe("playback");
    window.dispatchEvent(new Event("pointerdown"));
    expect(session.type).toBe("playback");
  });

  it("works with older apps that have no audio method", async () => {
    (window as unknown as { KurdTikNative: unknown }).KurdTikNative = { share: () => {} };
    const { setMicLive } = await import("@/lib/audio-mode");
    expect(() => setMicLive("x", true)).not.toThrow();
    setMicLive("x", false);
  });

  it("switches an iPhone to play-and-record before asking for the mic, and holds it until the track is up", async () => {
    vi.useFakeTimers();
    const session = { type: "playback" };
    (navigator as unknown as { audioSession: unknown }).audioSession = session;
    const { armMic, setMicLive, micLive } = await import("@/lib/audio-mode");
    const release = armMic("room");
    expect(session.type).toBe("play-and-record");
    // Counted as live, so a tap while the permission prompt is open keeps the session (gift-sound).
    expect(micLive()).toBe(true);
    release();
    setMicLive("room", true);
    vi.advanceTimersByTime(3000);
    expect(session.type).toBe("play-and-record");
    // A mic that never started gives the session back.
    setMicLive("room", false);
    const again = armMic("room");
    again();
    vi.advanceTimersByTime(3000);
    expect(session.type).toBe("playback");
    vi.useRealTimers();
  });
});
