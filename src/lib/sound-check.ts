/**
 * Watches that the sound of every unmuted microphone on a LIVE stage really arrives on this
 * device (its received bytes keep growing; Opus sends small packets even in silence).
 *
 * - One mic silent for `stall` checks in a row: resubscribe to it once (a stuck subscription).
 * - Two or more mics, all silent again after that: this device's own media connection is
 *   broken, so it reconnects (the caller limits how often).
 *
 * A single quiet mic with others arriving is that person's own problem: no reconnect here,
 * since a host reconnecting would cut their LIVE for everyone.
 */
export type MicSample = { key: string; bytes: number };
export type SoundAction = { kind: "resubscribe"; key: string } | { kind: "reconnect" };

export function createSoundWatch(stall = 3) {
  const seen = new Map<
    string,
    { bytes: number; stalls: number; fixed: boolean; missing: number }
  >();
  return (samples: MicSample[]): SoundAction[] => {
    const actions: SoundAction[] = [];
    const keys = new Set(samples.map((s) => s.key));
    // A mic briefly gone (being resubscribed) keeps its history; one gone for good is dropped.
    for (const [key, e] of seen) if (!keys.has(key) && ++e.missing >= 5) seen.delete(key);
    for (const s of samples) {
      const prev = seen.get(s.key);
      if (!prev) {
        seen.set(s.key, { bytes: s.bytes, stalls: 0, fixed: false, missing: 0 });
        continue;
      }
      prev.missing = 0;
      // A renewed subscription starts its byte count again: only growth since then counts.
      if (s.bytes > prev.bytes) {
        prev.stalls = 0;
        prev.fixed = false;
      } else prev.stalls += 1;
      prev.bytes = s.bytes;
      if (prev.stalls >= stall && !prev.fixed) {
        prev.fixed = true;
        prev.stalls = 0;
        actions.push({ kind: "resubscribe", key: s.key });
      }
    }
    const entries = samples.map((s) => seen.get(s.key)!);
    // Two or more mics all silent: the problem is this device's connection, not one person's.
    if (entries.length > 1 && entries.every((e) => e.fixed && e.stalls >= stall)) {
      for (const e of entries) {
        e.stalls = 0;
        e.fixed = false;
      }
      actions.push({ kind: "reconnect" });
    }
    return actions;
  };
}

/** The device, as the sound report names it: app version, iPhone, Android browser or computer. */
export function deviceKind(ua: string) {
  const app = /KurdTikAndroid\/(\S+)/.exec(ua);
  if (app) return `android-app ${app[1]}`;
  if (/iPhone|iPad/.test(ua)) return "ios";
  if (/Android/.test(ua)) return "android-web";
  return "computer";
}

/** True for the Kurd Tik Android app older than `min` (e.g. "1.0.9"); false for browsers. */
export function androidAppBelow(ua: string, min: string) {
  const app = /KurdTikAndroid\/([0-9.]+)/.exec(ua);
  if (!app) return false;
  const a = (app[1] ?? "").split(".").map(Number);
  const b = min.split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d < 0;
  }
  return false;
}

/** The Android app's media volume is off (from KurdTikNative.audioState, 1.0.8+). */
export function mediaVolumeOff(phone: unknown) {
  const music = (phone as { music?: unknown } | null)?.music;
  return typeof music === "string" && /^0\//.test(music);
}

/**
 * The mic guard's decision for one check of this member's own microphone (LiveStage): what to
 * do so a mic they mean to be heard on really sends sound.
 * - "enable": no track, or LiveKit muted it by itself (a failed restart mutes it).
 * - "restart": the browser ended the track, or the OS kept it silent ("muted") for 6s+.
 * - "resume": sending was paused (LiveKit pauses upstream while the OS mutes the track) but
 *   the track gives sound again.
 */
export type MicGuardState = {
  wanted: boolean;
  hostMuted: boolean;
  hasTrack: boolean;
  muted: boolean;
  ended: boolean;
  paused: boolean;
  osMutedMs: number;
};
export function micGuardAction(s: MicGuardState): "none" | "enable" | "restart" | "resume" {
  if (!s.wanted || s.hostMuted) return "none";
  if (!s.hasTrack) return "enable";
  if (s.ended || s.osMutedMs >= 6000) return "restart";
  if (s.muted) return "enable";
  if (s.paused && s.osMutedMs === 0) return "resume";
  return "none";
}
