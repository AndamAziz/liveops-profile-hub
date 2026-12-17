import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { Eye, Heart, MessageCircle, Play, Radio, Volume2, VolumeX } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useI18n } from "@/lib/i18n";
import { appPath, rememberAfterAuth, videoFileUrl, type PublicCard } from "@/lib/public-card";
import { BrandMark } from "../brand";
import { AppBadges } from "./app-badges";
import { Avatar } from "./avatar";
import { TickMark } from "./verified";

const storage = String(import.meta.env["VITE_SUPABASE_URL"] ?? "");
const short = (n: number) =>
  new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** Someone signed in on this device goes straight to the app's own page. */
function useOpenInApp(path: string) {
  const router = useRouter();
  useEffect(() => {
    let live = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!live || !data.session) return;
      const { data: fresh } = await supabase.auth.getUser();
      if (live && fresh.user) router.history.replace(path);
    });
    return () => {
      live = false;
    };
  }, [router, path]);
}

/** Sign up / log in, then the app opens the shared thing (Login reads takeAfterAuth). */
function JoinButton({ path, label }: { path: string; label: string }) {
  const { t } = useI18n();
  return (
    <Link to="/auth" className="kt-pub-join" onClick={() => rememberAfterAuth(path)}>
      {t(label)}
    </Link>
  );
}

function Frame({ path, children }: { path: string; children: ReactNode }) {
  const { t } = useI18n();
  useOpenInApp(path);
  return (
    <div className="kt-pub">
      <header className="kt-pub-top">
        <Link to="/" className="kt-pub-brand" aria-label="Kurd Tik">
          <BrandMark size={32} />
          <span className="kt-wordmark">
            Kurd<span>Tik</span>
          </span>
        </Link>
        <Link to="/auth" className="kt-pub-login" onClick={() => rememberAfterAuth(path)}>
          {t("Sign in")}
        </Link>
      </header>
      <main className="kt-pub-main">{children}</main>
      <footer className="kt-pub-foot">
        <AppBadges compact />
      </footer>
    </div>
  );
}

function Missing({ text }: { text: string }) {
  const { t } = useI18n();
  return (
    <div className="kt-pub-missing">
      <BrandMark size={64} />
      <h1>{t(text)}</h1>
      <Link to="/auth" className="kt-pub-join">
        {t("Open Kurd Tik")}
      </Link>
    </div>
  );
}

function Name({ name, verified }: { name: string; verified: boolean }) {
  return (
    <span className="kt-pub-name">
      <span dir="auto">{name}</span>
      {verified && <TickMark size={15} />}
    </span>
  );
}

