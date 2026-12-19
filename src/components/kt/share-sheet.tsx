import { canShareNatively, copyText, shareLink } from "@/lib/share";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Link2, Share, Flag, Trash2, Download, Check, CirclePlus } from "lucide-react";
import { videos } from "@/lib/videos.functions";
import type { VideoItem } from "@/lib/videos-schemas";
import { useI18n } from "@/lib/i18n";
import { Sheet } from "./sheet";
import { ProfilePreview } from "../profile-preview";
import { canShareToStory, ShareToStorySheet } from "./story-share";

type Channel = "copy" | "native" | "whatsapp" | "telegram" | "facebook" | "x" | "other";

export function ShareSheet({ video, onClose }: { video: VideoItem | null; onClose: () => void }) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [report, setReport] = useState<string | null>(null);
  // "Add to story" opens its own sheet beside this one (sheets are never nested).
  const [toStory, setToStory] = useState<VideoItem | null>(null);
  const url =
    video && typeof window !== "undefined" ? `${window.location.origin}/video/${video.id}` : "";
  const text = video?.caption.slice(0, 120) || "Kurd Tik";
  const track = (channel: Channel) => {
    if (video) void videos({ data: { op: "share", video: video.id, channel } }).catch(() => {});
  };
  const open = (channel: Channel, href: string) => {
    track(channel);
    window.open(href, "_blank", "noopener,noreferrer");
  };
  const targets: { key: Channel; label: string; color: string; glyph: string; href: string }[] = [
    {
      key: "whatsapp",
      label: "WhatsApp",
      color: "#25D366",
      glyph: "W",
      href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
    },
    {
      key: "telegram",
      label: "Telegram",
      color: "#2AABEE",
      glyph: "T",
      href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
    },
    {
      key: "facebook",
      label: "Facebook",
      color: "#1877F2",
      glyph: "f",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    },
    {
      key: "x",
      label: "X",
      color: "#111",
      glyph: "𝕏",
      href: `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
    },
  ];
  return (
    <>
      <Sheet open={Boolean(video)} onOpenChange={(o) => !o && onClose()} title={t("Share to")}>
        <div className="kt-share-row">
          {canShareToStory(video) && (
            <button
              type="button"
              className="kt-share-target is-story"
              onClick={() => {
                setToStory(video);
                onClose();
              }}
            >
              <span>
                <CirclePlus />
              </span>
              {t("Add to story")}
            </button>
          )}
          <button
            type="button"
            className="kt-share-target"
            onClick={async () => {
              await copyText(url).catch(() => {});
              track("copy");
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            }}
          >
            <span style={{ background: "var(--kt-grad)" }}>{copied ? <Check /> : <Link2 />}</span>
            {t(copied ? "Copied" : "Copy link")}
          </button>
          {targets.map((s) => (
            <button
              key={s.key}
              type="button"
              className="kt-share-target"
              onClick={() => open(s.key, s.href)}
            >
              <span style={{ background: s.color }}>{s.glyph}</span>
              {s.label}
            </button>
          ))}
          {canShareNatively() && (
            <button
              type="button"
              className="kt-share-target"
              onClick={async () => {
                try {
                  await shareLink({ title: "Kurd Tik", text, url });
                  track("native");
                } catch {
                  /* dismissed */
                }
              }}
            >
              <span style={{ background: "#3a3a44" }}>
                <Share />
              </span>
              {t("More")}
            </button>
          )}
        </div>
        <div className="kt-share-actions">
          {video && (
            <a
              className="kt-share-action"
              href={video.video_url}
              download
              target="_blank"
              rel="noreferrer"
            >
              <Download />
              {t("Save video")}
            </a>
          )}
          {video && !video.author.is_self && (
            <button
              type="button"
              className="kt-share-action"
              onClick={() => {
                setReport(video.author.id);
                onClose();
              }}
            >
              <Flag />
              {t("Report")}
            </button>
          )}
          {video?.author.is_self && (
            <button
              type="button"
              className="kt-share-action is-danger"
              onClick={async () => {
                if (!window.confirm(t("Delete this video?"))) return;
                await videos({ data: { op: "delete", video: video.id } }).catch(() => {});
                onClose();
                await cache.invalidateQueries({ queryKey: ["video-feed"] });
                await navigate({ to: "/profile/$userId", params: { userId: video.author.id } });
              }}
            >
              <Trash2 />
              {t("Delete")}
            </button>
          )}
        </div>
      </Sheet>
      <ProfilePreview id={report} onClose={() => setReport(null)} />
      <ShareToStorySheet video={toStory} onClose={() => setToStory(null)} />
    </>
  );
}
