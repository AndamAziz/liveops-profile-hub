import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Home, UserRound, Wallet, Bell, Settings, Radio, LogOut, Sun } from "lucide-react";
import type { ReactNode } from "react";
import { directoryQuery } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "./ui/button";
import { LanguagePicker } from "./language-picker";
import { useLiveUpdates } from "@/hooks/use-live-updates";

export function UserShell({ children }: { children: ReactNode }) {
  const { data } = useSuspenseQuery(directoryQuery());
  const { t } = useI18n();
  const cache = useQueryClient();
  const navigate = useNavigate();
  useLiveUpdates(`user:${data.self.id}`, "community");
  return (
    <div className="min-h-svh bg-background">
      <header className="community-header">
        <Button asChild variant="ghost" className="brand">
          <Link to="/home">
            <span className="brand-mark">
              <Sun />
            </span>
            Kurd Tik
          </Link>
        </Button>
        <LanguagePicker />
        <Button
          variant="ghost"
          size="icon"
          title={t("Sign out")}
          aria-label={t("Sign out")}
          onClick={async () => {
            await cache.cancelQueries();
            cache.clear();
            await supabase.auth.signOut();
            await navigate({ to: "/auth" });
          }}
        >
          <LogOut />
        </Button>
      </header>
      <div className="community-layout">
        <nav className="community-nav" aria-label={t("Community")}>
          <Button asChild variant="ghost">
            <Link to="/home">
              <Home />
              <span>{t("Home")}</span>
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/profile/$userId" params={{ userId: data.self.id }}>
              <UserRound />
              <span>{t("Profile")}</span>
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/wallet">
              <Wallet />
              <span>{t("Wallet")}</span>
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/notifications">
              <Bell />
              <span>{t("Notifications")}</span>
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/studio">
              <Radio />
              <span>{t("Studio")}</span>
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/account">
              <Settings />
              <span>{t("Settings")}</span>
            </Link>
          </Button>
        </nav>
        <main className="community-main">{children}</main>
      </div>
    </div>
  );
}