/** A shared video for someone without an account: it plays, the rest needs an account. */
export function PublicVideoPage({ card, id }: { card: PublicCard | null; id: string }) {
  const { t } = useI18n();
  const path = appPath("video", id);
  const video = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  if (!card || card.kind !== "video")
    return (
      <Frame path={path}>
        <Missing text="This video isn't available" />
      </Frame>
    );
  const author = card.author;
  const name = author.display_name || author.username || "";
  const toggle = () => {
    const el = video.current;
    if (!el) return;
    if (el.muted) {
      el.muted = false;
      setMuted(false);
      void el.play().catch(() => {});
      return;
    }
    if (el.paused) void el.play().catch(() => {});
    else el.pause();
  };
  return (
    <Frame path={path}>
      <article className="kt-pub-video">
        <div className="kt-pub-player">
          <video
            ref={video}
            src={videoFileUrl(storage, card.video_path) ?? undefined}
            poster={videoFileUrl(storage, card.thumb_path) ?? undefined}
            playsInline
            autoPlay
            muted={muted}
            loop
            preload="metadata"
            onClick={toggle}
            onPlay={() => setPaused(false)}
            onPause={() => setPaused(true)}
          />
          {paused && (
            <span className="kt-pub-play" aria-hidden="true">
              <Play size={44} fill="currentColor" />
            </span>
          )}
          <button
            type="button"
            className="kt-pub-sound"
            aria-label={t(muted ? "Tap to hear" : "Mute")}
            onClick={toggle}
          >
            {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
          <div className="kt-pub-caption">
            <Link to="/u/$userId" params={{ userId: author.id }} className="kt-pub-author">
              <Avatar src={author.avatar_url} name={name} size={40} />
              <Name name={name} verified={author.verified} />
            </Link>
            {card.caption && <p dir="auto">{card.caption}</p>}
          </div>
        </div>
        <div className="kt-pub-stats">
          <span>
            <Heart size={18} /> {short(card.likes)}
          </span>
          <span>
            <MessageCircle size={18} /> {short(card.comments)}
          </span>
          <span>
            <Eye size={18} /> {short(card.views)}
          </span>
        </div>
        <div className="kt-pub-cta">
          <p>{t("Sign up to like, comment and follow")}</p>
          <JoinButton path={path} label="Sign up or log in" />
        </div>
      </article>
    </Frame>
  );
}

/** A shared profile: picture, numbers, bio and the newest public videos. */
export function PublicProfilePage({ card, id }: { card: PublicCard | null; id: string }) {
  const { t } = useI18n();
  const path = appPath("profile", id);
  if (!card || card.kind !== "profile")
    return (
      <Frame path={path}>
        <Missing text="This account isn't available" />
      </Frame>
    );
  const name = card.display_name || card.username || "";
  return (
    <Frame path={path}>
      <article className="kt-pub-profile">
        {card.cover_url && (
          <img className="kt-pub-cover" src={card.cover_url} alt="" loading="lazy" />
        )}
        <div className="kt-pub-head">
          {card.live_room_id ? (
            <Link
              to="/l/$roomId"
              params={{ roomId: card.live_room_id }}
              className="kt-pub-face is-live"
            >
              <Avatar src={card.avatar_url} name={name} size={96} live />
              <i>LIVE</i>
            </Link>
          ) : (
            <span className="kt-pub-face">
              <Avatar src={card.avatar_url} name={name} size={96} />
            </span>
          )}
          <h1>
            <Name name={name} verified={card.verified} />
          </h1>
          {card.username && <p className="kt-pub-user">@{card.username}</p>}
          <dl className="kt-pub-counts">
            <div>
              <dt>{t("Following")}</dt>
              <dd>{short(card.following)}</dd>
            </div>
            <div>
              <dt>{t("Followers")}</dt>
              <dd>{short(card.followers)}</dd>
            </div>
            <div>
              <dt>{t("Likes")}</dt>
              <dd>{short(card.likes)}</dd>
            </div>
          </dl>
          {card.bio && (
            <p className="kt-pub-bio" dir="auto">
              {card.bio}
            </p>
          )}
          <JoinButton path={path} label="Follow on Kurd Tik" />
        </div>
        {card.private ? (
          <p className="kt-pub-note">{t("This account is private")}</p>
        ) : card.videos.length ? (
          <ul className="kt-pub-grid">
            {card.videos.map((v) => (
              <li key={v.id}>
                <Link to="/v/$videoId" params={{ videoId: v.id }}>
                  {v.thumb_path ? (
                    <img src={videoFileUrl(storage, v.thumb_path) ?? ""} alt="" loading="lazy" />
                  ) : (
                    <span className="kt-pub-thumb" />
                  )}
                  <span className="kt-pub-views">
                    <Play size={13} fill="currentColor" /> {short(v.views)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </article>
    </Frame>
  );
}

/** A shared LIVE: who is LIVE and how many watch; watching needs an account. */
export function PublicLivePage({ card, id }: { card: PublicCard | null; id: string }) {
  const { t } = useI18n();
  const path = appPath("room", id);
  if (!card || card.kind !== "room")
    return (
      <Frame path={path}>
        <Missing text="This LIVE isn't available" />
      </Frame>
    );
  const host = card.host;
  const name = host.display_name || host.username || "";
  const backdrop = card.background_url ?? host.avatar_url;
  return (
    <Frame path={path}>
      <article className="kt-pub-live">
        {backdrop && <img className="kt-pub-live-bg" src={backdrop} alt="" />}
        <div className="kt-pub-live-card">
          <span className={`kt-pub-face ${card.live ? "is-live" : ""}`}>
            <Avatar src={host.avatar_url} name={name} size={112} live={card.live} />
            {card.live && <i>LIVE</i>}
          </span>
          <h1>
            <Name name={name} verified={host.verified} />
          </h1>
          {card.title && (
            <p className="kt-pub-live-title" dir="auto">
              {card.title}
            </p>
          )}
          {card.live ? (
            <>
              <p className="kt-pub-live-stats">
                <Radio size={16} /> {short(card.viewers)} {t("watching")} · <Heart size={15} />{" "}
                {short(card.likes)}
              </p>
              <JoinButton path={path} label="Sign up to watch this LIVE" />
            </>
          ) : (
            <>
              <p className="kt-pub-live-stats">{t("This LIVE has ended")}</p>
              <Link to="/u/$userId" params={{ userId: host.id }} className="kt-pub-join">
                {t("See profile")}
              </Link>
            </>
          )}
        </div>
      </article>
    </Frame>
  );
}
