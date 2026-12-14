import { useLiveHosts } from "@/lib/live-hosts";
import { useMemo, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, Send, Trash2, X, MessageCircleOff } from "lucide-react";
import { videos } from "@/lib/videos.functions";
import { commentsQuery, compactNumber, timeAgo } from "@/lib/video-queries";
import type { VideoComment, VideoItem } from "@/lib/videos-schemas";
import { useI18n } from "@/lib/i18n";
import { Sheet } from "./sheet";
import { Avatar } from "./avatar";
import { LevelBadge } from "../level-badge";

const QUICK = ["❤️", "😂", "🔥", "👏", "😍", "🥹", "💯", "☀️"];

export function CommentsSheet({
  video,
  onClose,
}: {
  video: VideoItem | null;
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <Sheet
      open={Boolean(video)}
      onOpenChange={(o) => !o && onClose()}
      title={video ? `${compactNumber(video.comments_count)} ${t("Comments")}` : t("Comments")}
      className="kt-sheet-tall"
    >
      {video && <CommentsBody video={video} />}
    </Sheet>
  );
}

function CommentsBody({ video }: { video: VideoItem }) {
  const { t, locale } = useI18n();
  const cache = useQueryClient();
  const query = useInfiniteQuery(commentsQuery(video.id));
  const liveHosts = useLiveHosts();
  const [body, setBody] = useState("");
  const [reply, setReply] = useState<VideoComment | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [likes, setLikes] = useState<Record<string, boolean>>({});
  const list = useMemo(() => {
    const all = query.data?.pages.flatMap((p) => p.comments) ?? [];
    const top = all.filter((c) => !c.parent_id || !all.some((p) => p.id === c.parent_id));
    return top.flatMap((c) => [
      c,
      ...all
        .filter((r) => r.parent_id === c.id)
        .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)),
    ]);
  }, [query.data]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      await videos({
        data: {
          op: "comment",
          video: video.id,
          body: body.trim(),
          ...(reply ? { parent: reply.parent_id ?? reply.id } : {}),
        },
      });
      setBody("");
      setReply(null);
      await cache.invalidateQueries({ queryKey: ["video-comments", video.id] });
    } catch (e) {
      setError(e instanceof Error ? t(e.message) : t("Try again"));
    } finally {
      setBusy(false);
    }
  }
  const ready = query.data?.pages[0]?.ready ?? true;
  return (
    <div className="kt-comments">
      <div className="kt-comments-list">
        {query.isPending && <p className="kt-muted kt-center">{t("Loading…")}</p>}
        {!query.isPending && list.length === 0 && (
          <div className="kt-empty-mini">
            <MessageCircleOff />
            <p>{ready ? t("Be the first to comment") : t("Short videos are not set up yet")}</p>
          </div>
        )}
        {list.map((c) => {
          const liked = likes[c.id] ?? c.liked;
          const count = c.likes_count + (liked === c.liked ? 0 : liked ? 1 : -1);
          return (
            <div key={c.id} className={`kt-comment ${c.parent_id ? "is-reply" : ""}`}>
              <Link to="/profile/$userId" params={{ userId: c.author.id }}>
                <Avatar
                  src={c.author.avatar_url}
                  name={c.author.display_name}
                  size={c.parent_id ? 28 : 36}
                  live={liveHosts.has(c.author.id)}
                />
              </Link>
              <div className="kt-comment-main">
                <span className="kt-comment-name">
                  {c.author.display_name || c.author.username}
                  <LevelBadge level={c.author.level} userId={c.author.id} />
                  {c.author.id === video.author.id && (
                    <em className="kt-creator">{t("Creator")}</em>
                  )}
                </span>
                <p>{c.body}</p>
                <span className="kt-comment-meta">
                  {timeAgo(c.created_at, locale)}
                  <button type="button" onClick={() => setReply(c)}>
                    {t("Reply")}
                  </button>
                  {c.can_delete && (
                    <button
                      type="button"
                      aria-label={t("Delete")}
                      onClick={async () => {
                        await videos({ data: { op: "comment_delete", comment: c.id } }).catch(
                          () => {},
                        );
                        await cache.invalidateQueries({ queryKey: ["video-comments", video.id] });
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </span>
              </div>
              <button
                type="button"
                className={`kt-comment-like ${liked ? "is-liked" : ""}`}
                aria-pressed={liked}
                aria-label={t("Like")}
                onClick={() => {
                  setLikes((m) => ({ ...m, [c.id]: !liked }));
                  void videos({ data: { op: "comment_like", comment: c.id, like: !liked } }).catch(
                    () => setLikes((m) => ({ ...m, [c.id]: liked })),
                  );
                }}
              >
                <Heart size={16} fill={liked ? "currentColor" : "none"} />
                <span>{count > 0 ? compactNumber(count) : ""}</span>
              </button>
            </div>
          );
        })}
        {query.hasNextPage && (
          <button type="button" className="kt-link-btn" onClick={() => query.fetchNextPage()}>
            {t("Show more")}
          </button>
        )}
      </div>
      {video.allow_comments ? (
        <form className="kt-comment-form" onSubmit={submit}>
          <div className="kt-quick">
            {QUICK.map((q) => (
              <button key={q} type="button" onClick={() => setBody((b) => b + q)}>
                {q}
              </button>
            ))}
          </div>
          {reply && (
            <div className="kt-replying">
              {t("Reply")} · {reply.author.display_name || reply.author.username}
              <button type="button" aria-label={t("Cancel")} onClick={() => setReply(null)}>
                <X size={14} />
              </button>
            </div>
          )}
          <div className="kt-comment-input">
            <input
              value={body}
              maxLength={500}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t("Add comment…")}
              aria-label={t("Comment")}
            />
            <button type="submit" disabled={!body.trim() || busy} aria-label={t("Send")}>
              <Send size={18} />
            </button>
          </div>
          {error && (
            <p role="alert" className="kt-error">
              {error}
            </p>
          )}
        </form>
      ) : (
        <p className="kt-muted kt-center kt-pad">{t("Comments disabled")}</p>
      )}
    </div>
  );
}
