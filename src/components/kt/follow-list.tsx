import { useLiveHosts } from "@/lib/live-hosts";
import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { LoaderCircle, Lock } from "lucide-react";
import { community } from "@/lib/community.functions";
import { directorySchema } from "@/lib/community-schemas";
import { useI18n } from "@/lib/i18n";
import { Avatar } from "./avatar";
import { LevelBadge } from "../level-badge";
import { VerifiedTick } from "./verified";
import { Sheet } from "./sheet";

export type FollowTab = "followed" | "followers";
type Person = ReturnType<typeof directorySchema.parse>["profiles"][number];

/**
 * TikTok-style Following / Followers lists: newest follows first, who follows you back
 * (Friends / Follow back), a LIVE ring that opens the LIVE, and quiet auto-refresh while open.
 */
export function FollowListSheet({
  userId,
  selfId,
  tab,
  onTab,
  onClose,
  counts,
}: {
  userId: string;
  selfId: string;
  tab: FollowTab | null;
  onTab: (tab: FollowTab) => void;
  onClose: () => void;
  counts: { following: number; followers: number };
}) {
  const { t } = useI18n();
  const active = tab ?? "followers";
  const list = useInfiniteQuery({
    queryKey: ["follow-list", userId, active],
    queryFn: async ({ pageParam }) =>
      directorySchema.parse(
        await community({
          data: { op: "directory", q: "", feed: active, page: pageParam, target: userId },
        }),
      ),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.profiles.length === 25 ? pages.length : undefined),
    enabled: tab !== null,
    staleTime: 5000,
    // Live state and new follows show up while the list is open.
    refetchInterval: tab ? 15000 : false,
  });
  const people = dedupe(list.data?.pages.flatMap((p) => p.profiles) ?? []);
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
  return (
    <Sheet
      open={tab !== null}
      onOpenChange={(o) => !o && onClose()}
      title={t(active === "followed" ? "Following" : "Followers")}
      className="kt-follow-sheet"
    >
      <div className="kt-follow-tabs" role="tablist">
        {(
          [
            ["followed", "Following", counts.following],
            ["followers", "Followers", counts.followers],
          ] as const
        ).map(([key, label, n]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active === key}
            className={active === key ? "is-active" : ""}
            onClick={() => onTab(key)}
          >
            {t(label)} <b>{n}</b>
          </button>
        ))}
      </div>
      <div className="kt-user-list kt-follow-list">
        {list.isPending && (
          <p className="kt-muted kt-center">
            <LoaderCircle className="spinner inline" size={18} />
          </p>
        )}
        {people.map((f) => (
          <FollowRow key={f.id} person={f} self={f.id === selfId} onLeave={onClose} />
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
            ) : (
              t(active === "followed" ? "Not following anyone yet" : "No followers yet")
            )}
          </p>
        )}
      </div>
    </Sheet>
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
}: {
  person: Person;
  self: boolean;
  onLeave: () => void;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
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
    if (toLive && live) void navigate({ to: "/room/$roomId", params: { roomId: live } });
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
          <LevelBadge level={person.level} userId={person.id} />
        </strong>
        <small>
          <span dir="ltr">@{person.username}</span>
          {live ? (
            <em className="is-live">· {t("LIVE now")}</em>
          ) : (
            person.follows_you && !following && !self && <em>· {t("Follows you")}</em>
          )}
        </small>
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
    </div>
  );
}
