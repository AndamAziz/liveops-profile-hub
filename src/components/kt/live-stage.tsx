import { useEffect, useRef, useState } from "react";
import type { Room, Participant, VideoTrack, LocalVideoTrack } from "livekit-client";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  SwitchCamera,
  RefreshCw,
  Volume2,
  LogOut,
  Crown,
  Plus,
  ScreenShareOff,
} from "lucide-react";
import { ScreenShareIcon } from "./room-icons";
import { z } from "zod";
import { authenticatedApi } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import { Avatar } from "./avatar";

export type StageMember = {
  id: string;
  name: string;
  avatar: string | null;
  muted?: boolean;
};

type Sdk = typeof import("livekit-client");

/**
 * LIVE stage: one LiveKit room rendered as TikTok-style tiles — the host, then up to ten guests
 * on mic or camera. Audio-only seats show the member's avatar with a speaking ring. The local
 * member gets mic/camera controls when the server token allows publishing.
 */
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
  onLeaveSeat,
  onSelect,
  layout = "panel",
  onRequest,
}: {
  roomId: string;
  host: StageMember;
  guests: StageMember[];
  selfId: string;
  publishing: boolean;
  startCamera: boolean;
  /** Gaming mode: offer screen sharing first (browsers only allow it after a tap). */
  startScreen?: boolean;
  hostMuted?: boolean;
  compact?: boolean;
  onLeaveSeat?: (() => void) | undefined;
  onSelect?: ((id: string) => void) | undefined;
  /** "panel": host full screen, guests in a side column. "grid": everyone in tiles. */
  layout?: "panel" | "grid";
  /** Shows a "+ Request" tile that opens the join sheet (viewers with a free seat). */
  onRequest?: (() => void) | undefined;
}) {
  const { t } = useI18n();
  const room = useRef<Room | null>(null);
  const sdk = useRef<Sdk | null>(null);
  const audio = useRef<HTMLDivElement>(null);
  const [, setVersion] = useState(0);
  const [state, setState] = useState<"connecting" | "connected" | "unavailable">("connecting");
  const [retry, setRetry] = useState(0);
  const [blocked, setBlocked] = useState(false);
  const bump = () => setVersion((v) => v + 1);

  useEffect(() => {
    let disposed = false;
    let current: Room | null = null;
    const sink = audio.current;
    setState("connecting");
    async function connect() {
      try {
        const token = z
          .object({ token: z.string(), url: z.string(), canPublish: z.boolean() })
          .parse(await authenticatedApi("media/token", { roomId }));
        const lk = await import("livekit-client");
        if (disposed) return;
        sdk.current = lk;
        current = new lk.Room({ adaptiveStream: true, dynacast: true });
        room.current = current;
        const E = lk.RoomEvent;
        current
          .on(E.TrackSubscribed, (track) => {
            if (track.kind === "audio" && sink) sink.appendChild(track.attach());
            bump();
          })
          .on(E.TrackUnsubscribed, (track) => {
            if (track.kind === "audio") track.detach().forEach((el) => el.remove());
            bump();
          })
          .on(E.AudioPlaybackStatusChanged, () => setBlocked(!current?.canPlaybackAudio))
          .on(E.Disconnected, () => {
            if (!disposed) setState("unavailable");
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
        ])
          current.on(e, bump);
        await current.connect(token.url, token.token);
        if (disposed) {
          await current.disconnect();
          return;
        }
        if (publishing && token.canPublish) {
          if (!hostMuted) await current.localParticipant.setMicrophoneEnabled(true).catch(() => {});
          if (startCamera) await current.localParticipant.setCameraEnabled(true).catch(() => {});
        }
        setBlocked(!current.canPlaybackAudio);
        setState("connected");
        bump();
      } catch {
        if (!disposed) setState("unavailable");
      }
    }
    void connect();
    return () => {
      disposed = true;
      room.current = null;
      void current?.disconnect();
      sink?.replaceChildren();
    };
    // startCamera/hostMuted only shape the first publish; changing seats reconnects via publishing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, publishing, retry]);

  // A host mute takes the microphone away at once (the server also revokes it in LiveKit).
  useEffect(() => {
    if (hostMuted) void room.current?.localParticipant.setMicrophoneEnabled(false).catch(() => {});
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
  const screenOf = (p: Participant | undefined) => trackOf(p, "screen");
  const micOn = (p: Participant | undefined) => {
    if (!p || !lk) return false;
    const pub = p.getTrackPublication(lk.Track.Source.Microphone);
    return Boolean(pub && !pub.isMuted);
  };
  const members = compact ? [host] : [host, ...guests];
  const self = participant(selfId);
  const selfCamera = Boolean(videoOf(self));
  const selfMic = micOn(self);
  const selfScreen = Boolean(screenOf(self));
  const onStage = publishing && state === "connected";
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

  const panel = layout === "panel" && !compact;
  const tile = (m: StageMember, i: number) => {
    const p = participant(m.id);
    return (
      <StageTile
        key={m.id}
        member={m}
        index={i}
        video={screenOf(p) ?? videoOf(p)}
        pip={screenOf(p) ? videoOf(p) : undefined}
        screen={Boolean(screenOf(p))}
        mirror={m.id === selfId}
        speaking={Boolean(p?.isSpeaking)}
        micOff={m.muted || (p ? !micOn(p) : false)}
        showLabel={panel ? i > 0 : members.length > 1}
        onSelect={onSelect}
      />
    );
  };
  const request = onRequest && !compact && (
    <button type="button" className="kt-tile kt-tile-request" onClick={onRequest}>
      <Plus size={22} />
      <span>{t("Request")}</span>
    </button>
  );

  return (
    <section
      className={`kt-stage ${compact ? "is-compact" : ""} is-${panel ? "panel" : "grid"}`}
      data-count={panel ? 1 : members.length + (request ? 1 : 0)}
      aria-label={t("LIVE")}
    >
      <div className="kt-stage-grid">
        {panel ? tile(host, 0) : members.map(tile)}
        {!panel && request}
      </div>
      {compact && guests.length > 0 && (
        <div className="kt-stage-mini">{guests.slice(0, 4).map((g, i) => tile(g, i + 1))}</div>
      )}
      {panel && (guests.length > 0 || request) && (
        <div className="kt-stage-side">
          {request}
          {guests.map((g, i) => tile(g, i + 1))}
        </div>
      )}
      <div ref={audio} hidden />
      {state !== "connected" && (
        <div className="kt-stage-status" role="status">
          {state === "connecting" ? (
            <span className="kt-stage-spinner" aria-hidden="true" />
          ) : (
            <button type="button" onClick={() => setRetry((r) => r + 1)}>
              <RefreshCw size={18} />
              {t("Video is not connected")}
            </button>
          )}
          {state === "connecting" && <small>{t("Connecting video…")}</small>}
        </div>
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
              {t("Share your game screen")}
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
      {onStage && !compact && (
        <div className="kt-stage-tools">
          <button
            type="button"
            aria-pressed={selfMic}
            disabled={hostMuted}
            title={t(hostMuted ? "Muted by host" : "Microphone")}
            aria-label={t("Microphone")}
            onClick={() =>
              void room.current?.localParticipant
                .setMicrophoneEnabled(!selfMic)
                .then(bump)
                .catch(() => {})
            }
          >
            {selfMic ? <Mic size={20} /> : <MicOff size={20} />}
          </button>
          <button
            type="button"
            aria-pressed={selfCamera}
            title={t("Camera")}
            aria-label={t("Camera")}
            onClick={() =>
              void room.current?.localParticipant
                .setCameraEnabled(!selfCamera)
                .then(bump)
                .catch(() => {})
            }
          >
            {selfCamera ? <Video size={20} /> : <VideoOff size={20} />}
          </button>
          {canShareScreen && (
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
          )}
          {selfCamera && (
            <button
              type="button"
              title={t("Switch camera")}
              aria-label={t("Switch camera")}
              onClick={async () => {
                const track = videoOf(self) as LocalVideoTrack | undefined;
                if (track)
                  await track
                    .restartTrack({
                      facingMode:
                        track.mediaStreamTrack.getSettings().facingMode === "user"
                          ? "environment"
                          : "user",
                    })
                    .catch(() => {});
              }}
            >
              <SwitchCamera size={20} />
            </button>
          )}
          {onLeaveSeat && (
            <button
              type="button"
              className="is-danger"
              title={t("Leave seat")}
              aria-label={t("Leave seat")}
              onClick={onLeaveSeat}
            >
              <LogOut size={19} />
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function StageTile({
  member,
  index,
  video,
  pip,
  screen,
  mirror,
  speaking,
  micOff,
  showLabel,
  onSelect,
}: {
  member: StageMember;
  index: number;
  video: VideoTrack | undefined;
  /** The camera as a small picture-in-picture while the screen is shared. */
  pip: VideoTrack | undefined;
  screen: boolean;
  mirror: boolean;
  speaking: boolean;
  micOff: boolean;
  showLabel: boolean;
  onSelect: ((id: string) => void) | undefined;
}) {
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
      className={`kt-tile ${index === 0 ? "is-host" : ""} ${speaking ? "is-speaking" : ""} ${video ? "has-video" : ""} ${screen ? "is-screen" : ""}`}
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
        <button
          type="button"
          className="kt-tile-avatar"
          onClick={() => onSelect?.(member.id)}
          aria-label={member.name}
        >
          <Avatar src={member.avatar} name={member.name} size={index === 0 ? 92 : 64} />
        </button>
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
      {showLabel && (
        <button type="button" className="kt-tile-label" onClick={() => onSelect?.(member.id)}>
          {index === 0 ? <Crown size={11} /> : <em>{index}</em>}
          <span>{member.name}</span>
          {micOff && <MicOff size={11} />}
        </button>
      )}
    </div>
  );
}
