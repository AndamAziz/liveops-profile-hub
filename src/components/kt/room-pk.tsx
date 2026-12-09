import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Swords, Shuffle, LoaderCircle, Users, Check, X, Radio, UserPlus } from "lucide-react";
import { authenticatedApi } from "@/lib/community-queries";
import { PK_MAX_HOSTS, pkCandidatesQuery, type PkInbox } from "@/lib/live-room";
import { useI18n } from "@/lib/i18n";
import { compactNumber } from "@/lib/video-queries";
import { Avatar } from "./avatar";
import { LevelBadge } from "../level-badge";

type Battle = PkInbox["battles"][number];
type JoinInvite = PkInbox["joinInvites"][number];

const SEARCH_LIMIT_MS = 3 * 60 * 1000;

function useClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

const isOpenInvite = (b: Battle, now: number, skew: number) =>
  b.phase === "invited" &&
  Boolean(b.invitation_expires_at) &&
  Date.parse(b.invitation_expires_at ?? "") > now + skew;

/** Pending battle invitations sent to me, and the one I sent, from the host inbox. */
export function pkInvites(inbox: PkInbox | undefined, selfId: string, now: number) {
  const skew = inbox ? Date.parse(inbox.serverTime) - now : 0;
  const open = (inbox?.battles ?? []).filter((b) => isOpenInvite(b, now, skew));
  return {
    incoming: open.filter((b) => b.created_by !== selfId),
    outgoing: open.find((b) => b.created_by === selfId),
    skew,
  };
}

async function pkAction(body: Record<string, unknown>) {
  return authenticatedApi("pk-battles", body);
}

/**
 * Random match keeps the host in the 60-second queue lease while searching, retrying the match
 * every few seconds, and accepts the first battle the matcher sends while it is looking.
 */
export function usePkSearch(roomId: string, inbox: PkInbox | undefined, selfId: string) {
  const cache = useQueryClient();
  const [since, setSince] = useState<number | null>(null);
  const accepted = useRef(new Set<string>());
  const now = useClock();
  const { incoming } = pkInvites(inbox, selfId, now);

  useEffect(() => {
    if (since === null) return;
    let gone = false;
    const tick = async () => {
      if (gone) return;
      if (Date.now() - since > SEARCH_LIMIT_MS) {
        setSince(null);
        await pkAction({ action: "queue_leave" }).catch(() => {});
        return;
      }
      try {
        const r = (await pkAction({ action: "queue_join", roomId })) as { queued?: boolean };
        if (!gone && r.queued === false) setSince(null);
      } catch {
        /* the next tick retries */
      }
      void cache.invalidateQueries({ queryKey: ["community-inbox", "pk"] });
    };
    void tick();
    const timer = setInterval(() => void tick(), 8000);
    return () => {
      gone = true;
      clearInterval(timer);
    };
  }, [since, roomId, cache]);

  // While searching, the matcher's invitation is the battle the host asked for.
  const match = since !== null ? incoming[0] : undefined;
  useEffect(() => {
    if (!match || accepted.current.has(match.id)) return;
    accepted.current.add(match.id);
    setSince(null);
    void pkAction({ action: "accept", battleId: match.id })
      .catch(() => {})
      .finally(() => void cache.invalidateQueries({ queryKey: ["community-room"] }));
  }, [match, cache]);

  return {
    searching: since !== null,
    elapsed: since !== null ? Math.max(0, Math.floor((now - since) / 1000)) : 0,
    start: () => setSince(Date.now()),
    stop: async () => {
      setSince(null);
      await pkAction({ action: "queue_leave" }).catch(() => {});
      void cache.invalidateQueries({ queryKey: ["community-inbox", "pk"] });
    },
  };
}

