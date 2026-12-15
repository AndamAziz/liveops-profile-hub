import { queryOptions, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Spade, Trophy } from "lucide-react";
import { Avatar } from "./avatar";
import { UserShell } from "../user-shell";
import { community } from "@/lib/community.functions";
import { directoryQuery } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import {
  KONKAN_MAX_LEVEL,
  KONKAN_TIERS,
  konkanProgress,
  konkanTier,
  konkanXpFor,
} from "@/lib/konkan";
import type { KonkanProfile, KonkanTop } from "@/lib/konkan-schemas";

export const konkanProfileQuery = (id: string) =>
  queryOptions({
    queryKey: ["konkan-profile", id],
    queryFn: async () => {
      const r = await community({ data: { op: "konkan_profile", target: id } });
      return ("konkan" in r ? r.konkan : null) as KonkanProfile | null;
    },
    staleTime: 30000,
  });
export const konkanTopQuery = () =>
  queryOptions({
    queryKey: ["konkan-top"],
    queryFn: async () => {
      const r = await community({ data: { op: "konkan_top" } });
      return ("konkanTop" in r ? r.konkanTop : []) as KonkanTop;
    },
    staleTime: 30000,
  });

/** The Konkan level badge: a small card with a spade, coloured by its tier (separate from gift levels). */
export function KonkanBadge({ level, className = "" }: { level: number; className?: string }) {
  const { t } = useI18n();
  const tier = konkanTier(level);
  return (
    <span
      className={`kk-badge kk-b-${tier.key} ${className}`}
      title={`${t("Konkan")} · ${t(tier.name)} · ${level}`}
    >
      <Spade aria-hidden="true" />
      {level}
    </span>
  );
}

/** Konkan's own mark: two ivory tiles on green felt, the front one with the golden sun (the joker). */
export function KonkanMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="kk-mark">
      <rect
        x="4.2"
        y="4.6"
        width="9.6"
        height="13.4"
        rx="2"
        transform="rotate(-14 9 11.3)"
        fill="#e9dcc0"
        stroke="#8a6a2e"
        strokeWidth=".8"
      />
      <text
        x="8.4"
        y="13.4"
        transform="rotate(-14 9 11.3)"
        fontSize="7.4"
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
        textAnchor="middle"
        fill="#c4122f"
      >
        7
      </text>
      <rect
        x="10"
        y="6.4"
        width="9.6"
        height="13.4"
        rx="2"
        transform="rotate(9 14.8 13.1)"
        fill="#fffaf0"
        stroke="#a9772b"
        strokeWidth=".9"
      />
      <g transform="rotate(9 14.8 13.1)">
        <g stroke="#d99a1e" strokeWidth="1" strokeLinecap="round">
          <path d="M14.8 9.4v1M14.8 15.8v1M11.6 13.1h1M17 13.1h1M12.5 10.8l.7.7M16.4 14.7l.7.7M17.1 10.8l-.7.7M13.2 14.7l-.7.7" />
        </g>
        <circle cx="14.8" cy="13.1" r="1.9" fill="#f3b72a" stroke="#b97d12" strokeWidth=".5" />
      </g>
    </svg>
  );
}

/** Profile icon row: a round Konkan button (like the social links, first in the row) with the level. */
export function KonkanSocial({ userId, self = false }: { userId: string; self?: boolean }) {
  const { t } = useI18n();
  const q = useQuery(konkanProfileQuery(userId));
  const k = q.data;
  if (!k || (!self && k.games === 0)) return null;
  const tier = konkanTier(k.level);
  const label = `${t("Konkan")} · ${t(tier.name)} · ${t("Level {n}").replace("{n}", String(k.level))}`;
  return (
    <Link to="/konkan" className="kt-social is-konkan" title={label} aria-label={label}>
      <KonkanMark size={25} />
      <span className={`kk-soc-lv kk-b-${tier.key}`}>{k.level}</span>
    </Link>
  );
}

/** The person card's short Konkan line (only for people who played). */
export function KonkanCardLine({ userId }: { userId: string }) {
  const { t } = useI18n();
  const q = useQuery(konkanProfileQuery(userId));
  const k = q.data;
  if (!k || k.games === 0) return null;
  return (
    <p className="kk-line">
      <KonkanBadge level={k.level} />
      {t(konkanTier(k.level).name)} · {t("{w} wins").replace("{w}", String(k.wins))}
    </p>
  );
}

