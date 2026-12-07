import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import {
  Gift,
  Send,
  Heart,
  Share2,
  Users,
  Settings,
  X,
  Swords,
  Crown,
  Coins,
  Power,
  LoaderCircle,
  Plus,
  Check,
  Smile,
  Mic,
  UserRound,
  MicOff,
  Ban,
  ShieldCheck,
  UserPlus,
  ChevronDown,
} from "lucide-react";
import {
  authenticatedApi,
  directoryQuery,
  presentationSchema,
  roomQuery,
} from "@/lib/community-queries";
import { community } from "@/lib/community.functions";
import {
  ACTIVE_BATTLE_PHASES,
  pkInboxQuery,
  roomExtrasQuery,
  seatAction,
  type Seat,
} from "@/lib/live-room";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { useI18n } from "@/lib/i18n";
import { UserShell } from "./user-shell";
import { ProfilePreview } from "./profile-preview";
import { LevelBadge } from "./level-badge";
import { GiftArt } from "./gift-art";
import { Switch } from "./ui/switch";
import { Avatar } from "./kt/avatar";
import { Sheet } from "./kt/sheet";
import { LiveStage, type StageMember } from "./kt/live-stage";
import { HostSeatPanel, SeatInvitePrompt, ViewerSeatPanel } from "./kt/room-seats";
import { PkIncoming, PkPanel, pkInvites, usePkSearch } from "./kt/room-pk";
import { compactNumber } from "@/lib/video-queries";
import type { LiveSnapshot } from "@/lib/phase3-schemas";

const catalogSchema = z.object({
  gifts: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      coin_cost: z.number(),
      art_key: z.string(),
      rarity: z.string(),
      animation_type: z.string(),
    }),
  ),
});

const QUICK_EMOJI = ["❤️", "😂", "🔥", "👏", "😍", "🌹", "💯", "🙏"];

type GiftBanner = {
  key: string;
  sender: string;
  senderId: string;
  level: number | null;
  name: string;
  art: string;
  count: number;
  at: number;
};
type BigGift = { id: string; name: string; art: string; sender: string; type: string };

/** Subscribes a host to their private battle channel so requests arrive at once. */
function HostChannel({ selfId }: { selfId: string }) {
  useLiveUpdates(`host:${selfId}`, "community");
  return null;
}

