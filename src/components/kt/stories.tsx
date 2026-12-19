import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Clock,
  Eye,
  Film,
  Heart,
  ImageIcon,
  ImagePlus,
  LoaderCircle,
  Mic,
  Music2,
  Play,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { stories } from "@/lib/stories.functions";
import type { FollowingLive, StoryGroup, StoryItem } from "@/lib/stories-schemas";
import { storyViewersSchema } from "@/lib/stories-schemas";
import { compactNumber, timeAgo, uploadToVideos } from "@/lib/video-queries";
import { useI18n } from "@/lib/i18n";
import { directoryQuery } from "@/lib/community-queries";
import { Avatar } from "./avatar";
import { Sheet } from "./sheet";
import { LevelBadge } from "../level-badge";
import { FitName } from "./fit-name";
import { SCREEN_PROTECTION, useSecureScreen } from "@/lib/secure-screen";
import { mediaStatusQuery } from "@/lib/sound-queries";
import {
  PHOTO_STORY_SECONDS,
  soundName,
  type SoundChoice,
  type SoundItem,
} from "@/lib/sounds-schemas";
import { useSoundPreview } from "@/lib/sound-preview";
import { composeFrame } from "@/lib/photo-frame";
import { SoundLink } from "./sound-link";
import { SoundPicker } from "./sound-picker";
import { SoundPill, SoundVolumes } from "./sound-volumes";
import { haptic } from "@/lib/haptics";

const IMAGE_MS = 5000;
const MAX_VIDEO_SECONDS = 60;
const MAX_BYTES = 100 * 1024 * 1024;
const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

export const storiesQuery = (target?: string) =>
  queryOptions({
    queryKey: ["stories", target ?? "feed"],
    queryFn: async (): Promise<StoryGroup[]> => {
      const r = await stories({ data: target ? { op: "feed", target } : { op: "feed" } });
      return "groups" in r ? r.groups : [];
    },
    refetchInterval: 60000,
    staleTime: 15000,
  });

/** People you follow who are on a LIVE now (hosting, or on someone else's mic). */
export const followingLiveQuery = () =>
  queryOptions({
    queryKey: ["following-live"],
    queryFn: async (): Promise<FollowingLive[]> => {
      const r = await stories({ data: { op: "live" } });
      return "live" in r ? r.live : [];
    },
    refetchInterval: 20000,
    staleTime: 10000,
  });

export function storyUrl(path: string) {
  const base = String(import.meta.env["VITE_SUPABASE_URL"] ?? "").replace(/\/$/, "");
  return `${base}/storage/v1/object/public/videos/${path.split("/").map(encodeURIComponent).join("/")}`;
}

