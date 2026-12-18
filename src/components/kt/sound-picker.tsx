import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  BookmarkCheck,
  LoaderCircle,
  Music2,
  Pause,
  Play,
  Scissors,
  Search,
  Upload,
  X,
} from "lucide-react";
import { saveSound, soundListQuery, uploadPhoneSound } from "@/lib/sound-queries";
import {
  maxSoundStart,
  soundName,
  soundTime,
  type SoundChoice,
  type SoundItem,
  type SoundTab,
} from "@/lib/sounds-schemas";
import { compactNumber } from "@/lib/video-queries";
import { useI18n } from "@/lib/i18n";

const TABS = [
  ["hot", "Hot"],
  ["for_you", "For you"],
  ["saved", "Saved"],
  ["recent", "Recent"],
] as const;
type ListTab = (typeof TABS)[number][0];

/**
 * The sound picker, TikTok style: search, Hot / For you / Saved / Recent, and "Add a song from your
 * phone". A tap chooses a sound and plays it; the chosen one is red with moving bars, with ✂ to
 * choose where it starts and a bookmark to save it.
 */
export function SoundPicker({
  selfId,
  value,
  onChange,
  clipSeconds,
  onDone,
}: {
  selfId: string;
  value: SoundChoice | null;
  onChange: (choice: SoundChoice) => void;
  /** How long the post is, so the start point keeps the sound playing to its end. */
  clipSeconds: number;
  onDone?: () => void;
}) {
  const { t, locale } = useI18n();
  const cache = useQueryClient();
  const [tab, setTab] = useState<ListTab>("for_you");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [playing, setPlaying] = useState<string | null>(null);
  const [trim, setTrim] = useState(false);
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [upload, setUpload] = useState<number | null>(null);
  const [error, setError] = useState("");
  const audio = useRef<HTMLAudioElement | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const more = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(id);
  }, [text]);
  const active: SoundTab = q ? "search" : tab;
  const query = useInfiniteQuery(soundListQuery(active, q));
  const seen = new Set<string>();
  const items = (query.data?.pages.flatMap((p) => p.sounds) ?? []).filter((s) =>
    seen.has(s.id) ? false : (seen.add(s.id), true),
  );
  // The chosen sound stays on top of the lists that don't hold it (Use sound, a phone song).
  const chosen = value && !q && !seen.has(value.sound.id) ? value.sound : null;
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;

  useEffect(() => {
    const el = more.current;
    if (!el || !hasNextPage || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((e) => {
      if (e[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, items.length]);

  useEffect(
    () => () => {
      const a = audio.current;
      if (a) {
        a.pause();
        a.removeAttribute("src");
      }
    },
    [],
  );

  function player() {
    if (!audio.current) {
      const a = new Audio();
      a.preload = "auto";
      // Switching to another sound may report the old one's pause late: only a real stop counts.
      a.onpause = () => {
        if (a.paused) setPlaying(null);
      };
      a.onended = () => setPlaying(null);
      audio.current = a;
    }
    return audio.current;
  }
  function play(s: SoundItem, from: number) {
    if (!s.audio_url) return;
    const a = player();
    if (a.getAttribute("src") !== s.audio_url) a.src = s.audio_url;
    try {
      a.currentTime = from;
    } catch {
      // Not loaded yet: it starts from the beginning.
    }
    setPlaying(s.id);
    void a.play().catch(() => setPlaying((cur) => (cur === s.id ? null : cur)));
  }
  function tap(s: SoundItem) {
    if (value?.sound.id === s.id) {
      if (playing === s.id) audio.current?.pause();
      else play(s, value.startMs / 1000);
      return;
    }
    setTrim(false);
    onChange({ sound: s, startMs: 0 });
    play(s, 0);
  }
  async function toggleSave(s: SoundItem) {
    const next = !(saved[s.id] ?? s.saved);
    setSaved((m) => ({ ...m, [s.id]: next }));
    try {
      await saveSound(s.id, next);
      void cache.invalidateQueries({ queryKey: ["sounds", "saved"] });
    } catch (e) {
      setSaved((m) => ({ ...m, [s.id]: !next }));
      setError(t(e instanceof Error ? e.message : "This sound isn't available"));
    }
  }
  async function addFromPhone(f: File) {
    setError("");
    setUpload(0);
    try {
      const s = await uploadPhoneSound(selfId, f, (p) => setUpload(Math.min(0.95, p)));
      setUpload(1);
      void cache.invalidateQueries({ queryKey: ["sounds"] });
      setTrim(false);
      onChange({ sound: s, startMs: 0 });
      play(s, 0);
    } catch (e) {
      setError(t(e instanceof Error ? e.message : "Unable to add the song"));
    } finally {
      setUpload(null);
    }
  }

  function row(s: SoundItem) {
    const on = value?.sound.id === s.id;
    // A sound without a cover shows a note; the chosen or playing one shows play/pause instead.
    const live = on || playing === s.id;
    const isSaved = saved[s.id] ?? s.saved;
    const maxStart = maxSoundStart(s.duration, clipSeconds);
    const by = s.kind === "song" ? s.artist : s.owner?.name.trim() || s.owner?.username || s.artist;
    const details = [
      by,
      s.uses > 0 ? `${compactNumber(s.uses, locale)} ${t("videos")}` : "",
      soundTime(s.duration),
    ].filter(Boolean);
    return (
      <li key={s.id} className={`kt-sp-row ${on ? "is-on" : ""}`}>
        <button type="button" className="kt-sp-main" onClick={() => tap(s)}>
          <span className="kt-sp-cover">
            {s.cover_url ? (
              <img src={s.cover_url} alt="" loading="lazy" />
            ) : (
              !live && <Music2 size={22} />
            )}
            {(s.cover_url || live) && (
              <span className="kt-sp-cover-play" aria-hidden="true">
                {playing === s.id ? (
                  <Pause size={16} fill="currentColor" />
                ) : (
                  <Play size={16} fill="currentColor" />
                )}
              </span>
            )}
          </span>
          <span className="kt-sp-text">
            <strong dir="auto">
              {on && playing === s.id && (
                <span className="kt-eq" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              )}
              <span className="kt-sp-name">{soundName(s, t("Original sound"))}</span>
            </strong>
            <small dir="auto">{details.join(" · ")}</small>
          </span>
        </button>
        {on && (
          <span className="kt-sp-tools">
            {maxStart > 0 && (
              <button
                type="button"
                aria-label={t("Choose where it starts")}
                aria-pressed={trim}
                className={trim ? "is-on" : ""}
                onClick={() => setTrim(!trim)}
              >
                <Scissors size={18} />
              </button>
            )}
            <button
              type="button"
              aria-label={t(isSaved ? "Saved" : "Save")}
              aria-pressed={isSaved}
              className={isSaved ? "is-on" : ""}
              onClick={() => void toggleSave(s)}
            >
              {isSaved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
            </button>
          </span>
        )}
        {on && trim && maxStart > 0 && value && (
          <label className="kt-sp-trim">
            <span>
              {t("Starts at")} {soundTime(value.startMs / 1000)}
            </span>
            <input
              type="range"
              min={0}
              max={maxStart}
              step={1}
              value={Math.min(maxStart, Math.round(value.startMs / 1000))}
              onChange={(e) => {
                const sec = Number(e.target.value);
                onChange({ sound: s, startMs: sec * 1000 });
                play(s, sec);
              }}
            />
          </label>
        )}
      </li>
    );
  }

  const empty =
    active === "saved"
      ? "Sounds you save show here"
      : active === "recent"
        ? "Sounds you used show here"
        : active === "search"
          ? "No sounds found"
          : "No sounds yet";

  return (
    <div className="kt-sp">
      <div className="kt-sp-top">
        <label className="kt-sp-search">
          <Search size={16} />
          <input
            value={text}
            maxLength={80}
            placeholder={t("Search sounds")}
            aria-label={t("Search sounds")}
            onChange={(e) => setText(e.target.value)}
          />
          {text && (
            <button type="button" aria-label={t("Clear")} onClick={() => setText("")}>
              <X size={15} />
            </button>
          )}
        </label>
        {onDone && (
          <button type="button" className="kt-sp-done" onClick={onDone}>
            {t("Done")}
          </button>
        )}
      </div>
      {!q && (
        <div className="kt-sp-tabs" role="tablist">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={tab === key ? "is-on" : ""}
              onClick={() => setTab(key)}
            >
              {t(label)}
            </button>
          ))}
        </div>
      )}
      <input
        ref={file}
        type="file"
        accept="audio/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void addFromPhone(f);
        }}
      />
      {error && (
        <p role="alert" className="kt-error">
          {error}
        </p>
      )}
      <ul className="kt-sp-list">
        {!q && (
          <li className="kt-sp-row is-add">
            <button
              type="button"
              className="kt-sp-main"
              disabled={upload !== null}
              onClick={() => file.current?.click()}
            >
              <span className="kt-sp-cover">
                {upload !== null ? (
                  <LoaderCircle className="spinner" size={22} />
                ) : (
                  <Upload size={22} />
                )}
              </span>
              <span className="kt-sp-text">
                <strong>{t("Add a song from your phone")}</strong>
                <small>
                  {upload === null
                    ? t("Only songs you have the right to use")
                    : upload >= 0.95
                      ? t("Preparing…")
                      : `${Math.round(upload * 100)}%`}
                </small>
              </span>
            </button>
          </li>
        )}
        {chosen && row(chosen)}
        {items.map(row)}
      </ul>
      {query.isPending && (
        <p className="kt-sp-wait">
          <LoaderCircle className="spinner" size={22} />
        </p>
      )}
      {!query.isPending && items.length === 0 && !chosen && (
        <p className="kt-sp-empty">{t(empty)}</p>
      )}
      <div ref={more} aria-hidden="true" />
    </div>
  );
}
