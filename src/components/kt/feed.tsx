import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import {
  Search,
  ChevronUp,
  ChevronDown,
  Radio,
  Eye,
  Plus,
  Compass,
  Swords,
  Mic,
  Play,
  Check,
} from "lucide-react";
import { directoryQuery, liveRankQuery, roomQuery } from "@/lib/community-queries";
import { feedSlides, orderLives } from "@/lib/live-rank";
import { wasWatched } from "@/lib/recent-lives";
import { roomExtrasQuery } from "@/lib/live-room";
import { videoFeedQuery, compactNumber, type FeedArgs } from "@/lib/video-queries";
import type { VideoItem } from "@/lib/videos-schemas";
import { useI18n } from "@/lib/i18n";
import { UserShell } from "../user-shell";
import { VideoSlide } from "./video-slide";
import { CommentsSheet } from "./comments-sheet";
import { ShareSheet } from "./share-sheet";
import { Avatar } from "./avatar";
import { LiveStage } from "./live-stage";
import { LevelBadge } from "../level-badge";

type Room = ReturnType<typeof useRooms>[number];
type Slide =
  | { kind: "video"; key: string; video: VideoItem }
  | { kind: "live"; key: string; room: Room }
  | { kind: "end"; key: string };

function useRooms() {
  const { data } = useSuspenseQuery(directoryQuery());
  return data.rooms;
}
function useSelfId() {
  const { data } = useSuspenseQuery(directoryQuery());
  return data.self.id;
}

export function FeedPage({ feed }: { feed: "for_you" | "following" | "friends" }) {
  const { t } = useI18n();
  return (
    <UserShell immersive>
      <div className="kt-feed-top">
        <Link to="/live" className="kt-feed-live" aria-label="LIVE">
          <Radio size={18} />
          <span>LIVE</span>
        </Link>
        <div className="kt-feed-tabs" role="tablist">
          <Link
            to="/home"
            search={{ feed: "friends" }}
            role="tab"
            aria-selected={feed === "friends"}
            className={feed === "friends" ? "is-active" : ""}
          >
            {t("Friends")}
          </Link>
          <Link
            to="/home"
            search={{ feed: "following" }}
            role="tab"
            aria-selected={feed === "following"}
            className={feed === "following" ? "is-active" : ""}
          >
            {t("Following")}
          </Link>
          <Link
            to="/home"
            search={{ feed: "for_you" }}
            role="tab"
            aria-selected={feed === "for_you"}
            className={feed === "for_you" ? "is-active" : ""}
          >
            {t("For you")}
          </Link>
        </div>
        <Link to="/discover" className="kt-feed-search" aria-label={t("Search")}>
          <Search size={22} />
        </Link>
      </div>
      <FeedView
        key={feed}
        args={{ mode: feed }}
        liveMode={feed === "for_you" ? "interleave" : "lead"}
      />
    </UserShell>
  );
}

