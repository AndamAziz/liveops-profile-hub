import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Track, TrackProcessor } from "livekit-client";
import {
  Camera,
  Gamepad2,
  LoaderCircle,
  Mic,
  Palette,
  RefreshCcw,
  Smile,
  Sparkles,
  SwitchCamera,
  X,
} from "lucide-react";
import { beautySupported, createBeautyProcessor } from "@/lib/beauty";
import {
  getFacing,
  hasTwoCameras,
  openCamera,
  setFacing,
  streamFacing,
  useCameraChoice,
} from "@/lib/camera-facing";
import { backgroundErrorKey, uploadLiveBackground } from "@/lib/live-background";
import type { LiveMode } from "@/lib/live-mode";
import { useI18n } from "@/lib/i18n";
import { CameraFilters, type FilterPart } from "./camera-filters";
import { Avatar } from "./avatar";

type Processor = TrackProcessor<Track.Kind.Video>;

/**
 * The Go LIVE preview, like TikTok's: before going LIVE the host sees their own camera with
 * the tools on the right (flip, beauty, filters, effects, take a photo for the background),
 * and every choice is the one the LIVE starts with (filters and the camera side are remembered
 * on this device). Voice only shows the background picture as viewers will see it.
 * The camera is released when the page hides or the LIVE starts (`active` false).
 */
