import { Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, LoaderCircle, Play } from "lucide-react";
import { ProfileBody } from "../community-account";
import { FollowListPage } from "./follow-list";
import { Avatar } from "./avatar";
import { directoryQuery, profileQuery } from "@/lib/community-queries";
import { creatorStatsQuery } from "@/lib/video-queries";
import type { LayerView } from "@/lib/room-layer";
import type { VideoItem } from "@/lib/videos-schemas";
import { useRoomLayer } from "@/lib/room-layer";
import { useI18n } from "@/lib/i18n";

/**
 * TikTok style: inside a LIVE, a profile (and its following lists and videos) opens in this layer
 * over the room instead of a new page. The room stays mounted underneath, so the LIVE keeps
 * playing, its sound keeps going and a mic guest keeps their seat. Back steps back through the
 * layer, and Back on the first view returns to the LIVE (no extra button).
 */
export function RoomLayer({ stack, onBack }: { stack: LayerView[]; onBack: () => void }) {
  const top = stack[stack.length - 1];
  if (!top || typeof document === "undefined") return null;
  const key = `${stack.length}:${top.kind}:${top.kind === "video" ? top.video.id : top.id}`;
  return createPortal(
    <div className={`kt-room-layer is-${top.kind}`} role="dialog" aria-label="Profile">
      <Suspense fallback={<Spinner />}>
        {top.kind === "profile" ? (
          <LayerProfile key={key} id={top.id} onBack={onBack} />
        ) : top.kind === "follows" ? (
          <LayerFollows key={key} view={top} onBack={onBack} />
        ) : (
          <LayerVideo key={key} video={top.video} onBack={onBack} />
        )}
      </Suspense>
    </div>,
    document.body,
  );
}

function Spinner() {
  return (
    <div className="kt-room-layer-wait">
      <LoaderCircle className="spinner" size={28} />
    </div>
  );
}

function BackButton({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  return (
    <button type="button" className="kt-room-layer-back" aria-label={t("Back")} onClick={onBack}>
      <ArrowLeft size={23} className="rtl:rotate-180" />
    </button>
  );
}

function LayerProfile({ id, onBack }: { id: string; onBack: () => void }) {
  const person = useQuery(profileQuery(id));
  const p = person.data?.profiles.find((v) => v.id === id);
  const body = useRef<HTMLDivElement>(null);
  return (
    <>
      <header className="kt-room-layer-head">
        <BackButton onBack={onBack} />
        <strong dir="auto">{p?.username || p?.display_name || ""}</strong>
        <span className="kt-room-layer-gap" aria-hidden="true" />
      </header>
      <div className="kt-room-layer-body" ref={body}>
        <ProfileBody id={id} />
      </div>
    </>
  );
}

function LayerFollows({
  view,
  onBack,
}: {
  view: Extract<LayerView, { kind: "follows" }>;
  onBack: () => void;
}) {
  const layer = useRoomLayer();
  const me = useSuspenseQuery(directoryQuery());
  const profile = useQuery(profileQuery(view.id));
  const stats = useQuery(creatorStatsQuery(view.id));
  const p = profile.data?.profiles.find((x) => x.id === view.id);
  return (
    <div className="kt-room-layer-body">
      <FollowListPage
        userId={view.id}
        selfId={me.data.self.id}
        tab={view.tab}
        onTab={(tab) => layer?.open({ kind: "follows", id: view.id, tab })}
        onBack={onBack}
        title={p?.username || p?.display_name || ""}
        counts={{
          following: stats.data?.following ?? 0,
          followers: stats.data?.followers ?? p?.followers_count ?? 0,
        }}
        headEnd={<span aria-hidden="true" />}
      />
    </div>
  );
}

/** A short video played over the LIVE (tap to pause), with its author and caption. */
function LayerVideo({ video, onBack }: { video: VideoItem; onBack: () => void }) {
  const layer = useRoomLayer();
  const ref = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Autoplay with sound may be refused before a touch: then it starts muted.
    el.play().catch(() => {
      el.muted = true;
      void el.play().catch(() => setPaused(true));
    });
  }, []);
  const name = video.author.display_name || video.author.username || "";
  return (
    <div className="kt-room-layer-video">
      <video
        ref={ref}
        src={video.video_url}
        poster={video.thumb_url ?? undefined}
        playsInline
        loop
        onClick={() => {
          const el = ref.current;
          if (!el) return;
          if (el.paused) {
            el.muted = false;
            void el.play();
            setPaused(false);
          } else {
            el.pause();
            setPaused(true);
          }
        }}
      />
      {paused && (
        <span className="kt-room-layer-play" aria-hidden="true">
          <Play size={54} fill="currentColor" />
        </span>
      )}
      <header className="kt-room-layer-head is-over">
        <BackButton onBack={onBack} />
        <span />
        <span className="kt-room-layer-gap" aria-hidden="true" />
      </header>
      <footer className="kt-room-layer-meta">
        <button type="button" onClick={() => layer?.open({ kind: "profile", id: video.author.id })}>
          <Avatar src={video.author.avatar_url} name={name} size={36} />
          <strong dir="auto">{name}</strong>
        </button>
        {video.caption && <p dir="auto">{video.caption}</p>}
      </footer>
    </div>
  );
}