/** The row of story rings: "Your story" first, then people you follow, unseen before seen. */
export function StoriesBar({
  self,
}: {
  self: { id: string; name: string; avatar: string | null };
}) {
  const { t } = useI18n();
  const { data: groups = [] } = useQuery(storiesQuery());
  const [open, setOpen] = useState<number | null>(null);
  const [composing, setComposing] = useState(false);
  const own = groups.findIndex((g) => g.user_id === self.id);
  const navigate = useNavigate();
  // People LIVE right now come first (red ring + LIVE badge); tapping them opens the LIVE.
  // People you follow come first, also when they are on the mic in someone else's LIVE.
  const { data: directory } = useQuery(directoryQuery());
  const { data: following = [] } = useQuery(followingLiveQuery());
  const onLive = new Map(following.map((f) => [f.user_id, f] as const));
  const liveRooms = new Map((directory?.rooms ?? []).map((r) => [r.host_id, r] as const));
  const others = groups
    .filter((g) => g.user_id !== self.id)
    .map((g) => ({
      ...g,
      live_room:
        onLive.get(g.user_id)?.room_id ?? g.live_room ?? liveRooms.get(g.user_id)?.id ?? null,
      guest: onLive.get(g.user_id)?.role === "guest" ? onLive.get(g.user_id)! : null,
    }))
    .sort((a, b) => Number(Boolean(b.live_room)) - Number(Boolean(a.live_room)));
  const withStories = new Set(groups.map((g) => g.user_id));
  const liveFollowing = following.filter((f) => !withStories.has(f.user_id));
  const shown = new Set([...withStories, ...following.map((f) => f.user_id)]);
  const liveOnly = [...liveRooms.values()]
    .filter((r) => r.host_id !== self.id && !shown.has(r.host_id))
    .slice(0, 12);
  const watch = (roomId: string) => void navigate({ to: "/room/$roomId", params: { roomId } });
  return (
    <>
      <div className="kt-stories" role="list" aria-label={t("Stories")}>
        <div className="kt-story-item is-self" role="listitem">
          <button
            type="button"
            className={`kt-story-ring ${own >= 0 ? (groups[own]?.seen ? "is-seen" : "") : "is-empty"}`}
            onClick={() => (own >= 0 ? setOpen(own) : setComposing(true))}
            aria-label={t("Your story")}
          >
            <Avatar src={self.avatar} name={self.name} size={58} />
          </button>
          <button
            type="button"
            className="kt-story-add"
            aria-label={t("Add to story")}
            title={t("Add to story")}
            onClick={() => setComposing(true)}
          >
            <Plus size={14} strokeWidth={3} />
          </button>
          <span>{t("Your story")}</span>
        </div>
        {liveFollowing.map((f) => (
          <div key={f.user_id} className="kt-story-item" role="listitem">
            <button
              type="button"
              className={`kt-story-ring is-live${f.role === "guest" ? " is-guest" : ""}`}
              onClick={() => watch(f.room_id)}
              aria-label={
                f.role === "guest"
                  ? `${f.name} · ${t("On the mic")} · ${f.host_name}`
                  : `${f.name} · LIVE`
              }
              title={f.role === "guest" ? `${t("On the mic")} · ${f.host_name}` : undefined}
            >
              {f.role === "guest" ? (
                <GuestFaces guest={f} />
              ) : (
                <Avatar src={f.avatar_url} name={f.name} size={58} />
              )}
              <LiveTag guest={f.role === "guest"} />
            </button>
            <span>{f.name}</span>
          </div>
        ))}
        {liveOnly.map((r) => (
          <div key={r.host_id} className="kt-story-item" role="listitem">
            <button
              type="button"
              className="kt-story-ring is-live"
              onClick={() => watch(r.id)}
              aria-label={`${r.display_name || r.username || ""} · LIVE`}
            >
              <Avatar src={r.avatar_url} name={r.display_name || r.username} size={58} />
              <em className="kt-live-badge">LIVE</em>
            </button>
            <span>{r.display_name || r.username}</span>
          </div>
        ))}
        {others.map((g) => (
          <div key={g.user_id} className="kt-story-item" role="listitem">
            <button
              type="button"
              className={`kt-story-ring ${g.seen ? "is-seen" : ""} ${g.live_room ? "is-live" : ""} ${g.guest ? "is-guest" : ""}`}
              onClick={() =>
                g.live_room
                  ? watch(g.live_room)
                  : setOpen(groups.findIndex((x) => x.user_id === g.user_id))
              }
              aria-label={
                g.guest
                  ? `${g.name} · ${t("On the mic")} · ${g.guest.host_name}`
                  : `${g.name} · ${t(g.live_room ? "LIVE" : "Stories")}`
              }
            >
              {g.guest ? (
                <GuestFaces guest={g.guest} />
              ) : (
                <Avatar src={g.avatar_url} name={g.name} size={58} />
              )}
              {g.live_room && <LiveTag guest={Boolean(g.guest)} />}
            </button>
            <span>{g.name}</span>
          </div>
        ))}
        {others.length === 0 && liveOnly.length === 0 && liveFollowing.length === 0 && (
          <p className="kt-stories-hint">{t("Disappears after 24 hours")}</p>
        )}
      </div>
      {open !== null && groups[open] && (
        <StoryViewer groups={groups} start={open} selfId={self.id} onClose={() => setOpen(null)} />
      )}
      <StoryComposer selfId={self.id} open={composing} onOpenChange={setComposing} />
    </>
  );
}

