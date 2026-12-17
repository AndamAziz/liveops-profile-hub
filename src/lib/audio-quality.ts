/**
 * LIVE listening quality: a small sound buffer for every voice this device plays, and the
 * numbers the sound report uses to tell how good each voice sounded here.
 *
 * Phone networks deliver packets unevenly. With the browser's default buffer a late packet is
 * covered by guessed sound (heard as a robotic or choppy voice) and the buffer then speeds the
 * voice up to catch up. A floor under the buffer absorbs ordinary jitter instead: viewers only
 * listen, so they keep 200ms; people on the mic keep 100ms, so a conversation (also between PK
 * hosts) stays quick. The browser still grows the buffer by itself on a worse network.
 */
export const LISTEN_BUFFER_MS = { viewer: 200, onMic: 100 } as const;

export function listenBufferMs(onMic: boolean) {
  return onMic ? LISTEN_BUFFER_MS.onMic : LISTEN_BUFFER_MS.viewer;
}

type BufferedReceiver = { jitterBufferTarget?: number | null; playoutDelayHint?: number | null };

/**
 * Sets the floor of one receiver's sound buffer (ms): the standard `jitterBufferTarget` (ms)
 * where the browser has it, else Chrome's older `playoutDelayHint` (seconds). A browser
 * without either (or one that refuses the value) keeps its own buffer. True when it was set.
 */
export function setListenBuffer(receiver: RTCRtpReceiver | null | undefined, ms: number) {
  if (!receiver) return false;
  const r = receiver as unknown as BufferedReceiver;
  try {
    if ("jitterBufferTarget" in r) {
      if (r.jitterBufferTarget !== ms) r.jitterBufferTarget = ms;
      return true;
    }
    if ("playoutDelayHint" in r) {
      const s = ms / 1000;
      if (r.playoutDelayHint !== s) r.playoutDelayHint = s;
      return true;
    }
  } catch {
    /* refused: the browser's own buffer stays */
  }
  return false;
}

/** The counters of one voice's inbound-rtp stats (all cumulative but `jit`). */
export type AudioIn = {
  recv: number;
  lost: number;
  conc: number;
  silentConc: number;
  total: number;
  inserted: number;
  removed: number;
  bufDelay: number;
  bufEmitted: number;
  jit: number;
};

/** The fields of an RTCStats entry read here (any may be missing in a browser). */
export type Stat = {
  type?: unknown;
  packetsReceived?: unknown;
  packetsLost?: unknown;
  concealedSamples?: unknown;
  silentConcealedSamples?: unknown;
  totalSamplesReceived?: unknown;
  insertedSamplesForDeceleration?: unknown;
  removedSamplesForAcceleration?: unknown;
  jitterBufferDelay?: unknown;
  jitterBufferEmittedCount?: unknown;
  jitter?: unknown;
  roundTripTime?: unknown;
  fractionLost?: unknown;
  audioLevel?: unknown;
};
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Reads an audio inbound-rtp stat (from RTCRtpReceiver.getStats) into AudioIn. */
export function audioIn(st: Stat): AudioIn {
  return {
    recv: num(st.packetsReceived),
    lost: num(st.packetsLost),
    conc: num(st.concealedSamples),
    silentConc: num(st.silentConcealedSamples),
    total: num(st.totalSamplesReceived),
    inserted: num(st.insertedSamplesForDeceleration),
    removed: num(st.removedSamplesForAcceleration),
    bufDelay: num(st.jitterBufferDelay),
    bufEmitted: num(st.jitterBufferEmittedCount),
    jit: num(st.jitter),
  };
}

const pct = (part: number, whole: number) =>
  whole > 0 ? Math.round(Math.max(0, Math.min(1, part / whole)) * 1000) / 10 : 0;

/**
 * How one voice sounded on this device since the previous report (or since it started, for a
 * new or renewed receiver), in the sound report's short names:
 * - loss: packets lost on the way (%),
 * - conc: sound the browser had to guess while the person spoke (%, the robotic/choppy part),
 * - str: sound sped up or slowed down to keep the buffer level (%),
 * - buf: average time in the sound buffer (ms),
 * - jit: how unevenly packets arrive right now (ms).
 */
export function audioQuality(prev: AudioIn | undefined, cur: AudioIn) {
  const base = prev && cur.recv >= prev.recv && cur.total >= prev.total ? prev : undefined;
  const d = (k: keyof AudioIn) => cur[k] - (base ? base[k] : 0);
  const recv = d("recv");
  const lost = Math.max(0, d("lost"));
  const total = d("total");
  const emitted = d("bufEmitted");
  return {
    loss: pct(lost, recv + lost),
    conc: pct(d("conc") - d("silentConc"), total),
    str: pct(d("inserted") + d("removed"), total),
    buf: emitted > 0 ? Math.round((d("bufDelay") / emitted) * 1000) : 0,
    jit: Math.round(cur.jit * 1000),
  };
}

/**
 * This device's own microphone as the media server receives it (the remote-inbound-rtp stat of
 * the mic's sender) plus how loud the sent sound is (media-source): round trip (ms), lost (%),
 * jitter (ms) and level (0–1). Null when the browser reports none of it yet.
 */
export function uplinkQuality(stats: Iterable<Stat>) {
  let rtt: number | undefined;
  let lost: number | undefined;
  let jit: number | undefined;
  let lvl: number | undefined;
  for (const st of stats) {
    if (st.type === "remote-inbound-rtp") {
      if (typeof st.roundTripTime === "number") rtt = Math.round(st.roundTripTime * 1000);
      if (typeof st.fractionLost === "number") lost = Math.round(st.fractionLost * 1000) / 10;
      if (typeof st.jitter === "number") jit = Math.round(st.jitter * 1000);
    } else if (st.type === "media-source" && typeof st.audioLevel === "number") {
      lvl = Math.round(st.audioLevel * 1000) / 1000;
    }
  }
  if (rtt === undefined && lost === undefined && jit === undefined && lvl === undefined)
    return null;
  return { rtt, lost, jit, lvl };
}
