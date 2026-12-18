import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { AppBadges } from "./kt/app-badges";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  Home,
  Compass,
  Plus,
  Inbox,
  UserRound,
  Wallet,
  Settings,
  Radio,
  LogOut,
  Users,
  Clapperboard,
  Search,
  SquarePlus,
  Ellipsis,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { directoryQuery, notificationsQuery } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import { forgetPushDevice, refreshAppPush, refreshPush, type PushLang } from "@/lib/push";
import { supabase } from "@/integrations/supabase/client";
import { LanguagePicker } from "./language-picker";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { BrandMark } from "./brand";
import { Avatar } from "./kt/avatar";
import { WelcomeSteps } from "./kt/welcome-steps";
import { CoinResetCard } from "./kt/coin-reset-card";

/**
 * Application frame for signed-in members: a TikTok-class layout with a desktop side
 * rail and a mobile bottom tab bar. `immersive` pages (feed, live room) get an
 * edge-to-edge black canvas without page padding.
 */
export function UserShell({
  children,
  immersive = false,
}: {
  children: ReactNode;
  immersive?: boolean;
}) {
  const { data } = useSuspenseQuery(directoryQuery());
  const { t, locale } = useI18n();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.search as Record<string, unknown> });
  const notifications = useQuery(notificationsQuery());
  const unread = notifications.data?.filter((n) => !n.read_at).length ?? 0;
  // A new coin top-up notice refreshes the wallet balance everywhere (Settings, gift panel).
  const latestTopUp =
    notifications.data?.find((n) => n.kind === "coins_received" && !n.read_at)?.id ?? null;
  useEffect(() => {
    if (latestTopUp) void cache.invalidateQueries({ queryKey: ["community-history"] });
  }, [latestTopUp, cache]);
  useLiveUpdates(`user:${data.self.id}`, "community");
  // The home-screen app's icon carries the unread count (iPhone 16.4+, Android, desktop apps),
  // and this device's push language follows the app's.
  useEffect(() => {
    const nav = navigator as Navigator & {
      setAppBadge?: (n: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (!notifications.data) return;
    if (unread > 0) void nav.setAppBadge?.(unread).catch(() => {});
    else void nav.clearAppBadge?.().catch(() => {});
  }, [unread, notifications.data]);
  useEffect(() => {
    void refreshPush(locale as PushLang);
    // The Android app (1.0.15+) registers its own notifications a moment after the page shows.
    const timer = setTimeout(() => void refreshAppPush(locale as PushLang).catch(() => {}), 3000);
    return () => clearTimeout(timer);
  }, [locale]);
  const selfPath = `/profile/${data.self.id}`;
  const homeFeed = path === "/home" ? String(search["feed"] ?? "for_you") : "";
  const side: { to: string; icon: ReactNode; label: string; active: boolean; search?: object }[] = [
    {
      to: "/home",
      icon: <Home />,
      label: t("For you"),
      active: path === "/home" && homeFeed !== "following",
    },
    { to: "/discover", icon: <Compass />, label: t("Discover"), active: path === "/discover" },
    {
      to: "/home",
      search: { feed: "following" },
      icon: <Users />,
      label: t("Following"),
      active: homeFeed === "following",
    },
    {
      to: "/live",
      icon: <Radio />,
      label: "LIVE",
      active: path === "/live" || path.startsWith("/room/"),
    },
    {
      to: "/notifications",
      icon: <Inbox />,
      label: t("Inbox"),
      active: path === "/notifications",
    },
    { to: "/create", icon: <SquarePlus />, label: t("Upload"), active: path === "/create" },
  ];
  // Less used pages sit under "More", TikTok style.
  const more: { to: string; icon: ReactNode; label: string }[] = [
    { to: "/wallet", icon: <Wallet />, label: t("Wallet") },
    { to: "/studio", icon: <Clapperboard />, label: t("Studio") },
    { to: "/account", icon: <Settings />, label: t("Settings") },
  ];
  const moreActive = more.some((m) => m.to === path);
  const [moreOpen, setMoreOpen] = useState(moreActive);
  const [query, setQuery] = useState("");
  // People you follow, the ones LIVE right now first (they open their LIVE).
  const following = data.profiles
    .filter((u) => u.following && u.id !== data.self.id)
    .sort((a, b) => Number(Boolean(b.live_room_id)) - Number(Boolean(a.live_room_id)))
    .slice(0, 8);
  const signOut = async () => {
    await forgetPushDevice();
    await cache.cancelQueries();
    cache.clear();
    await supabase.auth.signOut({ scope: "local" });
    await navigate({ to: "/auth" });
  };
  return (
    <div className={`kt-app ${immersive ? "kt-immersive" : ""}`}>
      <aside className="kt-side" aria-label={t("Community")}>
        <Link to="/home" className="kt-side-brand">
          <BrandMark size={34} />
          <span className="kt-wordmark">
            Kurd<span>Tik</span>
          </span>
        </Link>
        <form
          className="kt-side-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const q = query.trim();
            void navigate({ to: "/discover", search: (q ? { q } : {}) as never });
          }}
        >
          <Search size={18} aria-hidden="true" />
          <input
            value={query}
            placeholder={t("Search")}
            aria-label={t("Search")}
            maxLength={80}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>
        <nav className="kt-side-nav">
          {side.map((item) => (
            <Link
              key={`${item.to}-${item.label}`}
              to={item.to}
              search={item.search as never}
              className={`kt-side-link ${item.active ? "is-active" : ""}`}
            >
              <span className="kt-side-icon">
                {item.icon}
                {item.to === "/notifications" && unread > 0 && (
                  <em className="kt-side-badge">{unread > 99 ? "99+" : unread}</em>
                )}
              </span>
              <span>{item.label}</span>
            </Link>
          ))}
          <Link
            to="/profile/$userId"
            params={{ userId: data.self.id }}
            className={`kt-side-link ${path === selfPath ? "is-active" : ""}`}
          >
            <span className="kt-side-icon">
              <Avatar src={data.self.avatar_url} name={data.self.display_name} size={26} />
            </span>
            <span>{t("Profile")}</span>
          </Link>
          <button
            type="button"
            className={`kt-side-link ${moreActive && !moreOpen ? "is-active" : ""}`}
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((o) => !o)}
          >
            <span className="kt-side-icon">
              <Ellipsis />
            </span>
            <span>{t("More")}</span>
          </button>
          {moreOpen && (
            <div className="kt-side-more">
              {more.map((m) => (
                <Link
                  key={m.to}
                  to={m.to}
                  className={`kt-side-sublink ${path === m.to ? "is-active" : ""}`}
                >
                  {m.icon}
                  <span>{m.label}</span>
                </Link>
              ))}
              <div className="kt-side-sublink is-static">
                <LanguagePicker />
              </div>
              <button type="button" className="kt-side-sublink" onClick={() => void signOut()}>
                <LogOut />
                <span>{t("Sign out")}</span>
              </button>
            </div>
          )}
        </nav>
        {following.length > 0 && (
          <section className="kt-side-following" aria-label={t("Following accounts")}>
            <h2>{t("Following accounts")}</h2>
            {following.map((u) =>
              u.live_room_id ? (
                <Link
                  key={u.id}
                  to="/room/$roomId"
                  params={{ roomId: u.live_room_id }}
                  className="kt-side-person is-live"
                >
                  <span className="kt-side-person-pic">
                    <Avatar src={u.avatar_url} name={u.display_name} size={32} />
                    <i>LIVE</i>
                  </span>
                  <span>
                    <strong>{u.display_name || u.username}</strong>
                    {u.username && <small dir="ltr">@{u.username}</small>}
                  </span>
                </Link>
              ) : (
                <Link
                  key={u.id}
                  to="/profile/$userId"
                  params={{ userId: u.id }}
                  className="kt-side-person"
                >
                  <span className="kt-side-person-pic">
                    <Avatar src={u.avatar_url} name={u.display_name} size={32} />
                  </span>
                  <span>
                    <strong>{u.display_name || u.username}</strong>
                    {u.username && <small dir="ltr">@{u.username}</small>}
                  </span>
                </Link>
              ),
            )}
          </section>
        )}
        <footer className="kt-side-apps">
          <AppBadges compact />
        </footer>
      </aside>
      <main className="kt-main">{children}</main>
      <nav className="kt-tabbar" aria-label={t("Community")}>
        <Link to="/home" className={`kt-tab ${path === "/home" ? "is-active" : ""}`}>
          <Home />
          <span>{t("Home")}</span>
        </Link>
        <Link to="/discover" className={`kt-tab ${path === "/discover" ? "is-active" : ""}`}>
          <Compass />
          <span>{t("Discover")}</span>
        </Link>
        <Link to="/create" className="kt-tab kt-tab-create" aria-label={t("Upload")}>
          <span className="kt-create-pill">
            <Plus strokeWidth={3} />
          </span>
        </Link>
        <Link
          to="/notifications"
          className={`kt-tab ${path === "/notifications" ? "is-active" : ""}`}
        >
          <span className="relative">
            <Inbox />
            {unread > 0 && <em className="kt-dot-count">{unread > 9 ? "9+" : unread}</em>}
          </span>
          <span>{t("Inbox")}</span>
        </Link>
        <Link
          to="/profile/$userId"
          params={{ userId: data.self.id }}
          className={`kt-tab ${path === selfPath ? "is-active" : ""}`}
        >
          <UserRound />
          <span>{t("Profile")}</span>
        </Link>
      </nav>
      <WelcomeSteps key={data.self.id} self={data.self} pathname={path} />
      <CoinResetCard key={`reset-${data.self.id}`} userId={data.self.id} pathname={path} />
    </div>
  );
}