/** LIVE badge under a ring; a mic marks someone on the mic in another person's LIVE. */
/** A guest on someone's mic, TikTok style: the host's small circle behind, the guest's in front. */
function GuestFaces({ guest }: { guest: FollowingLive }) {
  return (
    <span className="kt-story-duo" aria-hidden="true">
      <Avatar src={guest.host_avatar} name={guest.host_name} size={34} className="is-host" />
      <Avatar src={guest.avatar_url} name={guest.name} size={36} className="is-guest" />
    </span>
  );
}

function LiveTag({ guest }: { guest: boolean }) {
  return (
    <em className={`kt-live-badge${guest ? " is-guest" : ""}`}>
      {guest && <Mic size={9} strokeWidth={3} aria-hidden="true" />}
      LIVE
    </em>
  );
}

/** A ring around a profile avatar that opens that person's stories. */
export function StoryRingAvatar({
  userId,
  selfId,
  name,
  avatar,
  size,
}: {
  userId: string;
  selfId: string;
  name: string;
  avatar: string | null;
  size: number;
}) {
  const { t } = useI18n();
  const { data: groups = [] } = useQuery(storiesQuery(userId));
  const [open, setOpen] = useState(false);
  const group = groups.find((g) => g.user_id === userId);
  if (!group?.stories.length) return <Avatar src={avatar} name={name} size={size} />;
  return (
    <>
      <button
        type="button"
        className={`kt-story-ring is-large ${group.seen ? "is-seen" : ""}`}
        onClick={() => setOpen(true)}
        aria-label={`${name} · ${t("Stories")}`}
      >
        <Avatar src={avatar} name={name} size={size} />
      </button>
      {open && (
        <StoryViewer groups={[group]} start={0} selfId={selfId} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function StoryViewer({
  groups,
  start,
  selfId,
  onClose,
}: {
  groups: StoryGroup[];
  start: number;
  selfId: string;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const cache = useQueryClient();
  const [gi, setGi] = useState(start);
  const group = groups[gi];
  const firstUnseen = (g: StoryGroup | undefined) =>
    Math.max(0, g?.stories.findIndex((s) => !s.viewed) ?? 0);
  const [si, setSi] = useState(() => firstUnseen(groups[start]));
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [duration, setDuration] = useState(IMAGE_MS);
  const [viewers, setViewers] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // Hearts given in this viewer: shown at once, before the next feed read confirms them.
  const [likedNow, setLikedNow] = useState<Record<string, boolean>>({});
  const [pop, setPop] = useState("");
  const navigate = useNavigate();
  const seen = useRef(new Set<string>());
  const video = useRef<HTMLVideoElement>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const advanced = useRef("");
  const story = group?.stories[si];
  const own = group?.user_id === selfId;
  // No screenshots of stories in the Android app.
  useSecureScreen(SCREEN_PROTECTION);

  function close() {
    void cache.invalidateQueries({ queryKey: ["stories"] });
    onClose();
  }
  function next() {
    // Timers and video events can both fire at the end of a story; advance only once.
    if (story && advanced.current === story.id) return;
    advanced.current = story?.id ?? "";
    if (!group) return close();
    if (si + 1 < group.stories.length) setSi(si + 1);
    else if (gi + 1 < groups.length) {
      setGi(gi + 1);
      setSi(firstUnseen(groups[gi + 1]));
    } else close();
  }
  function prev() {
    if (si > 0) setSi(si - 1);
    else if (gi > 0) {
      setGi(gi - 1);
      setSi(0);
    } else setProgress(0);
  }

  // Count a view once per story (never for one's own).
  useEffect(() => {
    setProgress(0);
    setDuration(IMAGE_MS);
    advanced.current = "";
    if (!story || own || story.viewed || seen.current.has(story.id)) return;
    seen.current.add(story.id);
    void stories({ data: { op: "view", story: story.id } }).catch(() => {});
  }, [story?.id]);
  // Images advance on a timer; videos follow their playback.
  useEffect(() => {
    if (!story || story.media_type === "video" || paused || viewers) return;
    // Ten steps a second (the bar glides between them in CSS): re-rendering the viewer every
    // frame kept phones busy, and warm, for as long as stories played.
    const began = performance.now() - progress * duration;
    const timer = setInterval(() => {
      const p = Math.min(1, (performance.now() - began) / duration);
      setProgress(p);
      if (p >= 1) {
        clearInterval(timer);
        next();
      }
    }, 100);
    return () => clearInterval(timer);
  }, [story?.id, paused, viewers, duration]);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (paused || viewers) v.pause();
    else void v.play().catch(() => {});
  }, [paused, viewers, story?.id]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") (document.dir === "rtl" ? prev : next)();
      else if (e.key === "ArrowLeft") (document.dir === "rtl" ? next : prev)();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!group || !story) return null;

  function onDown() {
    held.current = false;
    holdTimer.current = setTimeout(() => {
      held.current = true;
      setPaused(true);
    }, 220);
  }
  function onUp(e: PointerEvent<HTMLDivElement>) {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    if (held.current) {
      setPaused(false);
      return;
    }
    const box = e.currentTarget.getBoundingClientRect();
    const leftSide = e.clientX - box.left < box.width * 0.35;
    const back = document.dir === "rtl" ? !leftSide : leftSide;
    if (back) prev();
    else next();
  }
  const liked = story ? (likedNow[story.id] ?? story.liked ?? false) : false;
  function toggleLike() {
    if (!story || own) return;
    const id = story.id;
    const on = !liked;
    setLikedNow((m) => ({ ...m, [id]: on }));
    if (on) {
      setPop(id);
      haptic("tap");
    }
    stories({ data: { op: "like", story: id, on } }).catch(() =>
      setLikedNow((m) => ({ ...m, [id]: !on })),
    );
  }
  function openShared() {
    if (!story?.shared) return;
    const videoId = story.shared.video_id;
    close();
    void navigate({ to: "/video/$videoId", params: { videoId } });
  }
  async function remove() {
    if (!story || !window.confirm(t("Delete this story?"))) return;
    setDeleting(true);
    try {
      await stories({ data: { op: "delete", story: story.id } });
      close();
    } catch {
      setDeleting(false);
    }
  }

  // Drawn straight into <body>: opened from a profile picture, the viewer once sat inside the
  // profile header, whose avatar rules (76px, a thick border) and stacking leaked into it.
  return createPortal(
    <div className="kt-story-viewer" role="dialog" aria-modal="true" aria-label={t("Stories")}>
      <div className="kt-story-frame">
        <div
          className="kt-story-media"
          onPointerDown={onDown}
          onPointerUp={onUp}
          onPointerLeave={() => {
            if (holdTimer.current) clearTimeout(holdTimer.current);
            if (held.current) setPaused(false);
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          {story.shared ? (
            <SharedStory
              key={story.id}
              shared={story.shared}
              videoRef={video}
              onOpen={openShared}
              onDuration={(d) => setDuration(d)}
              onProgress={(p) => setProgress(p)}
              onEnd={next}
              watchLabel={t("Watch video")}
            />
          ) : story.media_type === "video" ? (
            <video
              key={story.id}
              ref={video}
              src={storyUrl(story.media_path)}
              playsInline
              autoPlay
              onLoadedMetadata={(e) =>
                setDuration(Math.min(MAX_VIDEO_SECONDS, e.currentTarget.duration || 15) * 1000)
              }
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                const d = Math.min(MAX_VIDEO_SECONDS, v.duration || 15);
                setProgress(Math.min(1, v.currentTime / d));
                if (v.currentTime >= d) next();
              }}
              onEnded={next}
            />
          ) : (
            <>
              {/* A soft, blurred copy fills the frame around a picture that is not 9:16. */}
              <img
                key={`${story.id}-bg`}
                className="kt-story-backdrop"
                src={storyUrl(story.media_path)}
                alt=""
                aria-hidden="true"
                draggable={false}
              />
              <img
                key={story.id}
                src={storyUrl(story.media_path)}
                alt={story.caption || group.name}
                draggable={false}
              />
            </>
          )}
        </div>
        <div className="kt-story-top">
          <div className="kt-story-bars">
            {group.stories.map((s, i) => (
              <i key={s.id}>
                <b
                  style={{
                    width: `${i < si ? 100 : i === si ? Math.round(progress * 100) : 0}%`,
                  }}
                />
              </i>
            ))}
          </div>
          <div className="kt-story-head">
            <Link
              to="/profile/$userId"
              params={{ userId: group.user_id }}
              className="kt-story-author"
              aria-label={group.name}
              onClick={close}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <span className="kt-story-face">
                <Avatar src={group.avatar_url} name={group.name} size={36} />
              </span>
              <span className="kt-story-who">
                <strong data-fit-row>
                  <FitName name={group.name} className="kt-story-name" />
                  <LevelBadge level={group.level} userId={group.user_id} />
                </strong>
                <small>
                  <Clock size={11} /> {timeAgo(story.created_at, locale)}
                </small>
              </span>
            </Link>
            {group.live_room && (
              <Link
                to="/room/$roomId"
                params={{ roomId: group.live_room }}
                className="kt-live-badge"
                onClick={close}
              >
                LIVE
              </Link>
            )}
            <button
              type="button"
              className="kt-story-close"
              aria-label={t("Close")}
              onClick={close}
            >
              <X size={22} />
            </button>
          </div>
        </div>
        {story.caption && <p className="kt-story-caption">{story.caption}</p>}
        {story.sound && (
          <SoundLink sound={story.sound} className="kt-story-sound" onOpen={close}>
            <Music2 size={13} />
            <span className="kt-marquee">
              <span>{soundName(story.sound, t("Original sound"))}</span>
            </span>
          </SoundLink>
        )}
        {!own && (
          <button
            type="button"
            className={`kt-story-like${liked ? " is-on" : ""}${pop === story.id ? " is-pop" : ""}`}
            aria-pressed={liked}
            aria-label={t(liked ? "Unlike story" : "Like story")}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={toggleLike}
            onAnimationEnd={() => setPop("")}
          >
            <Heart size={26} fill={liked ? "currentColor" : "none"} strokeWidth={2.2} />
          </button>
        )}
        {own && (
          <div className="kt-story-own">
            <button type="button" onClick={() => setViewers(true)}>
              <Eye size={18} /> {compactNumber(story.views ?? 0, locale)}
              {(story.likes ?? 0) > 0 && (
                <span className="kt-story-own-likes">
                  <Heart size={16} fill="currentColor" /> {compactNumber(story.likes ?? 0, locale)}
                </span>
              )}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void remove()}
              aria-label={t("Delete story")}
              title={t("Delete story")}
            >
              {deleting ? <LoaderCircle className="spinner" size={18} /> : <Trash2 size={18} />}
            </button>
          </div>
        )}
      </div>
      <Sheet open={viewers} onOpenChange={setViewers} title={t("Seen by")}>
        {viewers && <StoryViewers story={story.id} />}
      </Sheet>
    </div>,
    document.body,
  );
}

/** The shared video's card keeps the video's own shape, from a tall 9:16 to a square. */
export function cardShape(width?: number | null, height?: number | null) {
  if (!width || !height) return 9 / 16;
  return Math.min(1, Math.max(9 / 16, width / height));
}

/**
 * A video someone put on their story, TikTok style: the video plays in a rounded card over a
 * soft blurred copy of its picture, with its author under it; a tap on the card opens the video.
 */
function SharedStory({
  shared,
  videoRef,
  onOpen,
  onDuration,
  onProgress,
  onEnd,
  watchLabel,
}: {
  shared: NonNullable<StoryItem["shared"]>;
  videoRef: RefObject<HTMLVideoElement | null>;
  onOpen: () => void;
  onDuration: (ms: number) => void;
  onProgress: (p: number) => void;
  onEnd: () => void;
  watchLabel: string;
}) {
  const by = shared.author_username ? `@${shared.author_username}` : shared.author_name;
  const shape = cardShape(shared.width, shared.height);
  return (
    <div className="kt-story-shared" style={{ "--card-ar": shape } as CSSProperties}>
      {shared.thumb_url && (
        <img className="kt-story-backdrop" src={shared.thumb_url} alt="" aria-hidden="true" />
      )}
      <button
        type="button"
        className="kt-story-shared-card"
        aria-label={watchLabel}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onClick={onOpen}
      >
        <video
          ref={videoRef}
          src={shared.video_url}
          poster={shared.thumb_url ?? undefined}
          playsInline
          autoPlay
          onLoadedMetadata={(e) =>
            onDuration(Math.min(MAX_VIDEO_SECONDS, e.currentTarget.duration || 15) * 1000)
          }
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            const d = Math.min(MAX_VIDEO_SECONDS, v.duration || 15);
            onProgress(Math.min(1, v.currentTime / d));
            if (v.currentTime >= d) onEnd();
          }}
          onEnded={onEnd}
        />
        <span className="kt-story-shared-watch">
          <Play size={12} fill="currentColor" /> {watchLabel}
        </span>
      </button>
      <span className="kt-story-shared-by">
        <Avatar src={shared.author_avatar} name={shared.author_name} size={22} />
        <bdi>{by}</bdi>
      </span>
    </div>
  );
}

