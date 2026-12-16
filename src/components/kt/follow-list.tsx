import { useLiveHosts } from "@/lib/live-hosts";
import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Bell,
  ChevronLeft,
  LoaderCircle,
  Lock,
  MoreHorizontal,
  Search,
  UserMinus,
  UserPlus,
  UserRound,
  UserX,
  X,
} from "lucide-react";
import { community } from "@/lib/community.functions";
import { directorySchema } from "@/lib/community-schemas";
import { useI18n } from "@/lib/i18n";
import { Avatar } from "./avatar";
import { LevelBadge } from "../level-badge";
import { VerifiedTick } from "./verified";
import { FollowAlertsBody, followAlertsQuery } from "./follow-alerts";
import { useRoomLayer } from "@/lib/room-layer";

export type FollowTab = "followed" | "followers" | "friends";
type Person = ReturnType<typeof directorySchema.parse>["profiles"][number];

/**
 * TikTok's Following / Followers / Friends page: a full page with a back arrow and the profile's
 * username on top, three tabs, a search box, newest follows first, who follows you back
 * (Friends / Follow back), a LIVE ring that opens the LIVE, and quiet auto-refresh.
 */
export function FollowListPage({
  userId,
  selfId,
  tab,
  onTab,
  onBack,
  counts,
  title,
  headEnd,
}: {
  userId: string;
  selfId: string;
  tab: FollowTab;
  onTab: (tab: FollowTab) => void;
  onBack: () => void;
  counts: { following: number; followers: number };
  /** The page's heading: the profile's username, TikTok style. */
  title?: string;
  /** In place of the find-people button (inside a LIVE: the way back to it). */
  headEnd?: React.ReactNode;
}) {
  const { t } = useI18n();
  const active = tab;
  const navigate = useNavigate();
  // Leaving the page by a link needs no clean-up (the sheet once had to close first).
  const leave = () => {};
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [menu, setMenu] = useState<Person | null>(null);
  const [gone, setGone] = useState<Set<string>>(() => new Set());
  const own = userId === selfId;
  // The search asks the server after a short pause in typing.
  useEffect(() => {
    const h = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(h);
  }, [search]);
  const friends = useQuery({
    queryKey: ["friends-count", userId],
    queryFn: async () => {
      const r = await community({ data: { op: "friends_count", target: userId } });
      return "friends" in r ? r.friends : null;
    },
    staleTime: 15000,
  });
  const list = useInfiniteQuery({
    queryKey: ["follow-list", userId, active, q],
    queryFn: async ({ pageParam }) =>
      directorySchema.parse(
        await community({
          data: { op: "directory", q, feed: active, page: pageParam, target: userId },
        }),
      ),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.profiles.length === 25 ? pages.length : undefined),
    staleTime: 5000,
    // Live state and new follows show up while the list is open.
    refetchInterval: 15000,
  });
  const people = dedupe(list.data?.pages.flatMap((p) => p.profiles) ?? []).filter(
    (p) => !gone.has(p.id),
  );
  const hidden = list.data?.pages[0]?.listHidden ?? false;
  const more = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  // Loads the next 25 as the end of the list scrolls into view.
  useEffect(() => {
    const el = more.current;
    if (!el || !hasNextPage) return;
    const io = new IntersectionObserver((e) => {
      if (e[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, people.length]);
  const tabs = [
    ["followed", "Following", counts.following],
    ["followers", "Followers", counts.followers],
    ["friends", "Friends", friends.data],
  ] as const;
  return (
    <div className="kt-follow-page">
      <header className="kt-follow-head">
        <button type="button" aria-label={t("Back")} onClick={onBack}>
          <ArrowLeft size={24} className="rtl:rotate-180" />
        </button>
        <h1 dir="auto">{title || t("Followers")}</h1>
        {headEnd ?? (
          <button
            type="button"
            aria-label={t("Find people")}
            onClick={() => void navigate({ to: "/discover" })}
          >
            <UserPlus size={23} />
          </button>
        )}
      </header>
      <div className="kt-follow-top">
        <div className="kt-follow-tabs is-three" role="tablist">
          {tabs.map(([key, label, n]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active === key}
              className={active === key ? "is-active" : ""}
              onClick={() => onTab(key)}
            >
              {t(label)} {typeof n === "number" && <b>{n.toLocaleString("en")}</b>}
            </button>
          ))}
        </div>
        <label className="kt-follow-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Search")}
            aria-label={t("Search")}
            maxLength={80}
            enterKeyHint="search"
          />
          {search && (
            <button type="button" aria-label={t("Clear")} onClick={() => setSearch("")}>
              <X size={15} />
            </button>
          )}
        </label>
      </div>
      <div className="kt-user-list kt-follow-list">
        {list.isPending && (
          <p className="kt-muted kt-center">
            <LoaderCircle className="spinner inline" size={18} />
          </p>
        )}
        {people.map((f) => (
          <FollowRow
            key={f.id}
            person={f}
            self={f.id === selfId}
            onLeave={leave}
            onMore={() => setMenu(f)}
          />
        ))}
        {list.hasNextPage && (
          <div ref={more} className="kt-follow-more">
            <LoaderCircle className="spinner" size={18} />
          </div>
        )}
        {!list.isPending && people.length === 0 && (
          <p className="kt-muted kt-center kt-follow-empty">
            {hidden ? (
              <>
                <Lock size={16} className="inline -mt-0.5" /> {t("This list is private")}
              </>
            ) : q ? (
              t("No results")
            ) : (
              t(
                active === "followed"
                  ? "Not following anyone yet"
                  : active === "friends"
                    ? "No friends yet"
                    : "No followers yet",
              )
            )}
          </p>
        )}
      </div>
      {menu && (
        <FollowMenu
          person={menu}
          canRemove={own && menu.follows_you}
          onClose={() => setMenu(null)}
          onLeave={leave}
          onRemoved={() => setGone((g) => new Set(g).add(menu.id))}
        />
      )}
    </div>
  );
}

