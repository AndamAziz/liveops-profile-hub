import { useEffect, useRef, useState } from "react";
import type { Room } from "livekit-client";
import { Video, Mic, SwitchCamera, RefreshCw } from "lucide-react";
import { z } from "zod";
import { authenticatedApi } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import { Button } from "./ui/button";
export function MediaStage({ roomId, host }: { roomId: string; host: boolean }) {
  const element = useRef<HTMLDivElement>(null);
  const active = useRef<Room | null>(null);
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<"connecting" | "connected" | "unavailable">("connecting");
  const [mic, setMic] = useState(true);
  const [camera, setCamera] = useState(true);
  const { t } = useI18n();
  useEffect(() => {
    const container = element.current;
    let disposed = false;
    let room: Room | null = null;
    setState("connecting");
    async function connect() {
      try {
        const token = z
          .object({ token: z.string(), url: z.string(), canPublish: z.boolean() })
          .parse(await authenticatedApi("media/token", { roomId }));
        const sdk = await import("livekit-client");
        if (disposed) return;
        room = new sdk.Room({ adaptiveStream: true, dynacast: true });
        active.current = room;
        const attach = (track: { attach: () => HTMLMediaElement; kind: string }) => {
          if (disposed || !element.current) return;
          const media = track.attach();
          media.className = track.kind === "video" ? "media-feed" : "";
          element.current.appendChild(media);
        };
        room.on(sdk.RoomEvent.TrackSubscribed, (track) => attach(track));
        room.on(sdk.RoomEvent.TrackUnsubscribed, (track) =>
          track.detach().forEach((e) => e.remove()),
        );
        room.on(sdk.RoomEvent.LocalTrackPublished, (p) => {
          if (p.track?.kind === "video") attach(p.track);
        });
        room.on(sdk.RoomEvent.Disconnected, () => {
          if (!disposed) setState("unavailable");
        });
        await room.connect(token.url, token.token);
        if (disposed) {
          await room.disconnect();
          return;
        }
        if (host && token.canPublish) {
          await room.localParticipant.setCameraEnabled(true);
          await room.localParticipant.setMicrophoneEnabled(true);
        }
        setState("connected");
      } catch {
        if (!disposed) setState("unavailable");
      }
    }
    void connect();
    return () => {
      disposed = true;
      active.current = null;
      void room?.disconnect();
      container?.replaceChildren();
    };
  }, [roomId, host, retry]);
  return (
    <section className="media-stage" aria-label={t("Live rooms")}>
      <div ref={element} className="media-feeds" />
      {state !== "connected" && (
        <div className="media-empty">
          <Video size={38} />
          <p role="status">
            {t(state === "connecting" ? "Connecting video…" : "Video is not connected")}
          </p>
          {state === "unavailable" && (
            <Button
              variant="outline"
              size="icon"
              aria-label={t("Try again")}
              onClick={() => setRetry(retry + 1)}
            >
              <RefreshCw />
            </Button>
          )}
        </div>
      )}
      {host && state === "connected" && (
        <div className="media-tools">
          <Button
            variant="secondary"
            size="icon"
            aria-label={t("Microphone")}
            aria-pressed={mic}
            title={t("Microphone")}
            onClick={async () => {
              await active.current?.localParticipant.setMicrophoneEnabled(!mic);
              setMic(!mic);
            }}
          >
            <Mic />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            aria-label={t("Camera")}
            aria-pressed={camera}
            title={t("Camera")}
            onClick={async () => {
              await active.current?.localParticipant.setCameraEnabled(!camera);
              setCamera(!camera);
            }}
          >
            <Video />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            aria-label={t("Switch camera")}
            title={t("Switch camera")}
            onClick={async () => {
              const sdk = await import("livekit-client");
              const track = active.current?.localParticipant.getTrackPublication(
                sdk.Track.Source.Camera,
              )?.videoTrack;
              if (track)
                await track.restartTrack({
                  facingMode:
                    track.mediaStreamTrack.getSettings().facingMode === "user"
                      ? "environment"
                      : "user",
                });
            }}
          >
            <SwitchCamera />
          </Button>
        </div>
      )}
    </section>
  );
}
