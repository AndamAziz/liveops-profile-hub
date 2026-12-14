import { useLiveHosts } from "@/lib/live-hosts";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Search,
  Hash,
  Radio,
  Eye,
  TrendingUp,
  X,
  UserPlus,
  Check,
  Clock,
  ArrowUpLeft,
  LoaderCircle,
} from "lucide-react";
import { directoryQuery, searchSuggestQuery } from "@/lib/community-queries";
import {
  clearSearches,
  forgetSearch,
  highlightParts,
  recentSearches,
  rememberSearch,
  type SearchPerson,
} from "@/lib/smart-search";
import { community } from "@/lib/community.functions";
import { trendingQuery, videoFeedQuery, compactNumber } from "@/lib/video-queries";
import { useI18n } from "@/lib/i18n";
import { UserShell } from "../user-shell";
import { Avatar } from "./avatar";
import { VideoGrid } from "./video-grid";
import { LevelBadge } from "../level-badge";
import { DisplayName } from "./display-name";
import { VerifiedTick } from "./verified";

type Tab = "top" | "users" | "videos" | "live";

export function DiscoverPage({ q, tag }: { q: string; tag: string }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const committed = tag ? `#${tag}` : q;
  const [text, setText] = useState(committed);
  const [typed, setTyped] = useState(text);
  const [focused, setFocused] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>("top");
  const input = useRef<HTMLInputElement>(null);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    setText(committed);
    setTyped(committed);
  }, [committed]);
  useEffect(() => setRecent(recentSearches()), [focused]);
  // Suggestions follow the typing, a moment after the last key.
  useEffect(() => {
    const id = setTimeout(() => setTyped(text), 160);
    return () => clearTimeout(id);
  }, [text]);

  function go(value: string) {
    const v = value.trim();
    rememberSearch(v);
    setText(v);
    setTyped(v);
    setFocused(false);
    input.current?.blur();
    if (v.startsWith("#") && v.length > 1)
      void navigate({ to: "/discover", search: { tag: v.slice(1).toLowerCase() } });
    else void navigate({ to: "/discover", search: v ? { q: v } : {} });
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    go(text);
  }
  const editing = text.trim() !== "" && text.trim() !== committed;
  const showRecent = focused && text.trim() === "" && recent.length > 0;
  return (
    <UserShell>
      <div className="kt-page kt-discover">
        <form className="kt-search" onSubmit={submit} role="search">
          <Search size={17} />
          <input
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={() => {
              if (blurTimer.current) clearTimeout(blurTimer.current);
              setFocused(true);
            }}
            onBlur={() => {
              blurTimer.current = setTimeout(() => setFocused(false), 180);
            }}
            maxLength={80}
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={t("Search creators, #hashtags, videos")}
            aria-label={t("Search")}
          />
          {text && (
            <button
              type="button"
              aria-label={t("Cancel")}
              onClick={() => {
                setText("");
                setTyped("");
                input.current?.focus();
                if (committed) void navigate({ to: "/discover", search: {} });
              }}
            >
              <X size={17} />
            </button>
          )}
          <button type="submit" className="kt-search-go">
            {t("Search")}
          </button>
        </form>
        {editing ? (
          <Suggestions text={typed} onSearch={go} />
        ) : showRecent ? (
          <RecentSearches
            items={recent}
            onPick={go}
            onChange={() => setRecent(recentSearches())}
          />
        ) : tag ? (
          <HashtagView tag={tag} />
        ) : q ? (
          <>
            <div className="kt-tabs">
              {(["top", "users", "videos", "live"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={tab === k ? "is-active" : ""}
                  onClick={() => setTab(k)}
                >
                  {k === "live"
                    ? "LIVE"
                    : t(k === "top" ? "Top" : k === "users" ? "Users" : "Videos")}
                </button>
              ))}
            </div>
            <SearchResults q={q} tab={tab} />
          </>
        ) : (
          <Explore />
        )}
      </div>
    </UserShell>
  );
}

/** Highlights the typed part of a name. */
function Marked({ text, q }: { text: string; q: string }) {
  const [a, b, c] = highlightParts(text, q);
  return (
    <>
      {a}
      {b && <mark className="kt-sg-mark">{b}</mark>}
      {c}
    </>
  );
}

function relation(p: { following: boolean; follows_you?: boolean }) {
  if (p.following && p.follows_you) return "Friends";
  if (p.following) return "Following";
  if (p.follows_you) return "Follows you";
  return "";
}

