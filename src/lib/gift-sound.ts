/**
 * Gift and entrance sounds, synthesised with Web Audio so no recorded audio ships with the app.
 * Melodies use a Kurdish-flavoured Hijaz scale; drums imitate a daf "doum / tek" pattern.
 */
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
  ctx ??= new Ctor();
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}

/**
 * Phones start Web Audio suspended until the person touches the page, so a gift arriving
 * before any touch would stay silent. Every touch or key press (re)wakes the context; it is
 * cheap and also brings sound back after Android suspended the page in the background.
 */
if (typeof window !== "undefined") {
  const wake = () => {
    if (!giftSoundEnabled()) return;
    const c = audio();
    if (c && c.state !== "running") void c.resume().catch(() => {});
  };
  for (const type of ["pointerdown", "touchend", "keydown"])
    window.addEventListener(type, wake, { capture: true, passive: true });
}

// D Hijaz: D Eb F# G A Bb C D
const HIJAZ = [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 523.25, 587.33, 622.25, 739.99];

function tone(
  c: AudioContext,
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
  c: AudioContext,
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

/** A tone that glides from one pitch to another (bird chirps, pops, sparkles). */
function sweep(
  c: AudioContext,
  out: AudioNode,
  at: number,
  from: number,
  to: number,
  dur: number,
  type: OscillatorType = "sine",
  gain = 0.18,
) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + dur + 0.05);
}

function daf(c: AudioContext, out: AudioNode, at: number, bars = 2) {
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

function pluck(c: AudioContext, out: AudioNode, at: number, notes: number[], step = 0.18) {
  notes.forEach((n, i) => {
    const f = HIJAZ[n % HIJAZ.length]!;
    tone(c, out, at + i * step, f, 0.5, "triangle", 0.16);
    tone(c, out, at + i * step, f * 2, 0.25, "sine", 0.05);
  });
}

function chime(c: AudioContext, out: AudioNode, at: number, notes = [4, 6, 9]) {
  notes.forEach((n, i) => {
    const f = HIJAZ[n % HIJAZ.length]! * 2;
    tone(c, out, at + i * 0.07, f, 0.6, "sine", 0.12);
  });
}

function fanfare(c: AudioContext, out: AudioNode, at: number) {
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

/** Plays the sound that belongs to a gift (or entrance) once, if sound is on. */
export function playGiftSound(artKey: string, rarity = "common") {
  if (!giftSoundEnabled()) return;
  const c = audio();
  if (!c) return;
  const out = c.createGain();
  out.gain.value = rarity === "legendary" ? 0.9 : 0.8;
  out.connect(c.destination);
  const t = c.currentTime + 0.02;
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
    case "entrance":
      chime(c, out, t, [0, 4, 7, 9]);
      noise(c, out, t, 0.6, "highpass", 5000, 0.05, 0.2);
      break;
    // Small gifts: short, clear and each its own, so every tap is heard.
    case "nergiz":
      // a narcissus sparkle: rising glints over a soft shimmer
      [6, 8, 9].forEach((n, i) => tone(c, out, t + i * 0.06, HIJAZ[n]! * 2, 0.45, "sine", 0.2));
      noise(c, out, t, 0.35, "highpass", 6000, 0.05, 0.02);
      break;
    case "tea":
      // a glass of tea: the spoon clinks twice on the glass
      [0, 0.13].forEach((d) => {
        tone(c, out, t + d, 2637, 0.32, "sine", 0.2);
        tone(c, out, t + d, 3951, 0.2, "sine", 0.1);
      });
      noise(c, out, t + 0.02, 0.05, "bandpass", 5000, 0.08);
      break;
    case "rose":
      // a sweet harp arpeggio with a bell on top
      pluck(c, out, t, [4, 6, 7, 9], 0.07);
      tone(c, out, t + 0.3, HIJAZ[9]! * 2, 0.7, "sine", 0.14);
      break;
    case "pomegranate":
      // a juicy pop, then a bright chime
      sweep(c, out, t, 520, 140, 0.12, "sine", 0.35);
      noise(c, out, t, 0.06, "bandpass", 1800, 0.18);
      chime(c, out, t + 0.1, [4, 7, 9]);
      break;
    case "kew":
      // the partridge (kew): two quick chirps
      [0, 0.16].forEach((d) => {
        sweep(c, out, t + d, 1800, 3200, 0.07, "sine", 0.22);
        sweep(c, out, t + d + 0.07, 3000, 2200, 0.06, "sine", 0.16);
      });
      break;
    case "klaw":
      // a daf tek and a tembûr pluck
      noise(c, out, t, 0.09, "highpass", 2500, 0.22);
      tone(c, out, t, 110, 0.25, "sine", 0.35);
      pluck(c, out, t + 0.08, [0, 4, 7], 0.09);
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
