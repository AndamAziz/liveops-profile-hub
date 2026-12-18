import { Link, Outlet, useNavigate, useRouter, useLocation } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, ShieldCheck, ChevronRight, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Brand } from "./brand";
import { sections } from "./empty-section";
import { Button } from "./ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { LanguagePicker } from "./language-picker";
import {
  ScrollText,
  ChartNoAxesCombined,
  Coins,
  Network,
  List,
  Trash2,
  Banknote,
  Music2,
  ShieldBan,
} from "lucide-react";
const links = [
  { key: "users", to: "/admin/users" },
  { key: "live-rooms", to: "/admin/live-rooms" },
  { key: "pk-battles", to: "/admin/pk-battles" },
  { key: "gifts", to: "/admin/gifts" },
  { key: "wallets", to: "/admin/wallets" },
  { key: "reports", to: "/admin/reports" },
  { key: "settings", to: "/admin/settings" },
  { key: "cashouts", to: "/admin/cashouts" },
  { key: "music", to: "/admin/music" },
  { key: "words", to: "/admin/words" },
  { key: "coin-packages", to: "/admin/coin-packages" },
  { key: "transactions", to: "/admin/transactions" },
  { key: "analytics", to: "/admin/analytics" },
  { key: "audit-log", to: "/admin/audit-log" },
  { key: "integrations", to: "/admin/integrations" },
  { key: "account-cleanup", to: "/admin/account-cleanup" },
] as const;
const extra = {
  cashouts: { title: "Cash out", icon: Banknote },
  music: { title: "Music", icon: Music2 },
  words: { title: "Words & pictures", icon: ShieldBan },
  "coin-packages": { title: "Coin packages", icon: Coins },
  transactions: { title: "Transactions", icon: List },
  analytics: { title: "Analytics", icon: ChartNoAxesCombined },
  "audit-log": { title: "Audit log", icon: ScrollText },
  integrations: { title: "Integrations", icon: Network },
  "account-cleanup": { title: "Account cleanup", icon: Trash2 },
};
export function AdminShell() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const router = useRouter();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const admin = router.state.matches.find((m) => "admin" in m.context)?.context as
    { admin?: { email: string } } | undefined;
  const current = links.find((l) => location.pathname.endsWith(l.key));
  const title = current
    ? (sections[current.key]?.title ??
      (current.key in extra ? extra[current.key as keyof typeof extra].title : "Workspace"))
    : "Workspace";
  // Phones show admin tables as cards: each cell carries its column name (data-label) for that.
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = content.current;
    if (!root) return;
    const label = () => {
      root.querySelectorAll("table.data-table").forEach((table) => {
        const heads = Array.from(table.querySelectorAll("thead th")).map(
          (th) => th.textContent?.trim() ?? "",
        );
        table.querySelectorAll("tbody tr").forEach((tr) => {
          Array.from(tr.children).forEach((td, i) => {
            const l = heads[i] ?? "";
            if (td.getAttribute("data-label") !== l) td.setAttribute("data-label", l);
          });
        });
      });
    };
    label();
    const watch = new MutationObserver(label);
    watch.observe(root, { childList: true, subtree: true, characterData: true });
    return () => watch.disconnect();
  }, []);
  async function signOut() {
    setLeaving(true);
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut({ scope: "local" });
    await navigate({ to: "/admin-login", replace: true });
  }
  return (
    <div className="admin-app">
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <Brand />
        <div className="sidebar-label">KURD TIK</div>
        <nav aria-label="Admin navigation">
          {links.map(({ key, to }) => {
            const details =
              sections[key] ?? (key in extra ? extra[key as keyof typeof extra] : null);
            if (!details) return null;
            const Icon = details.icon;
            return (
              <Button
                asChild
                variant="ghost"
                className={`nav-item ${current?.key === key ? "nav-item-active" : ""}`}
                key={key}
              >
                <Link to={to} onClick={() => setOpen(false)}>
                  <Icon size={18} />
                  <span>{t(details.title)}</span>
                  {current?.key === key && <span className="nav-indicator" />}
                </Link>
              </Button>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="access-label">
            <ShieldCheck size={16} />
            <span>Administrator access</span>
          </div>
          <div className="sidebar-account">
            <span className="account-avatar">A</span>
            <div>
              <strong>Administrator</strong>
              <span>{admin?.admin?.email || "Verified account"}</span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              title="Sign out"
              aria-label="Sign out"
              disabled={leaving}
              onClick={signOut}
            >
              <LogOut size={17} />
            </Button>
          </div>
        </div>
      </aside>
      {open && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <div className="admin-content" ref={content}>
        <header className="topbar">
          <div className="breadcrumbs">
            <Button
              variant="ghost"
              size="icon"
              className="menu-toggle"
              aria-label="Toggle navigation"
              onClick={() => setOpen(!open)}
            >
              {open ? <PanelLeftClose /> : <PanelLeftOpen />}
            </Button>
            <span className="crumb-root">{t("Admin console")}</span>
            <ChevronRight size={14} className="crumb-root" />
            <strong>{t(title ?? "Admin console")}</strong>
          </div>
          <LanguagePicker />
          <span className="secure-label">
            <ShieldCheck size={14} />
            Restricted workspace
          </span>
        </header>
        <Outlet />
        <footer className="app-footer">
          <span>Kurd Tik admin console</span>
          <span>KURD TIK</span>
        </footer>
      </div>
    </div>
  );
}
