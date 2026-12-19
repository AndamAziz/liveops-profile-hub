import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, LoaderCircle, Play } from "lucide-react";
import { stories } from "@/lib/stories.functions";
import type { VideoItem } from "@/lib/videos-schemas";
import { useI18n } from "@/lib/i18n";
import { Sheet } from "./sheet";
import { Avatar } from "./avatar";

const CAPTION_MAX = 150;

/** Only public videos can go on a story (the server checks it again). */
export function canShareToStory(video: VideoItem | null) {
  return Boolean(video && video.visibility === "public");
}

/**
 * "Add to story", TikTok style: the video in a rounded card with its author under it, an
 * optional caption, and one button that puts it on your story for 24 hours.
 */
export function ShareToStorySheet({
  video,
  onClose,
}: {
  video: VideoItem | null;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setCaption("");
    setBusy(false);
    setDone(false);
    setError("");
  }, [video?.id]);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(onClose, 1400);
    return () => clearTimeout(timer);
  }, [done]);

  async function post() {
    if (!video || busy) return;
    setBusy(true);
    setError("");
    try {
      await stories({ data: { op: "share_video", video: video.id, caption: caption.trim() } });
      setDone(true);
      void cache.invalidateQueries({ queryKey: ["stories"] });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(
        t(
          msg === "Story limit reached"
            ? "Story limit reached"
            : msg === "Video unavailable"
              ? "This video can't be shared"
              : "Unable to post story",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  const name = video?.author.username ? `@${video.author.username}` : video?.author.display_name;
  return (
    <Sheet open={Boolean(video)} onOpenChange={(o) => !o && onClose()} title={t("Add to story")}>
      {video && (
        <div className="kt-story-share">
          <div className="kt-story-share-stage">
            {video.thumb_url && (
              <img className="kt-story-share-bg" src={video.thumb_url} alt="" aria-hidden="true" />
            )}
            <div className="kt-story-share-card">
              {video.thumb_url ? (
                <img src={video.thumb_url} alt="" />
              ) : (
                <video src={video.video_url} muted playsInline preload="metadata" />
              )}
              <span className="kt-story-share-play" aria-hidden="true">
                <Play size={18} fill="currentColor" />
              </span>
            </div>
            <span className="kt-story-share-by">
              <Avatar src={video.author.avatar_url} name={video.author.display_name} size={20} />
              <bdi>{name}</bdi>
            </span>
          </div>
          {done ? (
            <p className="kt-story-share-done" role="status">
              <Check size={18} /> {t("Added to your story")}
            </p>
          ) : (
            <>
              <label className="kt-story-share-cap">
                <input
                  value={caption}
                  maxLength={CAPTION_MAX}
                  placeholder={t("Add a caption…")}
                  onChange={(e) => setCaption(e.target.value.slice(0, CAPTION_MAX))}
                />
                <small>
                  {caption.length}/{CAPTION_MAX}
                </small>
              </label>
              {error && <p className="kt-error">{error}</p>}
              <button
                type="button"
                className="kt-btn kt-story-share-post"
                disabled={busy}
                onClick={() => void post()}
              >
                {busy && <LoaderCircle className="spinner" size={17} />}
                {t("Post to story")}
              </button>
              <p className="kt-muted kt-story-share-note">{t("Disappears after 24 hours")}</p>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}
