/**
 * A real-sounding kiss ("mwah"), built sample by sample so no recording ships with the app:
 * a short closed-lip hum ("mm"), the lips parting with a wet smack (a sharp click, the suction
 * pop and a burst of breath whose pitch rises as the lips open) and a soft breathy "wah" that
 * fades out, with a touch of room so it sounds close but natural.
 */
export type KissKind = "soft" | "smack" | "double";

/** Small seeded random numbers, so every kiss sounds the same on every device. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** RBJ band-pass (constant 0 dB peak) that can glide its centre while running. */
function bandpass(rate: number) {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  let b0 = 0;
  let b2 = 0;
  let a1 = 0;
  let a2 = 0;
  return {
    set(freq: number, q: number) {
      const w = (2 * Math.PI * Math.min(freq, rate * 0.45)) / rate;
      const alpha = Math.sin(w) / (2 * q);
      const a0 = 1 + alpha;
      b0 = alpha / a0;
      b2 = -alpha / a0;
      a1 = (-2 * Math.cos(w)) / a0;
      a2 = (1 - alpha) / a0;
    },
    run(x: number) {
      const y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
      return y;
    },
  };
}

function lowpass(rate: number, freq: number) {
  const k = 1 - Math.exp((-2 * Math.PI * freq) / rate);
  let y = 0;
  return (x: number) => (y += k * (x - y));
}

/** One "mwah" added into `out` from sample `start`; `size` scales how big the kiss is. */
function mwah(out: Float32Array, rate: number, start: number, size: number, seed: number) {
  const rand = rng(seed);
  const n = out.length;
  const at = (s: number) => start + Math.round(s * rate);

  // 1. "mm": closed lips humming softly (a low voice through the nose).
  {
    const from = at(0);
    const len = Math.round(0.085 * rate);
    const lp = lowpass(rate, 420);
    const lp2 = lowpass(rate, 420);
    let phase = 0;
    for (let i = 0; i < len && from + i < n; i++) {
      const s = i / rate;
      const f0 = 150 + 25 * (s / 0.085);
      phase += f0 / rate;
      const pulse = (phase % 1) * 2 - 1;
      const env = Math.min(1, s / 0.04) * (1 - 0.3 * (s / 0.085));
      out[from + i]! += lp2(lp(pulse)) * env * 0.15 * size;
    }
  }

  // 2. The lips part: a sharp wet click, the suction pop and a rising burst of breath.
  const smack = at(0.08);
  {
    const clickLen = Math.round(0.004 * rate);
    let prev = 0;
    for (let i = 0; i < clickLen && smack + i < n; i++) {
      const w = rand() * 2 - 1;
      // A first difference keeps the click bright, like lips letting go.
      out[smack + i]! += (w - prev) * Math.exp(-i / (0.0006 * rate)) * 0.55 * size;
      prev = w;
    }
    const popLen = Math.round(0.06 * rate);
    for (let i = 0; i < popLen && smack + i < n; i++) {
      const s = i / rate;
      const pop =
        Math.sin(2 * Math.PI * 1150 * s) * Math.exp(-s / 0.006) * 0.42 +
        Math.sin(2 * Math.PI * 420 * s) * Math.exp(-s / 0.012) * 0.32;
      out[smack + i]! += pop * size;
    }
    const wet = bandpass(rate);
    const wet2 = bandpass(rate);
    const burstLen = Math.round(0.07 * rate);
    for (let i = 0; i < burstLen && smack + i < n; i++) {
      const s = i / rate;
      if (i % 16 === 0) {
        const f = 1400 + 2600 * Math.min(1, s / 0.035);
        wet.set(f, 2.2);
        wet2.set(f * 0.55, 1.6);
      }
      const w = rand() * 2 - 1;
      const env = Math.min(1, s / 0.0015) * Math.exp(-s / 0.016);
      out[smack + i]! += (wet.run(w) * 1.6 + wet2.run(w) * 0.9) * env * 0.6 * size;
    }
  }

  // 3. "wah": the breathy open-mouth tail, gliding from "oo" to "ah" and fading out.
  {
    const from = at(0.088);
    const len = Math.round(0.26 * rate);
    const f1 = bandpass(rate);
    const f2 = bandpass(rate);
    const lp = lowpass(rate, 2600);
    let phase = 0;
    for (let i = 0; i < len && from + i < n; i++) {
      const s = i / rate;
      const k = Math.min(1, s / 0.12);
      if (i % 16 === 0) {
        f1.set(330 + 420 * k, 4);
        f2.set(850 + 400 * k, 5);
      }
      const f0 = 205 - 55 * (s / 0.26);
      phase += f0 / rate;
      const voice = (phase % 1) * 2 - 1;
      const breath = rand() * 2 - 1;
      const src = voice * 0.45 + breath * 0.55;
      const env = Math.min(1, s / 0.012) * Math.pow(1 - s / 0.26, 2.2);
      out[from + i]! += lp(f1.run(src) * 1.5 + f2.run(src) * 0.9) * env * 0.65 * size;
    }
  }
}

const cache = new Map<string, Float32Array>();

/** The kiss as mono samples at `rate`, peaking at 0.9. */
export function kissSamples(rate: number, kind: KissKind = "soft"): Float32Array {
  const key = `${rate}:${kind}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const seconds = kind === "double" ? 0.85 : 0.6;
  const out = new Float32Array(Math.round(seconds * rate));
  if (kind === "double") {
    // A quick little kiss, then a fuller one.
    mwah(out, rate, 0, 0.7, 11);
    mwah(out, rate, Math.round(0.3 * rate), 1, 23);
  } else {
    mwah(out, rate, 0, kind === "smack" ? 1.25 : 1, kind === "smack" ? 37 : 7);
  }
  // A little room: two soft early reflections, so it is close but not dry.
  const wet = new Float32Array(out.length);
  const d1 = Math.round(0.017 * rate);
  const d2 = Math.round(0.031 * rate);
  for (let i = 0; i < out.length; i++)
    wet[i] = out[i]! + (i >= d1 ? out[i - d1]! * 0.18 : 0) + (i >= d2 ? out[i - d2]! * 0.1 : 0);
  let peak = 0;
  for (const v of wet) peak = Math.max(peak, Math.abs(v));
  if (peak > 0) for (let i = 0; i < wet.length; i++) wet[i] = (wet[i]! / peak) * 0.9;
  // Fade the last 10 ms so the end never clicks.
  const fade = Math.round(0.01 * rate);
  for (let i = 0; i < fade; i++) wet[wet.length - 1 - i]! *= i / fade;
  cache.set(key, wet);
  return wet;
}

/** Plays the kiss on any context (live or offline) at time `at`. */
export function playKiss(
  c: BaseAudioContext,
  out: AudioNode,
  at: number,
  kind: KissKind = "soft",
  gain = 0.6,
) {
  const data = kissSamples(c.sampleRate, kind);
  const buffer = c.createBuffer(1, data.length, c.sampleRate);
  buffer.getChannelData(0).set(data);
  const src = c.createBufferSource();
  src.buffer = buffer;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(g).connect(out);
  src.start(at);
}