export function GoLivePreview({
  mode,
  active,
  background,
  userId,
  avatar,
  name,
  onBackground,
  children,
}: {
  mode: LiveMode;
  active: boolean;
  background: string | null;
  userId?: string;
  /** Voice only without a background: the host's picture in the middle, as viewers see it. */
  avatar?: string | null | undefined;
  name?: string | undefined;
  onBackground: (url: string) => void;
  /** Laid over the bottom of the preview (the LIVE type switch). */
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const procRef = useRef<Processor | null>(null);
  const [facing, setFacingState] = useState(getFacing);
  const [want, setWant] = useState(getFacing);
  const [state, setState] = useState<"off" | "starting" | "on" | "error">("off");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [twoCams, setTwoCams] = useState(false);
  const [part, setPart] = useState<FilterPart | null>(null);
  const [visible, setVisible] = useState(
    () => typeof document === "undefined" || document.visibilityState === "visible",
  );
  const [shot, setShot] = useState<"idle" | "busy" | "done">("idle");
  const [shotError, setShotError] = useState("");
  const filters = beautySupported();
  const chooseSide = useCameraChoice() || twoCams;
  const camera = mode === "camera" && active && visible;

  useEffect(() => {
    const on = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);

  // Open (or flip) the camera; the filter processor draws every frame with the current look.
  useEffect(() => {
    if (!camera) {
      setState("off");
      return;
    }
    let cancelled = false;
    setState("starting");
    setError("");
    const previousId = streamRef.current?.getVideoTracks()[0]?.getSettings().deviceId;
    const stopStream = () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    };
    stopStream();
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
        const stream = await openCamera(want, want === facing ? undefined : previousId);
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        const got = streamFacing(stream, want);
        setFacingState(got);
        setFacing(got);
        const track = stream.getVideoTracks()[0];
        let shown: MediaStream = stream;
        if (filters && track) {
          try {
            const opts = { kind: "video" as Track.Kind.Video, track };
            if (procRef.current) await procRef.current.restart(opts);
            else {
              const p = createBeautyProcessor();
              await p.init(opts);
              procRef.current = p;
            }
            if (procRef.current.processedTrack)
              shown = new MediaStream([procRef.current.processedTrack]);
          } catch {
            /* the plain camera is still shown */
          }
        }
        const v = videoRef.current;
        if (v) {
          v.srcObject = shown;
          await v.play().catch(() => {});
        }
        if (!cancelled) setState("on");
        void hasTwoCameras().then((two) => !cancelled && setTwoCams(two));
      } catch (e) {
        if (cancelled) return;
        const name = e instanceof Error ? e.name : "";
        setError(
          name === "NotAllowedError" || name === "SecurityError"
            ? t("Allow the camera to see yourself before going LIVE.")
            : name === "NotFoundError" || name === "OverconstrainedError"
              ? t("No camera was found on this device.")
              : name === "NotReadableError"
                ? t("Another app is using the camera.")
                : t("The camera could not start."),
        );
        setState("error");
      }
    })();
    return () => {
      cancelled = true;
    };
    // facing is read only to know whether this run is a flip.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, want, attempt, filters]);

  // Release everything when the camera is no longer wanted or the page goes away.
  useEffect(() => {
    if (camera) return;
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, [camera]);
  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
      void procRef.current?.destroy();
      procRef.current = null;
    },
    [],
  );

  async function takePhoto() {
    const v = videoRef.current;
    if (!v || !userId || !v.videoWidth || shot === "busy") return;
    setShot("busy");
    setShotError("");
    try {
      const c = document.createElement("canvas");
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("canvas");
      // Saved as viewers see the camera (not mirrored), so text in the picture reads right.
      ctx.drawImage(v, 0, 0, c.width, c.height);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
      if (!blob) throw new Error("canvas");
      const file = new File([blob], `live-photo-${Date.now()}.jpg`, { type: "image/jpeg" });
      const url = await uploadLiveBackground(userId, file);
      setShot("done");
      setTimeout(() => setShot("idle"), 900);
      onBackground(url);
    } catch (e) {
      setShot("idle");
      setShotError(t(backgroundErrorKey(e)));
    }
  }

  const tools: { id: string; icon: typeof Camera; label: string; run: () => void; on?: boolean }[] =
    mode === "camera" && state === "on"
      ? [
          ...(chooseSide
            ? [
                {
                  id: "flip",
                  icon: SwitchCamera,
                  label: "Flip",
                  run: () => {
                    setPart(null);
                    setWant(facing === "user" ? "environment" : "user");
                  },
                },
              ]
            : []),
          ...(filters
            ? (
                [
                  { id: "beauty", icon: Sparkles, label: "Enhance" },
                  { id: "color", icon: Palette, label: "Filters" },
                  { id: "masks", icon: Smile, label: "Effects" },
                ] as const
              ).map((x) => ({
                ...x,
                on: part === x.id,
                run: () => setPart(part === x.id ? null : x.id),
              }))
            : []),
          ...(userId
            ? [
                {
                  id: "photo",
                  icon: Camera,
                  label: "Photo",
                  run: () => {
                    setPart(null);
                    void takePhoto();
                  },
                },
              ]
            : []),
        ]
      : [];

  return (
    <div className={`kt-glp is-${mode}`} data-no-swipe>
      {mode === "camera" ? (
        <>
          <video
            ref={videoRef}
            className={`kt-glp-video${facing === "user" ? " is-mirror" : ""}`}
            muted
            playsInline
            autoPlay
            aria-label={t("Camera preview")}
          />
          {state === "starting" && (
            <span className="kt-glp-center" aria-live="polite">
              <LoaderCircle className="spinner" size={28} />
            </span>
          )}
          {state === "error" && (
            <div className="kt-glp-center is-error" role="alert">
              <Camera size={30} />
              <p>{error}</p>
              <button type="button" onClick={() => setAttempt((n) => n + 1)}>
                <RefreshCcw size={15} /> {t("Try again")}
              </button>
            </div>
          )}
          {shot === "done" && <span className="kt-glp-flash" aria-hidden="true" />}
        </>
      ) : mode === "voice" ? (
        background ? (
          <span
            className="kt-glp-bg"
            style={{ "--bg": `url(${JSON.stringify(background)})` } as React.CSSProperties}
            role="img"
            aria-label={t("Background picture")}
          />
        ) : (
          <span className="kt-glp-center is-voice">
            <span
              className="kt-glp-voicebg"
              style={avatar ? { backgroundImage: `url(${JSON.stringify(avatar)})` } : undefined}
              aria-hidden="true"
            />
            <span className="kt-glp-face">
              <Avatar src={avatar ?? null} name={name ?? ""} size={104} />
              <i aria-hidden="true">
                <Mic size={14} />
              </i>
            </span>
            {name && <strong>{name}</strong>}
            <small>{t("Camera stays off")}</small>
          </span>
        )
      ) : (
        <span className="kt-glp-center is-plain">
          <Gamepad2 size={34} />
          <small>{t("Share your game screen")}</small>
        </span>
      )}
      {tools.length > 0 && (
        <div className="kt-glp-tools">
          {tools.map((x) => (
            <button
              key={x.id}
              type="button"
              className={x.on ? "is-on" : ""}
              aria-pressed={x.on ?? undefined}
              disabled={x.id === "photo" && shot === "busy"}
              onClick={x.run}
            >
              <i>
                {x.id === "photo" && shot === "busy" ? (
                  <LoaderCircle className="spinner" size={20} />
                ) : (
                  <x.icon size={21} />
                )}
              </i>
              <span>{t(x.label)}</span>
            </button>
          ))}
        </div>
      )}
      {children && !part && <div className="kt-glp-bottom">{children}</div>}
      {shotError && (
        <p className="kt-glp-toast" role="alert">
          {shotError}
        </p>
      )}
      {part && state === "on" && (
        <div className="kt-glp-panel">
          <button
            type="button"
            className="kt-glp-panel-close"
            aria-label={t("Close")}
            onClick={() => setPart(null)}
          >
            <X size={16} />
          </button>
          <CameraFilters disabled={false} only={part} />
        </div>
      )}
    </div>
  );
}
