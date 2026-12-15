import { queryOptions, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Spade, Trophy } from "lucide-react";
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

/** Profile row: Konkan level, tier, games and wins; opens the best players. */
export function KonkanProfileRow({ userId, self = false }: { userId: string; self?: boolean }) {
  const { t } = useI18n();
  const q = useQuery(konkanProfileQuery(userId));
  const k = q.data;
  if (!k || (!self && k.games === 0)) return null;
  const pg = konkanProgress(k.xp);
  const pct = k.games ? Math.round((k.wins / k.games) * 100) : 0;
  return (
    <Link to="/konkan" className="kk-row">
      <KonkanBadge level={k.level} />
      <span className="kk-row-text">
        <b>
          {t("Konkan")} · {t(konkanTier(k.level).name)}
          {k.rank && k.rank <= 50 && <em> #{k.rank}</em>}
        </b>
        <small>
          {t("{g} games · {w} wins · {p}%")
            .replace("{g}", String(k.games))
            .replace("{w}", String(k.wins))
            .replace("{p}", String(pct))}
        </small>
        {self && (
          <span className="kk-bar" aria-hidden="true">
            <i style={{ width: `${Math.round(pg.frac * 100)}%` }} />
          </span>
        )}
      </span>
      <ChevronRight size={16} />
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
