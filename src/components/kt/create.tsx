import { useEffect, useRef, useState, type DragEvent } from "react";
import { isSideLens, pickCamera, streamFacing, tuneCamera } from "@/lib/camera-facing";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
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
  Images,
  Plus,
  Volume2,
  VolumeX,
} from "lucide-react";
import { directoryQuery } from "@/lib/community-queries";
import { videos } from "@/lib/videos.functions";
import { uploadToVideos } from "@/lib/video-queries";
import { mediaStatusQuery, soundQuery } from "@/lib/sound-queries";
import {
  MAX_PHOTOS,
  SLIDE_SECONDS,
  SOUND_VIDEO_SECONDS,
  slidesLength,
  type SoundChoice,
} from "@/lib/sounds-schemas";
import { useSoundPreview } from "@/lib/sound-preview";
import { composeFrame, isPhoto } from "@/lib/photo-frame";
import { useI18n } from "@/lib/i18n";
import { UserShell } from "../user-shell";
import { Switch } from "../ui/switch";
import { CommunityStudio } from "../community-studio";
import { Sheet } from "./sheet";
import { SoundPicker } from "./sound-picker";
import { SoundPill, SoundVolumes, type Volumes } from "./sound-volumes";

const MAX_BYTES = 100 * 1024 * 1024;
const MAX_SECONDS = 600;
const TYPES = ["video/mp4", "video/webm", "video/quicktime"];
/** Phone photos can be big; each is laid out as a 720x1280 picture before it is sent. */
const MAX_PHOTO_BYTES = 40 * 1024 * 1024;
type Visibility = "public" | "followers" | "private";
type Frame = { blob: Blob; url: string };
/** What is being posted: a video, or photos the server makes into one (with a sound if chosen). */
type Media = { kind: "video"; file: Blob; url: string } | { kind: "photos"; frames: Frame[] };

