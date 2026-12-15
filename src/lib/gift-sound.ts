/**
 * Gift and entrance sounds, synthesised with Web Audio so no recorded audio ships with the app.
 * Melodies use a Kurdish-flavoured Hijaz scale; drums imitate a daf "doum / tek" pattern.
 */
import { micLive } from "./audio-mode";

const KEY = "kt-gift-sound";
let ctx: AudioContext | null = null;

export function giftSoundEnabled() {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(KEY) !== "off";
}
export function setGiftSoundEnabled(on: boolean) {
  window.localStorage.setItem(KEY, on ? "on" : "off");
}

function audio() {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (ctx?.state === "closed") ctx = null;
  if (!ctx) {
    ctx = new Ctor();
    // iPhone puts the context in "interrupted" when the audio session changes (the mic going
    // live, a call, another app): wake it again as soon as that is allowed.
    ctx.addEventListener?.("statechange", () => {
      if (ctx && ctx.state !== "running" && ctx.state !== "closed" && !document.hidden)
        void ctx.resume().catch(() => {});
    });
  }
  // "suspended" (no touch yet / background) and "interrupted" (iPhone) both need a resume.
  if (ctx.state !== "running") void ctx.resume().catch(() => {});
  return ctx;
}

/** A gift sound that could not play yet; the next touch plays it if it comes soon. */
let pending: { artKey: string; rarity: string; at: number } | null = null;
const PENDING_MS = 5000;

/**
 * Phones start Web Audio suspended until the person touches the page, so a gift arriving
 * before any touch would stay silent. Every touch or key press (re)wakes the context; it is
 * cheap and also brings sound back after Android suspended the page in the background.
 */
if (typeof window !== "undefined") {
  const wake = () => {
    // iPhone: play LIVE and gift sound even with the ring/silent switch on, like other video apps
    // (Safari 16.4+ audioSession; elsewhere the property does not exist).
    // Not while the microphone is live: that needs "play-and-record" (src/lib/audio-mode.ts).
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session && !micLive() && session.type !== "playback") {
      try {
        session.type = "playback";
      } catch {
        /* not allowed here */
      }
    }
    if (!giftSoundEnabled()) return;
    const c = audio();
    if (c && c.state !== "running") void c.resume().catch(() => {});
    const p = pending;
    pending = null;
    if (p && Date.now() - p.at < PENDING_MS) playGiftSound(p.artKey, p.rarity);
  };
  for (const type of ["pointerdown", "touchend", "keydown"])
    window.addEventListener(type, wake, { capture: true, passive: true });
  // Coming back to the page also wakes it (Android suspends audio in the background).
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && ctx && ctx.state !== "running" && ctx.state !== "closed")
      void ctx.resume().catch(() => {});
  });
}

// D Hijaz: D Eb F# G A Bb C D
const HIJAZ = [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 523.25, 587.33, 622.25, 739.99];

function tone(
  c: BaseAudioContext,
  out: AudioNode,
  at: number,
  freq: number,
  dur: number,
  type: OscillatorType,
  gain = 0.2,
  vibrato = 0,
) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (vibrato) {
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = 5.5;
    depth.gain.value = vibrato;
    lfo.connect(depth).connect(o.frequency);
    lfo.start(at);
    lfo.stop(at + dur);
  }
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + dur + 0.05);
}

function noise(
  c: BaseAudioContext,
  out: AudioNode,
  at: number,
  dur: number,
  filter: BiquadFilterType,
  freq: number,
  gain = 0.2,
  attack = 0.005,
) {
  const length = Math.max(1, Math.floor(c.sampleRate * dur));
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buffer;
  const f = c.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(out);
  src.start(at);
  src.stop(at + dur + 0.05);
}

function daf(c: BaseAudioContext, out: AudioNode, at: number, bars = 2) {
  // doum . tek tek doum . tek .
  const pattern = [1, 0, 2, 2, 1, 0, 2, 0];
  const step = 0.16;
  for (let b = 0; b < bars; b++)
    pattern.forEach((hit, i) => {
      const t = at + (b * pattern.length + i) * step;
      if (hit === 1) {
        tone(c, out, t, 90, 0.35, "sine", 0.5);
        noise(c, out, t, 0.12, "lowpass", 600, 0.25);
      } else if (hit === 2) {
        noise(c, out, t, 0.09, "highpass", 2500, 0.18);
        // the daf's ring chimes
        noise(c, out, t, 0.25, "bandpass", 7000, 0.05);
      }
    });
}

