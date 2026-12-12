import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A tiny fake of the Web Audio graph: records how many oscillators each context started. */
function fakeContext(initial: string, wakes: boolean) {
  const made: { started: number; state: string }[] = [];
  const node = () => ({
    connect: (n: unknown) => n ?? node(),
    start() {},
    stop() {},
    gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
    frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
    type: "",
    buffer: null,
  });
  class Ctx {
    state = initial;
    currentTime = 0;
    sampleRate = 8000;
    destination = node();
    rec = { started: 0, state: initial };
    constructor() {
      made.push(this.rec);
    }
    addEventListener() {}
    resume() {
      if (wakes) this.state = this.rec.state = "running";
      return Promise.resolve();
    }
    createGain() {
      return node();
    }
    createBiquadFilter() {
      return node();
    }
    createOscillator() {
      const rec = this.rec;
      return { ...node(), start: () => void rec.started++ };
    }
    createBuffer(_c: number, n: number) {
      return { getChannelData: () => new Float32Array(n) };
    }
    createBufferSource() {
      return node();
    }
  }
  return { Ctx, made };
}

class FakeOffline {
  sampleRate: number;
  length: number;
  destination = {};
  constructor(_ch: number, length: number, rate: number) {
    this.length = length;
    this.sampleRate = rate;
  }
  createGain = () => fakeContext("running", true).Ctx.prototype.createGain.call(this);
  createBiquadFilter = () => this.createGain();
  createOscillator = () => this.createGain();
  createBufferSource = () => this.createGain();
  createBuffer(_c: number, n: number) {
    return { getChannelData: () => new Float32Array(n) };
  }
  startRendering() {
    const data = new Float32Array(this.length).map((_, i) => (i < 100 ? 0.5 : 0));
    return Promise.resolve({ sampleRate: this.sampleRate, getChannelData: () => data });
  }
}

let plays: string[];
beforeEach(() => {
  vi.resetModules();
  localStorage.removeItem("kt-gift-sound");
  plays = [];
  URL.createObjectURL = vi.fn(() => "blob:gift");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

function audioElement(allowed: boolean) {
  vi.stubGlobal(
    "Audio",
    class {
      src: string;
      constructor(src: string) {
        this.src = src;
      }
      addEventListener() {}
      play() {
        if (!allowed) return Promise.reject(new Error("NotAllowedError"));
        plays.push(this.src);
        return Promise.resolve();
      }
    },
  );
}

describe("gift sounds never get lost", () => {
  it("plays at once on a running sound engine", async () => {
    const { Ctx, made } = fakeContext("running", true);
    vi.stubGlobal("AudioContext", Ctx);
    const m = await import("@/lib/gift-sound");
    m.playGiftSound("royal_crown", "epic");
    expect(made[0]!.started).toBeGreaterThan(0);
  });

  it("wakes an iPhone 'interrupted' engine before playing", async () => {
    const { Ctx, made } = fakeContext("interrupted", true);
    vi.stubGlobal("AudioContext", Ctx);
    audioElement(true);
    const m = await import("@/lib/gift-sound");
    m.playGiftSound("royal_crown", "epic");
    await vi.waitFor(() => expect(made[0]!.started).toBeGreaterThan(0));
    expect(plays).toEqual([]);
  });

  it("falls back to an <audio> element when the engine will not run", async () => {
    const { Ctx, made } = fakeContext("suspended", false);
    vi.stubGlobal("AudioContext", Ctx);
    vi.stubGlobal("OfflineAudioContext", FakeOffline);
    audioElement(true);
    const m = await import("@/lib/gift-sound");
    m.playGiftSound("royal_crown", "epic");
    await vi.waitFor(() => expect(plays).toEqual(["blob:gift"]), { timeout: 2000 });
    expect(made[0]!.started).toBe(0);
  });

  it("plays at the next touch when every path is refused", async () => {
    let wake = false;
    const { Ctx, made } = fakeContext("suspended", false);
    class Late extends Ctx {
      override resume() {
        if (wake) this.state = this.rec.state = "running";
        return Promise.resolve();
      }
    }
    vi.stubGlobal("AudioContext", Late);
    vi.stubGlobal("OfflineAudioContext", FakeOffline);
    audioElement(false);
    const m = await import("@/lib/gift-sound");
    m.playGiftSound("royal_crown", "epic");
    await new Promise((r) => setTimeout(r, 700));
    expect(made[0]!.started).toBe(0);
    wake = true;
    window.dispatchEvent(new Event("pointerdown"));
    await vi.waitFor(() => expect(made[0]!.started).toBeGreaterThan(0));
  });

  it("stays silent when gift sounds are off", async () => {
    const { Ctx, made } = fakeContext("running", true);
    vi.stubGlobal("AudioContext", Ctx);
    localStorage.setItem("kt-gift-sound", "off");
    const m = await import("@/lib/gift-sound");
    m.playGiftSound("royal_crown", "epic");
    expect(made.length === 0 || made[0]!.started === 0).toBe(true);
  });

  it("writes a valid WAV and cuts the silent tail", async () => {
    const { encodeWav } = await import("@/lib/gift-sound");
    const s = new Float32Array(1000);
    s[0] = 1;
    s[9] = -1;
    const blob = encodeWav(s, 24000);
    const buf = await new Promise<ArrayBuffer>((r) => {
      const fr = new FileReader();
      fr.onload = () => r(fr.result as ArrayBuffer);
      fr.readAsArrayBuffer(blob);
    });
    const v = new DataView(buf);
    expect(String.fromCharCode(v.getUint8(0), v.getUint8(1), v.getUint8(2), v.getUint8(3))).toBe(
      "RIFF",
    );
    expect(v.getUint32(24, true)).toBe(24000);
    expect(v.getUint32(40, true)).toBe(20);
    expect(v.getInt16(44, true)).toBe(0x7fff);
    expect(v.getInt16(44 + 18, true)).toBe(-0x8000);
  });
});
