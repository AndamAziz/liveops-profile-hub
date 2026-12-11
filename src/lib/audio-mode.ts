/**
 * The phone's audio mode while this device sends its microphone to a LIVE.
 *
 * - Android app (1.0.7+): `KurdTikNative.audio("call")` puts the sound on the loudspeaker
 *   (unless a headset is connected) and lets the volume keys change what you hear; "media"
 *   puts everything back once the mic is given up. Older app versions lack the method.
 * - iPhone (Safari 16.4+ audioSession): "play-and-record" while the mic is live, since the
 *   "playback" session that plays sound with the silent switch on stops the microphone.
 *
 * Several stages may publish at once (a host's own room during a PK), so it is counted.
 */
type AudioBridge = { audio?: (mode: string) => void };

const live = new Set<string>();

function apply(on: boolean) {
  if (typeof window === "undefined") return;
  const bridge = (window as unknown as { KurdTikNative?: AudioBridge }).KurdTikNative;
  if (bridge && typeof bridge.audio === "function") {
    try {
      bridge.audio(on ? "call" : "media");
    } catch {
      /* an app without audio routing */
    }
  }
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
  if (session) {
    const type = on ? "play-and-record" : "playback";
    if (session.type !== type) {
      try {
        session.type = type;
      } catch {
        /* not allowed here */
      }
    }
  }
}

/** Marks the microphone of one stage (by key) as published or given up. */
export function setMicLive(key: string, on: boolean) {
  const before = live.size > 0;
  if (on) live.add(key);
  else live.delete(key);
  const after = live.size > 0;
  if (before !== after) apply(after);
}

/** True while any stage on this page sends the microphone. */
export function micLive() {
  return live.size > 0;
}

/**
 * Call right before asking for the microphone: an iPhone in the "playback" session refuses or
 * silences the microphone, so the session (and the Android app's call mode) switches first and
 * stays switched for a moment after, until the stage reports its published mic track.
 */
export function armMic(key: string) {
  const arm = `${key}#arm`;
  setMicLive(arm, true);
  return () => {
    setTimeout(() => setMicLive(arm, false), 2500);
  };
}
