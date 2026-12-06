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
  Flag,
  Crown,
  Coins,
  Power,
  LoaderCircle,
} from "lucide-react";
import {
  authenticatedApi,
  directoryQuery,
  presentationSchema,
  roomQuery,
} from "@/lib/community-queries";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { useI18n } from "@/lib/i18n";
import { UserShell } from "./user-shell";
import { MediaStage } from "./media-stage";
import { ProfilePreview } from "./profile-preview";
import { LevelBadge } from "./level-badge";
import { GiftArt } from "./gift-art";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Switch } from "./ui/switch";
import { Dialog, DialogContent, DialogTitle, DialogHeader, DialogDescription } from "./ui/dialog";
import { Avatar } from "./kt/avatar";
import { Sheet } from "./kt/sheet";
import { compactNumber } from "@/lib/video-queries";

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
export function CommunityRoom({ roomId }: { roomId: string }) {
  const query = useSuspenseQuery(roomQuery(roomId));
  const { data: directory } = useSuspenseQuery(directoryQuery());
  const data = query.data;
  const p = presentationSchema.parse(data.presentation);
  const { t, locale } = useI18n();
  const cache = useQueryClient();
  const navigate = useNavigate();
  useLiveUpdates(`room:${roomId}`, "community");
  const [profile, setProfile] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [giftOpen, setGiftOpen] = useState(false);
  const [controls, setControls] = useState(false);
  const [viewers, setViewers] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(0);
  const messageKey = useRef<string | null>(null);
  const eventCursor = useRef<number | null>(null);
  const [animation, setAnimation] = useState<{
    name: string;
    art: string;
    sender: string;
    type: string;
  } | null>(null);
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
        const gift = events.events.filter((e) => e.event_type === "gift_sent").at(-1);
        if (gift)
          setAnimation({
            name: String(gift.payload["giftName"] ?? ""),
            art: String(gift.payload["artKey"] ?? "gift"),
            sender: String(gift.payload["senderName"] ?? ""),
            type: String(gift.payload["animationType"] ?? "small"),
          });
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [data.eventCursor, roomId]);
  useEffect(() => {
    if (!animation) return;
    const timer = setTimeout(
      () => setAnimation(null),
      animation.type === "fullscreen" ? 4000 : animation.type === "medium" ? 2500 : 1500,
    );
    return () => clearTimeout(timer);
  }, [animation]);
  async function send(e: FormEvent) {
    e.preventDefault();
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
      setError(e instanceof Error ? e.message : t("Try again"));
    } finally {
      setBusy(false);
    }
  }
  async function control(action: string) {
    try {
      await authenticatedApi("live/interactions", { op: "control", roomId, action });
      await query.refetch();
    } catch {
      setError(t("Try again"));
    }
  }
  const deadline =
    data.battle?.phase === "countdown"
      ? data.battle.starts_at
      : data.battle?.phase === "victory_lap"
        ? data.battle.victory_ends_at
        : data.battle?.ends_at;
  const offset = Date.parse(data.serverTime) - query.dataUpdatedAt;
  const seconds = deadline
    ? Math.max(0, Math.ceil((Date.parse(deadline) - (now + offset)) / 1000))
    : 0;
  const [hearts, setHearts] = useState<{ id: number; dx: number; hue: number }[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const chatEnd = useRef<HTMLDivElement>(null);
  useEffect(() => {
    chatEnd.current?.scrollIntoView({ block: "end" });
  }, [data.messages.length]);
  function burst() {
    const id = Date.now() + Math.random();
    setHearts((h) => [
      ...h.slice(-18),
      { id, dx: Math.round(Math.random() * 80 - 40), hue: Math.round(Math.random() * 60) },
    ]);
    setTimeout(() => setHearts((h) => h.filter((x) => x.id !== id)), 1800);
  }
  const total = data.battle ? data.battle.participants.reduce((sum, h) => sum + h.score, 0) : 0;
  const left = data.battle?.participants[0];
  const right = data.battle?.participants[1];
  const leftShare = total > 0 && left ? (left.score / total) * 100 : 50;
  return (
    <UserShell immersive>
      <div className={`kt-room ${data.battle ? "has-battle" : ""}`}>
        <div className="kt-room-stage">
          <div className={`kt-room-media ${data.battle ? "paired-media" : ""}`}>
            {data.battle ? (
              data.battle.participants.map((host) => (
                <MediaStage
                  key={host.room_id}
                  roomId={host.room_id}
                  host={host.user_id === directory.self.id}
                />
              ))
            ) : (
              <MediaStage roomId={roomId} host={p.is_host} />
            )}
          </div>
          <div className="kt-room-shade" />

          <header className="kt-room-top">
            <button
              type="button"
              className="kt-room-host"
              onClick={() => setProfile(data.room.host_id)}
            >
              <Avatar src={p.host_avatar} name={p.host_name} size={36} live />
              <span>
                <strong>{p.host_name || p.host_username}</strong>
                <small>
                  <Heart size={11} fill="currentColor" /> {compactNumber(p.likes, locale)}
                </small>
              </span>
            </button>
            <div className="kt-room-top-end">
              <button type="button" className="kt-room-viewers" onClick={() => setViewers(true)}>
                <Users size={15} />
                {compactNumber(data.viewerCount, locale)}
              </button>
              {p.can_moderate && (
                <button
                  type="button"
                  className="kt-room-icon"
                  title={t("Room controls")}
                  aria-label={t("Room controls")}
                  onClick={() => setControls(true)}
                >
                  <Settings size={18} />
                </button>
              )}
              <Link to="/live" className="kt-room-icon" aria-label={t("Close")}>
                <X size={20} />
              </Link>
            </div>
          </header>
          <div className="kt-room-title">
            <span className="kt-live-badge">LIVE</span>
            <span>{data.room.title}</span>
          </div>

          {data.battle && left && right && (
            <section className="kt-pk" aria-label={t("PK Battles")}>
              <div className="kt-pk-bar">
                <span className="kt-pk-left" style={{ width: `${leftShare}%` }}>
                  {left.score.toLocaleString()}
                </span>
                <span className="kt-pk-right">{right.score.toLocaleString()}</span>
                <span className="kt-pk-vs">
                  <Swords size={14} />
                  {seconds
                    ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
                    : data.battle.phase === "victory_lap"
                      ? t("Victory lap")
                      : data.battle.phase}
                </span>
              </div>
              <div className="kt-pk-hosts">
                {[left, right].map((host) => (
                  <div key={host.id} className="kt-pk-host">
                    <button type="button" onClick={() => setProfile(host.user_id)}>
                      {host.name}
                      <LevelBadge level={host.level} />
                    </button>
                    {data.battle?.winner_id === host.user_id && (
                      <span className="kt-pk-win">
                        <Crown size={13} /> {t("Winner")}
                      </span>
                    )}
                    <div className="kt-pk-supporters">
                      {host.top_supporters.slice(0, 3).map((s, i) => (
                        <button
                          key={s.user_id}
                          type="button"
                          title={`${s.name} · ${s.points}`}
                          onClick={() => setProfile(s.user_id)}
                          className={`rank-${i + 1}`}
                        >
                          {s.name.charAt(0).toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              {data.battle.result === "draw" && <p className="kt-pk-note">{t("Draw")}</p>}
            </section>
          )}

          {animation && (
            <div className={`kt-gift-fx fx-${animation.type}`} role="status">
              <span className="kt-gift-fx-art">
                <GiftArt artKey={animation.art} rarity="legendary" />
              </span>
              <span className="kt-gift-fx-text">
                <strong>{animation.sender}</strong>
                <small>
                  {t("sent")} {animation.name}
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

          <section
            className={`kt-room-chat ${chatOpen ? "is-open" : ""}`}
            aria-label={t("Comments")}
          >
            <div className="kt-room-chat-welcome">
              {t("Welcome to Kurd Tik LIVE! Be kind and respect the community guidelines.")}
            </div>
            {data.messages.map((m) => (
              <div key={m.id} className="kt-room-msg">
                <button type="button" onClick={() => setProfile(m.user_id)}>
                  <LevelBadge level={m.level} />
                  <strong>{m.name}</strong>
                </button>
                <span>{m.body}</span>
                {p.can_moderate && (
                  <button
                    type="button"
                    className="kt-room-msg-hide"
                    title={t("Hide comment")}
                    aria-label={t("Hide comment")}
                    onClick={async () => {
                      await authenticatedApi("live/interactions", {
                        op: "control",
                        action: "hide_message",
                        roomId,
                        messageId: m.id,
                      });
                      await query.refetch();
                    }}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            ))}
            <div ref={chatEnd} />
          </section>

          <footer className="kt-room-bar">
            <form onSubmit={send} className="kt-room-input">
              <input
                value={message}
                maxLength={500}
                disabled={!p.comments_enabled}
                aria-label={t("Comment")}
                placeholder={t(p.comments_enabled ? "Say something…" : "Comments disabled")}
                onFocus={() => setChatOpen(true)}
                onBlur={() => setChatOpen(false)}
                onChange={(e) => {
                  setMessage(e.target.value);
                  messageKey.current = null;
                }}
              />
              <button
                type="submit"
                disabled={busy || !message.trim() || !p.comments_enabled}
                title={t("Send")}
                aria-label={t("Send")}
              >
                <Send size={17} />
              </button>
            </form>
            <button
              type="button"
              className="kt-room-round kt-room-gift"
              title={t("Gift")}
              aria-label={t("Gift")}
              onClick={() => setGiftOpen(true)}
            >
              <Gift size={22} />
            </button>
            <button
              type="button"
              className="kt-room-round"
              aria-label={t("Share")}
              title={t("Share")}
              onClick={async () => {
                const url = `${window.location.origin}/room/${roomId}`;
                try {
                  if (navigator.share) await navigator.share({ title: data.room.title, url });
                  else await navigator.clipboard.writeText(url);
                } catch {
                  /* dismissed */
                }
              }}
            >
              <Share2 size={20} />
            </button>
            <button
              type="button"
              className={`kt-room-round ${p.liked ? "is-liked" : ""}`}
              aria-label={t("Like")}
              aria-pressed={p.liked}
              title={t("Like")}
              onClick={() => {
                burst();
                if (!p.liked) void control("like");
              }}
            >
              <Heart size={22} fill={p.liked ? "currentColor" : "none"} />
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
                className="kt-room-round"
                aria-label={t("Report")}
                title={t("Report")}
                onClick={() => setProfile(data.room.host_id)}
              >
                <Flag size={19} />
              </button>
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
        open={giftOpen}
        onOpenChange={setGiftOpen}
        title={t("Send a gift")}
        className="kt-gift-sheet"
      >
        {giftOpen && (
          <GiftPanel
            roomId={roomId}
            host={data.room.host_id}
            hosts={data.battle?.participants ?? []}
            onSent={() => {
              setGiftOpen(false);
              void query.refetch();
            }}
          />
        )}
      </Sheet>
      <Dialog open={controls} onOpenChange={setControls}>
        <DialogContent className="kt-dialog max-h-[85svh] overflow-auto">
          <DialogHeader>
            <DialogTitle>{t("Room controls")}</DialogTitle>
            <DialogDescription>Kurd Tik</DialogDescription>
          </DialogHeader>
          <RoomControls
            roomId={roomId}
            isHost={p.is_host}
            keywords={p.keyword_filters}
            enabled={p.comments_enabled}
            onDone={() => {
              void query.refetch();
            }}
          />
        </DialogContent>
      </Dialog>
      <Sheet open={viewers} onOpenChange={setViewers} title={t("Viewers")}>
        {viewers && (
          <ViewerList
            roomId={roomId}
            onSelect={(id) => {
              setViewers(false);
              setProfile(id);
            }}
          />
        )}
      </Sheet>
    </UserShell>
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
function ViewerList({ roomId, onSelect }: { roomId: string; onSelect: (id: string) => void }) {
  const { t } = useI18n();
  const { data } = useQuery({
    queryKey: ["community-viewers", roomId],
    queryFn: async () =>
      z
        .object({
          viewers: z.array(
            z.object({
              user_id: z.string(),
              profiles: z
                .object({ display_name: z.string(), username: z.string().nullable() })
                .nullable(),
            }),
          ),
        })
        .parse(await authenticatedApi("live/interactions", { op: "viewers", roomId })),
  });
  return (
    <div className="kt-user-list">
      {data?.viewers.map((v) => (
        <button
          key={v.user_id}
          type="button"
          className="kt-user-row"
          onClick={() => onSelect(v.user_id)}
        >
          <Avatar src={null} name={v.profiles?.display_name || v.profiles?.username} size={40} />
          <span>
            <strong>{v.profiles?.display_name || v.profiles?.username}</strong>
            {v.profiles?.username && <small dir="ltr">@{v.profiles.username}</small>}
          </span>
        </button>
      ))}
      {data?.viewers.length === 0 && <p className="kt-muted kt-center">{t("No results")}</p>}
    </div>
  );
}
function RoomControls({
  roomId,
  isHost,
  keywords,
  enabled,
  onDone,
}: {
  roomId: string;
  isHost: boolean;
  keywords: string[];
  enabled: boolean;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const [target, setTarget] = useState("");
  const [filters, setFilters] = useState(keywords.join(", "));
  const [comments, setComments] = useState(enabled);
  const [error, setError] = useState("");
  async function run(action: string) {
    try {
      await authenticatedApi("live/interactions", {
        op: "control",
        roomId,
        action,
        ...(action === "settings"
          ? {
              keywords: filters
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
              enabled: comments,
            }
          : { targetId: target }),
      });
      onDone();
    } catch {
      setError(t("Try again"));
    }
  }
  return (
    <div className="space-y-5">
      {isHost && (
        <>
          <div className="flex justify-between gap-4">
            <label htmlFor="room-comments">{t("Comments")}</label>
            <Switch id="room-comments" checked={comments} onCheckedChange={setComments} />
          </div>
          <label className="block text-sm">
            {t("Keyword filters")}
            <Input value={filters} onChange={(e) => setFilters(e.target.value)} />
          </label>
          <Button onClick={() => run("settings")}>{t("Save")}</Button>
        </>
      )}
      <label className="block text-sm">
        {t("User ID")}
        <Input dir="ltr" value={target} onChange={(e) => setTarget(e.target.value)} />
      </label>
      <div className="flex gap-2 flex-wrap">
        {(["mute", "unmute", "block", "unblock"] as const).map((a) => (
          <Button key={a} variant="outline" onClick={() => run(a)}>
            {t(
              a === "mute"
                ? "Mute"
                : a === "unmute"
                  ? "Unmute"
                  : a === "block"
                    ? "Block"
                    : "Unblock",
            )}
          </Button>
        ))}
        {isHost && (
          <>
            <Button variant="outline" onClick={() => run("moderator_add")}>
              {t("Add moderator")}
            </Button>
            <Button variant="outline" onClick={() => run("moderator_remove")}>
              {t("Remove moderator")}
            </Button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
