import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Clock,
  Coins,
  Eye,
  Gift,
  Heart,
  MessageCircle,
  Radio,
  Share2,
  TrendingUp,
  UserPlus,
  Users,
  Video,
  Wallet,
} from "lucide-react";
import { liveReportQuery, liveReportsQuery } from "@/lib/community-queries";
import { compactNumber } from "@/lib/video-queries";
import { useI18n } from "@/lib/i18n";
import { UserShell } from "../user-shell";
import { LevelBadge } from "../level-badge";
import { Avatar } from "./avatar";
import { VerifiedTick } from "./verified";

/** "1h 05m", "12m 30s" or "45s". */
function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m) return `${m}m ${String(s).padStart(2, "0")}s`;
  return `${s}s`;
}

function useDate() {
  const { locale } = useI18n();
  return (iso: string) =>
    new Date(iso).toLocaleString(locale === "ckb" ? "en-GB" : locale, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
}

/** After a LIVE: what it earned and how many people it reached. Only its host can open it. */
export function LiveReportPage({ roomId }: { roomId: string }) {
  const { t, locale } = useI18n();
  const date = useDate();
  const query = useQuery(liveReportQuery(roomId));
  const r = query.data;
  const n = (v: number) => compactNumber(v, locale);
  return (
    <UserShell>
      <div className="kt-page kt-narrow kt-report">
        {query.isPending ? (
          <p role="status">{t("Loading…")}</p>
        ) : !r ? (
          <div className="kt-empty">
            <span className="kt-end-icon">
              <BarChart3 />
            </span>
            <h2>{t("Report unavailable")}</h2>
            <p>{t("Only the host of this LIVE can see its report.")}</p>
            <Link to="/live" className="kt-btn kt-btn-grad">
              <Radio size={18} /> LIVE
            </Link>
          </div>
        ) : (
          <>
            <header className="kt-report-head">
              <span className="kt-report-kicker">
                <BarChart3 size={15} />
                {t(r.status === "ended" ? "Your LIVE has ended" : "LIVE report")}
              </span>
              <h1>{r.title}</h1>
              <p>
                <Clock size={14} /> {formatDuration(r.duration_seconds)}
                <span aria-hidden="true">·</span>
                <span dir="ltr">{date(r.started_at)}</span>
              </p>
            </header>
            <section className="kt-report-hero">
              <span className="kt-report-hero-icon">
                <Coins size={26} />
              </span>
              <span>
                <small>{t("Coins received")}</small>
                <strong>{r.coins.toLocaleString(locale === "ckb" ? "en" : locale)}</strong>
                <em>
                  {t("{n} gifts from {m} people")
                    .replace("{n}", n(r.gifts))
                    .replace("{m}", n(r.gifters))}
                </em>
                {r.app_fee > 0 && (
                  <em className="kt-report-fee">
                    −{n(r.app_fee)} ·{" "}
                    {r.app_fee_rate != null
                      ? t("App share ({n}%)").replace("{n}", String(r.app_fee_rate))
                      : t("App share")}
                    <b>
                      {n(r.coins_kept ?? r.coins - r.app_fee)} {t("coins to your wallet")}
                    </b>
                  </em>
                )}
                {r.guest_share > 0 && (
                  <em className="kt-report-share">
                    +{n(r.guest_share)} · {t("15% from your mic guests")}
                  </em>
                )}
              </span>
            </section>
            <section className="kt-report-grid">
              <Stat icon={<Eye />} label={t("Viewers")} value={n(r.views)} tone="blue" />
              <Stat
                icon={<TrendingUp />}
                label={t("Peak viewers")}
                value={n(r.peak_viewers)}
                tone="violet"
              />
              <Stat icon={<Heart />} label={t("Likes")} value={n(r.likes)} tone="pink" />
              <Stat
                icon={<Users />}
                label={t("People who liked")}
                value={n(r.likers)}
                tone="rose"
              />
              <Stat icon={<Gift />} label={t("Gifts")} value={n(r.gifts)} tone="gold" />
              <Stat
                icon={<UserPlus />}
                label={t("New followers")}
                value={n(r.new_followers)}
                tone="green"
              />
              <Stat
                icon={<MessageCircle />}
                label={t("Comments")}
                value={n(r.comments)}
                tone="cyan"
              />
              <Stat icon={<Share2 />} label={t("Shares")} value={n(r.shares)} tone="orange" />
            </section>
            {r.top_gifters.length > 0 && (
              <section className="kt-card kt-report-top">
                <h2 className="kt-card-title">
                  <Gift size={18} /> {t("Top gifters")}
                </h2>
                <ol>
                  {r.top_gifters.map((g, i) => (
                    <li key={g.id}>
                      <span className={`kt-report-rank is-${i + 1}`}>{i + 1}</span>
                      <Avatar src={g.avatar_url} name={g.name || g.username} size={36} />
                      <span className="kt-report-who">
                        <strong>
                          {g.name || g.username} <VerifiedTick id={g.id} size={13} />
                        </strong>
                        <LevelBadge level={g.level} userId={g.id} />
                      </span>
                      <span className="kt-report-coins">
                        <Coins size={14} /> {n(g.coins)}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            <div className="kt-report-actions">
              <Link to="/studio" className="kt-btn kt-btn-live">
                <Video size={18} /> {t("Go LIVE again")}
              </Link>
              <Link to="/wallet" className="kt-btn kt-btn-ghost">
                <Wallet size={18} /> {t("Wallet")}
              </Link>
            </div>
          </>
        )}
      </div>
    </UserShell>
  );
}

function Stat({
  icon,
  label,
  value,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  tone: string;
}) {
  return (
    <div className={`kt-report-stat is-${tone}`}>
      <span className="kt-report-stat-icon">{icon}</span>
      <strong>{value}</strong>
      <small>{label}</small>
    </div>
  );
}

/** Settings card: the host's recent LIVEs with coins, likes and viewers; each opens its report. */
export function LiveReportsCard() {
  const { t, locale } = useI18n();
  const date = useDate();
  const query = useQuery(liveReportsQuery());
  const rows = query.data ?? [];
  if (!rows.length) return null;
  const n = (v: number) => compactNumber(v, locale);
  return (
    <section className="kt-card">
      <h2 className="kt-card-title">
        <BarChart3 size={18} /> {t("LIVE reports")}
      </h2>
      <ul className="kt-report-list">
        {rows.slice(0, 10).map((r) => (
          <li key={r.id}>
            <Link to="/live-report/$roomId" params={{ roomId: r.id }}>
              <span className="kt-report-list-main">
                <strong>{r.title}</strong>
                <small>
                  <span dir="ltr">{date(r.started_at)}</span> · {formatDuration(r.duration_seconds)}
                  {r.status !== "ended" && <em className="kt-live-badge">LIVE</em>}
                </small>
              </span>
              <span className="kt-report-list-nums">
                <span className="is-gold">
                  <Coins size={13} /> {n(r.coins)}
                </span>
                <span>
                  <Heart size={13} /> {n(r.likes)}
                </span>
                <span>
                  <Eye size={13} /> {n(r.views)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
