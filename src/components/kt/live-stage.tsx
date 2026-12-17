import { useEffect, useRef, useState, type CSSProperties } from "react";
import type {
  Room,
  Participant,
  VideoTrack,
  LocalVideoTrack,
  LocalAudioTrack,
  RemoteAudioTrack,
  RemoteTrackPublication,
} from "livekit-client";
import {
  Mic,
  MicOff,
  RefreshCw,
  Volume2,
  VolumeX,
  Crown,
  Plus,
  ScreenShareOff,
  Coins,
  Coffee,
} from "lucide-react";
import { ScreenShareIcon } from "./room-icons";
import { APK_URL, APP_VERSION } from "./app-badges";
import { holdScreenShare, isSharingScreen } from "@/lib/screen-share";
import { z } from "zod";
import { authenticatedApi } from "@/lib/community-queries";
import { mediaTabId } from "@/lib/media-owner";
import { appUpdateUrl, usePlayApp } from "@/lib/store-build";
import { useI18n } from "@/lib/i18n";
import { compactNumber } from "@/lib/video-queries";
import { publishStage, registerStage } from "@/lib/stage-control";
import { armMic, micLive, setMicLive } from "@/lib/audio-mode";
import {
  audioIn,
  audioQuality,
  listenBufferMs,
  setListenBuffer,
  uplinkQuality,
  type AudioIn,
  type Stat,
} from "@/lib/audio-quality";
import {
  androidAppBelow,
  createSoundWatch,
  deviceKind,
  mediaVolumeOff,
  micGuardAction,
  isAppleMobile,
} from "@/lib/sound-check";
import { duoShape, isTiledLayout, stageView, type StageLayout } from "@/lib/stage-layout";
import {
  BEAUTY_PROCESSOR,
  beautySupported,
  createBeautyProcessor,
  getCameraLook,
  lookNeedsProcessor,
  useBeauty,
} from "@/lib/beauty";
import {
  cameraResolution,
  flipLocalCamera,
  getFacing,
  setFacing,
  sourceTrack,
  tuneCamera,
  useFacing,
} from "@/lib/camera-facing";
import { cameraBitrate, cameraFps, isPhone, publishCodec } from "@/lib/device-heat";
import { Avatar } from "./avatar";
import { GiftArt } from "../gift-art";
import { ReactBubble } from "./stage-reactions";
import type { StageReaction } from "@/lib/stage-reactions";

export type StageMember = {
  id: string;
  name: string;
  avatar: string | null;
  muted?: boolean;
  /** Coins this person has received in the LIVE (shown next to their name). */
  coins?: number;
  /** Host only: their chosen picture, shown behind them while the camera is off. */
  background?: string | null;
  /** The viewer already follows this guest (false shows a small "+" by their name). */
  followed?: boolean | undefined;
  /** A gift this guest just received: shown small next to their coins for a few seconds. */
  gift?: { art: string; key: string } | undefined;
  /** An emoji this person just answered with: shown small on their name label for 3.2s. */
  react?: { emoji: StageReaction; key: string } | undefined;
};

type Sdk = typeof import("livekit-client");

/**
 * LIVE stage: one LiveKit room rendered as TikTok-style tiles — the host, then up to ten guests
 * on mic or camera. Audio-only seats show the member's avatar with a speaking ring. The local
 * member gets mic/camera controls when the server token allows publishing.
 */
/** Connections kept for a few seconds after a stage unmounts, keyed by room and role. */
const parked = new Map<string, { room: Room; sdk: Sdk; timer: ReturnType<typeof setTimeout> }>();

const MAX_SILENT_RETRIES = 4;
/** Why the last connect to a room failed on this device, sent with the next token request. */
const lastErrors = new Map<string, string>();
// When this page took its own stage back after a duplicate kick (see checkElsewhere).
const selfRetakes = new Map<string, number[]>();
function describeError(e: unknown): string {
  if (e instanceof Error) return `${e.name}: ${e.message}`.slice(0, 280);
  return String(e).slice(0, 280);
}

/**
 * Turns the camera on with the chosen filters already attached, so a mask covers the face from
 * the very first frame. A mask never falls back to the plain camera; beauty alone does.
 */
async function enableCamera(r: Room | null | undefined) {
  if (!r) return;
  await startCamera(r);
  // Keep the remembered side true to the camera that really opened (one-camera devices).
  for (const pub of r.localParticipant.videoTrackPublications.values()) {
    const f = (pub.track as LocalVideoTrack | undefined)?.getSourceTrackSettings?.().facingMode;
    if ((f === "user" || f === "environment") && f !== getFacing()) setFacing(f);
  }
}

// A clear 720p picture for everyone (LiveKit's own default sends 720p at ~1.7 Mbps); viewers on
// small tiles still receive a lower simulcast layer. Phones send 24 fps (same bits per frame),
// and H.264 where the device encodes it in hardware (src/lib/device-heat.ts), which keeps
// phones cool on both ends. When the phone or the network is short, keep the picture sharp and
// drop frames instead (WebRTC's "balanced" default lowers the resolution first, which looks
// blurry).
async function cameraPublish() {
  return {
    videoCodec: await publishCodec(),
    videoEncoding: { maxBitrate: cameraBitrate(), maxFramerate: cameraFps() },
    degradationPreference: "maintain-resolution",
  } as const;
}

async function startCamera(r: Room) {
  const look = getCameraLook();
  // The camera chosen last (Go LIVE preview or the flip button): front or back, always opened
  // at the full LIVE size (never the browser's 640x480 default, which looked zoomed and soft).
  const facingMode = getFacing();
  const capture = { facingMode, resolution: cameraResolution() };
  const publish = await cameraPublish();
  if (lookNeedsProcessor(look) && beautySupported()) {
    try {
      await r.localParticipant.setCameraEnabled(
        true,
        { ...capture, processor: createBeautyProcessor() },
        publish,
      );
      await tunePublishedCamera(r);
      return;
    } catch {
      if (look.mask !== "none") return;
    }
  }
  await r.localParticipant.setCameraEnabled(true, capture, publish).catch(() => {});
  await tunePublishedCamera(r);
}

/**
 * How sharp a layer viewers ask for: the screen's real density, but at most 2x on phones.
 * A 3x phone asking 3x for every tile decodes far more video than its eye can see (and runs
 * hot); 2x still gets the full 720p layer for a host filling the screen.
 */
function videoPixelDensity(): number {
  const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const phone =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  return phone ? Math.min(dpr, 2) : dpr;
}

/** Continuous focus/exposure and the main lens's plain zoom on the camera just started. */
async function tunePublishedCamera(r: Room) {
  for (const pub of r.localParticipant.videoTrackPublications.values()) {
    if (pub.source !== "camera") continue;
    const track = pub.track as LocalVideoTrack | undefined;
    if (track) await tuneCamera(sourceTrack(track)).catch(() => {});
  }
}