function pluck(c: BaseAudioContext, out: AudioNode, at: number, notes: number[], step = 0.18) {
  notes.forEach((n, i) => {
    const f = HIJAZ[n % HIJAZ.length]!;
    tone(c, out, at + i * step, f, 0.5, "triangle", 0.16);
    tone(c, out, at + i * step, f * 2, 0.25, "sine", 0.05);
  });
}

function chime(c: BaseAudioContext, out: AudioNode, at: number, notes = [4, 6, 9]) {
  notes.forEach((n, i) => {
    const f = HIJAZ[n % HIJAZ.length]! * 2;
    tone(c, out, at + i * 0.07, f, 0.6, "sine", 0.12);
  });
}

function fanfare(c: BaseAudioContext, out: AudioNode, at: number) {
  const chords = [
    [0, 4, 7],
    [3, 5, 9],
    [0, 4, 7],
    [2, 4, 9],
  ];
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 2200;
  lp.connect(out);
  chords.forEach((ch, i) =>
    ch.forEach((n) =>
      tone(
        c,
        lp,
        at + i * 0.32,
        HIJAZ[n % HIJAZ.length]! / 2,
        i === 3 ? 1.2 : 0.3,
        "sawtooth",
        0.07,
      ),
    ),
  );
  tone(c, out, at, 73.4, 1.6, "sine", 0.35);
}

/**
 * Newroz Fire (Kawa the blacksmith), 10s: mountain wind, three hammer blows on the anvil, the
 * torch catching with a whoosh, a low boom for each bonfire on the peaks, crackling fire, then a
 * dahol beat with a zurna-like Hijaz melody and a warm chord as the sun rises.
 */
function kawa(c: BaseAudioContext, out: AudioNode, t: number) {
  noise(c, out, t, 2.6, "lowpass", 420, 0.16, 0.9);
  [1.2, 1.55, 1.9].forEach((d) => {
    tone(c, out, t + d, 1180, 0.7, "sine", 0.16);
    tone(c, out, t + d, 1730, 0.45, "sine", 0.08);
    tone(c, out, t + d, 2610, 0.25, "sine", 0.05);
    noise(c, out, t + d, 0.05, "highpass", 4000, 0.22);
  });
  // the torch catches
  noise(c, out, t + 2.25, 0.9, "bandpass", 700, 0.32, 0.25);
  tone(c, out, t + 2.3, 55, 1.2, "sine", 0.4);
  // a bonfire on each peak
  [3.1, 3.5, 3.9, 4.3].forEach((d) => {
    tone(c, out, t + d, 62, 0.7, "sine", 0.32);
    noise(c, out, t + d, 0.5, "bandpass", 500, 0.16, 0.08);
  });
  // crackling fire under everything that follows
  noise(c, out, t + 2.4, 7.2, "bandpass", 900, 0.09, 0.6);
  for (let i = 0; i < 40; i++)
    noise(c, out, t + 2.5 + Math.random() * 7, 0.035, "highpass", 3200, 0.2);
  // dahol: doum . tek doum doum . tek .
  const beat = [1, 0, 2, 1, 1, 0, 2, 0];
  for (let b = 0; b < 2; b++)
    beat.forEach((hit, i) => {
      const at = t + 4.9 + (b * beat.length + i) * 0.22;
      if (hit === 1) {
        tone(c, out, at, 70, 0.45, "sine", 0.5);
        noise(c, out, at, 0.14, "lowpass", 500, 0.28);
      } else if (hit === 2) noise(c, out, at, 0.1, "highpass", 2200, 0.2);
    });
  // zurna-like melody: a bright reed (sawtooth through a band-pass) with vibrato
  const reed = c.createBiquadFilter();
  reed.type = "bandpass";
  reed.frequency.value = 1500;
  reed.Q.value = 0.8;
  reed.connect(out);
  [0, 1, 2, 3, 4, 3, 2, 3, 4, 5, 4, 7].forEach((n, i) =>
    tone(c, reed, t + 5.1 + i * 0.26, HIJAZ[n]!, i === 11 ? 1.4 : 0.3, "sawtooth", 0.11, 6),
  );
  // the sun rises: a warm open chord
  [146.8, 220, 293.7, 440].forEach((f) => tone(c, out, t + 7.4, f, 2.4, "sine", 0.12));
  chime(c, out, t + 7.6, [7, 9, 11]);
}

/**
 * Plays the sound that belongs to a gift (or entrance) once, if sound is on.
 * It never silently disappears: a sound engine that is not running (no touch yet, iPhone's
 * "interrupted" after the mic went live, a page back from the background) is woken first; if it
 * still will not run, the same sound is rendered offline and played through an <audio> element
 * (media playback has its own permission, e.g. the Android app allows it without a touch); and
 * as a last resort the next touch within a few seconds plays it.
 */
