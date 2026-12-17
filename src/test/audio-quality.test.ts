import { describe, expect, it } from "vitest";
import {
  audioIn,
  audioQuality,
  listenBufferMs,
  setListenBuffer,
  uplinkQuality,
} from "@/lib/audio-quality";

describe("LIVE listening buffer", () => {
  it("keeps more sound for viewers than for people talking on the mic", () => {
    expect(listenBufferMs(false)).toBe(200);
    expect(listenBufferMs(true)).toBe(100);
  });

  it("uses jitterBufferTarget (ms) where the browser has it", () => {
    const r = { jitterBufferTarget: null as number | null, playoutDelayHint: 0 };
    expect(setListenBuffer(r as unknown as RTCRtpReceiver, 200)).toBe(true);
    expect(r.jitterBufferTarget).toBe(200);
    expect(r.playoutDelayHint).toBe(0);
  });

  it("falls back to Chrome's playoutDelayHint (seconds)", () => {
    const r = { playoutDelayHint: undefined as number | undefined };
    expect(setListenBuffer(r as unknown as RTCRtpReceiver, 100)).toBe(true);
    expect(r.playoutDelayHint).toBe(0.1);
  });

  it("leaves a browser without either alone, and never throws", () => {
    expect(setListenBuffer({} as RTCRtpReceiver, 200)).toBe(false);
    expect(setListenBuffer(undefined, 200)).toBe(false);
    const refusing = {
      get jitterBufferTarget() {
        return null;
      },
      set jitterBufferTarget(_v: number | null) {
        throw new RangeError("refused");
      },
    };
    expect(setListenBuffer(refusing as unknown as RTCRtpReceiver, 200)).toBe(false);
  });
});

describe("LIVE sound report numbers", () => {
  const stat = (over: Record<string, number>) =>
    audioIn({
      type: "inbound-rtp",
      packetsReceived: 1000,
      packetsLost: 10,
      concealedSamples: 4800,
      silentConcealedSamples: 0,
      totalSamplesReceived: 480000,
      insertedSamplesForDeceleration: 2400,
      removedSamplesForAcceleration: 2400,
      // Summed per sample: 96,000 samples that waited 100ms each.
      jitterBufferDelay: 9600,
      jitterBufferEmittedCount: 96000,
      jitter: 0.012,
      ...over,
    });

  it("reports a new voice from its start", () => {
    expect(audioQuality(undefined, stat({}))).toEqual({
      loss: 1,
      conc: 1,
      str: 1,
      buf: 100,
      jit: 12,
    });
  });

  it("reports only what happened since the last report", () => {
    const before = stat({});
    const after = stat({
      packetsReceived: 2000,
      packetsLost: 10,
      concealedSamples: 4800 + 48000,
      silentConcealedSamples: 24000,
      totalSamplesReceived: 960000,
      insertedSamplesForDeceleration: 2400,
      removedSamplesForAcceleration: 2400,
      jitterBufferDelay: 9600 + 19200,
      jitterBufferEmittedCount: 192000,
    });
    // No new losses; half of the new guessed sound was silence; 200ms average buffer.
    expect(audioQuality(before, after)).toEqual({ loss: 0, conc: 5, str: 0, buf: 200, jit: 12 });
  });

  it("treats smaller counters as a renewed receiver", () => {
    const q = audioQuality(stat({ packetsReceived: 5000, totalSamplesReceived: 9e6 }), stat({}));
    expect(q.loss).toBe(1);
  });

  it("reads the own mic's round trip, loss, jitter and level", () => {
    expect(
      uplinkQuality([
        { type: "outbound-rtp" },
        { type: "remote-inbound-rtp", roundTripTime: 0.0834, fractionLost: 0.025, jitter: 0.004 },
        { type: "media-source", audioLevel: 0.1234 },
      ]),
    ).toEqual({ rtt: 83, lost: 2.5, jit: 4, lvl: 0.123 });
    expect(uplinkQuality([{ type: "outbound-rtp" }])).toBeNull();
  });
});