export function LiveStage({
  roomId,
  host,
  guests,
  selfId,
  publishing,
  startCamera,
  startScreen = false,
  hostMuted = false,
  compact = false,
  silent = false,
  onLeaveSeat,
  onSelect,
  onGift,
  onFollow,
  layout = "panel",
  onRequest,
  onInvite,
  capacity = 10,
  onGuestMic,
  onClosed,
  onPoints,
  away = false,
  labelHost = false,
  hostSound,
  featured = null,
  onHostScreen,
}: {
  roomId: string;
  host: StageMember;
  guests: StageMember[];
  selfId: string;
  publishing: boolean;
  startCamera: boolean;
  /** Gaming mode: offer screen sharing first (browsers only allow it after a tap). */
  startScreen?: boolean;
  /** Whether the host's shared screen fills the top band (gaming), for the room. */
  onHostScreen?: ((on: boolean) => void) | undefined;
  hostMuted?: boolean;
  compact?: boolean;
  /** Mutes this stage's audio for the local viewer (a host muting the PK opponent). */
  silent?: boolean;
  onLeaveSeat?: (() => void) | undefined;
  /** Tapping someone's picture (or video): their profile. */
  onSelect?: ((id: string) => void) | undefined;
  /** Tapping someone's picture: the gift panel for them (TikTok style); their name opens
   *  the profile (onSelect). Falls back to onSelect. */
  onGift?: ((id: string) => void) | undefined;
  /** The small "+" next to a guest's name follows them. */
  onFollow?: ((id: string) => void) | undefined;
  /** How the host and mic guests are arranged (see src/lib/stage-layout.ts). */
  layout?: StageLayout;
  /** Shows a "+ Request" tile that opens the join sheet (viewers with a free seat). */
  onRequest?: (() => void) | undefined;
  /** Host: empty seats in the grid open the guests sheet to invite someone. */
  onInvite?: (() => void) | undefined;
  /** Seats on the stage besides the host; the grid shows free ones as empty slots. */
  capacity?: number;
  /** The media room was closed (the LIVE ended): the room page refreshes and shows the end. */
  onClosed?: (() => void) | undefined;
  /** Host / LIVE admin: take a guest's mic away or give it back (compact PK view). */
  onGuestMic?: ((id: string, mute: boolean) => void) | undefined;
  /** Tapping a guest's coin count: who sent them those coins in this LIVE. */
  onPoints?: ((id: string) => void) | undefined;
  /** The app has been in the background past its grace: drop the media connection until back. */
  away?: boolean;
  /** Show the host's name on their tile too (the other side of a PK). */
  labelHost?: boolean;
  /** A small speaker by the host's name (the other side of a PK): shown while muted, and always
   *  with onToggle for this room's host / LIVE admin, who mutes or unmutes that host here. */
  hostSound?: { muted: boolean; onToggle?: (() => void) | undefined } | undefined;
  /** A mic guest the host made big: they take the host's big place and the host moves to theirs. */
  featured?: string | null;
}) {
  const { t } = useI18n();
  const room = useRef<Room | null>(null);
  const sdk = useRef<Sdk | null>(null);
  const audio = useRef<HTMLDivElement>(null);
  const [version, setVersion] = useState(0);
  // "elsewhere": this account took the same stage in another tab or device (LiveKit keeps one).
  const [state, setState] = useState<
    "connecting" | "connected" | "unavailable" | "elsewhere" | "closed"
  >("connecting");
  const [retry, setRetry] = useState(0);
  // Consecutive failed connects; short drops reconnect silently before anything is shown.
  const [failures, setFailures] = useState(0);
  const [wasConnected, setWasConnected] = useState(false);
  const [blocked, setBlocked] = useState(false);
  // Why the microphone could not start (the LIVE stays listed; viewers just cannot hear).
  const [micError, setMicError] = useState<string | null>(null);
  // Whether this member means to be heard: on when the mic is switched on (or the seat starts
  // with it), off only when they, the host or leaving the seat switch it off. The mic guard
  // below brings back a mic the phone stopped or muted by itself while this is on.
  const micWanted = useRef(false);
  async function disableMic(r: Room | null) {
    micWanted.current = false;
    await r?.localParticipant.setMicrophoneEnabled(false).catch(() => {});
  }
  // One "mic on" at a time: the seat, the Settings switch and the mic guard could otherwise
  // start it twice at once, and LiveKit may then drop the publication it was still making.
  const micStarting = useRef<Promise<void> | null>(null);
  async function enableMic(r: Room | null) {
    if (!r) return;
    micWanted.current = true;
    if (micStarting.current) return micStarting.current;
    const run = startMic(r).finally(() => {
      micStarting.current = null;
    });
    micStarting.current = run;
    return run;
  }
  async function startMic(r: Room) {
    // iPhone: leave the "playback" session first, or Safari refuses or silences the mic.
    const release = armMic(roomId);
    try {
      await r.localParticipant.setMicrophoneEnabled(true);
      // Switched off (or host-muted) while it was starting: leave it off.
      if (!micWanted.current) {
        await r.localParticipant.setMicrophoneEnabled(false).catch(() => {});
        return;
      }
      setMicError(null);
      // The noise filter goes on in the background; the mic already sends meanwhile.
      const lk = sdk.current;
      const mic = lk
        ? r.localParticipant.getTrackPublication(lk.Track.Source.Microphone)
        : undefined;
      void import("@/lib/noise-filter")
        .then((nf) => nf.applyNoiseFilter(mic?.track as LocalAudioTrack | undefined))
        .catch(() => {});
    } catch (e) {
      const name = e instanceof Error ? e.name : "";
      setMicError(
        name === "NotAllowedError" || name === "SecurityError"
          ? "Microphone is blocked. Allow it from the icon in the address bar, then tap Try again."
          : name === "NotFoundError" || name === "OverconstrainedError"
            ? "No microphone was found. Connect one, then tap Try again."
            : name === "NotReadableError" || name === "AbortError"
              ? "Another app is using the microphone. Close it, then tap Try again."
              : "The microphone did not start. Tap Try again.",
      );
    } finally {
      release();
    }
  }
  // A reconnect we started on purpose (a new token, back from the background): no pill for it.
  const [quiet, setQuiet] = useState(false);
  // The server changed what this connection may publish (a seat was granted or taken away).
  const [permissions, setPermissions] = useState(0);
  // Connections on which this member's mic/camera were switched on for their seat.
  const published = useRef(new WeakSet<Room>());
  const bump = () => setVersion((v) => v + 1);
  const onClosedRef = useRef(onClosed);
  onClosedRef.current = onClosed;
  const silentRef = useRef(silent);
  silentRef.current = silent;
  const awayRef = useRef(away);
  awayRef.current = away;
  const hostMutedRef = useRef(hostMuted);
  hostMutedRef.current = hostMuted;
  useEffect(() => {
    audio.current?.querySelectorAll("audio").forEach((el) => {
      el.muted = silent;
    });
  }, [silent]);

  useEffect(() => {
    let disposed = false;
    let current: Room | null = null;
    const sink = audio.current;
    // One connection per room: taking or leaving a seat changes what it publishes, not the
    // connection itself, so nobody drops off the stage while moving on or off the mic.
    const key = roomId;
    setState("connecting");
    // Away (the app closed or in the background): no connection until the page is visible again.
    if (away) {
      setMicLive(key, false);
      const kept = parked.get(key);
      if (kept) {
        parked.delete(key);
        clearTimeout(kept.timer);
        kept.room.removeAllListeners();
        void kept.room.disconnect();
      }
      return undefined;
    }
    function wire(r: Room, lk: Sdk) {
      const E = lk.RoomEvent;
      r.on(E.TrackSubscribed, (track) => {
        if (track.kind === "audio" && sink) {
          // A small sound buffer first, so uneven phone networks never make the voice choppy.
          setListenBuffer(track.receiver, listenBufferMs(micLive()));
          const el = track.attach();
          el.muted = silentRef.current;
          sink.appendChild(el);
        }
        bump();
      })
        .on(E.TrackUnsubscribed, (track) => {
          if (track.kind === "audio") track.detach().forEach((el) => el.remove());
          bump();
        })
        .on(E.AudioPlaybackStatusChanged, () => setBlocked(!r.canPlaybackAudio))
        .on(E.ParticipantPermissionsChanged, (_prev, who) => {
          if (who !== r.localParticipant) return;
          setPermissions((v) => v + 1);
          pendingActions.current.push(`perm:${who.permissions?.canPublish ? "on" : "off"}`);
        })
        .on(E.Reconnecting, () => pendingActions.current.push("rtc-reconnecting"))
        .on(E.Reconnected, () => pendingActions.current.push("rtc-reconnected"))
        .on(E.LocalTrackUnpublished, (pub) => {
          // A mic that disappears while the person means to be heard: note it for the sound
          // report and bring it back at once instead of waiting for the next guard check.
          if (pub.source !== lk.Track.Source.Microphone || !micWanted.current) return;
          pendingActions.current.push("mic-gone");
          setTimeout(() => {
            if (
              micWanted.current &&
              !hostMutedRef.current &&
              room.current === r &&
              r.localParticipant.permissions?.canPublish &&
              !r.localParticipant.getTrackPublication(lk.Track.Source.Microphone)?.track
            )
              void enableMic(r).then(() => pendingActions.current.push("mic-enable"));
          }, 600);
        })
        .on(E.Disconnected, (reason) => {
          if (disposed) return;
          const R = lk.DisconnectReason;
          if (reason === R.DUPLICATE_IDENTITY) {
            // Thrown out as a duplicate: only another page that got a newer token really took
            // this stage. If the newest token is still this page's, the duplicate was its own
            // connection being rebuilt (a network change), so reconnect without a tap.
            setQuiet(true);
            setState("connecting");
            void checkElsewhere().then((own) => {
              if (disposed) return;
              if (own) setRetry((x) => x + 1);
              else setState("elsewhere");
            });
          } else if (reason === R.ROOM_DELETED) {
            // The host ended the LIVE: let the room page close itself instead of retrying.
            setState("closed");
            onClosedRef.current?.();
          } else if (reason !== R.CLIENT_INITIATED) {
            lastErrors.set(key, `disconnected: ${R[reason ?? R.UNKNOWN_REASON] ?? reason}`);
            setQuiet(false);
            setState("unavailable");
          }
        });
      for (const e of [
        E.ParticipantConnected,
        E.ParticipantDisconnected,
        E.TrackMuted,
        E.TrackUnmuted,
        E.TrackPublished,
        E.TrackUnpublished,
        E.LocalTrackPublished,
        E.LocalTrackUnpublished,
        E.ActiveSpeakersChanged,
        E.ParticipantAttributesChanged,
      ])
        r.on(e, bump);
    }
    // True when no other page took this stage (asked at most 3 times a minute, so two pages
    // can never keep taking it from each other).
    async function checkElsewhere(): Promise<boolean> {
      const now = Date.now();
      const recent = (selfRetakes.get(key) ?? []).filter((t) => now - t < 60000);
      if (recent.length >= 3) return false;
      try {
        const raw = await authenticatedApi("media/token", {
          roomId,
          tab: mediaTabId(),
          probe: true,
        });
        const own = z.object({ owner: z.string() }).parse(raw).owner === "this";
        if (own) selfRetakes.set(key, [...recent, now]);
        return own;
      } catch {
        return false;
      }
    }
    async function connect() {
      // The stage switching between solo and PK views remounts; reuse the parked connection so
      // the host never drops off the media server (which would look like leaving the LIVE).
      const kept = parked.get(key);
      if (kept && retry === 0) {
        parked.delete(key);
        clearTimeout(kept.timer);
        const lk = kept.sdk;
        sdk.current = lk;
        current = kept.room;
        room.current = current;
        wire(current, lk);
        for (const p of current.remoteParticipants.values())
          for (const pub of p.audioTrackPublications.values())
            if (pub.track && sink) {
              setListenBuffer(pub.track.receiver, listenBufferMs(micLive()));
              const el = pub.track.attach();
              el.muted = silentRef.current;
              sink.appendChild(el);
            }
        // Already publishing from before the remount: keep the member's own mic/camera choice.
        if (current.localParticipant.trackPublications.size > 0) published.current.add(current);
        setBlocked(!current.canPlaybackAudio);
        setState("connected");
        setFailures(0);
        setQuiet(false);
        setWasConnected(true);
        bump();
        return;
      }
      // A deliberate reconnect (new token, retry): never keep two connections of one account.
      if (kept) {
        parked.delete(key);
        clearTimeout(kept.timer);
        kept.room.removeAllListeners();
        await kept.room.disconnect().catch(() => {});
      }
      if (disposed) return;
      try {
        // The token and the media library load together: joining a LIVE or a PK side is quicker.
        const lastError = lastErrors.get(key);
        const [raw, lk] = await Promise.all([
          authenticatedApi("media/token", {
            roomId,
            tab: mediaTabId(),
            ...(lastError ? { lastError } : {}),
          }),
          import("livekit-client"),
        ]);
        const token = z
          .object({ token: z.string(), url: z.string(), canPublish: z.boolean() })
          .parse(raw);
        if (disposed) return;
        sdk.current = lk;
        // Viewers get the layer that matches their real screen pixels (LiveKit's default counts
        // only 1x on 2x screens, so many phones and computers received the soft 360p layer).
        current = new lk.Room({
          adaptiveStream: { pixelDensity: videoPixelDensity() },
          dynacast: true,
          // Speaking: every mic sends without gaps (no DTX, which cut quiet word starts and
          // ends, soft voices and singing between notes) and with redundant packets (RED), so
          // a packet lost on a phone network is not heard. Applies to screen-share sound too.
          publishDefaults: { dtx: false, red: true },
        });
        room.current = current;
        wire(current, lk);
        // A stuck network attempt gives up sooner (LiveKit waits 15s) so the retry comes quicker.
        await current.connect(token.url, token.token, {
          peerConnectionTimeout: 10000,
          websocketTimeout: 10000,
        });
        lastErrors.delete(key);
        if (disposed) {
          await current.disconnect();
          return;
        }
        setBlocked(!current.canPlaybackAudio);
        setState("connected");
        setFailures(0);
        setQuiet(false);
        setWasConnected(true);
        bump();
      } catch (e) {
        if (disposed) return;
        // The LIVE is over or no longer open to this account: no point retrying.
        if (e instanceof Error && /^Action not permitted|^reason:/.test(e.message)) {
          setState("closed");
          onClosedRef.current?.();
        } else {
          lastErrors.set(key, describeError(e));
          setQuiet(false);
          setState("unavailable");
        }
      }
    }
    void connect();
    return () => {
      disposed = true;
      room.current = null;
      sink?.replaceChildren();
      const r = current;
      const lk = sdk.current;
      if (!r) return;
      r.removeAllListeners();
      if (!awayRef.current && lk && r.state === lk.ConnectionState.Connected && !parked.has(key)) {
        parked.set(key, {
          room: r,
          sdk: lk,
          timer: setTimeout(() => {
            parked.delete(key);
            setMicLive(key, false);
            void r.disconnect();
          }, 4000),
        });
      } else {
        setMicLive(key, false);
        void r.disconnect();
      }
    };
  }, [roomId, retry, away]);

  // Taking a seat switches the mic (and camera) on over the same connection once the server
  // allows it; leaving switches them off. Only if the permission never arrives (an old
  // server, or the connection was elsewhere) does it reconnect with a publishing token.
  useEffect(() => {
    const r = room.current;
    if (!r || state !== "connected") return undefined;
    if (publishing) {
      if (published.current.has(r)) return undefined;
      if (!r.localParticipant.permissions?.canPublish) {
        const timer = setTimeout(() => {
          setQuiet(true);
          setRetry((x) => x + 1);
        }, 4000);
        return () => clearTimeout(timer);
      }
      published.current.add(r);
      void (async () => {
        if (!hostMuted) await enableMic(r);
        if (startCamera) await enableCamera(r);
        bump();
      })();
    } else if (published.current.has(r)) {
      published.current.delete(r);
      void (async () => {
        await r.localParticipant.setScreenShareEnabled(false).catch(() => {});
        await r.localParticipant.setCameraEnabled(false).catch(() => {});
        await disableMic(r).catch(() => {});
        // A muted track keeps the microphone open (and the phone in call mode): give the
        // tracks back entirely, so a viewer again hears the LIVE with normal media sound.
        for (const pub of [...r.localParticipant.trackPublications.values()])
          if (pub.track) await r.localParticipant.unpublishTrack(pub.track, true).catch(() => {});
        bump();
      })();
    }
    return undefined;
    // startCamera/hostMuted only shape the first publish of a seat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publishing, state, permissions]);

  // Phones: switching to another app (or the Android app's floating window) pauses the camera
  // (the browser stops it anyway) but keeps the connection and the voice, and marks this
  // publisher away (participant attribute kt_away), so viewers see "LIVE paused" instead of a
  // frozen picture; coming back turns the camera on again and clears the mark, or reconnects
  // at once if the phone dropped the connection meanwhile. A computer's hidden tab is not away.
  useEffect(() => {
    let paused = false;
    let hidden = false;
    let floating = false;
    function markAway(r: Room | null, on: boolean) {
      const lk = sdk.current;
      if (!r || !lk || r.state !== lk.ConnectionState.Connected) return;
      const lp = r.localParticipant;
      if (!lp.permissions?.canUpdateMetadata) return;
      if ((lp.attributes?.["kt_away"] === "1") === on) return;
      void lp.setAttributes({ kt_away: on ? "1" : "" }).catch(() => {});
    }
    async function apply() {
      const r = room.current;
      const lk = sdk.current;
      if (!lk) return;
      const cam = r?.localParticipant.getTrackPublication(lk.Track.Source.Camera)?.track as
        LocalVideoTrack | undefined;
      // Only phones stop the camera in the background; a computer keeps it running, and
      // while sharing the screen the page is hidden on purpose.
      const phone = window.matchMedia?.("(pointer: coarse)").matches ?? false;
      if ((hidden && phone && !isSharingScreen()) || floating) {
        markAway(r, true);
        if (!isSharingScreen() && cam && !cam.isMuted) {
          paused = true;
          await cam.mute().catch(() => {});
          bump();
        }
        return;
      }
      if (hidden) return;
      if (!r || r.state === lk.ConnectionState.Disconnected) {
        setQuiet(true);
        setFailures(0);
        setRetry((x) => x + 1);
        return;
      }
      markAway(r, false);
      if (paused && cam) {
        paused = false;
        if (sourceTrack(cam)?.readyState === "ended") await cam.restartTrack().catch(() => {});
        await cam.unmute().catch(() => {});
        bump();
      }
    }
    const onVisibility = () => {
      hidden = document.visibilityState === "hidden";
      void apply();
    };
    const onPip = (event: Event) => {
      floating = Boolean((event as CustomEvent<boolean>).detail);
      void apply();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("kt-pip", onPip);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("kt-pip", onPip);
    };
  }, []);

  // Retry a dropped or failed connection on its own, quickly at first (0.5s, 1s, 2s, 4s), then
  // every 8s for as long as the stage is open: the Reconnect button only makes it immediate.
  useEffect(() => {
    if (state !== "unavailable") return;
    const timer = setTimeout(
      () => {
        setFailures((f) => f + 1);
        setRetry((r) => r + 1);
      },
      failures < MAX_SILENT_RETRIES ? 500 * 2 ** failures : 8000,
    );
    // The network coming back reconnects at once instead of waiting out the backoff.
    const online = () => {
      clearTimeout(timer);
      setFailures(0);
      setRetry((r) => r + 1);
    };
    window.addEventListener("online", online);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", online);
    };
  }, [state, failures]);

  // The room's Settings sheet switches the camera and microphone through this registration.
  useEffect(() => {
    if (!publishing) return;
    return registerStage(roomId, {
      mic: async (on) => {
        if (on) await enableMic(room.current);
        else {
          await disableMic(room.current).catch(() => {});
          setMicError(null);
        }
        bump();
      },
      camera: async (on) => {
        if (on) await enableCamera(room.current);
        else await room.current?.localParticipant.setCameraEnabled(false).catch(() => {});
        bump();
      },
      flip: () => flipCamera(),
    });
  }, [roomId, publishing]);

  // A permission prompt that is never answered leaves nothing published (and no error): after
  // 10s on stage with no track, the publisher is told why nobody can hear them.
  useEffect(() => {
    if (!publishing || state !== "connected" || hostMuted) return;
    const timer = setTimeout(() => {
      const r = room.current;
      if (r && r.localParticipant.trackPublications.size === 0)
        setMicError(
          (e) =>
            e ??
            "Allow the microphone when the browser asks (or from the address bar), then tap Try again.",
        );
    }, 10000);
    return () => clearTimeout(timer);
  }, [publishing, state, hostMuted, version]);

  // While this stage sends a microphone track the phone is in call mode: the Android app puts
  // the sound on the loudspeaker and the volume keys on it, iPhone keeps "play-and-record".
  useEffect(() => {
    const r = room.current;
    const lk = sdk.current;
    const mic =
      !!r &&
      !!lk &&
      state === "connected" &&
      !!r.localParticipant.getTrackPublication(lk.Track.Source.Microphone)?.track;
    setMicLive(roomId, mic);
  }, [roomId, state, version]);

  // A browser that blocked autoplay plays the LIVE's sound at the next tap anywhere (a tap is
  // the gesture it waits for), not only on the "Tap to hear" button.
  useEffect(() => {
    if (!blocked) return undefined;
    const unlock = () =>
      void room.current
        ?.startAudio()
        .then(() => setBlocked(!room.current?.canPlaybackAudio))
        .catch(() => {});
    for (const type of ["pointerdown", "touchend", "keydown"])
      window.addEventListener(type, unlock, { capture: true, passive: true });
    return () => {
      for (const type of ["pointerdown", "touchend", "keydown"])
        window.removeEventListener(type, unlock, { capture: true });
    };
  }, [blocked]);

  // Every unmuted microphone on the stage must really be heard here: each 4s the received
  // sound is checked (a stuck subscription is renewed, a dead connection reconnected at most
  // every 5 minutes, never on iPhone) and a paused player is started again. A short sound report (what arrives
  // from each mic, how the phone plays it) goes to the server once per connection and after
  // each repair, so a "can't hear" case can be traced to its cause.
  const repairedAt = useRef(0);
  // The phone's media volume is off while there is a LIVE to hear (Android app 1.0.8+).
  const [mediaOff, setMediaOff] = useState(false);
  // Android app older than the sound fixes: on the mic it may hear nobody (volume keys, earpiece).
  const [oldApp, setOldApp] = useState(false);
  // The Google Play build sends that update to its Play Store page, never to our site's APK.
  const playApp = usePlayApp();
  useEffect(() => {
    if (!publishing || typeof navigator === "undefined") return;
    if (!androidAppBelow(navigator.userAgent, APP_VERSION)) return;
    if (sessionStorage.getItem("kt-old-app-note")) return;
    setOldApp(true);
  }, [publishing]);
  // Kept across reconnects, so the repair that caused a reconnect is still reported after it.
  const pendingActions = useRef<string[]>([]);
  const lastReport = useRef(0);
  useEffect(() => {
    if (state !== "connected" || silent) return undefined;
    const watch = createSoundWatch(3);
    const startedAt = Date.now();
    let reported = false;
    let busy = false;
    // The mics heard last time: a new or departed mic sends a fresh report once it has settled,
    // so a guest who joins later is in the log too (and a long LIVE reports every 90s).
    let micSet = "";
    let settled = 0;
    // Each voice's counters at the last report: the report says how it sounded since then.
    const lastIn = new Map<string, AudioIn>();
    const timer = setInterval(async () => {
      const r = room.current;
      const lk = sdk.current;
      if (busy || !r || !lk || document.visibilityState === "hidden") return;
      busy = true;
      try {
        const mics: {
          key: string;
          pub: RemoteTrackPublication;
          id: string;
          bytes: number;
          level: number;
          el: string;
          stats: AudioIn | null;
        }[] = [];
        // The buffer floor follows this device: smaller while it is on a mic (a conversation).
        const buffer = listenBufferMs(micLive());
        for (const p of r.remoteParticipants.values()) {
          const pub = p.getTrackPublication(lk.Track.Source.Microphone) as
            RemoteTrackPublication | undefined;
          if (!pub || pub.isMuted) continue;
          // A mic not subscribed (or without its track yet) still counts, as silent.
          if (!pub.isSubscribed) pub.setSubscribed(true);
          const track = pub.isSubscribed ? (pub.track as RemoteAudioTrack | undefined) : undefined;
          setListenBuffer(track?.receiver, buffer);
          let bytes = 0;
          let level = 0;
          let quality: AudioIn | null = null;
          const stats = await track?.receiver?.getStats().catch(() => undefined);
          stats?.forEach((st) => {
            if (st.type === "inbound-rtp") {
              bytes = Number(st.bytesReceived ?? 0);
              level = Number(st.audioLevel ?? 0);
              quality = audioIn(st as Stat);
            }
          });
          const el = track?.attachedElements[0] as HTMLMediaElement | undefined;
          if (el && el.paused && !el.muted) void el.play().catch(() => setBlocked(true));
          mics.push({
            key: `${p.identity}:${pub.trackSid}`,
            pub,
            id: p.identity.slice(0, 8),
            bytes,
            level: Math.round(level * 1000) / 1000,
            el: !el ? "none" : el.muted ? "muted" : el.paused ? "paused" : "playing",
            stats: quality,
          });
        }
        const bridge = (window as unknown as { KurdTikNative?: { audioState?: () => string } })
          .KurdTikNative;
        let phone: unknown = null;
        try {
          phone = bridge?.audioState ? JSON.parse(bridge.audioState()) : null;
        } catch {
          phone = null;
        }
        setMediaOff(mics.length > 0 && mediaVolumeOff(phone));
        const actions = watch(mics.map(({ key, bytes }) => ({ key, bytes })));
        const done: string[] = [];
        for (const a of actions) {
          if (a.kind === "resubscribe") {
            const m = mics.find((x) => x.key === a.key);
            if (!m) continue;
            m.pub.setSubscribed(false);
            setTimeout(() => m.pub.setSubscribed(true), 400);
            done.push(`resubscribe:${m.id}`);
          } else if (!isAppleMobile() && Date.now() - repairedAt.current > 300000) {
            // Never on iPhone (Safari restores its own connection; a forced reconnect there
            // is heard as a cut), elsewhere at most every 5 minutes.
            repairedAt.current = Date.now();
            done.push("reconnect");
          }
        }
        // Repairs wait for the next report the server accepts (one per 20s per person).
        pendingActions.current.push(...done);
        const ids = mics
          .map((m) => m.id)
          .sort()
          .join(",");
        if (ids !== micSet) {
          micSet = ids;
          settled = 0;
        } else settled += 1;
        const due =
          pendingActions.current.length > 0 ||
          (!reported && Date.now() - startedAt > 15000 && (mics.length > 0 || publishing)) ||
          (reported && settled === 3 && mics.length > 0) ||
          (mics.length > 0 && Date.now() - lastReport.current > 90000);
        if (due && Date.now() - lastReport.current > 21000) {
          reported = true;
          lastReport.current = Date.now();
          const actions = pendingActions.current.splice(0);
          const local = r.localParticipant.getTrackPublication(lk.Track.Source.Microphone);
          // How each voice sounded here since the last report (loss, guessed sound, buffer).
          const heard = mics.map(({ id, bytes, level, el, key, stats }) => {
            if (!stats) return { id, bytes, level, el };
            const q = audioQuality(lastIn.get(key), stats);
            lastIn.set(key, stats);
            return { id, bytes, level, el, q };
          });
          for (const key of lastIn.keys()) if (!mics.some((m) => m.key === key)) lastIn.delete(key);
          // This device's own mic as the media server gets it.
          let up: ReturnType<typeof uplinkQuality> = null;
          if (local?.track && !local.isMuted) {
            const sent = await local.track.sender?.getStats().catch(() => undefined);
            if (sent) {
              const all: Stat[] = [];
              sent.forEach((st) => all.push(st as Stat));
              up = uplinkQuality(all);
            }
          }
          const report = {
            device: deviceKind(navigator.userAgent),
            role: publishing ? (host.id === selfId ? "host" : "guest") : "viewer",
            canPlay: r.canPlaybackAudio,
            blocked,
            myMic: !local?.track ? "none" : local.isMuted ? "muted" : "on",
            // Why an "on" mic may still send nothing (the mic guard's view of it).
            micRaw: !local?.track
              ? undefined
              : {
                  wanted: micWanted.current,
                  state: sourceTrack(local.track)?.readyState,
                  osMuted: sourceTrack(local.track)?.muted,
                  noise: noiseState.current,
                  paused: local.track.isUpstreamPaused,
                },
            mics: heard,
            up: up ?? undefined,
            buffer,
            speakers: r.remoteParticipants.size,
            actions,
            phone,
          };
          // The server keeps reports up to 6000 characters: the details go first if needed.
          if (JSON.stringify(report).length > 4800)
            report.mics = heard.map(({ id, bytes, level, el }) => ({ id, bytes, level, el }));
          void authenticatedApi("live/interactions", {
            op: "media_report",
            roomId,
            report,
          }).catch(() => {});
        }
        if (done.includes("reconnect")) {
          setQuiet(true);
          setRetry((x) => x + 1);
        }
      } finally {
        busy = false;
      }
    }, 4000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, silent, roomId, publishing]);

  // A side this LIVE muted (PK) plays nothing: say so once in the sound log, so a "can't hear
  // that host" report shows it was a mute and not a broken connection.
  useEffect(() => {
    if (state !== "connected" || !silent) return undefined;
    const timer = setTimeout(() => {
      void authenticatedApi("live/interactions", {
        op: "media_report",
        roomId,
        report: {
          device: deviceKind(navigator.userAgent),
          role: publishing ? (host.id === selfId ? "host" : "guest") : "viewer",
          silent: true,
          mics: [],
          actions: [],
        },
      }).catch(() => {});
    }, 5000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, silent, roomId]);

  // The noise filter's model loads as soon as this member may speak, so their mic is clean
  // from its first word; its state goes into the sound report.
  const noiseState = useRef("off:not-started");
  const noiseMod = useRef<typeof import("@/lib/noise-filter") | null>(null);
  useEffect(() => {
    if (!publishing) return undefined;
    let live = true;
    let cleanup = () => {};
    void import("@/lib/noise-filter")
      .then((nf) => {
        noiseMod.current = nf;
        nf.preloadNoiseFilter();
        const read = () => {
          if (live) noiseState.current = nf.noiseFilterState();
        };
        read();
        const timer = setInterval(read, 5000);
        cleanup = () => clearInterval(timer);
      })
      .catch(() => {});
    return () => {
      live = false;
      cleanup();
    };
  }, [publishing]);

  // A LIVE page hidden (a computer's tab behind a game or another window, a phone's app in the
  // background): the browser throttles it, and the noise filter's audio processing there once
  // left a host sending silence for everyone while they talked. While hidden the plain
  // microphone goes out (the browser's own noise suppression stays on); the filter comes back
  // when the page is shown again. This runs on the visibility event itself, since timers
  // barely run in a hidden page.
  useEffect(() => {
    if (state !== "connected" || !publishing) return undefined;
    // A phone coming back from the background first settles its sound (the Android app puts
    // the call audio back, iPhone its session): the filter returns a moment later, on a fresh
    // audio context, while the plain mic already sends.
    let back: ReturnType<typeof setTimeout> | null = null;
    const micTrack = () => {
      const r = room.current;
      const lk = sdk.current;
      if (!r || !lk) return undefined;
      return r.localParticipant.getTrackPublication(lk.Track.Source.Microphone)?.track as
        LocalAudioTrack | undefined;
    };
    const onVisibility = () => {
      if (back) clearTimeout(back);
      back = null;
      const track = micTrack();
      if (!track) return;
      if (document.visibilityState === "hidden") {
        if (track.getProcessor()) {
          void track
            .stopProcessor()
            .then(() => {
              noiseMod.current?.noiseFilterDropped("hidden-tab");
              pendingActions.current.push("noise-off-hidden");
            })
            .catch(() => {});
        }
        return;
      }
      const apply = () => {
        back = null;
        const now = micTrack();
        if (!now || now.getProcessor() || !micWanted.current) return;
        if (document.visibilityState !== "visible") return;
        void import("@/lib/noise-filter").then((nf) => nf.applyNoiseFilter(now)).catch(() => {});
      };
      if (track.getProcessor() || !micWanted.current) return;
      if (isPhone()) back = setTimeout(apply, 1500);
      else apply();
    };
    document.addEventListener("visibilitychange", onVisibility);
    onVisibility();
    return () => {
      if (back) clearTimeout(back);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [state, publishing]);

  // Mic guard: a phone can stop or mute the microphone by itself (a call, another app taking
  // the mic, iPhone audio interruptions, Android pausing a background page); LiveKit then
  // mutes the track or pauses sending, and the person still thinks they are on the mic while
  // nobody hears them. Every 3s, while they mean to be heard, a stopped or muted mic is started
  // again and paused sending is resumed; after three failed starts in a row the
  // "Your microphone is off" notice with Try again is shown instead.
  useEffect(() => {
    if (state !== "connected" || !publishing) return undefined;
    let osMutedSince = 0;
    let fails = 0;
    let lastTry = 0;
    let busy = false;
    const timer = setInterval(async () => {
      const r = room.current;
      const lk = sdk.current;
      if (busy || !r || !lk || (document.visibilityState === "hidden" && isPhone())) return;
      if (!r.localParticipant.permissions?.canPublish) return;
      const pub = r.localParticipant.getTrackPublication(lk.Track.Source.Microphone);
      const track = pub?.track;
      // The microphone itself, not the noise filter's output (which never ends or mutes).
      const ms = sourceTrack(track);
      // A noise filter whose audio context the phone stopped (and would not wake) sends
      // silence: take it off, so the plain microphone is heard again.
      const nf = noiseMod.current;
      if (track && nf && track.getProcessor() && nf.noiseFilterStoppedMs() > 4000) {
        busy = true;
        try {
          await (track as LocalAudioTrack).stopProcessor();
          nf.noiseFilterDropped("context-stopped");
          pendingActions.current.push("noise-off");
        } catch {
          /* try again next check */
        } finally {
          busy = false;
        }
        return;
      }
      if (ms?.muted) osMutedSince ||= Date.now();
      else osMutedSince = 0;
      const action = micGuardAction(
        {
          wanted: micWanted.current,
          hostMuted: hostMutedRef.current,
          hasTrack: !!track,
          muted: !!pub?.isMuted,
          ended: ms?.readyState === "ended",
          paused: !!track?.isUpstreamPaused,
          osMutedMs: osMutedSince ? Date.now() - osMutedSince : 0,
        },
        isAppleMobile(),
      );
      if (action === "none") {
        if (track && !pub?.isMuted && ms?.readyState === "live") fails = 0;
        // A noise filter that took itself off (stopped, stalled or silent) is tried again a
        // while later, while the mic is on and the page is shown.
        if (
          track &&
          nf &&
          micWanted.current &&
          !pub?.isMuted &&
          !track.getProcessor() &&
          document.visibilityState === "visible" &&
          nf.noiseFilterRetryDue()
        ) {
          void nf.applyNoiseFilter(track as LocalAudioTrack).catch(() => {});
        }
        return;
      }
      if (fails >= 3 || Date.now() - lastTry < 5000) return;
      busy = true;
      lastTry = Date.now();
      try {
        if (action === "resume") await track?.resumeUpstream();
        else if (action === "restart" && track) {
          const release = armMic(roomId);
          try {
            await track.restartTrack();
          } finally {
            release();
          }
          if (pub?.isMuted) await r.localParticipant.setMicrophoneEnabled(true);
        } else await enableMic(r);
        pendingActions.current.push(`mic-${action}`);
        const again = r.localParticipant.getTrackPublication(lk.Track.Source.Microphone);
        fails = again?.track && !again.isMuted ? 0 : fails + 1;
      } catch {
        fails += 1;
      } finally {
        busy = false;
        osMutedSince = 0;
        if (fails >= 3) setMicError("The microphone stopped. Tap Try again.");
        bump();
      }
    }, 3000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, publishing, roomId]);

  // A host mute takes the microphone away at once (the server also revokes it in LiveKit).
  useEffect(() => {
    if (hostMuted) void disableMic(room.current).catch(() => {});
  }, [hostMuted]);

  const lk = sdk.current;
  const live = room.current;
  const participant = (id: string): Participant | undefined =>
    !live ? undefined : id === selfId ? live.localParticipant : live.remoteParticipants.get(id);
  const trackOf = (p: Participant | undefined, source: "camera" | "screen") => {
    if (!p || !lk) return undefined;
    const pub = p.getTrackPublication(
      source === "camera" ? lk.Track.Source.Camera : lk.Track.Source.ScreenShare,
    );
    return pub && !pub.isMuted && pub.track ? (pub.track as VideoTrack) : undefined;
  };
  const videoOf = (p: Participant | undefined) => trackOf(p, "camera");
  // A publisher whose app is in the background (see the visibility effect above).
  const awayOf = (p: Participant | undefined) => p?.attributes?.["kt_away"] === "1";
  const screenOf = (p: Participant | undefined) => trackOf(p, "screen");
  const micOn = (p: Participant | undefined) => {
    if (!p || !lk) return false;
    const pub = p.getTrackPublication(lk.Track.Source.Microphone);
    return Boolean(pub && !pub.isMuted);
  };
  // A PK side with mic guests is a team, TikTok style: the host on top and the guests in equal
  // tiles below them (up to four), each with their name and coins.
  const team = compact && guests.length > 0;
  // The host may make one mic guest big (live_rooms.featured_user_id): that guest takes the
  // big place and the host takes theirs; the PK team view always keeps the host on top.
  const feat = !compact && featured ? guests.find((g) => g.id === featured) : undefined;
  const lead = feat ?? host;
  const rest = feat ? [host, ...guests.filter((g) => g.id !== feat.id)] : guests;
  const members = compact ? [host, ...guests.slice(0, team ? 4 : 0)] : [lead, ...rest];
  const self = participant(selfId);
  // The host gone from the media room for a few seconds (app closed by the phone, a dropped
  // network) reads as paused too, TikTok style, until they are back or the LIVE ends.
  const hostHere = Boolean(participant(host.id));
  const [hostAbsent, setHostAbsent] = useState(false);
  useEffect(() => {
    if (host.id === selfId || state !== "connected" || hostHere) {
      setHostAbsent(false);
      return;
    }
    const timer = setTimeout(() => setHostAbsent(true), 5000);
    return () => clearTimeout(timer);
  }, [hostHere, state, host.id, selfId]);
  const selfCamera = Boolean(videoOf(self));
  const selfMic = micOn(self);
  const selfScreen = Boolean(screenOf(self));
  // While this page shares its screen, the room never counts as away (see community-room).
  useEffect(() => (selfScreen ? holdScreenShare() : undefined), [selfScreen]);
  const onStage = publishing && state === "connected";
  // Beauty look (Settings switch, remembered on this device) on the camera you publish.
  const beauty = useBeauty();
  const facing = useFacing();
  const beautyBusy = useRef(false);
  useEffect(() => {
    const lkNow = sdk.current;
    if (!publishing || !selfCamera || !lkNow || beautyBusy.current) return;
    const track = room.current?.localParticipant.getTrackPublication(lkNow.Track.Source.Camera)
      ?.track as LocalVideoTrack | undefined;
    if (!track) return;
    const on = track.getProcessor()?.name === BEAUTY_PROCESSOR;
    if (on === (beauty && beautySupported())) return;
    beautyBusy.current = true;
    void (on ? track.stopProcessor() : track.setProcessor(createBeautyProcessor()))
      // A failure is not retried in a loop: only a later change (camera, switch) tries again.
      // With a mask chosen the camera is paused instead, so the face is never sent.
      .then(bump, () => {
        if (getCameraLook().mask !== "none") void track.mute().then(bump, () => {});
      })
      .finally(() => {
        beautyBusy.current = false;
      });
  }, [beauty, publishing, selfCamera, version]);
  useEffect(() => {
    if (publishing)
      publishStage(roomId, {
        ready: state === "connected",
        mic: selfMic,
        camera: selfCamera,
        micLocked: Boolean(hostMuted),
      });
  });
  const canShareScreen =
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getDisplayMedia === "function";
  const [screenError, setScreenError] = useState("");
  async function toggleScreen() {
    setScreenError("");
    try {
      await room.current?.localParticipant.setScreenShareEnabled(!selfScreen, {
        audio: true,
        selfBrowserSurface: "exclude",
        surfaceSwitching: "include",
        systemAudio: "include",
      });
      bump();
    } catch {
      setScreenError(t("Screen sharing was cancelled or is not allowed"));
    }
  }

  async function flipCamera() {
    const sdkNow = sdk.current;
    const pub = sdkNow
      ? room.current?.localParticipant.getTrackPublication(sdkNow.Track.Source.Camera)
      : undefined;
    const track = pub?.track as LocalVideoTrack | undefined;
    if (track) await flipLocalCamera(track).catch(() => {});
    bump();
  }
  const unmuteSelf = () => void enableMic(room.current).then(bump);
  // The host's own mic/camera switches live in the room's Settings; guests keep them on the stage.
  const guestTools = Boolean(onLeaveSeat);
  const hostP = participant(host.id);
  const hostMicOff = state === "connected" && Boolean(hostP) && !micOn(hostP);
  const hostIsSelf = host.id === selfId;
  // Overlay layouts keep the host full screen with guests floating on top; tiled ones
  // (grid, fixed, spotlight) put everyone in tiles near the top with the chat below.
  const leadScreen = !compact && Boolean(screenOf(participant(lead.id)));
  // "Full screen" turns into equal tall tiles while someone is on the mic (see stageView).
  const view = compact ? layout : stageView(layout, guests.length, leadScreen);
  const duo = view === "duo";
  const tiled = isTiledLayout(view);
  const panel = !tiled && !compact;
  // The host's shared screen gets its own 16:9 band at the top with the mic guests in a row below.
  const hostScreen = panel && leadScreen;
  const screenReport = useRef(onHostScreen);
  screenReport.current = onHostScreen;
  useEffect(() => {
    screenReport.current?.(hostScreen);
  }, [hostScreen]);
  useEffect(() => () => screenReport.current?.(false), []);
  // i is the tile's place (0: the big one); host-only behaviour follows the person, not the place.
  const tile = (m: StageMember, i: number) => {
    const p = participant(m.id);
    const isHost = m.id === host.id;
    return (
      <StageTile
        key={m.id}
        member={m}
        index={isHost ? 0 : Math.max(i, 1)}
        big={i === 0}
        video={screenOf(p) ?? videoOf(p)}
        pip={screenOf(p) ? videoOf(p) : undefined}
        screen={Boolean(screenOf(p))}
        mirror={m.id === selfId && facing === "user"}
        speaking={Boolean(p?.isSpeaking)}
        paused={awayOf(p) || (isHost && hostAbsent)}
        micOff={m.muted || (p ? !micOn(p) : false)}
        // The host's own mic-off icon sits on their tile in tiled layouts (like the guests');
        // full-screen layouts show it as the small icon under the header instead.
        showMic={!isHost || tiled}
        onUnmute={
          m.id === selfId && !m.muted && onStage && (isHost ? tiled : !hostMuted)
            ? unmuteSelf
            : undefined
        }
        own={
          m.id === selfId && !isHost && onStage && !compact && guestTools
            ? {
                mic: selfMic,
                locked: hostMuted,
                onMic: () =>
                  void (
                    selfMic ? disableMic(room.current).catch(() => {}) : enableMic(room.current)
                  )?.then(bump),
              }
            : undefined
        }
        sound={isHost ? hostSound : undefined}
        showLabel={compact ? i > 0 || labelHost : panel ? i > 0 || !isHost : members.length > 1}
        onSelect={onSelect}
        onName={onGift ?? onSelect}
        onPoints={onPoints}
        onMic={
          isHost
            ? undefined
            : team && m.id === selfId
              ? // Your own team tile: your mic switch (unless the host has taken it away).
                !m.muted && onStage
                ? () =>
                    void (
                      micOn(p) ? disableMic(room.current).catch(() => {}) : enableMic(room.current)
                    )?.then(bump)
                : undefined
              : onGuestMic && (team || !compact) && m.id !== selfId
                ? () => onGuestMic(m.id, !m.muted)
                : undefined
        }
        onFollow={
          onFollow && !isHost && m.id !== selfId && m.followed === false
            ? () => onFollow(m.id)
            : undefined
        }
      />
    );
  };
  // Grid with guests, TikTok style: host and first guest large, the rest in a 4-column grid,
  // topped up with empty seats ("+ Request" for viewers, "+ Invite" for the host).
  const tiktokGrid = !panel && !compact && guests.length > 0;
  // Fill the last row with free seats: 4 per row below the big tiles, or 3 per row in "fixed".
  const perRow = view === "fixed" ? 3 : 4;
  const smalls =
    view === "fixed" ? guests.length + 1 : view === "spotlight" ? guests.length : guests.length - 1;
  // Duo tiles have no empty seats: only the people on the stage, each in an equal tall tile.
  const duoFit = duoShape(members.length);
  const free =
    tiktokGrid && !duo
      ? Math.max(
          0,
          Math.min(
            Math.max(perRow * (view === "fixed" ? 2 : 1), Math.ceil(smalls / perRow) * perRow) -
              smalls,
            capacity - guests.length,
          ),
        )
      : 0;
  // The grid always fits the stage's height: its height in rows of small (square) tiles, so the
  // grid can narrow itself and every seat stays whole (styles: --g-cols / --g-rows).
  // Spotlight: the host is 4:3 wide, or 2:1 once three rows of guests sit under them.
  const spotHost = smalls + free > 8 ? 2 : 3;
  const gridRows =
    view === "fixed"
      ? Math.ceil((smalls + free) / 3)
      : view === "spotlight"
        ? spotHost + Math.ceil((smalls + free) / 4)
        : 2 + Math.ceil(Math.max(0, smalls + free) / 4);
  // Full screen shows only the host; a guest still sees their own small tile (with its mic switch).
  // With a guest made big, the host keeps a small tile there too.
  const sideGuests =
    view === "full" ? rest.filter((g) => g.id === selfId || (feat && g.id === host.id)) : rest;
  const round = view === "roundtable" && !hostScreen;
  // The side column always fits everyone on the mic (up to ten): one column up to four tiles,
  // then two, each tile as big as the column's height allows (styles: .kt-stage-side.is-fit).
  const sideFit = (n: number) => {
    const cols = n > 4 ? 2 : 1;
    return {
      "--cols": cols,
      "--rows": Math.max(1, Math.ceil(n / cols)),
      "--thmax": cols > 1 ? "88px" : "112px",
    };
  };
  const sideTile = (g: StageMember) => tile(g, rest.indexOf(g) + 1);
  const emptySeat = (i: number) =>
    onRequest || onInvite ? (
      <button
        key={`free-${i}`}
        type="button"
        className="kt-tile kt-tile-request kt-tile-free"
        onClick={onRequest ?? onInvite}
      >
        <Plus size={20} />
        <span>{t(onRequest ? "Request" : "Invite")}</span>
      </button>
    ) : (
      <span key={`free-${i}`} className="kt-tile kt-tile-free is-idle" aria-hidden="true">
        <i />
      </span>
    );
  const request = onRequest && !compact && (
    <button type="button" className="kt-tile kt-tile-request" onClick={onRequest}>
      <Plus size={22} />
      <span>{t("Request")}</span>
    </button>
  );

  return (
    <section
      className={`kt-stage ${compact ? "is-compact" : ""} is-${panel ? "panel" : "grid"} is-layout-${compact ? "compact" : view} ${hostScreen ? "has-screen" : ""} ${tiktokGrid ? "is-tiktok" : ""} ${team ? "is-team" : ""}`}
      data-count={panel ? 1 : members.length + (request ? 1 : 0)}
      style={
        tiktokGrid
          ? duo
            ? ({
                "--g-cols": duoFit.cols,
                "--g-rows": duoFit.rows,
                "--d-aspect": duoFit.aspect,
              } as CSSProperties)
            : ({
                "--g-cols": perRow,
                "--g-rows": Math.max(1, gridRows),
                "--g-host": `4 / ${spotHost}`,
              } as CSSProperties)
          : undefined
      }
      data-guests={team ? members.length - 1 : undefined}
      data-people={duo ? members.length : undefined}
      aria-label={t("LIVE")}
    >
      <div className="kt-stage-grid">
        {panel ? tile(lead, 0) : members.map(tile)}
        {tiktokGrid ? Array.from({ length: free }, (_, i) => emptySeat(i)) : !panel && request}
      </div>
      {panel &&
        (round ? (
          // Roundtable: guests as small circles down both sides, alternating end / start.
          <>
            <div className="kt-stage-side is-round is-end">
              {request}
              {rest.filter((_, i) => i % 2 === 0).map(sideTile)}
            </div>
            <div className="kt-stage-side is-round is-start">
              {rest.filter((_, i) => i % 2 === 1).map(sideTile)}
            </div>
          </>
        ) : (
          (sideGuests.length > 0 || request) && (
            <div
              className={`kt-stage-side is-fit${sideGuests.length + (request ? 1 : 0) > 4 ? " is-two" : ""}`}
              style={sideFit(sideGuests.length + (request ? 1 : 0)) as CSSProperties}
            >
              {request}
              {sideGuests.map(sideTile)}
            </div>
          )
        ))}
      <div ref={audio} hidden />
      {state === "connecting" && failures === 0 && !wasConnected && (
        // A quiet spinner only (the host sees the 3-2-1 countdown over it after Go LIVE).
        <div className="kt-stage-status" role="status" aria-label={t("Connecting video…")}>
          <span className="kt-stage-spinner" aria-hidden="true" />
        </div>
      )}
      {(state === "connecting" || state === "unavailable") &&
        !quiet &&
        (failures > 0 || wasConnected) &&
        failures < MAX_SILENT_RETRIES && (
          <span className="kt-stage-reconnect" role="status">
            <span className="kt-stage-spinner" aria-hidden="true" />
            {t("Reconnecting…")}
          </span>
        )}
      {state === "elsewhere" && (
        <button
          type="button"
          className="kt-stage-reconnect is-failed"
          onClick={() => {
            setFailures(0);
            setRetry((r) => r + 1);
          }}
        >
          <RefreshCw size={14} />
          {t("Watch here")}
        </button>
      )}
      {state === "unavailable" && failures >= MAX_SILENT_RETRIES && (
        <button
          type="button"
          className="kt-stage-reconnect is-failed"
          onClick={() => {
            setFailures(0);
            setRetry((r) => r + 1);
          }}
        >
          <RefreshCw size={14} />
          {t("Reconnect")}
        </button>
      )}
      {blocked && state === "connected" && (
        <button
          type="button"
          className="kt-stage-unmute"
          onClick={() => void room.current?.startAudio().then(() => setBlocked(false))}
        >
          <Volume2 size={16} />
          {t("Tap to hear")}
        </button>
      )}
      {onStage && !compact && startScreen && !selfScreen && (
        <div className="kt-stage-screen-cta">
          {canShareScreen ? (
            <button type="button" onClick={() => void toggleScreen()}>
              <ScreenShareIcon size={22} />
              {t("Share screen")}
            </button>
          ) : (
            <p>
              {t(
                "Screen sharing works in a computer browser. On phones it needs the Kurd Tik app — you are LIVE with voice for now.",
              )}
            </p>
          )}
        </div>
      )}
      {screenError && <p className="kt-stage-screen-error">{screenError}</p>}
      {mediaOff && !(onStage && micError && !hostMuted) && (
        <div className="kt-stage-micerror is-sound" role="alert">
          <VolumeX size={18} />
          <span>
            <strong>{t("Your media volume is off")}</strong>
            <small>{t("Turn it up with the volume buttons to hear the LIVE.")}</small>
          </span>
        </div>
      )}
      {oldApp && onStage && !mediaOff && !(micError && !hostMuted) && (
        <div className="kt-stage-micerror is-sound" role="status">
          <Volume2 size={18} />
          <span>
            <strong>{t("Update the Kurd Tik app")}</strong>
            <small>{t("The newest version makes sure you hear everyone on the mic.")}</small>
            {/* Our site's app opens the download in the phone's browser; the Google Play build
                opens its Play Store page instead, so Play installs only ever update from Play. */}
            <a className="kt-stage-update" href={appUpdateUrl(playApp, APK_URL)}>
              {t("Download the update")}
            </a>
          </span>
          <button
            type="button"
            aria-label={t("Close")}
            onClick={() => {
              sessionStorage.setItem("kt-old-app-note", "1");
              setOldApp(false);
            }}
          >
            ✕
          </button>
        </div>
      )}
      {onStage && micError && !hostMuted && (
        <div className="kt-stage-micerror" role="alert">
          <MicOff size={18} />
          <span>
            <strong>{t("Your microphone is off")}</strong>
            <small>
              {t(host.id === selfId ? "Your LIVE is on, but viewers cannot hear you." : micError)}
            </small>
            {host.id === selfId && <small>{t(micError)}</small>}
          </span>
          <button
            type="button"
            onClick={async () => {
              await enableMic(room.current);
              bump();
            }}
          >
            {t("Try again")}
          </button>
        </div>
      )}
      {/* Host mic off: a small round icon (tiled layouts show it on the host's own tile). */}
      {!compact && !tiled && hostMicOff && (
        <div className="kt-stage-hostmute">
          {hostIsSelf && onStage ? (
            <button
              type="button"
              onClick={unmuteSelf}
              title={t("Tap to unmute")}
              aria-label={t("Tap to unmute")}
            >
              <MicOff size={15} strokeWidth={2.5} />
            </button>
          ) : (
            <span role="status" title={t("Muted")} aria-label={t("Muted")}>
              <MicOff size={15} strokeWidth={2.5} />
            </span>
          )}
        </div>
      )}
      {/* Mic, camera and leave live in Settings (host) or on your own tile (guest). Screen
          sharing belongs to a gaming LIVE only: its "Share screen" button starts it, and this
          round button only stops a running share (never shown in a voice or camera LIVE, and
          never a second start button next to "Share screen"). */}
      {onStage && !compact && canShareScreen && selfScreen && (
        <div className="kt-stage-tools">
          <button
            type="button"
            aria-pressed={selfScreen ? "true" : undefined}
            className={selfScreen ? "is-on" : ""}
            title={t(selfScreen ? "Stop sharing" : "Share screen")}
            aria-label={t(selfScreen ? "Stop sharing" : "Share screen")}
            onClick={() => void toggleScreen()}
          >
            {selfScreen ? <ScreenShareOff size={20} /> : <ScreenShareIcon size={20} />}
          </button>
        </div>
      )}
    </section>
  );
}

function StageTile({
  member,
  index,
  showMic = true,
  big,
  video,
  pip,
  screen,
  mirror,
  speaking,
  paused = false,
  micOff,
  onUnmute,
  own,
  showLabel,
  sound,
  onSelect,
  onPoints,
  onName,
  onFollow,
  onMic,
}: {
  member: StageMember;
  /** 0 for the host, above 0 for a mic guest. */
  index: number;
  /** Shows the small mic-off icon on this tile (the host's only in tiled layouts). */
  showMic?: boolean;
  /** In the big place (the host, or a guest the host made big). */
  big: boolean;
  video: VideoTrack | undefined;
  /** The camera as a small picture-in-picture while the screen is shared. */
  pip: VideoTrack | undefined;
  screen: boolean;
  mirror: boolean;
  speaking: boolean;
  /** This person's app is in the background (or the host left the media room for a moment). */
  paused?: boolean;
  micOff: boolean;
  /** Set for your own muted guest tile: the mute badge then turns your mic back on. */
  onUnmute?: (() => void) | undefined;
  /** Your own guest tile: only your mic switch (camera and leaving live in the room's bottom bar). */
  own?:
    | {
        mic: boolean;
        locked: boolean;
        onMic: () => void;
      }
    | undefined;
  showLabel: boolean;
  sound?: { muted: boolean; onToggle?: (() => void) | undefined } | undefined;
  onSelect: ((id: string) => void) | undefined;
  onName?: ((id: string) => void) | undefined;
  onFollow?: (() => void) | undefined;
  /** Host / LIVE admin: take this guest's mic away or give it back. */
  onMic?: (() => void) | undefined;
  onPoints?: ((id: string) => void) | undefined;
}) {
  const { t } = useI18n();
  // A gift just received: its art, small, in front of the coins (keyed so a new gift pops again).
  const giftMark = member.gift ? (
    <span key={member.gift.key} className="kt-tile-gift" aria-hidden="true">
      <GiftArt artKey={member.gift.art} rarity="common" />
    </span>
  ) : null;
  const ref = useRef<HTMLVideoElement>(null);
  const pipRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!video || !el) return;
    video.attach(el);
    return () => {
      video.detach(el);
    };
  }, [video]);
  useEffect(() => {
    const el = pipRef.current;
    if (!pip || !el) return;
    pip.attach(el);
    return () => {
      pip.detach(el);
    };
  }, [pip]);
  return (
    <div
      data-member={member.id}
      data-host={index === 0 ? "" : undefined}
      className={`kt-tile ${big ? "is-host" : ""} ${big && index > 0 ? "is-featured" : ""} ${speaking ? "is-speaking" : ""} ${video ? "has-video" : ""} ${screen ? "is-screen" : ""} ${paused ? "is-paused" : ""}`}
    >
      {video ? (
        <video
          ref={ref}
          autoPlay
          playsInline
          muted
          className={mirror && !screen ? "is-mirror" : ""}
        />
      ) : (
        <>
          {/* Voice LIVE: the big tile's picture, blurred, fills the stage behind the avatar. */}
          {big &&
            (member.background ? (
              // The person's own background picture, shown whole (never cropped) over a blurred
              // copy that fills the rest of the tile, with no avatar on top (TikTok style).
              <>
                <span
                  className="kt-tile-voicebg is-custom is-fill"
                  style={{ backgroundImage: `url(${JSON.stringify(member.background)})` }}
                  aria-hidden="true"
                />
                <span
                  className="kt-tile-bgfit"
                  style={{ backgroundImage: `url(${JSON.stringify(member.background)})` }}
                  aria-hidden="true"
                />
              </>
            ) : (
              <span
                className="kt-tile-voicebg"
                style={
                  member.avatar
                    ? { backgroundImage: `url(${JSON.stringify(member.avatar)})` }
                    : undefined
                }
                aria-hidden="true"
              />
            ))}
          {/* A guest on the mic may set their own picture behind them too. */}
          {!big && member.background && (
            <span
              className="kt-tile-voicebg is-custom is-guest"
              style={{ backgroundImage: `url(${JSON.stringify(member.background)})` }}
              aria-hidden="true"
            />
          )}
          {/* A background picture stands in for the avatar circle (no letter on top of it). */}
          {member.background ? null : index === 0 ? (
            // The host's big picture sits where viewers tap to like, so it is not a button:
            // their profile opens from the header or their name label instead.
            <span className="kt-tile-avatar">
              <Avatar src={member.avatar} name={member.name} size={big ? 84 : 60} />
            </span>
          ) : (
            <button
              type="button"
              className="kt-tile-avatar"
              onClick={(e) => {
                e.stopPropagation();
                (onName ?? onSelect)?.(member.id);
              }}
              aria-label={member.name}
            >
              <Avatar src={member.avatar} name={member.name} size={big ? 84 : 60} />
            </button>
          )}
        </>
      )}
      {pip && (
        <video
          ref={pipRef}
          autoPlay
          playsInline
          muted
          className={`kt-tile-pip ${mirror ? "is-mirror" : ""}`}
        />
      )}
      {paused && (
        <span className={`kt-tile-paused ${index === 0 ? "is-full" : ""}`} role="status">
          <Coffee className="kt-tile-paused-cup" strokeWidth={1.5} aria-hidden="true" />
          {index === 0 ? (
            <>
              <strong>{t("LIVE paused")}</strong>
              <small>{t("The creator will be back soon.")}</small>
            </>
          ) : (
            <small>{t("Paused")}</small>
          )}
        </span>
      )}
      {showLabel && (
        <span className="kt-tile-label">
          {member.react && <ReactBubble key={member.react.key} emoji={member.react.emoji} />}
          {sound &&
            (sound.onToggle ? (
              <button
                type="button"
                className={`kt-tile-sound ${sound.muted ? "is-off" : ""}`}
                aria-pressed={sound.muted ? "true" : "false"}
                title={t(sound.muted ? "Unmute" : "Mute")}
                aria-label={`${t(sound.muted ? "Unmute" : "Mute")} · ${member.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  sound.onToggle?.();
                }}
              >
                {sound.muted ? (
                  <MicOff size={13} strokeWidth={2.4} />
                ) : (
                  <Mic size={13} strokeWidth={2.4} />
                )}
              </button>
            ) : (
              sound.muted && (
                <span className="kt-tile-sound is-off" title={t("Muted")}>
                  <MicOff size={13} strokeWidth={2.4} />
                </span>
              )
            ))}
          <button
            type="button"
            className="kt-tile-name"
            onClick={(e) => {
              e.stopPropagation();
              onSelect?.(member.id);
            }}
          >
            {index === 0 && <Crown size={11} />}
            <span>{member.name}</span>
          </button>
          {onFollow && (
            <button
              type="button"
              className="kt-tile-follow"
              aria-label={`${t("Follow")} ${member.name}`}
              title={t("Follow")}
              onClick={(e) => {
                e.stopPropagation();
                onFollow();
              }}
            >
              <Plus size={10} strokeWidth={3} />
            </button>
          )}
        </span>
      )}
      {index > 0 &&
        member.coins !== undefined &&
        (onPoints ? (
          <button
            type="button"
            className="kt-tile-points is-button"
            title={t("Who sent gifts")}
            aria-label={`${t("Who sent gifts")} · ${member.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onPoints(member.id);
            }}
          >
            {giftMark}
            <Coins size={10} strokeWidth={2.6} />
            {compactNumber(member.coins)}
          </button>
        ) : (
          <span className="kt-tile-points" title={t("Coins received")}>
            {giftMark}
            <Coins size={10} strokeWidth={2.6} />
            {compactNumber(member.coins)}
          </span>
        ))}
      {own && (
        <button
          type="button"
          className={`kt-tile-mute is-toggle is-own ${own.mic ? "is-live" : ""}`}
          disabled={own.locked}
          aria-pressed={!own.mic}
          title={t(own.locked ? "Muted by host" : own.mic ? "Mute" : "Unmute")}
          aria-label={t(own.mic ? "Mute" : "Unmute")}
          onClick={(e) => {
            e.stopPropagation();
            own.onMic();
          }}
        >
          {own.mic ? <Mic size={12} strokeWidth={2.6} /> : <MicOff size={12} strokeWidth={2.6} />}
        </button>
      )}
      {index > 0 && !own && onMic ? (
        <button
          type="button"
          className={`kt-tile-mute is-toggle ${micOff ? "" : "is-live"}`}
          aria-pressed={Boolean(member.muted)}
          title={t(member.muted ? "Unmute mic" : "Mute mic")}
          aria-label={`${t(member.muted ? "Unmute mic" : "Mute mic")} · ${member.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onMic();
          }}
        >
          {micOff ? <MicOff size={12} strokeWidth={2.6} /> : <Mic size={12} strokeWidth={2.6} />}
        </button>
      ) : (
        showMic &&
        !own &&
        micOff &&
        (onUnmute ? (
          <button
            type="button"
            className="kt-tile-mute is-self"
            title={t("Unmute")}
            aria-label={t("Unmute")}
            onClick={(e) => {
              e.stopPropagation();
              onUnmute();
            }}
          >
            <MicOff size={12} strokeWidth={2.6} />
          </button>
        ) : (
          <span className="kt-tile-mute" aria-label={t("Muted")}>
            <MicOff size={12} strokeWidth={2.6} />
          </span>
        ))
      )}
    </div>
  );
}
