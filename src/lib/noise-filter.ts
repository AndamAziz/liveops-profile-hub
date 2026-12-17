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
 * than 48 kHz, an audio context that will not run, the model not loading within 4s, or a running
 * filter that stops, stalls or goes silent) sends the microphone as it is, and the reason is
 * kept for the sound report.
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
 * Whether this device can run the filter: computers and Android (the owner asked for clean
 * sound on phones too). Android once had it switched off because a busy phone starved the
 * audio worklet and sent silence; now every running filter is watched (FilterWatch) and handed
 * back to the plain microphone within about 1.5s when its audio stops, stalls or goes silent,
 * and a device that fails three times keeps the plain microphone for ten minutes.
 * iPhone/iPad never run it: with a Web Audio graph on the microphone, Apple's own echo
 * cancellation stopped working and an iPhone guest sent the host's voice back as an echo
 * (Dec 2026); Apple's voice processing already removes background noise there.
 */
export function noiseFilterSupported(
  ua = typeof navigator === "undefined" ? "" : navigator.userAgent,
) {
  if (/iPhone|iPad|iPod/.test(ua)) return false;
  if (/Macintosh/.test(ua) && typeof navigator !== "undefined" && navigator.maxTouchPoints > 1)
    return false;
  return typeof AudioWorkletNode !== "undefined";
}

/** How long a filter may be stopped, stalled or silent before the plain mic goes out again. */
export const FILTER_STALL_MS = 1500;
export const FILTER_DEAD_MS = 2000;
/** After a failure the filter is tried again this much later (if the mic is still on). */
export const FILTER_RETRY_MS = 30000;
const GIVE_UP_AFTER = 3;
const GIVE_UP_MS = 10 * 60000;

/**
 * Watches one running filter (pure, so it is tested): its audio clock must keep up with real
 * time, its context must run, and while the microphone itself carries sound its output must
 * not be digital silence. Returns why it failed, or null while it is fine.
 */
export class FilterWatch {
  private wall = 0;
  private clock = 0;
  private stoppedAt = 0;
  private deadAt = 0;
  step(now: number, ctxTime: number, running: boolean, rawPeak: number, outPeak: number) {
    if (!running) {
      this.wall = 0;
      this.deadAt = 0;
      this.stoppedAt ||= now;
      return now - this.stoppedAt >= FILTER_STALL_MS ? "context-stopped" : null;
    }
    this.stoppedAt = 0;
    if (!this.wall) {
      this.wall = now;
      this.clock = ctxTime;
    } else if (now - this.wall >= FILTER_STALL_MS) {
      const ratio = (ctxTime - this.clock) / ((now - this.wall) / 1000);
      this.wall = now;
      this.clock = ctxTime;
      if (ratio < 0.6) return "stalled";
    }
    if (rawPeak >= 0.02 && outPeak === 0) {
      this.deadAt ||= now;
      if (now - this.deadAt >= FILTER_DEAD_MS) return "silent-output";
    } else this.deadAt = 0;
    return null;
  }
}

let failures: number[] = [];
let lastFailAt = 0;

function noteFailure(now = Date.now()) {
  lastFailAt = now;
  failures = [...failures.filter((t) => now - t < GIVE_UP_MS), now];
}

function givenUp(now = Date.now()) {
  return failures.filter((t) => now - t < GIVE_UP_MS).length >= GIVE_UP_AFTER;
}

/** Whether a microphone without the filter should get it (again) now. */
export function noiseFilterRetryDue(now = Date.now()) {
  return noiseFilterSupported() && !givenUp(now) && now - lastFailAt >= FILTER_RETRY_MS;
}

function peak(a: AnalyserNode, buf: Float32Array<ArrayBuffer>) {
  a.getFloatTimeDomainData(buf);
  let m = 0;
  for (let i = 0; i < buf.length; i++) {
    const v = Math.abs(buf[i] ?? 0);
    if (v > m) m = v;
  }
  return m;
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
  private timer: ReturnType<typeof setInterval> | null = null;
  /** Called once when the running filter stops working (the caller removes it). */
  onFail?: (reason: string) => void;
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
      // Two listeners for the watch: the microphone itself and the filter's output.
      const rawTap = ctx.createAnalyser();
      const outTap = ctx.createAnalyser();
      rawTap.fftSize = outTap.fftSize = 2048;
      source.connect(rawTap);
      rnnoise.connect(outTap);
      const processed = out.stream.getAudioTracks()[0];
      if (!processed) throw new Error("no-output");
      this.nodes = [source, highpass, rnnoise, out, rawTap, outTap];
      this.rnnoise = rnnoise;
      this.processedTrack = processed;
      this.ctx = ctx;
      stoppedSince = 0;
      ctx.addEventListener("statechange", this.wake);
      document.addEventListener("visibilitychange", this.wake);
      lastState = "on";
      const watch = new FilterWatch();
      const buf = new Float32Array(2048);
      this.timer = setInterval(() => {
        if (this.ctx !== ctx) return;
        if (ctx.state !== "running") this.wake();
        const running = ctx.state === "running";
        const reason = watch.step(
          Date.now(),
          ctx.currentTime,
          running,
          running ? peak(rawTap, buf) : 0,
          running ? peak(outTap, buf) : 0,
        );
        if (!reason) return;
        this.stopWatch();
        noteFailure();
        lastState = `off:${reason}`;
        this.onFail?.(reason);
      }, 500);
    } catch (e) {
      this.teardown();
      this.processedTrack = track;
      lastState = `off:${e instanceof Error ? e.message : "error"}`;
    }
  }

  private stopWatch() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private teardown() {
    this.stopWatch();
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

const applying = new WeakSet<LocalAudioTrack>();

/**
 * Puts the noise filter on this microphone track once (in the background; the mic keeps
 * sending meanwhile). Safe to call after every "mic on" and from the mic guard: a filter that
 * stops working takes itself off and the plain microphone goes out again at once.
 */
export async function applyNoiseFilter(track: LocalAudioTrack | undefined) {
  if (!noiseFilterSupported()) {
    lastState = "off:device";
    return;
  }
  if (!track || track.getProcessor() || applying.has(track)) return;
  if (givenUp()) {
    lastState = "off:gave-up";
    return;
  }
  applying.add(track);
  const filter = new NoiseFilter();
  filter.onFail = (reason) => {
    if (track.getProcessor() !== filter) return;
    void track.stopProcessor().then(
      () => {
        lastState = `off:${reason}`;
      },
      () => {},
    );
  };
  await track
    .setProcessor(filter)
    .catch((e: unknown) => {
      lastState = `off:${e instanceof Error ? e.message.slice(0, 40) : "error"}`;
    })
    .finally(() => applying.delete(track));
}