export function CommunityRoom({ roomId }: { roomId: string }) {
  const query = useSuspenseQuery(roomQuery(roomId));
  const { data: directory } = useSuspenseQuery(directoryQuery());
  const data = query.data;
  const p = presentationSchema.parse(data.presentation);
  const selfId = directory.self.id;
  const { t, locale } = useI18n();
  const cache = useQueryClient();
  const navigate = useNavigate();
  useLiveUpdates(`room:${roomId}`, "community");
  const extras = useQuery(roomExtrasQuery(roomId));
  const inbox = useQuery(pkInboxQuery(p.is_host));
  const search = usePkSearch(roomId, inbox.data, selfId);
  const [profile, setProfile] = useState<string | null>(null);
  const [actionsFor, setActionsFor] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [sheet, setSheet] = useState<"" | "gift" | "seats" | "pk" | "viewers" | "settings">("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [typing, setTyping] = useState(false);
  const [now, setNow] = useState(0);
  const [followBusy, setFollowBusy] = useState(false);
  const messageKey = useRef<string | null>(null);
  const eventCursor = useRef<number | null>(null);
  const [banners, setBanners] = useState<GiftBanner[]>([]);
  const [bigGift, setBigGift] = useState<BigGift | null>(null);
  const bigQueue = useRef<BigGift[]>([]);
  const [hearts, setHearts] = useState<{ id: number; dx: number; hue: number }[]>([]);
  const chatEnd = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const seats = extras.data?.seats ?? [];
  const activeSeats = seats.filter((s) => s.status === "active");
  const mySeat = seats.find(
    (s) => s.user_id === selfId && ["requested", "invited", "active"].includes(s.status),
  );
  const pendingRequests = seats.filter((s) => s.status === "requested").length;
  const battle =
    data.battle && (ACTIVE_BATTLE_PHASES as readonly string[]).includes(data.battle.phase)
      ? data.battle
      : null;
  const { incoming, skew } = pkInvites(inbox.data, selfId, now || Date.now());

  useEffect(() => {
    let gone = false;
    void authenticatedApi("rooms/action", { action: "join", roomId }).catch(() => {});
    const timer = setInterval(() => {
      if (!gone)
        void authenticatedApi("rooms/action", { action: "heartbeat", roomId }).catch(() => {});
    }, 30000);
    return () => {
      gone = true;
      clearInterval(timer);
      void authenticatedApi("rooms/action", { action: "leave", roomId }).catch(() => {});
    };
  }, [roomId]);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Gift events: small gifts stack as TikTok-style banners with a combo count; big ones play
  // one at a time over the whole stage.
  useEffect(() => {
    if (eventCursor.current === null) {
      eventCursor.current = data.eventCursor;
      return;
    }
    let gone = false;
    void authenticatedApi(`rooms/events?roomId=${roomId}&after=${eventCursor.current}`)
      .then((raw) => {
        const events = z
          .object({
            nextCursor: z.number(),
            events: z.array(
              z.object({ event_type: z.string(), payload: z.record(z.string(), z.unknown()) }),
            ),
          })
          .parse(raw);
        if (gone) return;
        eventCursor.current = events.nextCursor;
        const gifts = events.events.filter((e) => e.event_type === "gift_sent");
        if (!gifts.length) return;
        const at = Date.now();
        setBanners((list) => {
          let next = [...list];
          for (const g of gifts) {
            const senderId = String(g.payload["senderId"] ?? "");
            const name = String(g.payload["giftName"] ?? "");
            const quantity = Number(g.payload["quantity"] ?? 1) || 1;
            const key = `${senderId}:${name}`;
            const found = next.find((b) => b.key === key);
            if (found)
              next = [
                ...next.filter((b) => b.key !== key),
                { ...found, count: found.count + quantity, at },
              ];
            else
              next.push({
                key,
                senderId,
                name,
                sender: String(g.payload["senderName"] ?? ""),
                level: typeof g.payload["level"] === "number" ? g.payload["level"] : null,
                art: String(g.payload["artKey"] ?? "gift"),
                count: quantity,
                at,
              });
          }
          return next.slice(-2);
        });
        for (const g of gifts) {
          const type = String(g.payload["animationType"] ?? "small");
          if (type === "fullscreen" || type === "medium")
            bigQueue.current.push({
              id: String(g.payload["eventId"] ?? Math.random()),
              type,
              name: String(g.payload["giftName"] ?? ""),
              art: String(g.payload["artKey"] ?? "gift"),
              sender: String(g.payload["senderName"] ?? ""),
            });
        }
        setBigGift((current) => current ?? bigQueue.current.shift() ?? null);
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [data.eventCursor, roomId]);
  useEffect(() => {
    if (!banners.length) return;
    const timer = setTimeout(() => {
      const cutoff = Date.now() - 3500;
      setBanners((list) => list.filter((b) => b.at > cutoff));
    }, 3600);
    return () => clearTimeout(timer);
  }, [banners]);
  useEffect(() => {
    if (!bigGift) return;
    const timer = setTimeout(
      () => setBigGift(bigQueue.current.shift() ?? null),
      bigGift.type === "fullscreen" ? 4000 : 2600,
    );
    return () => clearTimeout(timer);
  }, [bigGift]);
  useEffect(() => {
    chatEnd.current?.scrollIntoView({ block: "end" });
  }, [data.messages.length]);

  async function send(e?: FormEvent) {
    e?.preventDefault();
    if (!message.trim() || busy) return;
    setBusy(true);
    setError("");
    messageKey.current ??= crypto.randomUUID();
    try {
      await authenticatedApi("live/interactions", {
        op: "chat",
        roomId,
        body: message,
        idempotencyKey: messageKey.current,
      });
      setMessage("");
      messageKey.current = null;
      await query.refetch();
    } catch (e) {
      setError(e instanceof Error ? t(e.message) : t("Try again"));
    } finally {
      setBusy(false);
    }
  }
  async function control(action: string, extra: Record<string, unknown> = {}) {
    try {
      await authenticatedApi("live/interactions", { op: "control", roomId, action, ...extra });
      await query.refetch();
      return true;
    } catch {
      setError(t("Try again"));
      return false;
    }
  }
  function burst() {
    const id = Date.now() + Math.random();
    setHearts((h) => [
      ...h.slice(-18),
      { id, dx: Math.round(Math.random() * 80 - 40), hue: Math.round(Math.random() * 60) },
    ]);
    setTimeout(() => setHearts((h) => h.filter((x) => x.id !== id)), 1800);
  }
  function like() {
    burst();
    if (!p.liked) void control("like");
  }
  async function follow() {
    setFollowBusy(true);
    try {
      await community({ data: { op: "social", action: "follow", target: data.room.host_id } });
      await cache.invalidateQueries({ queryKey: ["community-room", roomId, "extras"] });
    } catch {
      setError(t("Try again"));
    } finally {
      setFollowBusy(false);
    }
  }
  async function share() {
    const url = `${window.location.origin}/room/${roomId}`;
    try {
      if (navigator.share) await navigator.share({ title: data.room.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setError(t("Link copied"));
      }
    } catch {
      /* dismissed */
    }
  }
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(""), 3500);
    return () => clearTimeout(timer);
  }, [error]);

  const hostMember: StageMember = {
    id: data.room.host_id,
    name: p.host_name || p.host_username || "",
    avatar: p.host_avatar,
  };
  const guestMembers: StageMember[] = activeSeats.map((s) => ({
    id: s.user_id,
    name: s.name || s.username || "",
    avatar: s.avatar_url,
    muted: s.host_muted,
  }));
  const publishing = p.is_host || mySeat?.status === "active";
  const openProfile = (id: string) => {
    if (p.can_moderate && id !== selfId && id !== data.room.host_id) setActionsFor(id);
    else setProfile(id);
  };
  const gifters = extras.data?.gifters ?? [];
  const showFollow = !p.is_host && extras.data && !extras.data.following;

  return (
    <UserShell immersive>
      {p.is_host && <HostChannel selfId={selfId} />}
      <div className={`kt-room ${battle ? "has-battle" : ""}`}>
        <div className="kt-room-stage">
          <div
            className={`kt-room-media ${battle ? "is-battle" : ""} ${!battle && guestMembers.length ? "has-guests" : ""}`}
            onDoubleClick={like}
          >
            {battle ? (
              <BattleView
                battle={battle}
                roomId={roomId}
                selfId={selfId}
                now={now}
                offset={Date.parse(data.serverTime) - query.dataUpdatedAt}
                hostAvatar={p.host_avatar}
                onProfile={setProfile}
              />
            ) : (
              <LiveStage
                roomId={roomId}
                host={hostMember}
                guests={guestMembers}
                selfId={selfId}
                publishing={publishing}
                startCamera={p.is_host || mySeat?.media === "video"}
                hostMuted={!p.is_host && Boolean(mySeat?.host_muted)}
                onLeaveSeat={
                  !p.is_host && mySeat?.status === "active"
                    ? () =>
                        void seatAction(roomId, "leave")
                          .then(() =>
                            cache.invalidateQueries({ queryKey: ["community-room", roomId] }),
                          )
                          .catch(() => setError(t("Try again")))
                    : undefined
                }
                onSelect={openProfile}
              />
            )}
          </div>
          <div className="kt-room-shade" />

          <header className="kt-room-top">
            <div className="kt-room-host">
              <button
                type="button"
                className="kt-room-host-id"
                onClick={() => setProfile(data.room.host_id)}
              >
                <Avatar src={p.host_avatar} name={p.host_name} size={34} />
                <span>
                  <strong>{p.host_name || p.host_username}</strong>
                  <small>
                    <Heart size={10} fill="currentColor" /> {compactNumber(p.likes, locale)}
                  </small>
                </span>
              </button>
              {showFollow && (
                <button
                  type="button"
                  className="kt-room-follow"
                  disabled={followBusy}
                  onClick={() => void follow()}
                  aria-label={t("Follow")}
                >
                  {followBusy ? <LoaderCircle className="spinner" size={14} /> : <Plus size={15} />}
                  <span>{t("Follow")}</span>
                </button>
              )}
              {!p.is_host && extras.data?.following && (
                <span className="kt-room-following" title={t("Following")}>
                  <Check size={14} />
                </span>
              )}
            </div>
            <div className="kt-room-top-end">
              {gifters.length > 0 && (
                <div className="kt-room-gifters">
                  {gifters.slice(0, 3).map((g, i) => (
                    <button
                      key={g.user_id}
                      type="button"
                      className={`rank-${i + 1}`}
                      title={`${g.name} · ${g.coins.toLocaleString()}`}
                      onClick={() => setProfile(g.user_id)}
                    >
                      <Avatar src={g.avatar_url} name={g.name} size={30} />
                      <em>{i + 1}</em>
                    </button>
                  ))}
                </div>
              )}
              <button type="button" className="kt-room-viewers" onClick={() => setSheet("viewers")}>
                <UserRound size={14} />
                {compactNumber(data.viewerCount, locale)}
              </button>
              <Link to="/live" className="kt-room-icon" aria-label={t("Close")}>
                <X size={20} />
              </Link>
            </div>
          </header>
          <div className="kt-room-title">
            <span className="kt-live-badge">LIVE</span>
            <span className="kt-room-title-text">{data.room.title}</span>
            {activeSeats.length > 0 && (
              <button type="button" className="kt-room-chip" onClick={() => setSheet("seats")}>
                <Mic size={12} /> {activeSeats.length}/{extras.data?.capacity ?? 10}
              </button>
            )}
            {p.can_moderate && (
              <button
                type="button"
                className="kt-room-chip"
                title={t("Room controls")}
                aria-label={t("Room controls")}
                onClick={() => setSheet("settings")}
              >
                <Settings size={13} />
              </button>
            )}
          </div>

          <div className="kt-gift-banners" aria-live="polite">
            {banners.map((b) => (
              <div key={`${b.key}:${b.at}`} className="kt-gift-banner">
                <button type="button" onClick={() => setProfile(b.senderId)}>
                  <Avatar src={null} name={b.sender} size={34} />
                </button>
                <span>
                  <strong>{b.sender}</strong>
                  <small>
                    {t("sent")} {b.name}
                  </small>
                </span>
                <span className="kt-gift-banner-art">
                  <GiftArt artKey={b.art} rarity="legendary" />
                </span>
                <b className="kt-gift-combo">x{b.count}</b>
              </div>
            ))}
          </div>

          {bigGift && (
            <div key={bigGift.id} className={`kt-gift-fx fx-${bigGift.type}`} role="status">
              <span className="kt-gift-fx-art">
                <GiftArt artKey={bigGift.art} rarity="legendary" />
              </span>
              <span className="kt-gift-fx-text">
                <strong>{bigGift.sender}</strong>
                <small>
                  {t("sent")} {bigGift.name}
                </small>
              </span>
            </div>
          )}

          <div className="kt-hearts" aria-hidden="true">
            {hearts.map((h) => (
              <Heart
                key={h.id}
                fill="currentColor"
                style={{ ["--dx" as string]: `${h.dx}px`, color: `oklch(0.7 0.22 ${10 + h.hue})` }}
              />
            ))}
          </div>

          <section className={`kt-room-chat ${typing ? "is-open" : ""}`} aria-label={t("Comments")}>
            <div className="kt-room-chat-welcome">
              {t("Welcome to Kurd Tik LIVE! Be kind and respect the community guidelines.")}
            </div>
            {data.messages.map((m) => (
              <div key={m.id} className="kt-room-msg">
                <button type="button" onClick={() => openProfile(m.user_id)}>
                  <Avatar src={m.avatar_url ?? null} name={m.name} size={28} />
                </button>
                <div>
                  <button
                    type="button"
                    className="kt-room-msg-name"
                    onClick={() => openProfile(m.user_id)}
                  >
                    <LevelBadge level={m.level} />
                    {m.user_id === data.room.host_id && (
                      <span className="kt-room-tag">{t("Host")}</span>
                    )}
                    <span>{m.name}</span>
                  </button>
                  <p>{m.body}</p>
                </div>
              </div>
            ))}
            <div ref={chatEnd} />
          </section>

          {mySeat?.status === "invited" && (
            <SeatInvitePrompt key={mySeat.id} roomId={roomId} seat={mySeat} />
          )}
          {p.is_host && !search.searching && incoming[0] && (
            <PkIncoming
              key={incoming[0].id}
              battle={incoming[0]}
              selfId={selfId}
              skew={skew}
              onProfile={setProfile}
            />
          )}

          <footer className={`kt-room-bar ${typing ? "is-typing" : ""}`}>
            {typing && p.comments_enabled && (
              <div className="kt-room-emoji">
                {QUICK_EMOJI.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onMouseDown={(ev) => ev.preventDefault()}
                    onClick={() => {
                      setMessage((m) => (m + e).slice(0, 500));
                      messageKey.current = null;
                      input.current?.focus();
                    }}
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}
            <form onSubmit={send} className="kt-room-input">
              <input
                ref={input}
                value={message}
                maxLength={500}
                disabled={!p.comments_enabled}
                aria-label={t("Comment")}
                placeholder={t(p.comments_enabled ? "Type…" : "Comments disabled")}
                onFocus={() => setTyping(true)}
                onBlur={() => setTyping(false)}
                onChange={(e) => {
                  setMessage(e.target.value);
                  messageKey.current = null;
                }}
              />
              {message.trim() ? (
                <button
                  type="submit"
                  disabled={busy || !p.comments_enabled}
                  title={t("Send")}
                  aria-label={t("Send")}
                  onMouseDown={(ev) => ev.preventDefault()}
                >
                  {busy ? <LoaderCircle className="spinner" size={16} /> : <Send size={16} />}
                </button>
              ) : (
                <Smile size={20} className="kt-room-input-icon" aria-hidden="true" />
              )}
            </form>
            {!typing && (
              <>
                <button
                  type="button"
                  className={`kt-room-round kt-room-guests ${mySeat?.status === "active" ? "is-on" : ""}`}
                  title={t("Guests")}
                  aria-label={t("Guests")}
                  onClick={() => setSheet("seats")}
                >
                  <Users size={21} />
                  {p.is_host && pendingRequests > 0 && <em>{pendingRequests}</em>}
                </button>
                {p.is_host && !inbox.isError ? (
                  <button
                    type="button"
                    className={`kt-room-round kt-room-pk ${search.searching ? "is-on" : ""}`}
                    title={t("PK Battles")}
                    aria-label={t("PK Battles")}
                    onClick={() => setSheet("pk")}
                  >
                    <Swords size={21} />
                    {incoming.length > 0 && <em>{incoming.length}</em>}
                  </button>
                ) : (
                  !p.is_host && (
                    <button
                      type="button"
                      className="kt-room-round kt-room-gift"
                      title={t("Gift")}
                      aria-label={t("Gift")}
                      onClick={() => setSheet("gift")}
                    >
                      <Gift size={22} />
                    </button>
                  )
                )}
                <button
                  type="button"
                  className="kt-room-round"
                  aria-label={t("Share")}
                  title={t("Share")}
                  onClick={() => void share()}
                >
                  <Share2 size={20} />
                </button>
                {p.is_host ? (
                  <button
                    type="button"
                    className="kt-room-round kt-room-end"
                    title={t("End room")}
                    aria-label={t("End room")}
                    onClick={async () => {
                      if (!window.confirm(t("End this LIVE?"))) return;
                      try {
                        await authenticatedApi("live/interactions", { op: "end_room", roomId });
                        await navigate({ to: "/studio" });
                      } catch {
                        setError(t("Try again"));
                      }
                    }}
                  >
                    <Power size={20} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className={`kt-room-round kt-room-like ${p.liked ? "is-liked" : ""}`}
                    aria-label={t("Like")}
                    aria-pressed={p.liked}
                    title={t("Like")}
                    onClick={like}
                  >
                    <Heart size={22} fill={p.liked ? "currentColor" : "none"} />
                  </button>
                )}
              </>
            )}
          </footer>
          {error && (
            <p role="alert" className="kt-room-error">
              {error}
            </p>
          )}
        </div>
      </div>
      <ProfilePreview id={profile} onClose={() => setProfile(null)} />
      <Sheet
        open={sheet === "gift"}
        onOpenChange={(o) => setSheet(o ? "gift" : "")}
        title={t("Send a gift")}
        className="kt-gift-sheet"
      >
        {sheet === "gift" && (
          <GiftPanel
            roomId={roomId}
            host={data.room.host_id}
            hosts={battle?.participants ?? []}
            onSent={() => {
              setSheet("");
              void query.refetch();
            }}
          />
        )}
      </Sheet>
      <Sheet
        open={sheet === "seats"}
        onOpenChange={(o) => setSheet(o ? "seats" : "")}
        title={t(p.is_host ? "Guests" : "Join the LIVE")}
      >
        {sheet === "seats" &&
          (p.is_host ? (
            <HostSeatPanel
              roomId={roomId}
              seats={seats}
              onProfile={(id) => {
                setSheet("");
                setProfile(id);
              }}
            />
          ) : (
            <ViewerSeatPanel roomId={roomId} mine={mySeat} active={activeSeats} />
          ))}
      </Sheet>
      {p.is_host && (
        <Sheet
          open={sheet === "pk"}
          onOpenChange={(o) => setSheet(o ? "pk" : "")}
          title={t("PK Battles")}
        >
          {sheet === "pk" && (
            <PkPanel
              roomId={roomId}
              selfId={selfId}
              inbox={inbox.data}
              search={search}
              onProfile={(id) => {
                setSheet("");
                setProfile(id);
              }}
            />
          )}
        </Sheet>
      )}
      <Sheet
        open={sheet === "settings"}
        onOpenChange={(o) => setSheet(o ? "settings" : "")}
        title={t("Room controls")}
      >
        {sheet === "settings" && (
          <RoomSettings
            roomId={roomId}
            isHost={p.is_host}
            keywords={p.keyword_filters}
            enabled={p.comments_enabled}
            onDone={() => void query.refetch()}
            onViewers={() => setSheet("viewers")}
          />
        )}
      </Sheet>
      <Sheet
        open={sheet === "viewers"}
        onOpenChange={(o) => setSheet(o ? "viewers" : "")}
        title={`${t("Viewers")} · ${compactNumber(data.viewerCount, locale)}`}
      >
        {sheet === "viewers" && (
          <ViewerList
            roomId={roomId}
            onSelect={(id) => {
              setSheet("");
              openProfile(id);
            }}
          />
        )}
      </Sheet>
      <Sheet
        open={Boolean(actionsFor)}
        onOpenChange={(o) => !o && setActionsFor(null)}
        title={t("Manage viewer")}
      >
        {actionsFor && (
          <UserActions
            roomId={roomId}
            userId={actionsFor}
            isHost={p.is_host}
            seat={seats.find((s) => s.user_id === actionsFor)}
            onProfile={() => {
              setProfile(actionsFor);
              setActionsFor(null);
            }}
            onDone={(note) => {
              setActionsFor(null);
              if (note) setError(note);
              void query.refetch();
              void cache.invalidateQueries({ queryKey: ["community-room", roomId] });
            }}
          />
        )}
      </Sheet>
    </UserShell>
  );
}

type BattleSnapshot = NonNullable<LiveSnapshot["battle"]>;

/** PK battle: both hosts side by side, the pink/blue score bar, timer and top supporters. */
function BattleView({
  battle,
  roomId,
  selfId,
  now,
  offset,
  hostAvatar,
  onProfile,
}: {
  battle: BattleSnapshot;
  roomId: string;
  selfId: string;
  now: number;
  offset: number;
  hostAvatar: string | null;
  onProfile: (id: string) => void;
}) {
  const { t } = useI18n();
  // This room's host always sits on the pink (left) side.
  const sides = [...battle.participants].sort((a, b) =>
    a.room_id === roomId ? -1 : b.room_id === roomId ? 1 : 0,
  );
  const [left, right] = sides;
  if (!left || !right) return null;
  const deadline =
    battle.phase === "countdown"
      ? battle.starts_at
      : battle.phase === "victory_lap"
        ? battle.victory_ends_at
        : battle.ends_at;
  const seconds = deadline
    ? Math.max(0, Math.ceil((Date.parse(deadline) - (now + offset)) / 1000))
    : 0;
  const total = left.score + right.score;
  const share = total > 0 ? Math.min(88, Math.max(12, (left.score / total) * 100)) : 50;
  const lap = battle.phase === "victory_lap";
  const outcome = (id: string) =>
    !lap
      ? null
      : battle.result === "draw" || !battle.winner_id
        ? "draw"
        : battle.winner_id === id
          ? "win"
          : "lose";
  return (
    <div className="kt-battle">
      <div className="kt-battle-timer">
        <Swords size={14} />
        {battle.phase === "countdown" ? (
          <span>
            {t("Starting")} {seconds}
          </span>
        ) : (
          <span>
            {lap ? `${t("Victory lap")} ` : ""}
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
          </span>
        )}
      </div>
      <div className="kt-battle-videos">
        {[left, right].map((side, i) => {
          const result = outcome(side.user_id);
          return (
            <div key={side.room_id} className={`kt-battle-side ${i ? "is-blue" : "is-pink"}`}>
              <LiveStage
                roomId={side.room_id}
                host={{
                  id: side.user_id,
                  name: side.name,
                  avatar: side.room_id === roomId ? hostAvatar : null,
                }}
                guests={[]}
                selfId={selfId}
                publishing={side.user_id === selfId}
                startCamera={side.user_id === selfId}
                compact
                onSelect={onProfile}
              />
              <button
                type="button"
                className="kt-battle-name"
                onClick={() => onProfile(side.user_id)}
              >
                {side.name}
              </button>
              {result && (
                <span className={`kt-battle-result is-${result}`}>
                  {result === "win" ? (
                    <>
                      <Crown size={18} /> {t("WIN")}
                    </>
                  ) : result === "lose" ? (
                    t("LOSE")
                  ) : (
                    t("DRAW")
                  )}
                </span>
              )}
            </div>
          );
        })}
        {battle.phase === "countdown" && seconds > 0 && (
          <span key={seconds} className="kt-battle-count">
            {seconds}
          </span>
        )}
      </div>
      <div className="kt-battle-bar">
        <span className="kt-battle-pink" style={{ width: `${share}%` }}>
          {left.score.toLocaleString()}
        </span>
        <span className="kt-battle-blue">{right.score.toLocaleString()}</span>
        <i className="kt-battle-spark" style={{ left: `${share}%` }} />
      </div>
      <div className="kt-battle-supporters">
        {[left, right].map((side, i) => (
          <div key={side.id} className={i ? "is-blue" : "is-pink"}>
            {[0, 1, 2].map((rank) => {
              const s = side.top_supporters[rank];
              return s ? (
                <button
                  key={rank}
                  type="button"
                  title={`${s.name} · ${s.points.toLocaleString()}`}
                  onClick={() => onProfile(s.user_id)}
                >
                  <Avatar src={null} name={s.name} size={26} />
                  <em>{rank + 1}</em>
                </button>
              ) : (
                <span key={rank} className="kt-battle-empty">
                  <em>{rank + 1}</em>
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function GiftPanel({
  roomId,
  host,
  hosts,
  onSent,
}: {
  roomId: string;
  host: string;
  hosts: { user_id: string; room_id: string; name: string }[];
  onSent: () => void;
}) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const { data } = useQuery({
    queryKey: ["community-catalog"],
    queryFn: async () => catalogSchema.parse(await authenticatedApi("gifts")),
  });
  const { data: wallet } = useQuery({
    queryKey: ["community-wallet"],
    queryFn: async () =>
      z
        .object({ wallet: z.object({ balance: z.number() }) })
        .parse(await authenticatedApi("wallet")),
  });
  const [selected, setSelected] = useState("");
  const [recipient, setRecipient] = useState(host);
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<{ signature: string; key: string } | null>(null);
  const gift = data?.gifts.find((g) => g.id === selected);
  const target = hosts.find((h) => h.user_id === recipient);
  const cost = (gift?.coin_cost ?? 0) * quantity;
  return (
    <div className="kt-gift-panel">
      {hosts.length > 0 && (
        <div className="kt-segment kt-gift-to">
          {hosts.map((h) => (
            <button
              key={h.user_id}
              type="button"
              className={recipient === h.user_id ? "is-active" : ""}
              onClick={() => setRecipient(h.user_id)}
            >
              {h.name}
            </button>
          ))}
        </div>
      )}
      <div className="kt-gift-grid">
        {!data && <p className="kt-muted kt-center">{t("Loading…")}</p>}
        {data?.gifts.map((g) => (
          <button
            key={g.id}
            type="button"
            className={`kt-gift-item ${selected === g.id ? "is-active" : ""}`}
            onClick={() => setSelected(g.id)}
          >
            <GiftArt artKey={g.art_key} rarity={g.rarity} />
            <span>{g.name}</span>
            <small>
              <Coins size={12} /> {g.coin_cost.toLocaleString()}
            </small>
          </button>
        ))}
      </div>
      <div className="kt-gift-foot">
        <Link to="/wallet" className="kt-gift-balance">
          <Coins size={16} />
          {(wallet?.wallet.balance ?? 0).toLocaleString()}
        </Link>
        <div className="kt-gift-qty">
          {[1, 5, 10, 99].map((n) => (
            <button
              key={n}
              type="button"
              className={quantity === n ? "is-active" : ""}
              onClick={() => setQuantity(n)}
            >
              ×{n}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="kt-btn kt-btn-grad"
          disabled={
            !gift ||
            busy ||
            quantity < 1 ||
            quantity > 100 ||
            !Number.isInteger(quantity) ||
            (wallet?.wallet.balance ?? 0) < cost
          }
          onClick={async () => {
            if (!gift) return;
            setBusy(true);
            setError("");
            const signature = `${gift.id}:${recipient}:${quantity}`;
            if (pending.current?.signature !== signature)
              pending.current = { signature, key: crypto.randomUUID() };
            try {
              await authenticatedApi("gifts/send", {
                giftId: gift.id,
                roomId: target?.room_id ?? roomId,
                recipientId: recipient,
                quantity,
                idempotencyKey: pending.current.key,
              });
              pending.current = null;
              await cache.invalidateQueries({ queryKey: ["community-wallet"] });
              await cache.invalidateQueries({ queryKey: ["community-history"] });
              await cache.invalidateQueries({ queryKey: ["community-directory"] });
              onSent();
            } catch (e) {
              setError(e instanceof Error ? e.message : t("Try again"));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? <LoaderCircle className="spinner" size={17} /> : <Gift size={17} />}
          {t("Send")} {cost ? `· ${cost.toLocaleString()}` : ""}
        </button>
      </div>
      {gift && (wallet?.wallet.balance ?? 0) < cost && (
        <p className="kt-error">{t("Not enough coins")}</p>
      )}
      {error && (
        <p className="kt-error" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}
const viewerSchema = z.object({
  viewers: z.array(
    z.object({
      user_id: z.string(),
      profiles: z
        .object({
          display_name: z.string(),
          username: z.string().nullable(),
          avatar_url: z.string().nullable().optional(),
          level: z.number().nullable().optional(),
        })
        .nullable(),
    }),
  ),
});
function ViewerList({ roomId, onSelect }: { roomId: string; onSelect: (id: string) => void }) {
  const { t } = useI18n();
  const { data, isPending } = useQuery({
    queryKey: ["community-viewers", roomId],
    queryFn: async () =>
      viewerSchema.parse(await authenticatedApi("live/interactions", { op: "viewers", roomId })),
  });
  return (
    <div className="kt-user-list">
      {isPending && <p className="kt-muted kt-center">{t("Loading…")}</p>}
      {data?.viewers.map((v, i) => (
        <button
          key={v.user_id}
          type="button"
          className="kt-user-row"
          onClick={() => onSelect(v.user_id)}
        >
          <span className="kt-user-rank">{i + 1}</span>
          <Avatar
            src={v.profiles?.avatar_url ?? null}
            name={v.profiles?.display_name || v.profiles?.username}
            size={42}
          />
          <span>
            <strong>
              {v.profiles?.display_name || v.profiles?.username}
              <LevelBadge level={v.profiles?.level ?? 1} />
            </strong>
            {v.profiles?.username && <small dir="ltr">@{v.profiles.username}</small>}
          </span>
        </button>
      ))}
      {data?.viewers.length === 0 && <p className="kt-muted kt-center">{t("No results")}</p>}
    </div>
  );
}

/** Moderator actions for one member: view profile, invite to stage, mute, block, moderator. */
function UserActions({
  roomId,
  userId,
  isHost,
  seat,
  onProfile,
  onDone,
}: {
  roomId: string;
  userId: string;
  isHost: boolean;
  seat: Seat | undefined;
  onProfile: () => void;
  onDone: (note?: string) => void;
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function run(key: string, call: () => Promise<unknown>, note: string) {
    setBusy(key);
    setError("");
    try {
      await call();
      onDone(t(note));
    } catch {
      setError(t("Try again"));
    } finally {
      setBusy("");
    }
  }
  const control =
    (action: string, extra: Record<string, unknown> = {}) =>
    () =>
      authenticatedApi("live/interactions", {
        op: "control",
        roomId,
        action,
        targetId: userId,
        ...extra,
      });
  const seated = seat && ["requested", "invited", "active"].includes(seat.status);
  const items: {
    key: string;
    icon: React.ReactNode;
    label: string;
    run: () => void;
    danger?: boolean;
  }[] = [
    { key: "profile", icon: <UserRound size={19} />, label: t("View profile"), run: onProfile },
  ];
  if (isHost && !seated)
    items.push({
      key: "invite",
      icon: <UserPlus size={19} />,
      label: t("Invite to the stage"),
      run: () =>
        void run(
          "invite",
          () => seatAction(roomId, "invite", { targetId: userId }),
          "Invitation sent",
        ),
    });
  if (seat?.status === "active")
    items.push({
      key: "kick",
      icon: <ChevronDown size={19} />,
      label: t("Remove from stage"),
      run: () => void run("kick", () => seatAction(roomId, "kick", { targetId: userId }), "Done"),
    });
  items.push(
    {
      key: "mute",
      icon: <MicOff size={19} />,
      label: t("Mute comments for 10 minutes"),
      run: () => void run("mute", control("mute", { minutes: 10 }), "Muted"),
    },
    {
      key: "unmute",
      icon: <Mic size={19} />,
      label: t("Unmute"),
      run: () => void run("unmute", control("unmute"), "Done"),
    },
    {
      key: "block",
      icon: <Ban size={19} />,
      label: t("Block from this LIVE"),
      danger: true,
      run: () => {
        if (window.confirm(t("Block this person from your LIVE?")))
          void run("block", control("block"), "Blocked");
      },
    },
  );
  if (isHost)
    items.push(
      {
        key: "mod",
        icon: <ShieldCheck size={19} />,
        label: t("Add moderator"),
        run: () => void run("mod", control("moderator_add"), "Done"),
      },
      {
        key: "unmod",
        icon: <ShieldCheck size={19} />,
        label: t("Remove moderator"),
        run: () => void run("unmod", control("moderator_remove"), "Done"),
      },
    );
  return (
    <div className="kt-action-list">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          className={item.danger ? "is-danger" : ""}
          disabled={Boolean(busy)}
          onClick={item.run}
        >
          {busy === item.key ? <LoaderCircle className="spinner" size={19} /> : item.icon}
          <span>{item.label}</span>
        </button>
      ))}
      {error && (
        <p className="kt-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function RoomSettings({
  roomId,
  isHost,
  keywords,
  enabled,
  onDone,
  onViewers,
}: {
  roomId: string;
  isHost: boolean;
  keywords: string[];
  enabled: boolean;
  onDone: () => void;
  onViewers: () => void;
}) {
  const { t } = useI18n();
  const [filters, setFilters] = useState(keywords.join(", "));
  const [comments, setComments] = useState(enabled);
  const [target, setTarget] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  async function run(action: string, extra: Record<string, unknown>) {
    setError("");
    setNote("");
    try {
      await authenticatedApi("live/interactions", { op: "control", roomId, action, ...extra });
      setNote(t("Saved"));
      onDone();
    } catch {
      setError(t("Try again"));
    }
  }
  return (
    <div className="kt-settings-list">
      {isHost && (
        <>
          <label className="kt-settings-row" htmlFor="room-comments">
            <span>
              <strong>{t("Comments")}</strong>
              <small>{t("Let viewers write in the chat")}</small>
            </span>
            <Switch id="room-comments" checked={comments} onCheckedChange={setComments} />
          </label>
          <label className="kt-field">
            <span>{t("Keyword filters")}</span>
            <input
              value={filters}
              placeholder={t("Words separated by commas")}
              onChange={(e) => setFilters(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="kt-btn kt-btn-grad"
            onClick={() =>
              void run("settings", {
                keywords: filters
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
                enabled: comments,
              })
            }
          >
            {t("Save")}
          </button>
        </>
      )}
      <button type="button" className="kt-settings-row" onClick={onViewers}>
        <span>
          <strong>{t("Viewers")}</strong>
          <small>{t("Tap a viewer to mute, block or invite them")}</small>
        </span>
        <Users size={18} />
      </button>
      <details className="kt-settings-more">
        <summary>{t("Unmute or unblock by user ID")}</summary>
        <input
          dir="ltr"
          value={target}
          placeholder="00000000-0000-0000-0000-000000000000"
          onChange={(e) => setTarget(e.target.value.trim())}
        />
        <div>
          {(["unmute", "unblock"] as const).map((a) => (
            <button
              key={a}
              type="button"
              className="kt-btn kt-btn-ghost kt-btn-sm"
              disabled={!z.uuid().safeParse(target).success}
              onClick={() => void run(a, { targetId: target })}
            >
              {t(a === "unmute" ? "Unmute" : "Unblock")}
            </button>
          ))}
        </div>
      </details>
      {note && <p className="kt-muted kt-center">{note}</p>}
      {error && (
        <p role="alert" className="kt-error">
          {error}
        </p>
      )}
    </div>
  );
}