function StoryViewers({ story }: { story: string }) {
  const { t, locale } = useI18n();
  const { data, isPending } = useQuery({
    queryKey: ["stories", "viewers", story],
    queryFn: async () =>
      storyViewersSchema.parse(await stories({ data: { op: "viewers", story } })),
  });
  if (isPending) return <p className="kt-muted kt-center">{t("Loading…")}</p>;
  if (!data?.viewers.length) return <p className="kt-muted kt-center">{t("No viewers yet")}</p>;
  return (
    <>
      {(data.likes ?? 0) > 0 && (
        <p className="kt-story-viewers-likes">
          <Heart size={15} fill="currentColor" />{" "}
          {t("Liked by {n}").replace("{n}", compactNumber(data.likes ?? 0, locale))}
        </p>
      )}
      <ul className="kt-story-viewers">
        {data.viewers.map((v) => (
          <li key={v.user_id}>
            <Avatar src={v.avatar_url} name={v.name} size={38} />
            <span>
              <strong>
                {v.name} <LevelBadge level={v.level} userId={v.user_id} />
              </strong>
              <small>{timeAgo(v.viewed_at, locale)}</small>
            </span>
            {v.liked && (
              <Heart
                className="kt-story-viewer-heart"
                size={18}
                fill="currentColor"
                aria-label={t("Like")}
              />
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * Pick a photo or a short video, add a caption and, if wanted, a sound (a photo then becomes a
 * 15-second video with it, a video gets it mixed in), and post it for 24 hours.
 */
export function StoryComposer({
  selfId,
  open,
  onOpenChange,
  sound = null,
}: {
  selfId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Chosen already ("Post to story" on a sound's page). */
  sound?: SoundItem | null;
}) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const status = useQuery({ ...mediaStatusQuery(), enabled: open });
  const canSound = Boolean(status.data?.media);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [choice, setChoice] = useState<SoundChoice | null>(null);
  const [vol, setVol] = useState({ original: 0.5, added: 1 });
  const [view, setView] = useState<"compose" | "sounds">("compose");
  const [hear, setHear] = useState(false);
  const [clip, setClip] = useState(0);
  const picker = useRef<HTMLInputElement>(null);
  const stageVideo = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => {
    if (open) {
      if (sound) setChoice({ sound, startMs: 0 });
      return;
    }
    setFile(null);
    setPreview("");
    setCaption("");
    setProgress(null);
    setError("");
    setChoice(null);
    setVol({ original: 0.5, added: 1 });
    setView("compose");
    setHear(false);
    setClip(0);
  }, [open, sound]);

  const isVideo = file?.type.startsWith("video/") ?? false;
  useSoundPreview({
    audioUrl: choice?.sound.audio_url ?? null,
    startMs: choice?.startMs ?? 0,
    soundVolume: choice ? vol.added : 0,
    originalVolume: choice ? vol.original : 1,
    video: isVideo ? stageVideo : null,
    clipSeconds: isVideo ? clip || PHOTO_STORY_SECONDS : PHOTO_STORY_SECONDS,
    playing: hear && open && view === "compose" && Boolean(file),
  });

  function choose(f: File | undefined) {
    setError("");
    if (!f) return;
    if (!EXT[f.type]) return setError(t("Choose a photo or video"));
    if (f.size > MAX_BYTES) return setError(t("File too large"));
    setClip(0);
    setFile(f);
  }
  async function post() {
    if (!file || progress !== null) return;
    setError("");
    setProgress(0);
    setHear(false);
    try {
      if (file.type.startsWith("video/")) {
        const seconds = await new Promise<number>((resolve) => {
          const v = document.createElement("video");
          v.preload = "metadata";
          v.onloadedmetadata = () => resolve(v.duration);
          v.onerror = () => resolve(0);
          v.src = preview;
        });
        if (seconds > MAX_VIDEO_SECONDS + 1) throw new Error("Videos up to 60 seconds");
      }
      const video = file.type.startsWith("video/");
      // A photo with a sound is laid out as the 720x1280 picture the server makes the video from.
      const body: Blob = choice && !video ? await composeFrame(file) : file;
      const type = choice && !video ? "image/jpeg" : file.type;
      const path = `${selfId}/stories/${crypto.randomUUID()}.${EXT[type]}`;
      await uploadToVideos(body, path, type, setProgress);
      await stories({
        data: {
          op: "create",
          path,
          type: video ? "video" : "image",
          caption,
          ...(choice
            ? {
                soundId: choice.sound.id,
                soundStartMs: choice.startMs,
                originalVolume: video ? vol.original : 0,
                soundVolume: vol.added,
              }
            : {}),
        },
      });
      await cache.invalidateQueries({ queryKey: ["stories"] });
      onOpenChange(false);
    } catch (e) {
      setError(t(e instanceof Error ? e.message : "Unable to post story"));
      setProgress(null);
    }
  }

  function pick(kind: "image" | "video") {
    const input = picker.current;
    if (!input) return;
    input.accept = Object.keys(EXT)
      .filter((m) => m.startsWith(`${kind}/`))
      .join(",");
    input.value = "";
    input.click();
  }

  if (view === "sounds")
    return (
      <Sheet open={open} onOpenChange={onOpenChange} title={t("Add sound")}>
        <SoundPicker
          selfId={selfId}
          value={choice}
          onChange={(c) => {
            setChoice(c);
            setHear(false);
          }}
          clipSeconds={isVideo ? clip || PHOTO_STORY_SECONDS : PHOTO_STORY_SECONDS}
          onDone={() => setView("compose")}
        />
      </Sheet>
    );

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("Add to story")}>
      <div className="kt-story-compose">
        <input
          ref={picker}
          type="file"
          accept={Object.keys(EXT).join(",")}
          hidden
          onChange={(e) => choose(e.target.files?.[0])}
        />
        {file ? (
          <div className="kt-sc-stage">
            {isVideo ? (
              <video
                ref={stageVideo}
                src={preview}
                muted
                autoPlay
                loop
                playsInline
                onLoadedMetadata={(e) => setClip(e.currentTarget.duration || 0)}
              />
            ) : (
              <>
                <img className="kt-sc-blur" src={preview} alt="" aria-hidden="true" />
                <img src={preview} alt="" />
              </>
            )}
            <span className="kt-sc-kind">
              {isVideo ? <Film size={13} /> : <ImageIcon size={13} />}
              {isVideo ? t("Video") : t("Photo")}
            </span>
            <button
              type="button"
              className="kt-sc-change"
              disabled={progress !== null}
              onClick={() => pick(isVideo ? "video" : "image")}
            >
              <RefreshCw size={14} /> {t("Change")}
            </button>
            {caption.trim() && <p className="kt-sc-cap">{caption}</p>}
            {choice && progress === null && (
              <button
                type="button"
                className="kt-sc-hear"
                aria-label={t(hear ? "Mute" : "Unmute")}
                aria-pressed={hear}
                onClick={() => setHear(!hear)}
              >
                {hear ? <Volume2 size={17} /> : <VolumeX size={17} />}
              </button>
            )}
            {progress !== null && (
              <span className="kt-sc-upload">
                <LoaderCircle className="spinner" size={26} />
                <b>{Math.round(progress * 100)}%</b>
              </span>
            )}
          </div>
        ) : (
          <div className="kt-sc-empty">
            <span className="kt-sc-orb">
              <ImagePlus size={30} />
            </span>
            <strong>{t("Share a moment")}</strong>
            <small>{t("Your followers see it for 24 hours")}</small>
            <div className="kt-sc-picks">
              <button type="button" onClick={() => pick("image")}>
                <ImageIcon size={19} />
                <span>{t("Photo")}</span>
              </button>
              <button type="button" onClick={() => pick("video")}>
                <Film size={19} />
                <span>{t("Video")}</span>
                <small>{t("up to 60s")}</small>
              </button>
            </div>
          </div>
        )}
        {canSound && (
          <div className="kt-sc-sound">
            <SoundPill
              choice={choice}
              disabled={progress !== null}
              onOpen={() => {
                setHear(false);
                setView("sounds");
              }}
              onClear={() => {
                setChoice(null);
                setHear(false);
              }}
            />
            {choice && isVideo && (
              <SoundVolumes
                value={vol}
                onChange={setVol}
                showOriginal
                disabled={progress !== null}
              />
            )}
          </div>
        )}
        <label className="kt-sc-field">
          <Type size={16} />
          <input
            value={caption}
            maxLength={150}
            placeholder={t("Write a caption…")}
            aria-label={t("Caption")}
            disabled={progress !== null}
            onChange={(e) => setCaption(e.target.value)}
          />
          <small>{caption.length}/150</small>
        </label>
        {error && (
          <p className="kt-error" role="alert">
            {error}
          </p>
        )}
        <div className="kt-sc-foot">
          <span className="kt-sc-note">
            <Clock size={13} /> {t("Disappears after 24 hours")}
          </span>
          <button
            type="button"
            className="kt-sc-post"
            disabled={!file || progress !== null}
            onClick={() => void post()}
            style={
              progress !== null
                ? ({ "--p": `${Math.round(progress * 100)}%` } as CSSProperties)
                : undefined
            }
          >
            {progress !== null ? (
              <>
                <LoaderCircle className="spinner" size={17} />{" "}
                {progress >= 1 && choice ? t("Preparing…") : `${Math.round(progress * 100)}%`}
              </>
            ) : (
              <>
                <Send size={16} /> {t("Post story")}
              </>
            )}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
