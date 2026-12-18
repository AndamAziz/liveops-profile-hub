import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  BookmarkCheck,
  CirclePlus,
  LoaderCircle,
  Music2,
  Pause,
  Play,
} from "lucide-react";
import { directoryQuery } from "@/lib/community-queries";
import { mediaStatusQuery, saveSound, soundQuery } from "@/lib/sound-queries";
import { soundName, soundTime, type SoundItem } from "@/lib/sounds-schemas";
import { compactNumber, videoFeedQuery } from "@/lib/video-queries";
import { useRoomLayer } from "@/lib/room-layer";
import { useI18n } from "@/lib/i18n";
import { Avatar } from "./avatar";
import { VideoGrid } from "./video-grid";
import { StoryComposer } from "./stories";

/**
 * A sound's page, TikTok style: its cover (tap to hear it), name, who made it, length and how
 * many posts use it, Save, every post with it (the one it comes from tagged "Original"), and at
 * the bottom "Post to story" and "Use sound" (opens the camera with the sound).
 */
export function SoundBody({ id }: { id: string }) {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const me = useQuery(directoryQuery());
  const status = useQuery(mediaStatusQuery());
  const info = useQuery(soundQuery(id));
  const sound = info.data ?? null;
  const vids = useInfiniteQuery({
    ...videoFeedQuery({ mode: "sound", target: id }),
    enabled: sound != null,
  });
  const list = vids.data?.pages.flatMap((p) => p.videos) ?? [];
  const [saved, setSaved] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  const [story, setStory] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const more = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = vids;

  useEffect(() => {
    const el = more.current;
    if (!el || !hasNextPage || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((e) => {
      if (e[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, list.length]);

  if (info.isPending)
    return (
      <div className="kt-sound-wait">
        <LoaderCircle className="spinner" size={28} />
      </div>
    );
  if (!sound)
    return (
      <div className="kt-empty-mini kt-sound-gone">
        <Music2 />
        <p>{t("This sound isn't available")}</p>
      </div>
    );

  const name = soundName(sound, t("Original sound"));
  const isSaved = saved ?? sound.saved;
  const canUse = Boolean(status.data?.media) && Boolean(sound.audio_url);

  function toggle() {
    const a = audio.current;
    if (!a) return;
    if (a.paused) void a.play().catch(() => setPlaying(false));
    else a.pause();
  }
  async function toggleSave() {
    if (!sound) return;
    const next = !isSaved;
    setSaved(next);
    try {
      await saveSound(sound.id, next);
      void cache.invalidateQueries({ queryKey: ["sounds", "saved"] });
    } catch {
      setSaved(!next);
    }
  }

  return (
    <section className="kt-sound-page">
      <header className="kt-sound-hero">
        <button
          type="button"
          className="kt-sound-cover"
          aria-label={t(playing ? "Pause sound" : "Play sound")}
          onClick={toggle}
        >
          {sound.cover_url ? <img src={sound.cover_url} alt="" /> : <Music2 size={34} />}
          <span className="kt-sound-play">
            {playing ? (
              <Pause size={24} fill="currentColor" />
            ) : (
              <Play size={24} fill="currentColor" />
            )}
          </span>
        </button>
        <div className="kt-sound-info">
          <h1 dir="auto">{name}</h1>
          <SoundByline sound={sound} />
          <p className="kt-sound-meta">
            {sound.duration ? (
              <>
                <Play size={11} fill="currentColor" /> {soundTime(sound.duration)} ·{" "}
              </>
            ) : null}
            {compactNumber(sound.uses, locale)} {t("videos")}
          </p>
          <button
            type="button"
            className={`kt-sound-save ${isSaved ? "is-on" : ""}`}
            aria-pressed={isSaved}
            onClick={() => void toggleSave()}
          >
            {isSaved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
            {t(isSaved ? "Saved" : "Save")}
          </button>
        </div>
      </header>
      {sound.audio_url && (
        <audio
          ref={audio}
          src={sound.audio_url}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
      )}
      <VideoGrid
        items={list}
        list={{ list: "sound", target: id }}
        original={sound.source_video_id}
        empty={t("No videos with this sound yet")}
      />
      <div ref={more} aria-hidden="true" />
      {canUse && (
        <div className="kt-sound-bar">
          <button type="button" className="kt-sound-story" onClick={() => setStory(true)}>
            <CirclePlus size={19} /> {t("Post to story")}
          </button>
          <button
            type="button"
            className="kt-sound-use"
            onClick={() => {
              audio.current?.pause();
              void navigate({ to: "/create", search: { sound: id } });
            }}
          >
            <Music2 size={19} /> {t("Use sound")}
          </button>
        </div>
      )}
      {me.data && (
        <StoryComposer
          selfId={me.data.self.id}
          open={story}
          onOpenChange={setStory}
          sound={sound}
        />
      )}
    </section>
  );
}

/** Who a sound is by: a song's artist, or the person whose post it is (opens their profile). */
function SoundByline({ sound }: { sound: SoundItem }) {
  const { t } = useI18n();
  const layer = useRoomLayer();
  if (sound.kind === "song")
    return sound.artist ? (
      <p className="kt-sound-by" dir="auto">
        {sound.artist}
      </p>
    ) : null;
  const owner = sound.owner;
  if (!owner) return null;
  const body = (
    <>
      <Avatar src={owner.avatar_url} name={owner.name} size={22} />
      <span dir="auto">{owner.name || owner.username}</span>
      {sound.kind === "upload" && <small>· {t("Added from phone")}</small>}
    </>
  );
  return layer ? (
    <button
      type="button"
      className="kt-sound-by is-person"
      onClick={() => layer.open({ kind: "profile", id: owner.id })}
    >
      {body}
    </button>
  ) : (
    <Link to="/profile/$userId" params={{ userId: owner.id }} className="kt-sound-by is-person">
      {body}
    </Link>
  );
}
