import { useEffect, useRef, useState, type DragEvent } from "react";
import { isSideLens, pickCamera, streamFacing, tuneCamera } from "@/lib/camera-facing";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  UploadCloud,
  Camera,
  X,
  Globe2,
  Users,
  Lock,
  Music2,
  Hash,
  AtSign,
  CircleStop,
  RefreshCw,
  Check,
  LoaderCircle,
  SwitchCamera,
} from "lucide-react";
import { directoryQuery } from "@/lib/community-queries";
import { videos } from "@/lib/videos.functions";
import { uploadToVideos } from "@/lib/video-queries";
import { useI18n } from "@/lib/i18n";
import { UserShell } from "../user-shell";
import { Switch } from "../ui/switch";
import { CommunityStudio } from "../community-studio";

const MAX_BYTES = 100 * 1024 * 1024;
const MAX_SECONDS = 600;
const TYPES = ["video/mp4", "video/webm", "video/quicktime"];
type Visibility = "public" | "followers" | "private";

export function CreatePage() {
  const { t } = useI18n();
  const { data } = useSuspenseQuery(directoryQuery());
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [file, setFile] = useState<Blob | null>(null);
  const [url, setUrl] = useState("");
  const [meta, setMeta] = useState({ duration: 0, width: 0, height: 0 });
  const [cover, setCover] = useState(0);
  const [caption, setCaption] = useState("");
  const [sound, setSound] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("public");
  const [comments, setComments] = useState(true);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [drag, setDrag] = useState(false);
  const preview = useRef<HTMLVideoElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  function accept(f: Blob) {
    setError("");
    const type = f.type || "video/mp4";
    if (!TYPES.some((x) => type.startsWith(x.split(";")[0]!))) {
      setError(t("Use an MP4, WebM or MOV video"));
      return;
    }
    if (f.size > MAX_BYTES) {
      setError(t("Video must be 100 MB or smaller"));
      return;
    }
    if (url) URL.revokeObjectURL(url);
    setFile(f);
    setUrl(URL.createObjectURL(f));
  }

  async function captureCover(): Promise<Blob | null> {
    const v = preview.current;
    if (!v || !v.videoWidth) return null;
    v.pause();
    if (Math.abs(v.currentTime - cover) > 0.05)
      await new Promise<void>((resolve) => {
        const done = () => resolve();
        v.addEventListener("seeked", done, { once: true });
        v.currentTime = cover;
        setTimeout(done, 1500);
      });
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 720 / v.videoWidth);
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    canvas.getContext("2d")?.drawImage(v, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.82));
  }

  async function publish() {
    if (!file) return;
    if (meta.duration > MAX_SECONDS) {
      setError(t("Video must be 10 minutes or shorter"));
      return;
    }
    setError("");
    setProgress(0);
    try {
      const status = (await videos({ data: { op: "status" } })) as { ready: boolean };
      if (!status.ready) throw new Error("Short videos are not set up yet");
      const id = crypto.randomUUID();
      const type = file.type.split(";")[0] || "video/mp4";
      const ext = type === "video/webm" ? "webm" : type === "video/quicktime" ? "mov" : "mp4";
      const videoPath = `${data.self.id}/${id}.${ext}`;
      let thumbPath: string | null = null;
      const thumb = await captureCover();
      if (thumb) {
        thumbPath = `${data.self.id}/${id}.jpg`;
        await uploadToVideos(thumb, thumbPath, "image/jpeg");
      }
      await uploadToVideos(file, videoPath, type, (p) => setProgress(Math.round(p * 100)));
      const r = (await videos({
        data: {
          op: "publish",
          videoPath,
          thumbPath,
          caption,
          soundTitle: sound,
          durationSeconds: meta.duration ? Math.round(meta.duration * 100) / 100 : null,
          width: meta.width || null,
          height: meta.height || null,
          visibility,
          allowComments: comments,
        },
      })) as { id: string };
      await cache.invalidateQueries({ queryKey: ["video-feed"] });
      await navigate({ to: "/video/$videoId", params: { videoId: r.id } });
    } catch (e) {
      setError(e instanceof Error ? t(e.message) : t("Upload failed"));
      setProgress(null);
    }
  }

  const insert = (token: string) =>
    setCaption((c) => (c && !c.endsWith(" ") ? `${c} ${token}` : `${c}${token}`));

  if (!file && !recording)
    // The "+" tab: the Go LIVE form first, then Upload / Record for a short video.
    return (
      <CommunityStudio
        extra={
          <div
            className={`kt-golive-post ${drag ? "is-drag" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e: DragEvent) => {
              e.preventDefault();
              setDrag(false);
              const f = e.dataTransfer.files[0];
              if (f) accept(f);
            }}
          >
            <p className="kt-golive-or">
              <span>{t("Or post a short video")}</span>
            </p>
            <div className="kt-golive-post-actions">
              <button
                type="button"
                className="kt-btn kt-btn-ghost kt-btn-lg"
                onClick={() => input.current?.click()}
              >
                <UploadCloud size={19} /> {t("Upload")}
              </button>
              <button
                type="button"
                className="kt-btn kt-btn-ghost kt-btn-lg"
                onClick={() => setRecording(true)}
              >
                <Camera size={19} /> {t("Record")}
              </button>
            </div>
            <small className="kt-golive-post-rules">
              MP4 · WebM · MOV · {t("Up to 10 minutes")} · {t("Up to 100 MB")}
            </small>
            {error && (
              <p role="alert" className="kt-error kt-center">
                {error}
              </p>
            )}
            <input
              ref={input}
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) accept(f);
                e.target.value = "";
              }}
            />
          </div>
        }
      />
    );

  return (
    <UserShell>
      <div className="kt-page kt-create">
        <header className="kt-page-head">
          <div>
            <h1>{t("Upload video")}</h1>
            <p>{t("Post a short video to your followers and the For You feed.")}</p>
          </div>
        </header>

        {recording ? (
          <Recorder
            onDone={(blob) => {
              setRecording(false);
              if (blob) accept(blob);
            }}
          />
        ) : (
          <div className="kt-compose">
            <div className="kt-compose-preview">
              <div className="kt-phone">
                <video
                  ref={preview}
                  src={url}
                  playsInline
                  muted
                  loop
                  autoPlay
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    setMeta({ duration: v.duration, width: v.videoWidth, height: v.videoHeight });
                  }}
                />
                <button
                  type="button"
                  className="kt-phone-x"
                  aria-label={t("Cancel")}
                  disabled={progress !== null}
                  onClick={() => {
                    setFile(null);
                    setUrl("");
                    setProgress(null);
                  }}
                >
                  <X size={18} />
                </button>
              </div>
              {meta.duration > 0 && (
                <label className="kt-cover">
                  <span>{t("Cover frame")}</span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, meta.duration - 0.1)}
                    step={0.1}
                    value={cover}
                    onChange={(e) => {
                      const time = Number(e.target.value);
                      setCover(time);
                      const v = preview.current;
                      if (v) {
                        v.pause();
                        v.currentTime = time;
                      }
                    }}
                  />
                </label>
              )}
            </div>
            <div className="kt-compose-form">
              <label className="kt-field">
                <span>
                  {t("Caption")} <em>{caption.length}/2200</em>
                </span>
                <textarea
                  value={caption}
                  maxLength={2200}
                  rows={5}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder={t("Describe your video… add #hashtags and @mentions")}
                />
                <span className="kt-field-tools">
                  <button type="button" onClick={() => insert("#")}>
                    <Hash size={15} /> {t("Hashtags")}
                  </button>
                  <button type="button" onClick={() => insert("@")}>
                    <AtSign size={15} /> {t("Mention")}
                  </button>
                  {["#kurdistan", "#kurdtik", "#foryou"].map((h) => (
                    <button key={h} type="button" onClick={() => insert(h)}>
                      {h}
                    </button>
                  ))}
                </span>
              </label>
              <label className="kt-field">
                <span>
                  <Music2 size={15} /> {t("Sound name")}
                </span>
                <input
                  value={sound}
                  maxLength={120}
                  onChange={(e) => setSound(e.target.value)}
                  placeholder={t("Original sound")}
                />
              </label>
              <fieldset className="kt-field">
                <legend>{t("Who can watch this video")}</legend>
                <div className="kt-segment">
                  {(
                    [
                      ["public", <Globe2 key="g" size={16} />, "Everyone"],
                      ["followers", <Users key="u" size={16} />, "Followers"],
                      ["private", <Lock key="l" size={16} />, "Only me"],
                    ] as const
                  ).map(([key, icon, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={visibility === key ? "is-active" : ""}
                      aria-pressed={visibility === key}
                      onClick={() => setVisibility(key)}
                    >
                      {icon}
                      {t(label)}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="kt-toggle-row">
                <label htmlFor="allow-comments">{t("Allow comments")}</label>
                <Switch id="allow-comments" checked={comments} onCheckedChange={setComments} />
              </div>
              {error && (
                <p role="alert" className="kt-error">
                  {error}
                </p>
              )}
              {progress !== null && (
                <div className="kt-upload-progress" role="progressbar" aria-valuenow={progress}>
                  <span style={{ width: `${progress}%` }} />
                  <em>{progress < 100 ? `${progress}%` : t("Publishing…")}</em>
                </div>
              )}
              <div className="kt-compose-actions">
                <button
                  type="button"
                  className="kt-btn kt-btn-ghost kt-btn-lg"
                  disabled={progress !== null}
                  onClick={() => {
                    setFile(null);
                    setUrl("");
                  }}
                >
                  {t("Discard")}
                </button>
                <button
                  type="button"
                  className="kt-btn kt-btn-grad kt-btn-lg"
                  disabled={progress !== null}
                  onClick={publish}
                >
                  {progress !== null ? (
                    <LoaderCircle className="spinner" size={18} />
                  ) : (
                    <Check size={18} />
                  )}
                  {t("Post")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </UserShell>
  );
}

/** In-browser camera recorder (MediaRecorder) with a 3-minute cap. */
function Recorder({ onDone }: { onDone: (blob: Blob | null) => void }) {
  const { t } = useI18n();
  const view = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [state, setState] = useState<"starting" | "ready" | "recording" | "error">("starting");
  const [seconds, setSeconds] = useState(0);
  const LIMIT = 180;

  useEffect(() => {
    let cancelled = false;
    setState("starting");
    // In the camera's own (landscape) terms: phones turn it into 1080x1920 in portrait.
    const size = { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } };
    const open = async () => {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { ...size, facingMode: facing },
        audio: true,
      });
      const video = s.getVideoTracks()[0];
      // Some phones ignore the facingMode hint, or pick a telephoto / ultra-wide lens for
      // "back": then the main camera on that side is picked by device.
      const sideLens = isSideLens(video?.label ?? "");
      if (streamFacing(s, facing) === facing && !sideLens) {
        await tuneCamera(video);
        return s;
      }
      const id = pickCamera(
        await navigator.mediaDevices.enumerateDevices().catch(() => []),
        facing,
        sideLens ? undefined : video?.getSettings().deviceId,
      );
      if (!id || id === video?.getSettings().deviceId) {
        await tuneCamera(video);
        return s;
      }
      s.getTracks().forEach((tr) => tr.stop());
      const next = await navigator.mediaDevices.getUserMedia({
        video: { ...size, deviceId: { exact: id } },
        audio: true,
      });
      await tuneCamera(next.getVideoTracks()[0]);
      return next;
    };
    open()
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((tr) => tr.stop());
        stream.current = s;
        if (view.current) view.current.srcObject = s;
        setState("ready");
      })
      .catch(() => setState("error"));
    return () => {
      cancelled = true;
      stream.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, [facing]);

  useEffect(() => {
    if (state !== "recording") return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [state]);

  useEffect(() => {
    if (seconds >= LIMIT) stop();
  }, [seconds]);

  function start() {
    if (!stream.current) return;
    const type = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((m) =>
      MediaRecorder.isTypeSupported(m),
    );
    const rec = new MediaRecorder(stream.current, type ? { mimeType: type } : undefined);
    chunks.current = [];
    rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    rec.onstop = () => {
      const blob = new Blob(chunks.current, {
        type: (rec.mimeType || "video/webm").split(";")[0] ?? "video/webm",
      });
      stream.current?.getTracks().forEach((tr) => tr.stop());
      onDone(blob);
    };
    rec.start(250);
    recorder.current = rec;
    setSeconds(0);
    setState("recording");
  }
  function stop() {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }
  return (
    <div className="kt-recorder">
      <div className="kt-phone">
        <video
          ref={view}
          autoPlay
          muted
          playsInline
          className={facing === "user" ? "kt-mirror" : ""}
        />
        {state === "error" && (
          <div className="kt-recorder-msg">
            <Camera />
            <p>{t("Camera access is blocked. Allow the camera in your browser settings.")}</p>
          </div>
        )}
        {state === "recording" && (
          <span className="kt-rec-timer">
            ● {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} / 3:00
          </span>
        )}
        <div className="kt-rec-bar" style={{ width: `${(seconds / LIMIT) * 100}%` }} />
      </div>
      <div className="kt-rec-controls">
        <button
          type="button"
          className="kt-icon-btn kt-icon-lg"
          aria-label={t("Cancel")}
          onClick={() => onDone(null)}
        >
          <X />
        </button>
        {state === "recording" ? (
          <button type="button" className="kt-shutter is-rec" aria-label={t("Stop")} onClick={stop}>
            <CircleStop />
          </button>
        ) : (
          <button
            type="button"
            className="kt-shutter"
            aria-label={t("Record")}
            disabled={state !== "ready"}
            onClick={start}
          >
            <span />
          </button>
        )}
        <button
          type="button"
          className="kt-icon-btn kt-icon-lg"
          aria-label={t("Switch camera")}
          disabled={state === "recording"}
          onClick={() => setFacing(facing === "user" ? "environment" : "user")}
        >
          {state === "error" ? <RefreshCw /> : <SwitchCamera />}
        </button>
      </div>
    </div>
  );
}
