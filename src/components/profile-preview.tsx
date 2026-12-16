import { useState } from "react";
import { KonkanMark, konkanProfileQuery } from "./kt/konkan-level";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AtSign, ChevronRight, Flag, Radio, ShieldBan, UserCheck, UserPlus } from "lucide-react";
import { community } from "@/lib/community.functions";
import { profileQuery } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader } from "./ui/dialog";
import { LevelGem } from "./level-badge";
import { Avatar } from "./kt/avatar";
import { FounderBadge, VerifiedTick, useHiddenLevels } from "./kt/verified";
import { levelColors } from "@/lib/levels";
import { compactNumber, creatorStatsQuery } from "@/lib/video-queries";
import { useLiveHosts } from "@/lib/live-hosts";
import { useRoomLayer } from "@/lib/room-layer";
export function ProfilePreview({
  id,
  onClose,
  room,
  currentRoom,
  onMention,
}: {
  id: string | null;
  onClose: () => void;
  /** In a LIVE: "@" puts "@username " into the comment box. */
  onMention?: ((username: string) => void) | undefined;
  /** LIVE room this person is known to host (e.g. the PK opponent's room). */
  room?: string | null;
  /** The room being watched, so the "Go to LIVE" button is not offered for it. */
  currentRoom?: string;
}) {
  return (
    <Dialog
      open={Boolean(id)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="kt-dialog kt-person-dialog">
        <DialogHeader className="sr-only">
          <DialogTitle>Profile · Kurd Tik</DialogTitle>
          <DialogDescription>{id?.slice(0, 8)}</DialogDescription>
        </DialogHeader>
        {id && (
          <PersonDetails
            id={id}
            room={room ?? null}
            currentRoom={currentRoom}
            onLeave={onClose}
            onMention={
              onMention
                ? (u) => {
                    onClose();
                    onMention(u);
                  }
                : undefined
            }
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
export function PersonDetails({
  id,
  room = null,
  currentRoom,
  onLeave,
  onMention,
}: {
  id: string;
  room?: string | null;
  currentRoom?: string | undefined;
  /** Called when a link leaves this card (Watch LIVE, Profile), so its dialog closes. */
  onLeave?: (() => void) | undefined;
  onMention?: ((username: string) => void) | undefined;
}) {
  const query = useQuery(profileQuery(id));
  const stats = useQuery(creatorStatsQuery(id));
  // Inside a LIVE the profile opens over it (the LIVE keeps playing) instead of a new page.
  const layer = useRoomLayer();
  const toProfile = (e: React.MouseEvent) => {
    onLeave?.();
    if (!layer) return;
    e.preventDefault();
    layer.open({ kind: "profile", id });
  };
  const liveRoom = useLiveHosts().get(id) ?? room;
  const run = useServerFn(community);
  const cache = useQueryClient();
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const p = query.data?.profiles.find((v) => v.id === id);
  async function action(a: "follow" | "unfollow" | "block") {
    setBusy(true);
    setError("");
    try {
      await run({ data: { op: "social", action: a, target: id } });
      await cache.invalidateQueries({ queryKey: ["community-profile"] });
      await cache.invalidateQueries({ queryKey: ["community-directory"] });
    } catch {
      setError(t("Try again"));
    } finally {
      setBusy(false);
    }
  }
  if (query.isPending) return <p role="status">{t("Loading…")}</p>;
  if (!p || query.error) return <p>{t("No results")}</p>;
  const self = query.data?.self.id === id;
  const watch = liveRoom && liveRoom !== currentRoom ? liveRoom : null;
  const name = p.display_name || p.username || "";
  const mention = onMention && !self && p.username ? onMention : null;
  // TikTok's LIVE profile card: quiet Report/Block at the top, the face on the start side with
  // the name and username beside it, followers · following, the bio, level cards (gifter level,
  // Konkan), then "@" (mention, in a LIVE), Watch LIVE and Follow.
  return (
    <div className="kt-person is-tt">
      {!self && (
        <div className="kt-person-top">
          <button type="button" onClick={() => setReport(!report)}>
            <Flag />
            {t("Report")}
          </button>
          <button type="button" disabled={busy} onClick={() => action("block")}>
            <ShieldBan />
            {t("Block")}
          </button>
        </div>
      )}
      <div className="kt-person-row">
        <Link
          to="/profile/$userId"
          params={{ userId: id }}
          onClick={toProfile}
          className={`kt-person-face ${liveRoom ? "is-live" : ""}`}
          aria-label={`${t("Profile")} · ${name}`}
        >
          <Avatar src={p.avatar_url} name={name} size={76} />
          {liveRoom && <b>LIVE</b>}
        </Link>
        <div className="kt-person-id">
          <h2 className="kt-person-name">
            <span>{name}</span>
            <VerifiedTick id={p.id} size={17} />
          </h2>
          {p.username && (
            <p className="kt-person-handle" dir="ltr">
              {p.username}
            </p>
          )}
          <FounderBadge id={p.id} />
        </div>
      </div>
      <div className="kt-person-stats">
        <span>
          <b>{compactNumber(stats.data?.followers ?? p.followers_count, locale)}</b>{" "}
          {t("Followers")}
        </span>
        {stats.data && (
          <>
            <i aria-hidden="true" />
            <span>
              <b>{compactNumber(stats.data.following, locale)}</b> {t("Following")}
            </span>
          </>
        )}
        <Link to="/profile/$userId" params={{ userId: id }} onClick={toProfile}>
          {t("Profile")}
          <ChevronRight />
        </Link>
      </div>
      {p.bio && <p className="kt-person-bio">{p.bio}</p>}
      <PersonLevels id={id} level={p.level} onLeave={onLeave} />
      {(watch || !self || mention) && (
        <div
          className={`kt-person-cta ${watch && !self ? "is-pair" : ""} ${mention ? "has-at" : ""}`}
        >
          {mention && (
            <button
              type="button"
              className="kt-person-at"
              aria-label={`${t("Reply")} @${p.username}`}
              onClick={() => mention(p.username ?? "")}
            >
              <AtSign />
            </button>
          )}
          {watch && (
            <Button asChild variant="secondary" className="kt-person-watch">
              <Link to="/room/$roomId" params={{ roomId: watch }} onClick={onLeave}>
                <Radio />
                {t("Watch LIVE")}
              </Link>
            </Button>
          )}
          {!self && (
            <Button
              disabled={busy}
              variant={p.following ? "secondary" : "default"}
              className={p.following ? "kt-person-following" : "kt-person-follow"}
              onClick={() => action(p.following ? "unfollow" : "follow")}
            >
              {p.following ? <UserCheck /> : <UserPlus />}
              {t(p.following ? "Unfollow" : p.follows_you ? "Follow back" : "Follow")}
            </Button>
          )}
        </div>
      )}
      {report && (
        <form
          className="kt-person-report space-y-3 border-t border-border pt-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              await run({ data: { op: "report", target: id, reason, details } });
              setReport(false);
              setNotice(t("Report sent"));
            } catch {
              setError(t("Try again"));
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="block text-sm">
            {t("Reason")}
            <Input
              required
              maxLength={120}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <label className="block text-sm">
            {t("Details")}
            <Input maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)} />
          </label>
          <Button disabled={busy} type="submit">
            {t("Send")}
          </Button>
        </form>
      )}
      {notice && (
        <p role="status" className="text-primary text-sm">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * TikTok's level cards on the person card: the gifter level (its gem large over a card in the
 * level's colours; a tap opens the level guide) and, for players, the Konkan level.
 */
function PersonLevels({
  id,
  level,
  onLeave,
}: {
  id: string;
  level: number | null;
  onLeave?: (() => void) | undefined;
}) {
  const { t } = useI18n();
  const hidden = useHiddenLevels(true);
  const konkan = useQuery(konkanProfileQuery(id));
  const k = konkan.data && konkan.data.games > 0 ? konkan.data : null;
  const showLevel = !hidden?.has(id);
  if (!showLevel && !k) return null;
  const value = Math.max(1, level ?? 1);
  const [dark, light] = levelColors(value);
  return (
    <div className="kt-person-levels">
      {showLevel && (
        <button
          type="button"
          className="kt-lvcard"
          data-level-guide={value}
          style={{ "--lv-a": dark, "--lv-b": light } as React.CSSProperties}
          aria-label={`${t("Gifter level")} ${value}`}
        >
          <LevelGem level={value} size={38} />
          <b>Lv.{value}</b>
          <small>{t("Gifter level")}</small>
        </button>
      )}
      {k && (
        <Link to="/konkan" onClick={onLeave} className="kt-lvcard is-konkan">
          <span className="kt-lvcard-mark">
            <KonkanMark size={30} />
          </span>
          <b>Lv.{k.level}</b>
          <small>{t("Konkan")}</small>
        </Link>
      )}
    </div>
  );
}
