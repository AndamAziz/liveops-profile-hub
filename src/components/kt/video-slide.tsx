import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Heart,
  MessageCircle,
  Bookmark,
  Music2,
  Plus,
  Check,
  Play,
  VolumeX,
  Lock,
  Users,
} from "lucide-react";
import { haptic } from "@/lib/haptics";
import { videos } from "@/lib/videos.functions";
import { newWatch, watchPause, watchStep } from "@/lib/watch-time";
import { community } from "@/lib/community.functions";
import { compactNumber, timeAgo } from "@/lib/video-queries";
import type { VideoItem } from "@/lib/videos-schemas";
import { soundName } from "@/lib/sounds-schemas";
import { useI18n } from "@/lib/i18n";
import { Avatar } from "./avatar";
import { useLiveHosts } from "@/lib/live-hosts";
import { ShareArrowIcon } from "./room-icons";
import { setMuted, useMuted } from "./use-muted";
import { LevelBadge } from "../level-badge";
import { VerifiedTick } from "./verified";
import { SoundLink } from "./sound-link";

export function RichCaption({ text }: { text: string }) {
  const parts = text.split(/(#[\p{L}\p{N}_]{1,50}|@[a-z0-9_]{3,34})/gu);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("#") ? (
          <Link
            key={i}
            to="/discover"
            search={{ tag: part.slice(1).toLowerCase() }}
            className="kt-tag"
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </Link>
        ) : part.startsWith("@") ? (
          <Link
            key={i}
            to="/discover"
            search={{ q: part.slice(1) }}
            className="kt-tag"
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </Link>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

export function VideoSlide({
  video,
  active,
  near,
  onComments,
  onShare,
}: {
  video: VideoItem;
  active: boolean;
  near: boolean;
  onComments: (v: VideoItem) => void;
  onShare: (v: VideoItem) => void;
}) {
  const { t, locale } = useI18n();
  const cache = useQueryClient();
  const muted = useMuted();
  const ref = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [liked, setLiked] = useState(video.liked);
  const [likes, setLikes] = useState(video.likes_count);
  const [saved, setSaved] = useState(video.saved);
  const [saves, setSaves] = useState(video.saves_count);
  const [following, setFollowing] = useState(video.author.following);
  const liveRoom = useLiveHosts().get(video.author.id);
  const [expanded, setExpanded] = useState(false);
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number; r: number }[]>([]);
  const [buffering, setBuffering] = useState(false);
  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Real watch time (src/lib/watch-time.ts): the view is counted after 2.5s of playback and its
  // watched time and completion are sent again when the video is left or the app is hidden.
  const watch = useRef(newWatch());
  const viewSent = useRef<Promise<unknown> | null>(null);
  const reported = useRef({ ms: 0, completed: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (active) {
      el.muted = muted;
      const p = el.play();
      if (p)
        p.then(() => setPaused(false)).catch(() => {
          // Autoplay with sound blocked: fall back to muted playback.
          el.muted = true;
          setMuted(true);
          void el.play().catch(() => setPaused(true));
        });
    } else {
      el.pause();
      if (!near) el.currentTime = 0;
    }
  }, [active, near]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (ref.current) ref.current.muted = muted;
  }, [muted]);

  // The disc opens the sound's page (TikTok), so on a computer M mutes and unmutes.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "m" && e.key !== "M") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [contenteditable='true']")) return;
      setMuted(!muted);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, muted]);

  // Progress bar without re-rendering the slide: the video's own timeupdate (about 4 a second)
  // sets it and CSS glides between them. A per-frame loop here ran the whole time a video
  // played and kept phones warm.
  useEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    const update = () => {
      if (bar.current && el.duration)
        bar.current.style.transform = `scaleX(${el.currentTime / el.duration})`;
    };
    update();
    el.addEventListener("timeupdate", update);
    el.addEventListener("seeked", update);
    return () => {
      el.removeEventListener("timeupdate", update);
      el.removeEventListener("seeked", update);
    };
  }, [active]);

  // Count a view after 2.5 seconds of real playback, then keep its watched time and completion up
  // to date. Every report waits for the one before it, so the server never sees two first views.
  useEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    const send = () => {
      const w = watch.current;
      const ms = Math.min(3_600_000, Math.round(w.ms));
      const data = { op: "view" as const, video: video.id, watchedMs: ms, completed: w.completed };
      reported.current = { ms, completed: w.completed };
      const before = viewSent.current;
      viewSent.current = (before ? before.then(() => videos({ data })) : videos({ data })).catch(
        () => {},
      );
    };
    const report = () => {
      if (!viewSent.current) return;
      const r = reported.current;
      if (watch.current.completed === r.completed && watch.current.ms < r.ms + 1000) return;
      send();
    };
    const onTime = () => {
      watch.current = watchStep(watch.current, el.currentTime, el.duration);
      if (!viewSent.current && watch.current.ms >= 2500) send();
    };
    const onPause = () => {
      watch.current = watchPause(watch.current);
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") report();
    };
    watch.current = watchPause(watch.current);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("pause", onPause);
    el.addEventListener("waiting", onPause);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("waiting", onPause);
      document.removeEventListener("visibilitychange", onHide);
      report();
    };
  }, [active, video.id]);

  async function toggleLike(force?: boolean) {
    const next = force ?? !liked;
    if (next === liked) return;
    if (next) haptic("tap");
    setLiked(next);
    setLikes((n) => Math.max(0, n + (next ? 1 : -1)));
    try {
      const r = (await videos({
        data: { op: "react", video: video.id, action: next ? "like" : "unlike" },
      })) as { likes_count?: number };
      if (typeof r.likes_count === "number") setLikes(r.likes_count);
      void cache.invalidateQueries({ queryKey: ["video-feed", "liked"] });
    } catch {
      setLiked(!next);
      setLikes((n) => Math.max(0, n + (next ? -1 : 1)));
    }
  }
  async function toggleSave() {
    const next = !saved;
    setSaved(next);
    setSaves((n) => Math.max(0, n + (next ? 1 : -1)));
    try {
      await videos({ data: { op: "react", video: video.id, action: next ? "save" : "unsave" } });
      void cache.invalidateQueries({ queryKey: ["video-feed", "saved"] });
    } catch {
      setSaved(!next);
      setSaves((n) => Math.max(0, n + (next ? -1 : 1)));
    }
  }
  async function follow() {
    setFollowing(true);
    try {
      await community({ data: { op: "social", action: "follow", target: video.author.id } });
      void cache.invalidateQueries({ queryKey: ["community-directory"] });
    } catch {
      setFollowing(false);
    }
  }
  function onTap(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const now = Date.now();
    const rect = e.currentTarget.getBoundingClientRect();
    if (now - lastTap.current < 280) {
      clearTimeout(tapTimer.current);
      lastTap.current = 0;
      const heart = {
        id: now,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        r: Math.round(Math.random() * 40 - 20),
      };
      setHearts((h) => [...h, heart]);
      setTimeout(() => setHearts((h) => h.filter((x) => x.id !== heart.id)), 900);
      haptic("tap");
      void toggleLike(true);
      return;
    }
    lastTap.current = now;
    tapTimer.current = setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      if (el.paused) {
        void el.play();
        setPaused(false);
      } else {
        el.pause();
        setPaused(true);
      }
    }, 280);
  }
  function seek(e: ReactPointerEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el || !el.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const x = (e.clientX - rect.left) / rect.width;
    el.currentTime = Math.min(Math.max(rtl ? 1 - x : x, 0), 1) * el.duration;
  }
  const name = video.author.display_name || video.author.username || "Kurd Tik";
  const long = video.caption.length > 90;
  // The post's sound: a song, someone else's sound it used, or its own (named by its creator).
  const sound = video.sound?.usable ? video.sound : null;
  const soundLabel = video.sound
    ? soundName(video.sound, t("Original sound"))
    : video.sound_title || `${t("Original sound")} · ${name}`;
  return (
    <article className="kt-slide" aria-label={name}>
      <div className="kt-stage">
        {video.thumb_url && (
          <img className="kt-stage-blur" src={video.thumb_url} alt="" aria-hidden />
        )}
        <video
          ref={ref}
          className="kt-video"
          src={near || active ? video.video_url : undefined}
          poster={video.thumb_url ?? undefined}
          loop
          playsInline
          muted={muted}
          preload={active ? "auto" : near ? "metadata" : "none"}
          onWaiting={() => setBuffering(true)}
          onPlaying={() => setBuffering(false)}
        />
        <div className="kt-tap-layer" onPointerUp={onTap}>
          {paused && (
            <span className="kt-paused">
              <Play fill="currentColor" />
            </span>
          )}
          {buffering && active && !paused && <span className="kt-buffer" />}
          {hearts.map((h) => (
            <Heart
              key={h.id}
              className="kt-burst"
              fill="currentColor"
              style={{ left: h.x, top: h.y, rotate: `${h.r}deg` }}
            />
          ))}
        </div>
        <div className="kt-shade" />

        <div className="kt-meta">
          <Link to="/profile/$userId" params={{ userId: video.author.id }} className="kt-meta-name">
            <strong>{name}</strong>
            <VerifiedTick id={video.author.id} />
            <LevelBadge level={video.author.level} userId={video.author.id} />
            <span className="kt-meta-time">· {timeAgo(video.created_at, locale)}</span>
          </Link>
          {video.visibility !== "public" && (
            <span className="kt-chip">
              {video.visibility === "private" ? <Lock size={12} /> : <Users size={12} />}
              {t(video.visibility === "private" ? "Only me" : "Followers")}
            </span>
          )}
          {video.caption && (
            <p className={`kt-caption ${expanded ? "is-open" : ""}`}>
              <RichCaption text={video.caption} />
            </p>
          )}
          {long && (
            <button type="button" className="kt-more" onClick={() => setExpanded(!expanded)}>
              {t(expanded ? "Less" : "More")}
            </button>
          )}
          <SoundLink sound={sound} className="kt-sound" label={soundLabel}>
            <Music2 size={14} />
            <span className="kt-marquee">
              <span>{soundLabel}</span>
            </span>
          </SoundLink>
        </div>

        <div className="kt-rail">
          <div className="kt-rail-avatar">
            {liveRoom ? (
              <Link
                to="/room/$roomId"
                params={{ roomId: liveRoom }}
                aria-label={`${name} · LIVE`}
                className="kt-rail-live"
              >
                <Avatar src={video.author.avatar_url} name={name} size={44} live />
                <span className="kt-rail-live-tag">LIVE</span>
              </Link>
            ) : (
              <Link to="/profile/$userId" params={{ userId: video.author.id }} aria-label={name}>
                <Avatar src={video.author.avatar_url} name={name} size={44} />
              </Link>
            )}
            {!video.author.is_self && !liveRoom && (
              <button
                type="button"
                className={`kt-follow-plus ${following ? "is-done" : ""}`}
                aria-label={t(following ? "Following" : "Follow")}
                disabled={following}
                onClick={follow}
              >
                {following ? (
                  <Check size={13} strokeWidth={3} />
                ) : (
                  <Plus size={13} strokeWidth={3} />
                )}
              </button>
            )}
          </div>
          <button
            type="button"
            className={`kt-rail-btn ${liked ? "is-liked" : ""}`}
            aria-pressed={liked}
            aria-label={t("Like")}
            onClick={() => toggleLike()}
          >
            <span className="kt-rail-icon">
              <Heart fill="currentColor" strokeWidth={1.4} />
            </span>
            <span>{compactNumber(likes, locale)}</span>
          </button>
          <button
            type="button"
            className="kt-rail-btn"
            aria-label={t("Comments")}
            onClick={() => onComments(video)}
          >
            <span className="kt-rail-icon">
              <MessageCircle fill="currentColor" strokeWidth={1.4} />
            </span>
            <span>{compactNumber(video.comments_count, locale)}</span>
          </button>
          <button
            type="button"
            className={`kt-rail-btn ${saved ? "is-saved" : ""}`}
            aria-pressed={saved}
            aria-label={t("Save")}
            onClick={toggleSave}
          >
            <span className="kt-rail-icon">
              <Bookmark fill="currentColor" strokeWidth={1.4} />
            </span>
            <span>{compactNumber(saves, locale)}</span>
          </button>
          <button
            type="button"
            className="kt-rail-btn"
            aria-label={t("Share")}
            onClick={() => onShare(video)}
          >
            <span className="kt-rail-icon">
              <ShareArrowIcon size={30} />
            </span>
            <span>{compactNumber(video.shares_count, locale)}</span>
          </button>
          {/* TikTok: while muted, a white speaker button takes the disc's place; tap to hear. */}
          {muted ? (
            <button
              type="button"
              className="kt-sound-btn"
              aria-label={t("Unmute")}
              onClick={() => setMuted(false)}
            >
              <VolumeX size={26} strokeWidth={2.4} />
            </button>
          ) : sound ? (
            // TikTok: the spinning disc opens the sound's page (its posts, Use sound).
            <SoundLink
              sound={sound}
              className={`kt-disc ${active && !paused ? "is-spinning" : ""}`}
              label={`${t("Sound")}: ${soundLabel}`}
            >
              {sound.cover_url ? (
                <img className="kt-disc-cover" src={sound.cover_url} alt="" draggable={false} />
              ) : (
                <Avatar src={video.author.avatar_url} name={name} size={28} />
              )}
            </SoundLink>
          ) : (
            <button
              type="button"
              className={`kt-disc ${active && !paused ? "is-spinning" : ""}`}
              aria-label={t("Mute")}
              onClick={() => setMuted(true)}
            >
              <Avatar src={video.author.avatar_url} name={name} size={28} />
            </button>
          )}
        </div>

        <div className="kt-progress" onPointerDown={seek} role="presentation">
          <div ref={bar} className="kt-progress-fill" />
        </div>
      </div>
    </article>
  );
}