/** /konkan: your own Konkan level and progress, the rules for XP, and the best 50 players. */
export function KonkanTopPage() {
  const { t } = useI18n();
  const me = useQuery(directoryQuery());
  const selfId = me.data?.self.id ?? "";
  const mine = useQuery({ ...konkanProfileQuery(selfId), enabled: Boolean(selfId) });
  const top = useQuery(konkanTopQuery());
  const k = mine.data;
  const pg = k ? konkanProgress(k.xp) : null;
  return (
    <UserShell>
      <div className="kt-page kk-page">
        <header className="kk-page-head">
          <span className="kk-page-ico">
            <Trophy size={22} />
          </span>
          <div>
            <h1>{t("Konkan · best players")}</h1>
            <p>{t("Konkan levels come only from playing and winning, never from coins.")}</p>
          </div>
        </header>

        {k && pg && (
          <section className="kk-me">
            <KonkanBadge level={k.level} className="is-big" />
            <div>
              <b>
                {t(konkanTier(k.level).name)} · {t("Level {n}").replace("{n}", String(k.level))}
                {k.rank && <em> #{k.rank}</em>}
              </b>
              <span className="kk-bar">
                <i style={{ width: `${Math.round(pg.frac * 100)}%` }} />
              </span>
              <small>
                {k.level >= KONKAN_MAX_LEVEL
                  ? t("Top level reached")
                  : t("{n} XP to level {l}")
                      .replace("{n}", pg.need.toLocaleString())
                      .replace("{l}", String(k.level + 1))}
                {" · "}
                {t("{g} games · {w} wins · {p}%")
                  .replace("{g}", String(k.games))
                  .replace("{w}", String(k.wins))
                  .replace("{p}", String(k.games ? Math.round((k.wins / k.games) * 100) : 0))}
              </small>
            </div>
          </section>
        )}

        <ol className="kk-top">
          {top.isPending && <li className="kt-muted">{t("Loading…")}</li>}
          {top.data?.length === 0 && <li className="kt-muted">{t("Nobody has played yet")}</li>}
          {top.data?.map((p) => (
            <li
              key={p.id}
              className={`${p.n <= 3 ? `is-top is-n${p.n}` : ""} ${p.id === selfId ? "is-me" : ""}`}
            >
              <span className="kk-top-n">{p.n}</span>
              <Link to="/profile/$userId" params={{ userId: p.id }} className="kk-top-who">
                <Avatar src={p.avatar} name={p.name} size={40} />
                <span>
                  <b dir="auto">{p.name}</b>
                  <small>
                    {t("{g} games · {w} wins · {p}%")
                      .replace("{g}", String(p.games))
                      .replace("{w}", String(p.wins))
                      .replace("{p}", String(p.games ? Math.round((p.wins / p.games) * 100) : 0))}
                  </small>
                </span>
              </Link>
              <KonkanBadge level={p.level} />
            </li>
          ))}
        </ol>

        <section className="kk-rules">
          <h2>{t("How Konkan XP works")}</h2>
          <ul>
            <li>{t("Finish a game: +10 XP")}</li>
            <li>{t("Win a round: +5 XP")}</li>
            <li>{t("Win the game: +40 XP (+10 more with 4 players)")}</li>
            <li>{t("Leaving, 3 missed turns or a stopped game: no XP")}</li>
            <li>
              {t(
                "Only 20 games a day give XP; from the 6th game with the same person, XP is halved",
              )}
            </li>
          </ul>
          <div className="kk-tiers">
            {KONKAN_TIERS.map((tier) => (
              <span key={tier.key}>
                <KonkanBadge level={tier.from} />
                <b>{t(tier.name)}</b>
                <small>
                  {tier.from === tier.to ? tier.from : `${tier.from}–${tier.to}`} ·{" "}
                  {konkanXpFor(tier.from).toLocaleString()} XP
                </small>
              </span>
            ))}
          </div>
        </section>
      </div>
    </UserShell>
  );
}
