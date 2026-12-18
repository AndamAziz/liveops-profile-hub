import { Link } from "@tanstack/react-router";
import { Play, Lock, Users, Film } from "lucide-react";
import { compactNumber } from "@/lib/video-queries";
import type { VideoItem } from "@/lib/videos-schemas";
import { useI18n } from "@/lib/i18n";
import { useRoomLayer } from "@/lib/room-layer";
import { listLinkSearch, type VideoList } from "@/lib/video-list";

/**
 * Portrait thumbnail grid used by Profile, Discover, hashtag and sound pages. With `list`, a tapped
 * video opens on a page that swipes through the rest of that list (TikTok style).
 */
export function VideoGrid({
  items,
  empty,
  showAuthor = false,
  list,
  original,
}: {
  items: VideoItem[];
  empty?: string | undefined;
  showAuthor?: boolean;
  list?: VideoList | undefined;
  /** A sound page: the post the sound comes from gets an "Original" tag. */
  original?: string | null | undefined;
}) {
  const { t, locale } = useI18n();
  // Inside a LIVE a video plays in the layer over it, so the LIVE keeps running.
  const layer = useRoomLayer();
  if (items.length === 0)
    return (
      <div className="kt-empty-mini">
        <Film />
        <p>{empty ?? t("No videos yet")}</p>
      </div>
    );
  return (
    <div className="kt-grid">
      {items.map((v) => {
        const body = (
          <>
            {v.thumb_url ? (
              <img src={v.thumb_url} alt={v.caption.slice(0, 80)} loading="lazy" />
            ) : (
              <video src={`${v.video_url}#t=0.5`} preload="metadata" muted playsInline />
            )}
            <span className="kt-grid-shade" />
            {original === v.id && <span className="kt-grid-original">{t("Original")}</span>}
            {v.visibility !== "public" && (
              <span className="kt-grid-lock">
                {v.visibility === "private" ? <Lock size={13} /> : <Users size={13} />}
              </span>
            )}
            <span className="kt-grid-views">
              <Play size={13} fill="currentColor" />
              {compactNumber(v.views_count, locale)}
            </span>
            {showAuthor && (
              <span className="kt-grid-caption">{v.caption || v.author.display_name}</span>
            )}
          </>
        );
        return layer ? (
          <button
            key={v.id}
            type="button"
            className="kt-grid-item"
            onClick={() => layer.open({ kind: "video", video: v, list: items })}
          >
            {body}
          </button>
        ) : (
          <Link
            key={v.id}
            to="/video/$videoId"
            params={{ videoId: v.id }}
            search={listLinkSearch(list)}
            className="kt-grid-item"
          >
            {body}
          </Link>
        );
      })}
    </div>
  );
}
