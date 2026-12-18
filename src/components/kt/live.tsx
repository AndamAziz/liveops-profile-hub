import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Radio, Eye, Swords, MapPin } from "lucide-react";
import { directoryQuery, liveRankQuery } from "@/lib/community-queries";
import { CITY_NAMES, citySections, type City } from "@/lib/cities";
import { compactNumber } from "@/lib/video-queries";
import { useI18n } from "@/lib/i18n";
import { UserShell } from "../user-shell";
import { Avatar } from "./avatar";
import { LevelBadge } from "../level-badge";
import { StoriesBar } from "./stories";
import { VerifiedTick } from "./verified";

type Feed = "recommended" | "popular" | "following" | "pk";

export function LivePage() {
  const { t, locale } = useI18n();
  const [feed, setFeed] = useState<Feed>("recommended");
  const query = useQuery(directoryQuery("", feed));
  const allRooms = query.data?.rooms ?? [];
  const { data: me } = useSuspenseQuery(directoryQuery());
  // City LIVEs: hosts who chose a city in Settings; the row shows only cities with a LIVE on.
  const rank = useQuery(liveRankQuery());
  const [city, setCity] = useState<City | "all">("all");
  const cityOf = useMemo(() => {
    const m = new Map<string, City>();
    for (const r of rank.data ?? []) if (r.city) m.set(r.id, r.city);
    return m;
  }, [rank.data]);
  const sections = citySections(allRooms, cityOf);
  if (city !== "all" && !sections.some((s) => s.city === city)) sections.push({ city, count: 0 });
  const rooms = city === "all" ? allRooms : allRooms.filter((r) => cityOf.get(r.id) === city);
  return (
    <UserShell>
      <div className="kt-page">
        <header className="kt-page-head">
          <div>
            <h1 className="kt-live-title">
              <span className="kt-live-dot" aria-hidden="true" />
              LIVE
            </h1>
            <p>{t("Watch Kurdish creators live, send gifts and join PK battles.")}</p>
          </div>
          <Link to="/studio" className="kt-btn kt-btn-live">
            <Radio size={16} /> {t("Go LIVE")}
          </Link>
        </header>
        <StoriesBar
          self={{
            id: me.self.id,
            name: me.self.display_name || me.self.username || "",
            avatar: me.self.avatar_url,
          }}
        />
        <div className="kt-tabs">
          {(
            [
              ["recommended", "For you"],
              ["popular", "Popular"],
              ["following", "Following"],
              ["pk", "PK Battles"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={feed === key ? "is-active" : ""}
              onClick={() => setFeed(key)}
            >
              {t(label)}
            </button>
          ))}
        </div>
        {sections.length > 0 && (
          <div className="kt-chips kt-city-chips" role="group" aria-label={t("City LIVEs")}>
            <button
              type="button"
              className={city === "all" ? "is-active" : ""}
              onClick={() => setCity("all")}
            >
              {t("All")}
            </button>
            {sections.map((c) => (
              <button
                key={c.city}
                type="button"
                className={city === c.city ? "is-active" : ""}
                onClick={() => setCity(c.city)}
              >
                <MapPin size={13} aria-hidden="true" /> {t(CITY_NAMES[c.city])}
                {c.count > 0 && <em>{c.count}</em>}
              </button>
            ))}
          </div>
        )}
        {query.isPending ? (
          <div className="kt-live-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i} className="kt-live-tile kt-skeleton" />
            ))}
          </div>
        ) : rooms.length === 0 ? (
          <div className="kt-empty">
            <span className="kt-end-icon">
              <Radio />
            </span>
            <h2>
              {city === "all"
                ? t("No broadcasts right now")
                : t("No LIVEs in {city} right now").replace("{city}", t(CITY_NAMES[city]))}
            </h2>
            <p>{t("Be the first to go LIVE and gather your audience.")}</p>
          </div>
        ) : (
          <div className="kt-live-grid">
            {rooms.map((r) => (
              <Link
                key={r.id}
                to="/room/$roomId"
                params={{ roomId: r.id }}
                className="kt-live-tile"
              >
                <span className="kt-live-card-bg">
                  {r.avatar_url ? (
                    <img src={r.avatar_url} alt="" loading="lazy" />
                  ) : (
                    <span className="kt-live-tile-art" aria-hidden="true">
                      {(r.display_name || r.username || "").trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                </span>
                <span className="kt-live-tile-shade" />
                <span className="kt-live-tile-top">
                  <span className="kt-live-badge">LIVE</span>
                  {r.battle_active && (
                    <span className="kt-chip kt-chip-hot">
                      <Swords size={12} /> PK
                    </span>
                  )}
                  <span className="kt-live-card-views">
                    <Eye size={13} /> {compactNumber(r.viewer_count, locale)}
                  </span>
                </span>
                <span className="kt-live-tile-foot">
                  <span className="kt-live-tile-wave" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                  <strong>{r.title}</strong>
                  <span className="kt-live-tile-host">
                    <Avatar src={r.avatar_url} name={r.display_name} size={28} />
                    <span className="kt-live-tile-name">{r.display_name}</span>
                    <VerifiedTick id={r.host_id} size={13} />
                    <LevelBadge level={r.level} userId={r.host_id} />
                  </span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </UserShell>
  );
}