export function FeedView({
  args,
  liveMode,
  header,
  start,
}: {
  args: FeedArgs;
  /** "interleave": most active LIVEs between videos (For you); "lead": LIVEs first. */
  liveMode?: "interleave" | "lead";
  header?: ReactNode;
  /**
   * A list (a profile's grid, a hashtag, a sound…) opened at this video: the page starts on it
   * and swipes through the rest of the list, TikTok style.
   */
  start?: string;
}) {
  const { t } = useI18n();
  const rooms = useRooms();
  const selfId = useSelfId();
  const query = useInfiniteQuery(videoFeedQuery(args));
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [comments, setComments] = useState<VideoItem | null>(null);
  const [share, setShare] = useState<VideoItem | null>(null);
  const ready = query.data?.pages[0]?.ready ?? true;
  const rank = useQuery({ ...liveRankQuery(), enabled: !!liveMode });
  const livesRef = useRef<(typeof rooms)[number][] | null>(null);
  const activeRef = useRef(0);
  activeRef.current = active;
  const listVideos = useMemo(() => {
    const list = query.data?.pages.flatMap((p) => p.videos) ?? [];
    const seen = new Set<string>();
    return list.filter((v) => (seen.has(v.id) ? false : (seen.add(v.id), true)));
  }, [query.data]);
  const found = Boolean(start) && listVideos.some((v) => v.id === start);
  const pageCount = query.data?.pages.length ?? 0;
  // The opened video may sit on a later page of its list: look up to 10 pages ahead.
  const looking =
    Boolean(start) && !found && !query.isPending && query.hasNextPage && pageCount < 10;
  const { fetchNextPage, isFetchingNextPage } = query;
  useEffect(() => {
    if (looking && !isFetchingNextPage) void fetchNextPage();
  }, [looking, isFetchingNextPage, fetchNextPage]);
  // Not in the list (left it, or further away): it plays first, on its own, then the list.
  const lost = Boolean(start) && !found && !query.isPending && !looking;
  const single = useInfiniteQuery({
    ...videoFeedQuery({ mode: "single", video: start ?? "" }),
    enabled: lost,
  });
  const slides = useMemo<Slide[]>(() => {
    const videos = listVideos;
    if (start) {
      let list = videos;
      if (!found) {
        const alone = single.data?.pages[0]?.videos[0];
        // Still looking for the opened video: wait (a spinner) rather than start elsewhere.
        if (!lost || (!alone && single.isPending)) return [];
        list = alone ? [alone, ...videos] : videos;
      }
      const out: Slide[] = list.map((v) => ({ kind: "video", key: v.id, video: v }));
      if (!out.length) out.push({ kind: "end", key: "end" });
      return out;
    }
    // The LIVE order only changes while the viewer is at the top, so slides never jump under them.
    const fresh = liveMode ? orderLives(rooms, rank.data, args.mode) : [];
    const lives = activeRef.current === 0 || !livesRef.current ? fresh : livesRef.current;
    livesRef.current = lives;
    const out: Slide[] = feedSlides(videos, lives, liveMode === "lead" ? "lead" : "interleave").map(
      (s) =>
        s.kind === "video"
          ? { kind: "video", key: s.video.id, video: s.video }
          : { kind: "live", key: `live-${s.room.id}`, room: s.room },
    );
    if (!query.hasNextPage && !query.isPending) out.push({ kind: "end", key: "end" });
    return out;
  }, [
    listVideos,
    query.hasNextPage,
    query.isPending,
    rooms,
    rank.data,
    liveMode,
    args.mode,
    start,
    found,
    lost,
    single.data,
    single.isPending,
  ]);

  // A list opened at one of its videos: that slide is the active one before any slide mounts
  // (so no other video starts playing), then the page jumps to it without scrolling past others.
  const [placed, setPlaced] = useState(!start);
  const opened = start ? slides.findIndex((s) => s.kind === "video" && s.video.id === start) : 0;
  useLayoutEffect(() => {
    if (placed || !slides.length) return;
    setActive(Math.max(0, opened));
    setPlaced(true);
  }, [placed, slides.length, opened]);
  const jumped = useRef(false);
  useLayoutEffect(() => {
    const root = scroller.current;
    if (!start || !placed || jumped.current || !root || !slides.length) return;
    jumped.current = true;
    root.scrollTop = root.clientHeight * activeRef.current;
  }, [start, placed, slides.length]);

  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting && entry.intersectionRatio > 0.6)
            setActive(Number((entry.target as HTMLElement).dataset["index"]));
      },
      { root, threshold: [0.6] },
    );
    root.querySelectorAll<HTMLElement>("[data-index]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [slides.length, placed]);

  useEffect(() => {
    if (active >= slides.length - 3 && query.hasNextPage && !query.isFetchingNextPage)
      void query.fetchNextPage();
  }, [active, slides.length, query]);

  const go = useCallback(
    (delta: number) => {
      const root = scroller.current;
      if (!root) return;
      root.scrollTo({ top: root.clientHeight * Math.max(0, active + delta), behavior: "smooth" });
    },
    [active],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (comments || share) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        go(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, comments, share]);

  return (
    <>
      {header}
      <div className="kt-feed" ref={scroller}>
        {(query.isPending || !placed || (start && !slides.length)) && (
          <div className="kt-slide">
            <div className="kt-stage kt-skeleton">
              <span className="kt-buffer" />
            </div>
          </div>
        )}
        {(placed ? slides : []).map((s, i) => (
          <div key={s.key} data-index={i} className="kt-snap">
            {s.kind === "video" ? (
              <VideoSlide
                video={s.video}
                active={i === active}
                near={Math.abs(i - active) <= 1}
                onComments={setComments}
                onShare={setShare}
              />
            ) : s.kind === "live" ? (
              <LiveSlide room={s.room} active={i === active} selfId={selfId} onSkip={() => go(1)} />
            ) : (
              <EndSlide
                ready={ready}
                empty={slides.length <= 1}
                following={args.mode === "following"}
                friends={args.mode === "friends"}
              />
            )}
          </div>
        ))}
      </div>
      <div className="kt-feed-nav">
        <button
          type="button"
          aria-label={t("Previous")}
          disabled={active === 0}
          onClick={() => go(-1)}
        >
          <ChevronUp />
        </button>
        <button
          type="button"
          aria-label={t("Next")}
          disabled={active >= slides.length - 1}
          onClick={() => go(1)}
        >
          <ChevronDown />
        </button>
      </div>
      <CommentsSheet video={comments} onClose={() => setComments(null)} />
      <ShareSheet video={share} onClose={() => setShare(null)} />
    </>
  );
}

