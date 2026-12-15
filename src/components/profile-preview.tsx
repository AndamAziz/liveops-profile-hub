import { useState } from "react";
import { KonkanCardLine } from "./kt/konkan-level";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight, Flag, Radio, ShieldBan, UserCheck, UserPlus } from "lucide-react";
import { community } from "@/lib/community.functions";
import { profileQuery } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader } from "./ui/dialog";
import { LevelBadge } from "./level-badge";
import { Avatar } from "./kt/avatar";
import { VerifiedTick } from "./kt/verified";
import { useLiveHosts } from "@/lib/live-hosts";
export function ProfilePreview({
  id,
  onClose,
  room,
  currentRoom,
}: {
  id: string | null;
  onClose: () => void;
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
          <PersonDetails id={id} room={room ?? null} currentRoom={currentRoom} onLeave={onClose} />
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
}: {
  id: string;
  room?: string | null;
  currentRoom?: string | undefined;
  /** Called when a link leaves this card (Watch LIVE, Profile), so its dialog closes. */
  onLeave?: (() => void) | undefined;
}) {
  const query = useQuery(profileQuery(id));
  const liveRoom = useLiveHosts().get(id) ?? room;
  const run = useServerFn(community);
  const cache = useQueryClient();
  const { t } = useI18n();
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
  // TikTok's LIVE profile card: quiet Report/Block at the top, the face in the middle (with a
  // LIVE ring while they are LIVE), name, @username, followers, then Watch LIVE / Follow.
  return (
    <div className="kt-person">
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
      <Link
        to="/profile/$userId"
        params={{ userId: id }}
        onClick={onLeave}
        className={`kt-person-face ${liveRoom ? "is-live" : ""}`}
        aria-label={`${t("Profile")} · ${name}`}
      >
        <Avatar src={p.avatar_url} name={name} size={76} />
        {liveRoom && <b>LIVE</b>}
      </Link>
      <h2 className="kt-person-name">
        <span>{name}</span>
        <VerifiedTick id={p.id} size={16} />
        <LevelBadge level={p.level} userId={p.id} />
      </h2>
      {p.username && (
        <p className="kt-person-handle" dir="ltr">
          @{p.username}
        </p>
      )}
      <div className="kt-person-stats">
        <span>
          <b>{p.followers_count.toLocaleString()}</b> {t("Followers")}
        </span>
        <i aria-hidden="true" />
        <Link to="/profile/$userId" params={{ userId: id }} onClick={onLeave}>
          {t("Profile")}
          <ChevronRight />
        </Link>
      </div>
      {p.bio && <p className="kt-person-bio">{p.bio}</p>}
      <KonkanCardLine userId={id} />
      {/* TikTok style: Watch LIVE beside Follow when this person is on another LIVE. */}
      {(watch || !self) && (
        <div className={`kt-person-cta ${watch && !self ? "is-pair" : ""}`}>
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
