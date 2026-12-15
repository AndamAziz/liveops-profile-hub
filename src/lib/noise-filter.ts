import type { AudioProcessorOptions, LocalAudioTrack, Track, TrackProcessor } from "livekit-client";
import { loadRnnoise, RnnoiseWorkletNode } from "@sapphi-red/web-noise-suppressor";
import workletUrl from "@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url";
import wasmUrl from "@sapphi-red/web-noise-suppressor/rnnoise.wasm?url";
import simdUrl from "@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url";

/**
 * The LIVE noise filter: every microphone on the stage goes through RNNoise (a small neural
 * network that keeps the voice and removes traffic, wind, fans, a TV or people talking in the
 * background) after an 80 Hz high-pass (rumble, handling noise), on top of the browser's own
 * echo cancellation and noise suppression. It runs on the publisher's own device, so every
 * listener (the LIVE, mic guests and the other PK rooms) hears the clean sound.
 *
 * It never costs the voice: anything that does not work (no AudioWorklet, a sample rate other
 * than 48 kHz, an audio context that will not run, the model not loading within 4s) sends the
 * microphone as it is, and the reason is kept for the sound report. iPhone is left to its own
 * voice processing, since a Web Audio graph there can go silent after audio interruptions.
 */
export type NoiseState = "on" | `off:${string}`;

let wasm: Promise<ArrayBuffer> | null = null;
const modules = new WeakMap<BaseAudioContext, Promise<void>>();
let lastState: NoiseState = "off:not-started";
// When the running filter's audio context stopped running (0 while it runs).
let stoppedSince = 0;

/**
 * How long the running filter's audio context has not been running (ms, 0 while fine). A
 * suspended context sends no sound at all, so the mic guard drops the filter after a while
 * and the plain microphone goes out again.
 */
export function noiseFilterStoppedMs() {
  return stoppedSince ? Date.now() - stoppedSince : 0;
}

/** Marks the filter as given up (the mic guard took it off). */
export function noiseFilterDropped(reason: string) {
  stoppedSince = 0;
  lastState = `off:${reason}`;
}

/** What the filter did for the latest microphone (for the sound report). */
export function noiseFilterState() {
  return lastState;
}

/**
 * Whether this device should run the filter: computers only. iPhone/iPad keep Apple's own voice
 * processing, and Android its built-in noise suppression: the sound reports showed Android
 * mics with the filter sending silence 6.2% of the time (0.8% without it), mostly while the
 * phone was busy (games on the stage), since its audio worklet starves on a busy phone.
 */
export function noiseFilterSupported(
  ua = typeof navigator === "undefined" ? "" : navigator.userAgent,
) {
  if (/iPhone|iPad|iPod|Android/.test(ua)) return false;
  if (/Macintosh/.test(ua) && typeof navigator !== "undefined" && navigator.maxTouchPoints > 1)
    return false;
  return typeof AudioWorkletNode !== "undefined";
}

/** Starts loading the model early (on joining a stage), so the mic is filtered from its start. */
export function preloadNoiseFilter() {
  if (!noiseFilterSupported()) return;
  wasm ??= loadRnnoise({ url: wasmUrl, simdUrl }).catch((e: unknown) => {
    wasm = null;
    throw e;
  });
  wasm.catch(() => {});
}

function within<T>(p: Promise<T>, ms: number) {
  return Promise.race([
    p,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

class NoiseFilter implements TrackProcessor<Track.Kind.Audio, AudioProcessorOptions> {
  name = "kt-noise-filter";
  processedTrack?: MediaStreamTrack;
  private nodes: AudioNode[] = [];
  private rnnoise: RnnoiseWorkletNode | null = null;
  private ctx: AudioContext | null = null;
  // The phone may suspend the context (another app's sound, a call, the page in the
  // background): wake it at once, since a suspended context sends silence to every listener.
  private wake = () => {
    const ctx = this.ctx;
    if (!ctx || ctx.state === "closed") return;
    if (ctx.state === "running") {
      stoppedSince = 0;
      return;
    }
    stoppedSince ||= Date.now();
    void ctx.resume().then(
      () => {
        if (ctx.state === "running") stoppedSince = 0;
      },
      () => {},
    );
  };

  async init(opts: AudioProcessorOptions) {
    await this.build(opts);
  }

  async restart(opts: AudioProcessorOptions) {
    this.teardown();
    await this.build(opts);
  }

  async destroy() {
    this.teardown();
  }

  private async build({ track, audioContext: ctx }: AudioProcessorOptions) {
    // Until (unless) the filter is ready, the microphone goes out as it is.
    this.processedTrack = track;
    try {
      if (!ctx) throw new Error("no-context");
      if (ctx.sampleRate !== 48000) throw new Error(`rate-${ctx.sampleRate}`);
      if (ctx.state !== "running") await within(ctx.resume(), 600).catch(() => {});
      if (ctx.state !== "running") throw new Error(`context-${ctx.state}`);
      preloadNoiseFilter();
      if (!wasm) throw new Error("unsupported");
      let mod = modules.get(ctx);
      if (!mod) {
        mod = ctx.audioWorklet.addModule(workletUrl);
        modules.set(ctx, mod);
        mod.catch(() => modules.delete(ctx));
      }
      const [binary] = await within(Promise.all([wasm, mod]), 4000);
      const source = ctx.createMediaStreamSource(new MediaStream([track]));
      const highpass = ctx.createBiquadFilter();
      highpass.type = "highpass";
      highpass.frequency.value = 80;
      const rnnoise = new RnnoiseWorkletNode(ctx, { maxChannels: 1, wasmBinary: binary });
      const out = ctx.createMediaStreamDestination();
      out.channelCount = 1;
      source.connect(highpass).connect(rnnoise).connect(out);
      const processed = out.stream.getAudioTracks()[0];
      if (!processed) throw new Error("no-output");
      this.nodes = [source, highpass, rnnoise, out];
      this.rnnoise = rnnoise;
      this.processedTrack = processed;
      this.ctx = ctx;
      stoppedSince = 0;
      ctx.addEventListener("statechange", this.wake);
      document.addEventListener("visibilitychange", this.wake);
      lastState = "on";
    } catch (e) {
      this.teardown();
      this.processedTrack = track;
      lastState = `off:${e instanceof Error ? e.message : "error"}`;
    }
  }

  private teardown() {
    this.ctx?.removeEventListener("statechange", this.wake);
    document.removeEventListener("visibilitychange", this.wake);
    this.ctx = null;
    stoppedSince = 0;
    for (const n of this.nodes) n.disconnect();
    this.rnnoise?.destroy();
    this.rnnoise = null;
    this.nodes = [];
  }
}

/**
 * Puts the noise filter on this microphone track once (in the background; the mic keeps
 * sending meanwhile). Safe to call after every "mic on".
 */
export async function applyNoiseFilter(track: LocalAudioTrack | undefined) {
  if (!track || track.getProcessor() || !noiseFilterSupported()) {
    if (!noiseFilterSupported()) lastState = "off:device";
    return;
  }
  await track.setProcessor(new NoiseFilter()).catch((e: unknown) => {
    lastState = `off:${e instanceof Error ? e.message.slice(0, 40) : "error"}`;
  });
}