export function CreatePage({ soundId }: { soundId?: string | undefined } = {}) {
  const { t } = useI18n();
  const { data } = useSuspenseQuery(directoryQuery());
  const navigate = useNavigate();
  const cache = useQueryClient();
  const status = useQuery(mediaStatusQuery());
  // The server adds sounds and makes photo posts with ffmpeg; without it these tools stay hidden.
  const canSound = Boolean(status.data?.media);
  const preset = useQuery({ ...soundQuery(soundId ?? ""), enabled: Boolean(soundId) });
  const [media, setMedia] = useState<Media | null>(null);
  const [meta, setMeta] = useState({ duration: 0, width: 0, height: 0 });
  const [cover, setCover] = useState(0);
  const [caption, setCaption] = useState("");
  const [soundTitle, setSoundTitle] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("public");
  const [comments, setComments] = useState(true);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const [drag, setDrag] = useState(false);
  const [composing, setComposing] = useState(false);
  const [choice, setChoice] = useState<SoundChoice | null>(null);
  const [vol, setVol] = useState<Volumes>({ original: 0.5, added: 1 });
  // A video recorded with a sound has no sound of its own (the camera records without the mic).
  const [silent, setSilent] = useState(false);
  const [picker, setPicker] = useState(false);
  const [hear, setHear] = useState(false);
  const [slide, setSlide] = useState(0);
  const preview = useRef<HTMLVideoElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const addInput = useRef<HTMLInputElement>(null);
  const urls = useRef(new Set<string>());
  const presetDone = useRef(false);

  useEffect(
    () => () => {
      for (const u of urls.current) URL.revokeObjectURL(u);
      urls.current.clear();
    },
    [],
  );

  // "Use sound": the camera opens with that sound (TikTok), or says the sound is gone.
  useEffect(() => {
    if (!soundId || presetDone.current || preset.isPending) return;
    presetDone.current = true;
    if (preset.data) {
      setChoice({ sound: preset.data, startMs: 0 });
      setRecording(true);
    } else setError(t("This sound isn't available"));
  }, [soundId, preset.isPending, preset.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const frames = media?.kind === "photos" ? media.frames : [];
  useEffect(() => {
    if (frames.length < 2) return;
    const id = setInterval(() => setSlide((i) => (i + 1) % frames.length), SLIDE_SECONDS * 1000);
    return () => clearInterval(id);
  }, [frames.length]);

  const clipSeconds =
    media?.kind === "photos" ? slidesLength(frames.length) : meta.duration > 0 ? meta.duration : 15;
  useSoundPreview({
    audioUrl: choice?.sound.audio_url ?? null,
    startMs: choice?.startMs ?? 0,
    soundVolume: vol.added,
    originalVolume: choice ? (silent ? 0 : vol.original) : 1,
    video: media?.kind === "video" ? preview : null,
    clipSeconds,
    playing: hear && !picker && !recording && progress === null && Boolean(media),
  });

  function track(blob: Blob) {
    const u = URL.createObjectURL(blob);
    urls.current.add(u);
    return u;
  }
  function forget(u: string) {
    URL.revokeObjectURL(u);
    urls.current.delete(u);
  }
  function reset() {
    for (const u of urls.current) URL.revokeObjectURL(u);
    urls.current.clear();
    setMedia(null);
    setMeta({ duration: 0, width: 0, height: 0 });
    setCover(0);
    setProgress(null);
    setHear(false);
    setSilent(false);
    setSlide(0);
  }

  async function accept(list: Blob[], add = false) {
    setError("");
    const first = list[0];
    if (!first) return;
    if (isPhoto(first)) {
      if (!canSound) {
        setError(t("Photo posts aren't available right now"));
        return;
      }
      const have = add && media?.kind === "photos" ? media.frames.length : 0;
      const photos = list.filter(isPhoto).slice(0, MAX_PHOTOS - have);
      setComposing(true);
      const made: Frame[] = [];
      let failed = 0;
      for (const f of photos) {
        if (f.size > MAX_PHOTO_BYTES) {
          failed += 1;
          continue;
        }
        try {
          const blob = await composeFrame(f);
          made.push({ blob, url: track(blob) });
        } catch {
          failed += 1;
        }
      }
      setComposing(false);
      if (!made.length) {
        setError(t("This photo can't be used"));
        return;
      }
      if (failed) setError(t("Some photos can't be used"));
      else if (list.filter(isPhoto).length > photos.length) setError(t("Up to 12 photos"));
      setMedia((prev) =>
        add && prev?.kind === "photos"
          ? { kind: "photos", frames: [...prev.frames, ...made] }
          : { kind: "photos", frames: made },
      );
      if (!add) setSlide(0);
      return;
    }
    const type = first.type || "video/mp4";
    if (!TYPES.some((x) => type.startsWith(x.split(";")[0]!))) {
      setError(t("Use an MP4, WebM or MOV video"));
      return;
    }
    if (first.size > MAX_BYTES) {
      setError(t("Video must be 100 MB or smaller"));
      return;
    }
    setMeta({ duration: 0, width: 0, height: 0 });
    setCover(0);
    setMedia({ kind: "video", file: first, url: track(first) });
  }

  function removePhoto(i: number) {
    if (media?.kind !== "photos") return;
    const f = media.frames[i];
    if (!f) return;
    forget(f.url);
    const rest = media.frames.filter((_, j) => j !== i);
    setSlide(0);
    if (rest.length) setMedia({ kind: "photos", frames: rest });
    else reset();
  }

  function chooseSound(c: SoundChoice) {
    // A sound added to a video with its own sound: both are heard, the added one louder.
    if (!choice) setVol({ original: silent ? 0 : 0.5, added: 1 });
    setChoice(c);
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
    if (!media) return;
    if (media.kind === "video" && meta.duration > MAX_SECONDS) {
      setError(t("Video must be 10 minutes or shorter"));
      return;
    }
    if (media.kind === "video" && choice && meta.duration > SOUND_VIDEO_SECONDS + 1) {
      setError(t("Videos with an added sound can be up to 3 minutes"));
      return;
    }
    setError("");
    setHear(false);
    setProgress(0);
    try {
      const status = (await videos({ data: { op: "status" } })) as { ready: boolean };
      if (!status.ready) throw new Error("Short videos are not set up yet");
      const sound = choice
        ? {
            soundId: choice.sound.id,
            soundStartMs: choice.startMs,
            originalVolume: silent ? 0 : vol.original,
            soundVolume: vol.added,
          }
        : {};
      let request;
      if (media.kind === "photos") {
        const batch = crypto.randomUUID();
        const photos: string[] = [];
        for (const [i, f] of media.frames.entries()) {
          const path = `${data.self.id}/${batch}-p${i + 1}.jpg`;
          await uploadToVideos(f.blob, path, "image/jpeg", (p) =>
            setProgress(Math.round(((i + p) / media.frames.length) * 100)),
          );
          photos.push(path);
        }
        request = {
          op: "publish" as const,
          photos,
          thumbPath: null,
          caption,
          soundTitle: "",
          durationSeconds: null,
          width: 720,
          height: 1280,
          visibility,
          allowComments: comments,
          ...sound,
        };
      } else {
        const id = crypto.randomUUID();
        const type = media.file.type.split(";")[0] || "video/mp4";
        const ext = type === "video/webm" ? "webm" : type === "video/quicktime" ? "mov" : "mp4";
        const videoPath = `${data.self.id}/${id}.${ext}`;
        let thumbPath: string | null = null;
        const thumb = await captureCover();
        if (thumb) {
          thumbPath = `${data.self.id}/${id}.jpg`;
          await uploadToVideos(thumb, thumbPath, "image/jpeg");
        }
        await uploadToVideos(media.file, videoPath, type, (p) => setProgress(Math.round(p * 100)));
        request = {
          op: "publish" as const,
          videoPath,
          thumbPath,
          caption,
          soundTitle: choice ? "" : soundTitle,
          durationSeconds: meta.duration ? Math.round(meta.duration * 100) / 100 : null,
          width: meta.width || null,
          height: meta.height || null,
          visibility,
          allowComments: comments,
          ...sound,
        };
      }
      setProgress(100);
      const r = (await videos({ data: request })) as { id: string };
      await cache.invalidateQueries({ queryKey: ["video-feed"] });
      if (choice) void cache.invalidateQueries({ queryKey: ["sounds"] });
      await navigate({ to: "/video/$videoId", params: { videoId: r.id } });
    } catch (e) {
      setError(e instanceof Error ? t(e.message) : t("Upload failed"));
      setProgress(null);
    }
  }

  const insert = (token: string) =>
    setCaption((c) => (c && !c.endsWith(" ") ? `${c} ${token}` : `${c}${token}`));

  const accepts = canSound
    ? "video/mp4,video/webm,video/quicktime,image/*"
    : "video/mp4,video/webm,video/quicktime";
  const fileInput = (
    <input
      ref={input}
      type="file"
      accept={accepts}
      multiple={canSound}
      hidden
      onChange={(e) => {
        const list = Array.from(e.target.files ?? []);
        e.target.value = "";
        if (list.length) {
          setRecording(false);
          void accept(list);
        }
      }}
    />
  );
  const soundSheet = (
    <Sheet open={picker} onOpenChange={setPicker} title={t("Add sound")}>
      {picker && (
        <SoundPicker
          selfId={data.self.id}
          value={choice}
          onChange={chooseSound}
          clipSeconds={recording ? 15 : clipSeconds}
          onDone={() => setPicker(false)}
        />
      )}
    </Sheet>
  );

  if (!media && !recording)
    // The "+" tab: the Go LIVE form first, then Upload / Record for a short video or photos.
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
              const list = Array.from(e.dataTransfer.files);
              if (list.length) void accept(list);
            }}
          >
            <p className="kt-golive-or">
              <span>{t(canSound ? "Or post a video or photos" : "Or post a short video")}</span>
            </p>
            {choice && (
              <div className="kt-golive-sound">
                <SoundPill
                  choice={choice}
                  onOpen={() => setPicker(true)}
                  onClear={() => setChoice(null)}
                />
              </div>
            )}
            <div className="kt-golive-post-actions">
              <button
                type="button"
                className="kt-btn kt-btn-ghost kt-btn-lg"
                disabled={composing}
                onClick={() => input.current?.click()}
              >
                {composing ? (
                  <LoaderCircle className="spinner" size={19} />
                ) : (
                  <UploadCloud size={19} />
                )}{" "}
                {t("Upload")}
              </button>
              <button
                type="button"
                className="kt-btn kt-btn-ghost kt-btn-lg"
                disabled={composing}
                onClick={() => setRecording(true)}
              >
                <Camera size={19} /> {t("Record")}
              </button>
            </div>
            <small className="kt-golive-post-rules">
              MP4 · WebM · MOV · {t("Up to 10 minutes")} · {t("Up to 100 MB")}
              {canSound && <> · {t("Up to 12 photos")}</>}
            </small>
            {error && (
              <p role="alert" className="kt-error kt-center">
                {error}
              </p>
            )}
            {fileInput}
            {soundSheet}
          </div>
        }
      />
    );

  return (
    <UserShell>
      <div className="kt-page kt-create">
        <header className="kt-page-head">
          <div>
            <h1>{t(media?.kind === "photos" ? "Post photos" : "Upload video")}</h1>
            <p>{t("Post a short video to your followers and the For You feed.")}</p>
          </div>
        </header>

        {recording ? (
          <Recorder
            choice={choice}
            canSound={canSound}
            onAddSound={() => setPicker(true)}
            onClearSound={() => setChoice(null)}
            onPick={() => input.current?.click()}
            onDone={(blob, startMs) => {
              setRecording(false);
              if (!blob) return;
              if (choice && startMs != null) {
                setChoice({ ...choice, startMs });
                setSilent(true);
                setVol({ original: 0, added: 1 });
              }
              void accept([blob]);
            }}
          />
        ) : (
          <div className="kt-compose">
            <div className="kt-compose-preview">
              <div className="kt-phone">
                {media?.kind === "photos" ? (
                  <div className="kt-phone-slides">
                    {media.frames.map((f, i) => (
                      <img
                        key={f.url}
                        src={f.url}
                        alt=""
                        className={i === slide % media.frames.length ? "is-on" : ""}
                      />
                    ))}
                  </div>
                ) : (
                  <video
                    ref={preview}
                    src={media?.kind === "video" ? media.url : undefined}
                    playsInline
                    muted
                    loop
                    autoPlay
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      setMeta({ duration: v.duration, width: v.videoWidth, height: v.videoHeight });
                    }}
                  />
                )}
                {(choice || media?.kind === "video") && (
                  <button
                    type="button"
                    className="kt-phone-hear"
                    aria-label={t(hear ? "Mute" : "Unmute")}
                    aria-pressed={hear}
                    onClick={() => setHear(!hear)}
                  >
                    {hear ? <Volume2 size={18} /> : <VolumeX size={18} />}
                  </button>
                )}
                <button
                  type="button"
                  className="kt-phone-x"
                  aria-label={t("Cancel")}
                  disabled={progress !== null}
                  onClick={reset}
                >
                  <X size={18} />
                </button>
              </div>
              {canSound && (
                <div className="kt-compose-sound">
                  <SoundPill
                    choice={choice}
                    disabled={progress !== null}
                    onOpen={() => {
                      setHear(false);
                      setPicker(true);
                    }}
                    onClear={() => setChoice(null)}
                  />
                  {choice && (
                    <SoundVolumes
                      value={vol}
                      onChange={setVol}
                      showOriginal={media?.kind === "video" && !silent}
                      disabled={progress !== null}
                    />
                  )}
                </div>
              )}
              {media?.kind === "photos" && (
                <div className="kt-photo-strip">
                  {media.frames.map((f, i) => (
                    <span key={f.url} className="kt-photo-thumb">
                      <img src={f.url} alt="" />
                      <button
                        type="button"
                        aria-label={t("Remove")}
                        disabled={progress !== null}
                        onClick={() => removePhoto(i)}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                  {media.frames.length < MAX_PHOTOS && (
                    <button
                      type="button"
                      className="kt-photo-add"
                      aria-label={t("Add photos")}
                      disabled={progress !== null || composing}
                      onClick={() => addInput.current?.click()}
                    >
                      {composing ? (
                        <LoaderCircle className="spinner" size={18} />
                      ) : (
                        <Plus size={20} />
                      )}
                    </button>
                  )}
                  <input
                    ref={addInput}
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    onChange={(e) => {
                      const list = Array.from(e.target.files ?? []);
                      e.target.value = "";
                      if (list.length) void accept(list, true);
                    }}
                  />
                </div>
              )}
              {media?.kind === "video" && meta.duration > 0 && (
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
              {media?.kind === "video" && !choice && (
                <label className="kt-field">
                  <span>
                    <Music2 size={15} /> {t("Sound name")}
                  </span>
                  <input
                    value={soundTitle}
                    maxLength={120}
                    onChange={(e) => setSoundTitle(e.target.value)}
                    placeholder={t("Original sound")}
                  />
                </label>
              )}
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
                  <em>
                    {progress < 100
                      ? `${progress}%`
                      : t(choice || media?.kind === "photos" ? "Adding the sound…" : "Publishing…")}
                  </em>
                </div>
              )}
              <div className="kt-compose-actions">
                <button
                  type="button"
                  className="kt-btn kt-btn-ghost kt-btn-lg"
                  disabled={progress !== null}
                  onClick={reset}
                >
                  {t("Discard")}
                </button>
                <button
                  type="button"
                  className="kt-btn kt-btn-grad kt-btn-lg"
                  disabled={progress !== null || composing}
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
        {fileInput}
        {soundSheet}
      </div>
    </UserShell>
  );
}

/**
 * In-browser camera recorder (MediaRecorder) with a 3-minute cap. With a sound chosen it plays the
 * sound while recording and records without the microphone (TikTok), stopping when the sound ends;
 * the sound's start is where it really was when recording began, so it lines up after posting.
 */
function Recorder({
  choice,
  canSound,
  onAddSound,
  onClearSound,
  onPick,
  onDone,
}: {
  choice: SoundChoice | null;
  canSound: boolean;
  onAddSound: () => void;
  onClearSound: () => void;
  onPick: () => void;
  onDone: (blob: Blob | null, soundStartMs?: number) => void;
}) {
  const { t } = useI18n();
  const view = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const audio = useRef<HTMLAudioElement>(null);
  const soundAt = useRef(0);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [state, setState] = useState<"starting" | "ready" | "recording" | "error">("starting");
  const [seconds, setSeconds] = useState(0);
  const LIMIT = 180;
  const withMic = !choice;

  useEffect(() => {
    let cancelled = false;
    setState("starting");
    // In the camera's own (landscape) terms: phones turn it into 1080x1920 in portrait.
    const size = { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } };
    const open = async () => {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { ...size, facingMode: facing },
        audio: withMic,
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
        audio: withMic,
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
  }, [facing, withMic]);

  useEffect(() => {
    if (state !== "recording") return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [state]);

  useEffect(() => {
    if (seconds >= LIMIT) stop();
  }, [seconds]);

  async function start() {
    if (!stream.current) return;
    const a = audio.current;
    if (choice && a) {
      try {
        a.currentTime = choice.startMs / 1000;
      } catch {
        // Not loaded yet: it plays from the beginning.
      }
      await a.play().catch(() => {});
    }
    const types = withMic
      ? ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"]
      : ["video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    const type = types.find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream.current, type ? { mimeType: type } : undefined);
    chunks.current = [];
    soundAt.current = choice ? choice.startMs / 1000 : 0;
    rec.onstart = () => {
      if (choice && a && !a.paused) soundAt.current = a.currentTime;
    };
    rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    rec.onstop = () => {
      a?.pause();
      const blob = new Blob(chunks.current, {
        type: (rec.mimeType || "video/webm").split(";")[0] ?? "video/webm",
      });
      stream.current?.getTracks().forEach((tr) => tr.stop());
      onDone(blob, choice ? Math.round(soundAt.current * 1000) : undefined);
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
        {choice?.sound.audio_url && (
          <audio ref={audio} src={choice.sound.audio_url} preload="auto" onEnded={() => stop()} />
        )}
        {canSound && state !== "recording" && (
          <div className="kt-rec-sound">
            <SoundPill choice={choice} onOpen={onAddSound} onClear={onClearSound} />
          </div>
        )}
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
        <button
          type="button"
          className="kt-phone-x is-start"
          aria-label={t("Cancel")}
          disabled={state === "recording"}
          onClick={() => onDone(null)}
        >
          <X size={18} />
        </button>
      </div>
      <div className="kt-rec-controls">
        <button
          type="button"
          className="kt-icon-btn kt-icon-lg"
          aria-label={t("Upload")}
          title={t("Upload")}
          disabled={state === "recording"}
          onClick={onPick}
        >
          <Images />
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
            onClick={() => void start()}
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