/** Live suggestions while typing: search row, hashtags, then people best match first. */
function Suggestions({ text, onSearch }: { text: string; onSearch: (v: string) => void }) {
  const { t, locale } = useI18n();
  const liveHosts = useLiveHosts();
  const isTag = text.trim().startsWith("#");
  const { data, isFetching, isPending } = useQuery({
    ...searchSuggestQuery(text, 8),
    placeholderData: keepPreviousData,
  });
  const people = isTag ? [] : (data?.people ?? []);
  const tags = data?.tags ?? [];
  const plain = text.trim().replace(/^[@#]+/, "");
  return (
    <div className="kt-sg" role="listbox" aria-label={t("Suggestions")}>
      <button type="button" className="kt-sg-row is-go" onClick={() => onSearch(text)}>
        <span className="kt-sg-icon">
          {isFetching ? <LoaderCircle className="spinner" size={18} /> : <Search size={18} />}
        </span>
        <span className="kt-sg-text">
          <strong>
            {t("Search")} “{text.trim()}”
          </strong>
        </span>
        <ArrowUpLeft size={18} className="kt-sg-fill" />
      </button>
      {tags.map((h) => (
        <button
          key={h.tag}
          type="button"
          className="kt-sg-row"
          onClick={() => onSearch(`#${h.tag}`)}
        >
          <span className="kt-sg-icon is-tag">
            <Hash size={18} />
          </span>
          <span className="kt-sg-text">
            <strong>
              #<Marked text={h.tag} q={plain} />
            </strong>
            <small>
              {compactNumber(h.videos, locale)} {t("Videos")} · {compactNumber(h.views, locale)}{" "}
              {t("views")}
            </small>
          </span>
        </button>
      ))}
      {people.map((p) => (
        <SuggestPerson key={p.id} person={p} q={plain} live={liveHosts.has(p.id)} />
      ))}
      {!isPending && !people.length && !tags.length && (
        <p className="kt-sg-empty">{t("No people or hashtags match. Tap Search to look in videos.")}</p>
      )}
    </div>
  );
}

function SuggestPerson({ person: p, q, live }: { person: SearchPerson; q: string; live: boolean }) {
  const { t, locale } = useI18n();
  const rel = relation(p);
  const name = p.display_name || p.username || "";
  return (
    <Link
      to="/profile/$userId"
      params={{ userId: p.id }}
      className="kt-sg-row"
      onClick={() => rememberSearch(name)}
    >
      <Avatar src={p.avatar_url} name={name} size={44} live={live || !!p.live_room_id} />
      <span className="kt-sg-text">
        <strong>
          <span className="kt-sg-name">
            <Marked text={name} q={q} />
          </span>
          <VerifiedTick id={p.id} />
          <LevelBadge level={p.level} userId={p.id} />
        </strong>
        <small dir="auto">
          {p.username && (
            <span dir="ltr">
              @<Marked text={p.username} q={q} />
            </span>
          )}
          {" · "}
          {compactNumber(p.followers_count, locale)} {t("Followers")}
        </small>
      </span>
      {rel && <span className={`kt-sg-rel${rel === "Friends" ? " is-friends" : ""}`}>{t(rel)}</span>}
    </Link>
  );
}

function RecentSearches({
  items,
  onPick,
  onChange,
}: {
  items: string[];
  onPick: (v: string) => void;
  onChange: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="kt-sg">
      <div className="kt-sg-head">
        <strong>{t("Recent searches")}</strong>
        <button
          type="button"
          onClick={() => {
            clearSearches();
            onChange();
          }}
        >
          {t("Clear all")}
        </button>
      </div>
      {items.map((v) => (
        <div key={v} className="kt-sg-row is-recent">
          <button type="button" className="kt-sg-pick" onClick={() => onPick(v)}>
            <span className="kt-sg-icon">
              <Clock size={17} />
            </span>
            <span className="kt-sg-text">
              <strong dir="auto">{v}</strong>
            </span>
          </button>
          <button
            type="button"
            className="kt-sg-x"
            aria-label={t("Remove")}
            onClick={() => {
              forgetSearch(v);
              onChange();
            }}
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

function Explore() {
  const { t, locale } = useI18n();
  const trending = useQuery(trendingQuery());
  const people = useQuery(directoryQuery("", "popular"));
  const rooms = people.data?.rooms ?? [];
  return (
    <>
      {rooms.length > 0 && (
        <section className="kt-section">
          <h2 className="kt-h2">
            <Radio size={16} className="kt-live-dot" /> {t("LIVE now")}
          </h2>
          <div className="kt-hscroll">
            {rooms.map((r) => (
              <Link
                key={r.id}
                to="/room/$roomId"
                params={{ roomId: r.id }}
                className="kt-live-card"
              >
                <span className="kt-live-card-bg">
                  {r.avatar_url && <img src={r.avatar_url} alt="" />}
                </span>
                <span className="kt-live-badge">LIVE</span>
                <span className="kt-live-card-views">
                  <Eye size={13} /> {compactNumber(r.viewer_count, locale)}
                </span>
                <span className="kt-live-card-foot">
                  <Avatar src={r.avatar_url} name={r.display_name} size={30} live />
                  <span>
                    <strong>{r.display_name}</strong>
                    <small>{r.title}</small>
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className="kt-section">
        <h2 className="kt-h2">
          <TrendingUp size={16} /> {t("Trending hashtags")}
        </h2>
        {trending.data?.hashtags.length ? (
          <div className="kt-tag-cloud">
            {trending.data.hashtags.map((h, i) => (
              <Link key={h.tag} to="/discover" search={{ tag: h.tag }} className="kt-tag-pill">
                <span className="kt-tag-rank">{i + 1}</span>
                <Hash size={13} />
                <strong>{h.tag}</strong>
                <small>
                  {compactNumber(h.views, locale)} {t("views")}
                </small>
              </Link>
            ))}
          </div>
        ) : (
          <div className="kt-tag-cloud">
            {[
              "kurdistan",
              "hawler",
              "slemani",
              "kurdishmusic",
              "newroz",
              "dabke",
              "comedy",
              "food",
            ].map((tag) => (
              <Link key={tag} to="/discover" search={{ tag }} className="kt-tag-pill">
                <Hash size={13} />
                <strong>{tag}</strong>
              </Link>
            ))}
          </div>
        )}
      </section>
      <section className="kt-section">
        <h2 className="kt-h2">{t("New users")}</h2>
        <CreatorRow
          people={people.data?.profiles.filter((p) => p.id !== people.data?.self.id) ?? []}
        />
      </section>
      <section className="kt-section">
        <h2 className="kt-h2">{t("Trending videos")}</h2>
        {trending.isPending ? (
          <p className="kt-muted">{t("Loading…")}</p>
        ) : (
          <VideoGrid
            items={trending.data?.videos ?? []}
            showAuthor
            empty={
              trending.data?.ready === false ? t("Short videos are not set up yet") : undefined
            }
          />
        )}
      </section>
    </>
  );
}

type Person = {
  id: string;
  display_name: string;
  username: string | null;
  avatar_url: string | null;
  level: number | null;
  following: boolean;
  follows_you?: boolean;
  followers_count: number;
};

export function CreatorRow({ people }: { people: Person[] }) {
  const { t } = useI18n();
  if (!people.length) return <p className="kt-muted">{t("No results")}</p>;
  return (
    <div className="kt-hscroll">
      {people.map((p) => (
        <CreatorCard key={p.id} person={p} />
      ))}
    </div>
  );
}

function CreatorCard({ person }: { person: Person }) {
  const { t, locale } = useI18n();
  const cache = useQueryClient();
  const [following, setFollowing] = useState(person.following);
  const live = useLiveHosts().has(person.id);
  return (
    <div className="kt-creator-card">
      <Link to="/profile/$userId" params={{ userId: person.id }} className="kt-creator-link">
        <Avatar src={person.avatar_url} name={person.display_name} size={44} live={live} />
        <strong>
          <DisplayName name={person.display_name || person.username || ""} />
          <VerifiedTick id={person.id} />
        </strong>
        <LevelBadge level={person.level} userId={person.id} />
        <small dir="ltr">@{person.username}</small>
        <small>
          {compactNumber(person.followers_count, locale)} {t("Followers")}
        </small>
      </Link>
      <button
        type="button"
        className={`kt-btn ${following ? "kt-btn-ghost" : "kt-btn-grad"} kt-btn-sm`}
        onClick={async () => {
          const next = !following;
          setFollowing(next);
          try {
            await community({
              data: { op: "social", action: next ? "follow" : "unfollow", target: person.id },
            });
            void cache.invalidateQueries({ queryKey: ["community-directory"] });
          } catch {
            setFollowing(!next);
          }
        }}
      >
        {following ? <Check size={14} /> : <UserPlus size={14} />}
        {t(
          following
            ? person.follows_you
              ? "Friends"
              : "Following"
            : person.follows_you
              ? "Follow back"
              : "Follow",
        )}
      </button>
    </div>
  );
}

function SearchResults({ q, tab }: { q: string; tab: Tab }) {
  const { t, locale } = useI18n();
  const people = useQuery(directoryQuery(q, "recommended"));
  const smart = useQuery(searchSuggestQuery(q, 50));
  const liveHosts = useLiveHosts();
  const vids = useInfiniteQuery(videoFeedQuery({ mode: "search", q }));
  const list = vids.data?.pages.flatMap((p) => p.videos) ?? [];
  // Best matches first (smart search); the plain directory match is the fallback.
  const profiles =
    smart.data?.people ??
    people.data?.profiles.filter((p) => p.id !== people.data?.self.id) ??
    [];
  const rooms = people.data?.rooms ?? [];
  return (
    <>
      {(tab === "top" || tab === "users") && (
        <section className="kt-section">
          {tab === "top" && <h2 className="kt-h2">{t("Users")}</h2>}
          <div className="kt-user-list">
            {profiles.slice(0, tab === "top" ? 4 : 50).map((p) => (
              <Link
                key={p.id}
                to="/profile/$userId"
                params={{ userId: p.id }}
                className="kt-user-row"
              >
                <Avatar
                  src={p.avatar_url}
                  name={p.display_name}
                  size={52}
                  live={liveHosts.has(p.id)}
                />
                <span>
                  <strong>
                    {p.display_name || p.username} <VerifiedTick id={p.id} />{" "}
                    <LevelBadge level={p.level} userId={p.id} />
                  </strong>
                  <small dir="ltr">@{p.username}</small>
                  <small>
                    {compactNumber(p.followers_count, locale)} {t("Followers")}
                  </small>
                </span>
              </Link>
            ))}
            {profiles.length === 0 && <p className="kt-muted">{t("No results")}</p>}
          </div>
        </section>
      )}
      {(tab === "top" || tab === "live") && rooms.length > 0 && (
        <section className="kt-section">
          <h2 className="kt-h2">LIVE</h2>
          <div className="kt-user-list">
            {rooms.map((r) => (
              <Link key={r.id} to="/room/$roomId" params={{ roomId: r.id }} className="kt-user-row">
                <Avatar src={r.avatar_url} name={r.display_name} size={52} live />
                <span>
                  <strong>{r.title}</strong>
                  <small>
                    {r.display_name} · {compactNumber(r.viewer_count, locale)} {t("watching")}
                  </small>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {(tab === "top" || tab === "videos") && (
        <section className="kt-section">
          {tab === "top" && <h2 className="kt-h2">{t("Videos")}</h2>}
          <VideoGrid items={list} showAuthor />
          {vids.hasNextPage && (
            <button type="button" className="kt-link-btn" onClick={() => vids.fetchNextPage()}>
              {t("Show more")}
            </button>
          )}
        </section>
      )}
    </>
  );
}

function HashtagView({ tag }: { tag: string }) {
  const { t, locale } = useI18n();
  const vids = useInfiniteQuery(videoFeedQuery({ mode: "hashtag", tag }));
  const list = vids.data?.pages.flatMap((p) => p.videos) ?? [];
  const views = list.reduce((s, v) => s + v.views_count, 0);
  return (
    <>
      <header className="kt-hashtag-head">
        <span className="kt-hashtag-icon">
          <Hash />
        </span>
        <div>
          <h1>#{tag}</h1>
          <p>
            {compactNumber(list.length, locale)} {t("Videos")} · {compactNumber(views, locale)}{" "}
            {t("views")}
          </p>
        </div>
        <Link to="/create" className="kt-btn kt-btn-grad kt-btn-sm">
          {t("Use this hashtag")}
        </Link>
      </header>
      <VideoGrid items={list} showAuthor />
      {vids.hasNextPage && (
        <button type="button" className="kt-link-btn" onClick={() => vids.fetchNextPage()}>
          {t("Show more")}
        </button>
      )}
    </>
  );
}