export function playGiftSound(artKey: string, rarity = "common") {
  if (!giftSoundEnabled()) return;
  const c = audio();
  if (c?.state === "running") {
    playLive(c, artKey, rarity);
    return;
  }
  void (async () => {
    if (c) {
      await Promise.race([c.resume().catch(() => {}), wait(450)]);
      if (c.state === "running") {
        playLive(c, artKey, rarity);
        return;
      }
    }
    if (await playRendered(artKey, rarity)) return;
    pending = { artKey, rarity, at: Date.now() };
  })();
}

function wait(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
}

function gainFor(rarity: string) {
  return rarity === "legendary" ? 0.9 : 0.8;
}

function playLive(c: AudioContext, artKey: string, rarity: string) {
  const out = c.createGain();
  out.gain.value = gainFor(rarity);
  out.connect(c.destination);
  compose(c, out, c.currentTime + 0.02, artKey, rarity);
}

/** Longest gift sound, in seconds (the offline render's length). */
const RENDER_SECONDS = 4.5;
/** Gifts whose sound runs longer than the usual render (their scenes do too). */
const LONG_SOUNDS: Record<string, number> = { kawa: 10 };
const RENDER_RATE = 24000;

/** Renders the gift sound without a live sound engine and plays it as a WAV in <audio>. */
async function playRendered(artKey: string, rarity: string): Promise<boolean> {
  const Off =
    window.OfflineAudioContext ??
    (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;
  if (!Off || typeof Audio === "undefined") return false;
  let url = "";
  try {
    const seconds = LONG_SOUNDS[artKey] ?? RENDER_SECONDS;
    const oc = new Off(1, Math.round(RENDER_RATE * seconds), RENDER_RATE);
    const out = oc.createGain();
    out.gain.value = gainFor(rarity);
    out.connect(oc.destination);
    compose(oc, out, 0.02, artKey, rarity);
    const buffer = await oc.startRendering();
    url = URL.createObjectURL(encodeWav(buffer.getChannelData(0), buffer.sampleRate));
    const el = new Audio(url);
    const free = () => URL.revokeObjectURL(url);
    el.addEventListener("ended", free, { once: true });
    setTimeout(free, (seconds + 4) * 1000);
    await el.play();
    return true;
  } catch {
    if (url) URL.revokeObjectURL(url);
    return false;
  }
}

/** 16-bit mono PCM WAV of the samples, with the silent tail cut off. */
export function encodeWav(samples: Float32Array, rate: number): Blob {
  let end = samples.length;
  while (end > 1 && Math.abs(samples[end - 1]!) < 1e-4) end--;
  const n = Math.max(1, end);
  const view = new DataView(new ArrayBuffer(44 + n * 2));
  const text = (at: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(at + i, str.charCodeAt(i));
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + n * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]!));
    view.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return new Blob([view], { type: "audio/wav" });
}