/** Battle phases where the hosts are shown side by side. */
const PK_PHASES = ["connected", "countdown", "active", "victory_lap"];
/** Seconds of preview before the "Watch now / Not now" card, as on TikTok. */
const PROMPT_AFTER_MS = 6000;

/**
 * A LIVE room in the feed, TikTok style: when the slide is on screen the host's real video plays
 * behind (watch-only, no seat); in a PK the hosts sit side by side in a band across the middle.
 * Under it "Tap to watch LIVE" between two lines, then "LIVE now" (and "Recently watched" for a
 * host watched on this device) with the host's name. After a few seconds a card asks
 * "Watch now" (enters the room) or "Not now" (moves on to the next slide).
 */
export function LiveSlide({
  room,
  active = false,
  selfId,
  onSkip,
}: {
  room: Room;
  active?: boolean;
  selfId?: string;
  onSkip?: () => void;
}) {
  const { t, locale } = useI18n();
  const name = room.display_name || room.username || "";
  // Never for one's own LIVE: the same account joining would take the broadcast.
  const canPreview = active && Boolean(selfId) && selfId !== room.host_id;
  // Who is on the mic, so viewers see the guests before they enter.
  const extras = useQuery({ ...roomExtrasQuery(room.id), enabled: active });
  // In a PK the other hosts' rooms come with the room's battle snapshot.
  const snapshot = useQuery({
    ...roomQuery(room.id),
    enabled: canPreview && room.battle_active,
    refetchInterval: 15000,
  });
  const battle =
    snapshot.data && "battle" in snapshot.data && snapshot.data.battle
      ? snapshot.data.battle
      : null;
  const pkSides =
    room.battle_active && battle && PK_PHASES.includes(battle.phase)
      ? [...battle.participants]
          .sort(
            (a, b) =>
              Number(b.room_id === room.id) - Number(a.room_id === room.id) ||
              (a.seat ?? 9) - (b.seat ?? 9),
          )
          .slice(0, 4)
      : [];
  const guests = (extras.data?.seats ?? [])
    .filter((s) => s.status === "active" && s.user_id !== room.host_id)
    .map((s) => ({
      id: s.user_id,
      name: s.name || s.username || "",
      avatar: s.avatar_url,
      muted: s.host_muted,
    }));
  const [watched] = useState(() => wasWatched(room.host_id));
  const [prompt, setPrompt] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    if (!canPreview || dismissed) {
      setPrompt(false);
      return;
    }
    const timer = setTimeout(() => setPrompt(true), PROMPT_AFTER_MS);
    return () => clearTimeout(timer);
  }, [canPreview, dismissed]);
  return (
    <article className="kt-slide">
      <Link
        to="/room/$roomId"
        params={{ roomId: room.id }}
        className={`kt-stage kt-live-stage kt-live-preview ${pkSides.length > 1 ? `is-pk is-n${pkSides.length}` : ""}`}
        aria-label={`${t("Tap to watch LIVE")} · ${name}`}
      >
        {room.avatar_url && (
          <img className="kt-stage-blur" src={room.avatar_url} alt="" aria-hidden />
        )}
        <div className="kt-live-glow" />
        <div className="kt-live-center" aria-hidden={active}>
          <Avatar src={room.avatar_url} name={name} size={104} live />
        </div>
        {canPreview && selfId && pkSides.length > 1 ? (
          <div className="kt-live-pk">
            {pkSides.map((side) => (
              <div key={side.room_id} className="kt-live-pk-side">
                <span className="kt-live-pk-face">
                  <Avatar src={side.avatar_url} name={side.name} size={56} />
                </span>
                {side.user_id !== selfId && (
                  <div className="kt-live-video">
                    <LiveStage
                      roomId={side.room_id}
                      host={{ id: side.user_id, name: side.name, avatar: side.avatar_url }}
                      guests={[]}
                      selfId={selfId}
                      publishing={false}
                      startCamera={false}
                      compact
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          canPreview &&
          selfId && (
            <div className="kt-live-video">
              <LiveStage
                roomId={room.id}
                host={{ id: room.host_id, name, avatar: room.avatar_url }}
                guests={guests}
                selfId={selfId}
                publishing={false}
                startCamera={false}
                compact
              />
            </div>
          )
        )}
        <span className="kt-live-tap">
          <i aria-hidden="true">
            <b />
            <b />
            <b />
          </i>
          {t("Tap to watch LIVE")}
        </span>
        <div className="kt-live-meta">
          <span className="kt-live-pills">
            <span className="kt-live-now">{t("LIVE now")}</span>
            {watched && <span className="kt-live-seen">{t("Recently watched")}</span>}
          </span>
          <strong>
            {name} <LevelBadge level={room.level} userId={room.host_id} />
          </strong>
          <p>{room.title}</p>
          {guests.length > 0 && (
            <span className="kt-live-onmic">
              <Mic size={12} />
              <span className="kt-live-onmic-faces">
                {guests.slice(0, 5).map((g) => (
                  <Avatar key={g.id} src={g.avatar} name={g.name} size={24} />
                ))}
              </span>
              {t("{n} on mic").replace("{n}", String(guests.length))}
            </span>
          )}
          <small>
            <Eye size={13} /> {compactNumber(room.viewer_count, locale)} {t("watching")}
            {room.battle_active && (
              <span className="kt-chip kt-chip-hot">
                <Swords size={12} /> PK
              </span>
            )}
          </small>
        </div>
      </Link>
      {prompt && (
        <div className="kt-live-ask" role="dialog" aria-label={name}>
          <span className="kt-live-ask-face">
            <Avatar src={room.avatar_url} name={name} size={74} />
            <b>LIVE</b>
          </span>
          <strong>{name}</strong>
          <p>{t("Hi, you're welcome to interact with me and other viewers in real time.")}</p>
          <span className="kt-live-ask-actions">
            <Link to="/room/$roomId" params={{ roomId: room.id }} className="kt-live-ask-watch">
              {t("Watch now")}
            </Link>
            <button
              type="button"
              className="kt-live-ask-skip"
              onClick={() => {
                setDismissed(true);
                onSkip?.();
              }}
            >
              {t("Not now")}
            </button>
          </span>
        </div>
      )}
    </article>
  );
}

function EndSlide({
  ready,
  empty,
  following,
  friends = false,
}: {
  ready: boolean;
  empty: boolean;
  following: boolean;
  friends?: boolean;
}) {
  const { t } = useI18n();
  return (
    <article className="kt-slide">
      <div className="kt-stage kt-end-stage">
        <div className="kt-end">
          <span className="kt-end-art" aria-hidden="true">
            <i className="kt-end-card is-back" />
            <i className="kt-end-card is-mid" />
            <i className="kt-end-card is-front">
              <Play />
            </i>
            <b className="kt-end-badge">{ready && !empty ? <Check /> : <Plus />}</b>
          </span>
          {!ready ? (
            <>
              <h2>{t("Short videos are almost ready")}</h2>
              <p>
                {t(
                  "The video database is waiting for the Lovable setup step. LIVE rooms already work.",
                )}
              </p>
            </>
          ) : empty ? (
            <>
              <h2>
                {t(
                  friends
                    ? "No videos from friends yet"
                    : following
                      ? "Follow creators to fill this feed"
                      : "No videos yet",
                )}
              </h2>
              <p>
                {t(
                  friends
                    ? "Friends are people you follow who follow you back. Find them in Discover."
                    : "Be the first to post a video on Kurd Tik.",
                )}
              </p>
            </>
          ) : (
            <>
              <h2>{t("You're all caught up")}</h2>
              <p>{t("Discover more creators or post your own video.")}</p>
            </>
          )}
          <div className="kt-end-actions">
            <Link to="/create" className="kt-btn kt-btn-grad">
              <Plus size={18} /> {t("Upload")}
            </Link>
            <Link to="/discover" className="kt-btn kt-btn-ghost">
              <Compass size={18} /> {t("Discover")}
            </Link>
          </div>
          <Link to="/live" className="kt-end-live">
            <span className="kt-end-dot" /> {t("Watch LIVE now")}
          </Link>
        </div>
      </div>
    </article>
  );
}
