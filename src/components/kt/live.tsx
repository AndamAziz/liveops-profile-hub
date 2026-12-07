import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Radio, Eye, Swords, Video } from "lucide-react";
import { directoryQuery } from "@/lib/community-queries";
import { compactNumber } from "@/lib/video-queries";
import { useI18n } from "@/lib/i18n";
import { UserShell } from "../user-shell";
import { Avatar } from "./avatar";
import { LevelBadge } from "../level-badge";
import { StoriesBar } from "./stories";

type Feed = "recommended" | "popular" | "following" | "pk";

export function LivePage() {
  const { t, locale } = useI18n();
  const [feed, setFeed] = useState<Feed>("recommended");
  const query = useQuery(directoryQuery("", feed));
  const rooms = query.data?.rooms ?? [];
  const { data: me } = useSuspenseQuery(directoryQuery());
  return (
    <UserShell>
      <div className="kt-page">
        <header className="kt-page-head">
          <div>
            <h1>
              <span className="kt-live-badge kt-live-badge-lg">
                <Radio size={16} /> LIVE
              </span>
            </h1>
            <p>{t("Watch Kurdish creators live, send gifts and join PK battles.")}</p>
          </div>
          <Link to="/studio" className="kt-btn kt-btn-live">
            <Video size={18} /> {t("Go LIVE")}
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
            <h2>{t("No broadcasts right now")}</h2>
            <p>{t("Be the first to go LIVE and gather your audience.")}</p>
            <Link to="/studio" className="kt-btn kt-btn-grad">
              <Video size={18} /> {t("Go LIVE")}
            </Link>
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
                  {r.avatar_url && <img src={r.avatar_url} alt="" />}
                </span>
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
                <span className="kt-live-tile-center">
                  <Avatar src={r.avatar_url} name={r.display_name} size={76} live />
                </span>
                <span className="kt-live-card-foot">
                  <span>
                    <strong>{r.title}</strong>
                    <small>
                      {r.display_name} <LevelBadge level={r.level} />
                    </small>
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