/** "…" on a row: notification settings, remove a follower (own list), unfollow, profile. */
function FollowMenu({
  person,
  canRemove,
  onClose,
  onLeave,
  onRemoved,
}: {
  person: Person;
  canRemove: boolean;
  onClose: () => void;
  onLeave: () => void;
  onRemoved: () => void;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const layer = useRoomLayer();
  const cache = useQueryClient();
  const [view, setView] = useState<"menu" | "alerts" | "remove">("menu");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = person.display_name || person.username || "";
  const alerts = useQuery({ ...followAlertsQuery(person.id), enabled: person.following });
  async function run(op: "remove" | "unfollow") {
    setBusy(true);
    setError("");
    try {
      await community({
        data:
          op === "remove"
            ? { op: "remove_follower", target: person.id }
            : { op: "social", action: "unfollow", target: person.id },
      });
      if (op === "remove") onRemoved();
      void cache.invalidateQueries({ queryKey: ["follow-list"] });
      void cache.invalidateQueries({ queryKey: ["friends-count"] });
      void cache.invalidateQueries({ queryKey: ["video-creator-stats"] });
      void cache.invalidateQueries({ queryKey: ["community-profile"] });
      onClose();
    } catch {
      setError(t("Something went wrong. Please try again."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="kt-follow-menu-wrap" data-vaul-no-drag="">
      <button
        type="button"
        className="kt-follow-menu-scrim"
        aria-label={t("Close")}
        onClick={onClose}
      />
      <div className="kt-follow-menu" role="dialog" aria-label={name}>
        <header>
          {view !== "menu" ? (
            <button type="button" aria-label={t("Back")} onClick={() => setView("menu")}>
              <ChevronLeft size={20} />
            </button>
          ) : (
            <Avatar src={person.avatar_url} name={name} size={36} />
          )}
          <strong dir="auto">{view === "alerts" ? t("Notification settings") : name}</strong>
          <button type="button" aria-label={t("Close")} onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        {view === "alerts" ? (
          <FollowAlertsBody userId={person.id} name={name} alerts={alerts.data ?? null} />
        ) : view === "remove" ? (
          <div className="kt-follow-confirm">
            <Avatar src={person.avatar_url} name={name} size={64} />
            <p>{t("Remove this follower?")}</p>
            <small>
              {t("{name} won't be told that you removed them from your followers.").replace(
                "{name}",
                name,
              )}
            </small>
            <button
              type="button"
              className="is-danger"
              disabled={busy}
              onClick={() => void run("remove")}
            >
              {busy ? <LoaderCircle className="spinner" size={16} /> : t("Remove")}
            </button>
          </div>
        ) : (
          <div className="kt-follow-actions">
            {person.following && (
              <button type="button" onClick={() => setView("alerts")}>
                <Bell size={19} />
                {t("Notification settings")}
              </button>
            )}
            {canRemove && (
              <button type="button" onClick={() => setView("remove")}>
                <UserX size={19} />
                {t("Remove this follower")}
              </button>
            )}
            {person.following && (
              <button type="button" disabled={busy} onClick={() => void run("unfollow")}>
                <UserMinus size={19} />
                {t("Unfollow")}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onLeave();
                if (layer) layer.open({ kind: "profile", id: person.id });
                else void navigate({ to: "/profile/$userId", params: { userId: person.id } });
              }}
            >
              <UserRound size={19} />
              {t("View profile")}
            </button>
          </div>
        )}
        {error && <p className="kt-follow-error">{error}</p>}
      </div>
    </div>
  );
}

function dedupe(list: Person[]) {
  const seen = new Set<string>();
  return list.filter((p) => !seen.has(p.id) && Boolean(seen.add(p.id)));
}

function FollowRow({
  person,
  self,
  onLeave,
  onMore,
}: {
  person: Person;
  self: boolean;
  onLeave: () => void;
  onMore: () => void;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const layer = useRoomLayer();
  const cache = useQueryClient();
  const [following, setFollowing] = useState(person.following);
  const [busy, setBusy] = useState(false);
  const liveHosts = useLiveHosts();
  // A refetch (every 15s) brings the server's answer back in.
  useEffect(() => setFollowing(person.following), [person.following]);
  const live = person.live_room_id ?? liveHosts.get(person.id);
  const name = person.display_name || person.username || "";
  function open(toLive: boolean) {
    onLeave();
    if (toLive && live) {
      if (layer?.roomId === live) layer.close();
      else void navigate({ to: "/room/$roomId", params: { roomId: live } });
    } else if (layer) layer.open({ kind: "profile", id: person.id });
    else void navigate({ to: "/profile/$userId", params: { userId: person.id } });
  }
  async function toggle() {
    const next = !following;
    setFollowing(next);
    setBusy(true);
    try {
      await community({
        data: { op: "social", action: next ? "follow" : "unfollow", target: person.id },
      });
      void cache.invalidateQueries({ queryKey: ["follow-list"] });
      void cache.invalidateQueries({ queryKey: ["friends-count"] });
      void cache.invalidateQueries({ queryKey: ["video-creator-stats"] });
      void cache.invalidateQueries({ queryKey: ["community-profile"] });
    } catch {
      setFollowing(!next);
    } finally {
      setBusy(false);
    }
  }
  const label = following
    ? person.follows_you
      ? "Friends"
      : "Following"
    : person.follows_you
      ? "Follow back"
      : "Follow";
  return (
    <div className="kt-user-row kt-follow-row">
      <button
        type="button"
        className={`kt-follow-avatar${live ? " is-live" : ""}`}
        aria-label={live ? `${name} · LIVE` : name}
        onClick={() => open(true)}
      >
        <Avatar src={person.avatar_url} name={name} size={52} live={Boolean(live)} />
        {live && <span className="kt-follow-live">LIVE</span>}
      </button>
      <button type="button" className="kt-follow-who" onClick={() => open(false)}>
        <strong>
          <span className="kt-follow-name">{name}</span>
          <VerifiedTick id={person.id} size={14} />
        </strong>
        {person.new_posts > 0 && !live ? (
          <small>
            <LevelBadge level={person.level} userId={person.id} />
            <em className="kt-follow-new">
              {person.new_posts > 9
                ? t("10+ new posts")
                : t(person.new_posts === 1 ? "1 new post" : "{n} new posts").replace(
                    "{n}",
                    String(person.new_posts),
                  )}
            </em>
          </small>
        ) : (
          <small>
            <LevelBadge level={person.level} userId={person.id} />
            <span dir="ltr">{person.username}</span>
            {live ? (
              <em className="is-live">· {t("LIVE now")}</em>
            ) : (
              person.follows_you && !following && !self && <em>· {t("Follows you")}</em>
            )}
          </small>
        )}
      </button>
      {!self && (
        <button
          type="button"
          className={`kt-follow-btn${following ? " is-on" : ""}`}
          disabled={busy}
          onClick={() => void toggle()}
        >
          {t(label)}
        </button>
      )}
      {!self && (
        <button type="button" className="kt-follow-dots" aria-label={t("More")} onClick={onMore}>
          <MoreHorizontal size={20} />
        </button>
      )}
    </div>
  );
}