/** Schedules one gift's sound on any context (live or offline) from time `t`. */
function compose(c: BaseAudioContext, out: AudioNode, t: number, artKey: string, rarity: string) {
  switch (artKey) {
    case "daf":
      daf(c, out, t, 2);
      break;
    case "tembur":
      pluck(c, out, t, [0, 2, 3, 4, 3, 2, 1, 0], 0.16);
      break;
    case "dance":
    case "dress":
      daf(c, out, t, 2);
      pluck(c, out, t, [4, 5, 4, 3, 2, 3, 4, 7], 0.32);
      break;
    case "fire":
    case "newroz":
      noise(c, out, t, 2.4, "bandpass", 900, 0.25, 0.4);
      for (let i = 0; i < 14; i++)
        noise(c, out, t + Math.random() * 2.2, 0.04, "highpass", 3000, 0.25);
      pluck(c, out, t + 0.4, [0, 3, 4, 7], 0.3);
      break;
    case "waterfall":
      noise(c, out, t, 3, "lowpass", 1400, 0.3, 0.6);
      chime(c, out, t + 0.5, [4, 6, 7, 9]);
      break;
    case "halgurd":
    case "lalish":
    case "castle":
      noise(c, out, t, 2.5, "bandpass", 500, 0.12, 0.8);
      [0, 0.9].forEach((d) => {
        tone(c, out, t + d, 146.8, 2.2, "sine", 0.3);
        tone(c, out, t + d, 293.7, 1.6, "sine", 0.1);
        tone(c, out, t + d, 440, 1.2, "sine", 0.06);
      });
      break;
    case "eagle": {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(2200, t);
      o.frequency.exponentialRampToValueAtTime(1100, t + 0.9);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.08, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1);
      const f = c.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 1800;
      o.connect(f).connect(g).connect(out);
      o.start(t);
      o.stop(t + 1.1);
      noise(c, out, t + 0.6, 1.6, "lowpass", 400, 0.2, 0.3);
      fanfare(c, out, t + 1);
      break;
    }
    case "peshmerga":
    case "sun_flag":
      daf(c, out, t, 1);
      fanfare(c, out, t + 0.3);
      chime(c, out, t + 1.6, [4, 7, 9]);
      break;
    case "kiss_heart":
      // A rising whistle, then the "mwah" (a short lip pop) and a little chime.
      tone(c, out, t, 520, 0.5, "sine", 0.08);
      tone(c, out, t + 0.3, 780, 0.4, "sine", 0.06);
      noise(c, out, t + 1.9, 0.09, "bandpass", 1800, 0.35, 0.02);
      tone(c, out, t + 1.92, 420, 0.25, "sine", 0.12);
      chime(c, out, t + 2.05, [7, 9]);
      break;
    case "cool_glasses":
      noise(c, out, t, 0.6, "highpass", 2500, 0.12, 0.25);
      chime(c, out, t + 0.7, [9]);
      chime(c, out, t + 1.4, [4, 7, 9]);
      break;
    case "top_hat":
      noise(c, out, t, 0.7, "bandpass", 1200, 0.08, 0.3);
      tone(c, out, t + 0.72, 110, 0.3, "sine", 0.3);
      pluck(c, out, t + 0.9, [4, 7, 9, 7], 0.16);
      break;
    case "flower_crown":
      chime(c, out, t + 0.2, [0, 2, 4, 6, 7, 9]);
      noise(c, out, t, 1.2, "highpass", 6000, 0.03, 0.5);
      break;
    case "royal_crown":
      fanfare(c, out, t + 0.2);
      chime(c, out, t + 1.3, [4, 7, 9]);
      break;
    case "heart_eyes":
      // Two heartbeats and a sweet rising sigh.
      tone(c, out, t + 0.1, 70, 0.14, "sine", 0.35);
      tone(c, out, t + 0.28, 64, 0.16, "sine", 0.3);
      tone(c, out, t + 0.7, 70, 0.14, "sine", 0.35);
      tone(c, out, t + 0.88, 64, 0.16, "sine", 0.3);
      chime(c, out, t + 0.5, [4, 7, 9, 11]);
      break;
    case "cat_face":
      // A little "mew": a quick pitch slide up and down.
      tone(c, out, t + 0.2, 700, 0.12, "triangle", 0.1);
      tone(c, out, t + 0.3, 980, 0.18, "triangle", 0.1);
      tone(c, out, t + 0.46, 760, 0.22, "triangle", 0.08);
      chime(c, out, t + 0.9, [7, 9]);
      break;
    case "mouth_rose":
      // A whoosh as the rose flies in, then a warm plucked phrase.
      noise(c, out, t, 0.55, "bandpass", 900, 0.1, 0.35);
      pluck(c, out, t + 0.6, [0, 2, 3, 5, 4], 0.2);
      break;
    case "big_beard":
      tone(c, out, t + 0.1, 98, 0.5, "sawtooth", 0.06);
      tone(c, out, t + 0.35, 82, 0.6, "sawtooth", 0.05);
      daf(c, out, t + 0.8, 1);
      break;
    case "jamana":
      daf(c, out, t + 0.1, 2);
      pluck(c, out, t + 0.5, [0, 1, 4, 5, 4, 1], 0.17);
      break;
    case "angel_halo":
      noise(c, out, t, 1.4, "highpass", 7000, 0.04, 0.6);
      chime(c, out, t + 0.2, [7, 9, 11, 14]);
      tone(c, out, t + 0.3, 880, 1.6, "sine", 0.05);
      tone(c, out, t + 0.3, 1320, 1.6, "sine", 0.03);
      break;
    case "kawa":
      kawa(c, out, t);
      break;
    case "entrance":
      chime(c, out, t, [0, 4, 7, 9]);
      noise(c, out, t, 0.6, "highpass", 5000, 0.05, 0.2);
      break;
    case "entrance_royal":
      fanfare(c, out, t);
      chime(c, out, t + 0.9, [4, 7, 9]);
      break;
    default:
      // Any other gift (including ones added later) still rings: a clear three-note chime.
      chime(c, out, t, rarity === "common" ? [4, 7, 9] : [2, 4, 7, 9]);
      tone(c, out, t, HIJAZ[4]!, 0.3, "triangle", 0.12);
  }
}
