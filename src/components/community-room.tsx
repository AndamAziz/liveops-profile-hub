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
  UserRound,
  Swords,
  Flag,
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
  const { t } = useI18n();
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
  return (
    <UserShell>
      <div className="flex justify-between gap-3 items-center mb-4">
        <Button
          variant="ghost"
          className="h-auto justify-start text-start"
          onClick={() => setProfile(data.room.host_id)}
        >
          <UserRound />
          <span>
            <strong className="block">{p.host_name || p.host_username}</strong>
            <span className="text-xs text-muted-foreground" dir="ltr">
              @{p.host_username}
            </span>
          </span>
        </Button>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            title={t("Viewers")}
            aria-label={t("Viewers")}
            onClick={() => setViewers(true)}
          >
            <Users />
          </Button>
          <span className="py-2 text-sm tabular-nums">{data.viewerCount}</span>
          {p.can_moderate && (
            <Button
              variant="ghost"
              size="icon"
              title={t("Room controls")}
              aria-label={t("Room controls")}
              onClick={() => setControls(true)}
            >
              <Settings />
            </Button>
          )}
          <Button asChild variant="ghost" size="icon" aria-label={t("Home")}>
            <Link to="/home">
              <X />
            </Link>
          </Button>
        </div>
      </div>
      <h1 className="text-xl font-medium mb-4">{data.room.title}</h1>
      {data.battle && (
        <div className="border-y border-border py-4 mb-4">
          <div className="flex justify-between gap-4 mb-3">
            <span className="flex gap-2 items-center">
              <Swords />
              {t("PK Battles")}
            </span>
            <span className="tabular-nums">
              {seconds
                ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
                : data.battle.phase}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-5">
            {data.battle.participants.map((host) => (
              <div key={host.id}>
                <Button
                  variant="ghost"
                  className="h-auto p-0 whitespace-normal text-start"
                  onClick={() => setProfile(host.user_id)}
                >
                  {host.name}
                  <LevelBadge level={host.level} />
                </Button>
                <p className="text-3xl font-semibold mt-2">{host.score.toLocaleString()}</p>
                {data.battle?.winner_id === host.user_id && (
                  <p className="text-primary text-sm">{t("Winner")}</p>
                )}
                <p className="text-xs text-muted-foreground mt-3">{t("Top supporters")}</p>
                {host.top_supporters.map((s) => (
                  <Button
                    key={s.user_id}
                    variant="ghost"
                    className="h-auto p-1 text-xs whitespace-normal"
                    onClick={() => setProfile(s.user_id)}
                  >
                    {s.name}
                    <LevelBadge level={s.level} />
                    {s.points}
                  </Button>
                ))}
              </div>
            ))}
          </div>
          <progress
            className="battle-progress mt-4"
            max={Math.max(
              1,
              data.battle.participants.reduce((sum, h) => sum + h.score, 0),
            )}
            value={data.battle.participants[0]?.score ?? 0}
          />
          {data.battle.result === "draw" && <p className="text-primary mt-3">{t("Draw")}</p>}
          {data.battle.phase === "victory_lap" && (
            <p className="text-primary mt-3">{t("Victory lap")}</p>
          )}
        </div>
      )}
      <div className={`relative ${data.battle ? "paired-media" : ""}`}>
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
        )}{" "}
        {animation && (
          <div className={`gift-animation animation-${animation.type}`} role="status">
            <GiftArt artKey={animation.art} rarity="rare" />
            <span>
              {animation.sender} · {animation.name}
            </span>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 py-3 border-b border-border">
        <Button
          variant={p.liked ? "default" : "ghost"}
          size="icon"
          aria-label="Like"
          aria-pressed={p.liked}
          title="Like"
          onClick={() => control(p.liked ? "unlike" : "like")}
        >
          <Heart />
        </Button>
        <span className="text-sm tabular-nums">{p.likes}</span>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("Share")}
          title={t("Share")}
          onClick={async () => {
            const url = `${window.location.origin}/room/${roomId}`;
            try {
              if (navigator.share) await navigator.share({ title: data.room.title, url });
              else await navigator.clipboard.writeText(url);
            } catch {
              setError(t("Try again"));
            }
          }}
        >
          <Share2 />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("Report")}
          title={t("Report")}
          onClick={() => setProfile(data.room.host_id)}
        >
          <Flag />
        </Button>
        {p.is_host && (
          <Button
            variant="outline"
            className="ms-auto"
            onClick={async () => {
              try {
                await authenticatedApi("live/interactions", { op: "end_room", roomId });
                await navigate({ to: "/studio" });
              } catch {
                setError(t("Try again"));
              }
            }}
          >
            {t("End room")}
          </Button>
        )}
      </div>
      <section className="room-comments" aria-label={t("Comments")}>
        {data.messages.length === 0 && (
          <p className="text-muted-foreground text-sm py-5">{t("No comments")}</p>
        )}
        {data.messages.map((m) => (
          <div key={m.id} className="flex gap-3 py-3 border-b border-border">
            <Button
              variant="ghost"
              size="icon"
              aria-label={`${t("Profile")} ${m.name}`}
              onClick={() => setProfile(m.user_id)}
            >
              <UserRound />
            </Button>
            <div className="min-w-0 flex-1">
              <Button
                variant="ghost"
                className="h-auto p-0 text-sm whitespace-normal"
                onClick={() => setProfile(m.user_id)}
              >
                {m.name}
                <LevelBadge level={m.level} />
              </Button>
              <p className="text-sm break-words mt-1">{m.body}</p>
            </div>
            {p.can_moderate && (
              <Button
                size="icon"
                variant="ghost"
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
                <X size={14} />
              </Button>
            )}
          </div>
        ))}
      </section>
      <form onSubmit={send} className="flex gap-2 items-center pt-4">
        <Input
          value={message}
          maxLength={500}
          disabled={!p.comments_enabled}
          aria-label={t("Comment")}
          placeholder={t(p.comments_enabled ? "Comment" : "Comments disabled")}
          onChange={(e) => {
            setMessage(e.target.value);
            messageKey.current = null;
          }}
        />
        <Button
          type="submit"
          size="icon"
          disabled={busy || !message.trim() || !p.comments_enabled}
          title={t("Send")}
          aria-label={t("Send")}
        >
          <Send />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          title={t("Gift")}
          aria-label={t("Gift")}
          onClick={() => setGiftOpen(true)}
        >
          <Gift />
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-destructive text-sm mt-3">
          {error}
        </p>
      )}
      <ProfilePreview id={profile} onClose={() => setProfile(null)} />
      <Dialog open={giftOpen} onOpenChange={setGiftOpen}>
        <DialogContent className="max-h-[85svh] overflow-auto">
          <DialogHeader>
            <DialogTitle>{t("Gift")}</DialogTitle>
            <DialogDescription>Kurd Tik</DialogDescription>
          </DialogHeader>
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
        </DialogContent>
      </Dialog>
      <Dialog open={controls} onOpenChange={setControls}>
        <DialogContent className="max-h-[85svh] overflow-auto">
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
      <Dialog open={viewers} onOpenChange={setViewers}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Viewers")}</DialogTitle>
            <DialogDescription>Kurd Tik</DialogDescription>
          </DialogHeader>
          {viewers && (
            <ViewerList
              roomId={roomId}
              onSelect={(id) => {
                setViewers(false);
                setProfile(id);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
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
    <div>
      <p className="text-sm mb-4">
        {t("Balance")}: {wallet?.wallet.balance ?? "—"} {t("Coins")}
      </p>
      {hosts.length > 0 && (
        <div className="flex gap-2 mb-4">
          {hosts.map((h) => (
            <Button
              key={h.user_id}
              variant={recipient === h.user_id ? "default" : "outline"}
              onClick={() => setRecipient(h.user_id)}
            >
              {h.name}
            </Button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        {data?.gifts.map((g) => (
          <Button
            key={g.id}
            variant={selected === g.id ? "default" : "outline"}
            className="h-auto min-h-32 flex-col p-3 whitespace-normal"
            onClick={() => setSelected(g.id)}
          >
            <GiftArt artKey={g.art_key} rarity={g.rarity} />
            <span className="text-xs">{g.name}</span>
            <span>{g.coin_cost}</span>
          </Button>
        ))}
      </div>
      <label className="block text-sm mt-4">
        {t("Quantity")}
        <Input
          type="number"
          min={1}
          max={100}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />
      </label>
      <Button
        className="w-full mt-4"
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
        {t("Send")} · {cost.toLocaleString()} {t("Coins")}
      </Button>
      {error && (
        <p className="text-destructive text-sm mt-3" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
function ViewerList({ roomId, onSelect }: { roomId: string; onSelect: (id: string) => void }) {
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
    <div>
      {data?.viewers.map((v) => (
        <Button
          key={v.user_id}
          variant="ghost"
          className="w-full justify-start"
          onClick={() => onSelect(v.user_id)}
        >
          {v.profiles?.display_name || v.profiles?.username}
        </Button>
      ))}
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
