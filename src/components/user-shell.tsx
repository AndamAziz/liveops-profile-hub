import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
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
} from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { directoryQuery, notificationsQuery } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { LanguagePicker } from "./language-picker";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { BrandMark } from "./brand";
import { Avatar } from "./kt/avatar";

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
  const { t } = useI18n();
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
    { to: "/wallet", icon: <Wallet />, label: t("Wallet"), active: path === "/wallet" },
    { to: "/studio", icon: <Clapperboard />, label: t("Studio"), active: path === "/studio" },
    { to: selfPath, icon: <UserRound />, label: t("Profile"), active: path === selfPath },
    { to: "/account", icon: <Settings />, label: t("Settings"), active: path === "/account" },
  ];
  return (
    <div className={`kt-app ${immersive ? "kt-immersive" : ""}`}>
      <aside className="kt-side" aria-label={t("Community")}>
        <Link to="/home" className="kt-side-brand">
          <BrandMark size={36} />
          <span className="kt-wordmark">
            Kurd<span>Tik</span>
          </span>
        </Link>
        <nav className="kt-side-nav">
          {side.map((item) => (
            <Link
              key={`${item.to}-${item.label}`}
              to={item.to}
              search={item.search as never}
              className={`kt-side-link ${item.active ? "is-active" : ""}`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.to === "/notifications" && unread > 0 && (
                <em className="kt-count">{unread > 99 ? "99+" : unread}</em>
              )}
            </Link>
          ))}
        </nav>
        <Link to="/create" className="kt-upload-btn">
          <Plus />
          <span>{t("Upload")}</span>
        </Link>
        <div className="kt-side-foot">
          <Link to="/profile/$userId" params={{ userId: data.self.id }} className="kt-side-me">
            <Avatar src={data.self.avatar_url} name={data.self.display_name} size={36} />
            <span>
              <strong>{data.self.display_name || data.self.username}</strong>
              <small dir="ltr">@{data.self.username}</small>
            </span>
          </Link>
          <div className="kt-side-tools">
            <LanguagePicker />
            <button
              type="button"
              className="kt-icon-btn"
              title={t("Sign out")}
              aria-label={t("Sign out")}
              onClick={async () => {
                await cache.cancelQueries();
                cache.clear();
                await supabase.auth.signOut({ scope: "local" });
                await navigate({ to: "/auth" });
              }}
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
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
    </div>
  );
}