/** Host sheet: random match, or pick a host who is LIVE now and send a battle request. */
export function PkPanel({
  roomId,
  selfId,
  inbox,
  search,
  onProfile,
  addTo,
}: {
  roomId: string;
  selfId: string;
  inbox: PkInbox | undefined;
  search: ReturnType<typeof usePkSearch>;
  onProfile: (id: string) => void;
  /** Set while LIVE together: invite one more host into this connection (up to four). */
  addTo?: Battle | undefined;
}) {
  const { t, locale } = useI18n();
  const cache = useQueryClient();
  const now = useClock();
  const candidates = useQuery(pkCandidatesQuery(true));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const { outgoing, skew } = pkInvites(inbox, selfId, now);
  const opponent = outgoing?.participants.find((x) => x.user_id !== selfId);
  const left = outgoing
    ? Math.max(0, Math.ceil((Date.parse(outgoing.invitation_expires_at ?? "") - now - skew) / 1000))
    : 0;

  const waiting = (addTo?.invites ?? []).filter((i) => Date.parse(i.expires_at) > now + skew);
  const full = addTo ? addTo.participants.length + waiting.length >= PK_MAX_HOSTS : false;
  const inBattle = new Set(addTo?.participants.map((x) => x.user_id) ?? []);

  async function invite(targetRoomId: string) {
    setBusy(targetRoomId);
    setError("");
    try {
      await pkAction(
        addTo
          ? { action: "add_host", battleId: addTo.id, targetRoomId }
          : { action: "invite", roomId, targetRoomId },
      );
      await cache.invalidateQueries({ queryKey: ["community-inbox"] });
      if (addTo) await cache.invalidateQueries({ queryKey: ["community-room"] });
    } catch {
      setError(t("This host can't battle right now"));
    } finally {
      setBusy("");
    }
  }
  async function cancelJoin(inviteId: string) {
    setBusy(inviteId);
    try {
      await pkAction({ action: "join_cancel", inviteId });
      await cache.invalidateQueries({ queryKey: ["community-room"] });
    } catch {
      setError(t("Try again"));
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="kt-pk-panel">
      {addTo ? (
        <div className="kt-pk-addhead">
          <div className="kt-pk-addhosts">
            {addTo.participants.map((x) => (
              <Avatar key={x.user_id} src={x.avatar_url} name={x.name} size={34} />
            ))}
            {waiting.map((i) => (
              <span key={i.id} className="is-waiting" title={i.name}>
                <Avatar src={i.avatar_url} name={i.name} size={34} />
              </span>
            ))}
            {Array.from(
              { length: Math.max(0, PK_MAX_HOSTS - addTo.participants.length - waiting.length) },
              (_, i) => (
                <i key={i} aria-hidden="true">
                  <UserPlus size={14} />
                </i>
              ),
            )}
          </div>
          <small>
            {t("Up to 4 hosts can go LIVE together. Each host plays for themselves, or 2 vs 2.")}
          </small>
          {waiting.map((i) => (
            <div key={i.id} className="kt-pk-addwait">
              <LoaderCircle className="spinner" size={14} />
              <span>
                {t("Waiting for")} {i.name} ·{" "}
                {Math.max(0, Math.ceil((Date.parse(i.expires_at) - now - skew) / 1000))}s
              </span>
              {i.invited_by === selfId && (
                <button
                  type="button"
                  disabled={busy === i.id}
                  onClick={() => void cancelJoin(i.id)}
                >
                  {t("Cancel")}
                </button>
              )}
            </div>
          ))}
        </div>
      ) : outgoing ? (
        <div className="kt-pk-waiting">
          <span className="kt-pk-waiting-ring">
            <Swords size={26} />
          </span>
          <strong>
            {t("Waiting for")} {opponent?.name ?? "—"}
          </strong>
          <small>
            {t("The request expires in")} {left}s
          </small>
        </div>
      ) : search.searching ? (
        <div className="kt-pk-waiting">
          <span className="kt-pk-waiting-ring is-spin">
            <Shuffle size={26} />
          </span>
          <strong>{t("Finding an opponent…")}</strong>
          <small>
            {Math.floor(search.elapsed / 60)}:{String(search.elapsed % 60).padStart(2, "0")}
          </small>
          <button type="button" className="kt-btn kt-btn-ghost" onClick={() => void search.stop()}>
            {t("Cancel")}
          </button>
        </div>
      ) : (
        <button type="button" className="kt-pk-random" onClick={search.start}>
          <span>
            <Shuffle size={22} />
          </span>
          <div>
            <strong>{t("Random match")}</strong>
            <small>{t("We pair you with another host who is searching")}</small>
          </div>
        </button>
      )}

      <h3 className="kt-pk-panel-title">
        <Radio size={15} />
        {t("Hosts LIVE now")}
      </h3>
      {!addTo && (
        <p className="kt-pk-hint">
          {t("Invite a host to go LIVE side by side. Start a match whenever you both want.")}
        </p>
      )}
      <div className="kt-pk-list">
        {candidates.isPending && <p className="kt-muted kt-center">{t("Loading…")}</p>}
        {candidates.isError && <p className="kt-muted kt-center">{t("Try again")}</p>}
        {candidates.data?.length === 0 && (
          <p className="kt-muted kt-center">
            {t("No other hosts are free for a battle right now")}
          </p>
        )}
        {candidates.data
          ?.filter((h) => !inBattle.has(h.host_id))
          .map((h) => (
            <div key={h.room_id} className="kt-pk-row">
              <button type="button" onClick={() => onProfile(h.host_id)}>
                <Avatar src={h.avatar_url} name={h.name} size={46} live />
                <span>
                  <strong>
                    {h.name} <LevelBadge level={h.level ?? 1} />
                  </strong>
                  <small>
                    <Users size={12} /> {compactNumber(h.viewers, locale)} · {h.title}
                  </small>
                </span>
              </button>
              <button
                type="button"
                className="kt-pk-invite"
                disabled={
                  addTo
                    ? full || Boolean(busy) || waiting.some((i) => i.room_id === h.room_id)
                    : Boolean(outgoing) || search.searching || Boolean(busy)
                }
                onClick={() => void invite(h.room_id)}
              >
                {busy === h.room_id ? (
                  <LoaderCircle className="spinner" size={16} />
                ) : (
                  <UserPlus size={16} />
                )}
                {t("Invite")}
              </button>
            </div>
          ))}
      </div>
      {error && (
        <p className="kt-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Pop-up for a battle request another host sent me. */
export function PkIncoming({
  battle,
  selfId,
  skew,
  onProfile,
}: {
  battle: Battle;
  selfId: string;
  skew: number;
  onProfile: (id: string) => void;
}) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const now = useClock();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const from = battle.participants.find((x) => x.user_id !== selfId);
  const connect = battle.link_mode === "connect";
  const left = Math.max(
    0,
    Math.ceil((Date.parse(battle.invitation_expires_at ?? "") - now - skew) / 1000),
  );
  async function answer(action: "accept" | "decline") {
    setBusy(true);
    setError("");
    try {
      await pkAction({ action, battleId: battle.id });
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["community-inbox"] }),
        cache.invalidateQueries({ queryKey: ["community-room"] }),
      ]);
    } catch {
      setError(t("Try again"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="kt-pk-incoming" role="alertdialog" aria-live="assertive">
      <div className="kt-pk-incoming-head">
        <span className="kt-pk-incoming-icon">
          <Swords size={20} />
        </span>
        <div>
          <strong>{t(connect ? "LIVE together request" : "PK battle request")}</strong>
          <small>{left}s</small>
        </div>
      </div>
      <button
        type="button"
        className="kt-pk-incoming-from"
        onClick={() => from && onProfile(from.user_id)}
      >
        <Avatar src={null} name={from?.name} size={44} live />
        <span>
          <strong>
            {from?.name ?? "—"} <LevelBadge level={from?.level ?? 1} />
          </strong>
          <small>
            {connect
              ? t("wants to go LIVE side by side with you")
              : `${t("wants to battle you")} · ${Math.round(battle.battle_seconds / 60)} ${t("min")}`}
          </small>
        </span>
      </button>
      <div className="kt-pk-incoming-actions">
        <button
          type="button"
          className="kt-btn kt-btn-ghost"
          disabled={busy}
          onClick={() => void answer("decline")}
        >
          <X size={17} />
          {t("Decline")}
        </button>
        <button
          type="button"
          className="kt-btn kt-btn-grad"
          disabled={busy}
          onClick={() => void answer("accept")}
        >
          {busy ? <LoaderCircle className="spinner" size={17} /> : <Check size={17} />}
          {t("Accept")}
        </button>
      </div>
      {error && <p className="kt-error">{error}</p>}
    </div>
  );
}

/** Pop-up: hosts who are already LIVE together ask me to join them (a 3rd or 4th host). */
export function PkJoinIncoming({
  invite,
  skew,
  onProfile,
}: {
  invite: JoinInvite;
  skew: number;
  onProfile: (id: string) => void;
}) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const now = useClock();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const left = Math.max(0, Math.ceil((Date.parse(invite.expires_at) - now - skew) / 1000));
  async function answer(action: "join_accept" | "join_decline") {
    setBusy(true);
    setError("");
    try {
      await pkAction({ action, inviteId: invite.id });
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["community-inbox"] }),
        cache.invalidateQueries({ queryKey: ["community-room"] }),
      ]);
    } catch {
      setError(t("Try again"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="kt-pk-incoming" role="alertdialog" aria-live="assertive">
      <div className="kt-pk-incoming-head">
        <span className="kt-pk-incoming-icon">
          <Users size={20} />
        </span>
        <div>
          <strong>{t("LIVE together request")}</strong>
          <small>{left}s</small>
        </div>
      </div>
      <button
        type="button"
        className="kt-pk-incoming-from"
        onClick={() => onProfile(invite.invited_by)}
      >
        <Avatar src={invite.avatar_url} name={invite.name} size={44} live />
        <span>
          <strong>
            {invite.name} <LevelBadge level={invite.level ?? 1} />
          </strong>
          <small>
            {t("invites you to join {n} hosts LIVE together").replace(
              "{n}",
              String(invite.hosts.length),
            )}
          </small>
        </span>
      </button>
      <div className="kt-pk-addhosts is-small">
        {invite.hosts.map((h) => (
          <Avatar key={h.user_id} src={h.avatar_url} name={h.name} size={28} />
        ))}
      </div>
      <div className="kt-pk-incoming-actions">
        <button
          type="button"
          className="kt-btn kt-btn-ghost"
          disabled={busy}
          onClick={() => void answer("join_decline")}
        >
          <X size={17} />
          {t("Decline")}
        </button>
        <button
          type="button"
          className="kt-btn kt-btn-grad"
          disabled={busy}
          onClick={() => void answer("join_accept")}
        >
          {busy ? <LoaderCircle className="spinner" size={17} /> : <Check size={17} />}
          {t("Join")}
        </button>
      </div>
      {error && <p className="kt-error">{error}</p>}
    </div>
  );
}
