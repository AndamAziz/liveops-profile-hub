import { Link, Outlet, useNavigate, useRouter, useLocation } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, ShieldCheck, ChevronRight, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useState } from "react";
import { Brand } from "./brand";
import { sections } from "./empty-section";
import { Button } from "./ui/button";
import { supabase } from "@/integrations/supabase/client";
const links = [
  { key: "users", to: "/admin/users" },
  { key: "live-rooms", to: "/admin/live-rooms" },
  { key: "pk-battles", to: "/admin/pk-battles" },
  { key: "gifts", to: "/admin/gifts" },
  { key: "wallets", to: "/admin/wallets" },
  { key: "reports", to: "/admin/reports" },
  { key: "settings", to: "/admin/settings" },
] as const;
export function AdminShell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const router = useRouter();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const admin = router.state.matches.find((m) => "admin" in m.context)?.context as
    { admin?: { email: string } } | undefined;
  const current = links.find((l) => location.pathname.endsWith(l.key));
  const title = current ? sections[current.key]?.title : "Workspace";
  async function signOut() {
    setLeaving(true);
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/admin-login", replace: true });
  }
  return (
    <div className="admin-app">
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <Brand />
        <div className="sidebar-label">MANAGE</div>
        <nav aria-label="Admin navigation">
          {links.map(({ key, to }) => {
            const details = sections[key];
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
                  <span>{details.title}</span>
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
      <div className="admin-content">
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
            <span>Admin console</span>
            <ChevronRight size={14} />
            <strong>{title}</strong>
          </div>
          <span className="secure-label">
            <ShieldCheck size={14} />
            Restricted workspace
          </span>
        </header>
        <Outlet />
        <footer className="app-footer">
          <span>Kurd Tik admin console</span>
          <span>
            PHASE 2 <span className="footer-dot">·</span> COMMUNITY
          </span>
        </footer>
      </div>
    </div>
  );
}
