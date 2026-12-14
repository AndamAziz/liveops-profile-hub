import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Swords,
  Shuffle,
  LoaderCircle,
  Users,
  Check,
  X,
  Radio,
  UserPlus,
  ArrowLeftRight,
  RefreshCw,
} from "lucide-react";
import { authenticatedApi } from "@/lib/community-queries";
import { PK_MAX_HOSTS, pkCandidatesQuery, pkJoinRequestOut, type PkInbox } from "@/lib/live-room";
import { useI18n } from "@/lib/i18n";
import type { LiveSnapshot } from "@/lib/phase3-schemas";
import { matchRequest, type MatchDraft } from "@/lib/pk-notice";
import { compactNumber } from "@/lib/video-queries";
import { Avatar } from "./avatar";
import { LevelBadge } from "../level-badge";
import { MatchIcon } from "./room-icons";
import { FitName } from "./fit-name";

type Battle = PkInbox["battles"][number];
type JoinInvite = PkInbox["joinInvites"][number];
type Connection = NonNullable<LiveSnapshot["battle"]>;
type Host = Connection["participants"][number];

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
  // My own request to join someone else's PK (they accept or decline it).
  const joinOut = addTo ? null : pkJoinRequestOut(inbox, now);
  // Adding a host to this PK: only hosts who are free (others are in a PK of their own).
  const hosts = candidates.data?.filter(
    (h) => !inBattle.has(h.host_id) && (!addTo || h.pk_hosts === 0),
  );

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
  async function askToJoin(targetRoomId: string) {
    setBusy(targetRoomId);
    setError("");
    try {
      await pkAction({ action: "join_request", roomId, targetRoomId });
      await cache.invalidateQueries({ queryKey: ["community-inbox"] });
    } catch {
      setError(t("This PK is full or can't take more hosts right now"));
    } finally {
      setBusy("");
    }
  }
  async function cancelJoin(inviteId: string) {
    setBusy(inviteId);
    try {
      await pkAction({ action: "join_cancel", inviteId });
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["community-room"] }),
        cache.invalidateQueries({ queryKey: ["community-inbox"] }),
      ]);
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
      ) : joinOut ? (
        <div className="kt-pk-waiting">
          <span className="kt-pk-waiting-ring">
            <Avatar src={joinOut.avatar_url} name={joinOut.name} size={44} />
          </span>
          <strong>{t("Asked {name} to let you join").replace("{name}", joinOut.name)}</strong>
          <small>
            {t("The request expires in")}{" "}
            {Math.max(0, Math.ceil((Date.parse(joinOut.expires_at) - now - skew) / 1000))}s
          </small>
          <button
            type="button"
            className="kt-btn kt-btn-ghost"
            disabled={busy === joinOut.id}
            onClick={() => void cancelJoin(joinOut.id)}
          >
            {t("Cancel")}
          </button>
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
          <span className="kt-pk-random-art">
            <MatchIcon size={30} />
          </span>
          <div>
            <strong>{t("Random match")}</strong>
            <small>{t("We pair you with another host who is searching")}</small>
          </div>
          <em className="kt-pk-random-go">
            <Shuffle size={15} />
            {t("Match")}
          </em>
        </button>
      )}

      <div className="kt-pk-head">
        <h3 className="kt-pk-panel-title">
          <span className="kt-pk-live-dot" aria-hidden="true" />
          {t("Hosts LIVE now")}
          {hosts && hosts.length > 0 && <em>{hosts.length}</em>}
        </h3>
        {!addTo && (
          <p className="kt-pk-hint">
            {t("Invite a host to go LIVE side by side. Start a match whenever you both want.")}
          </p>
        )}
      </div>
      <div className="kt-pk-list">
        {candidates.isPending && (
          <p className="kt-pk-empty">
            <LoaderCircle className="spinner" size={22} />
          </p>
        )}
        {candidates.isError && (
          <button type="button" className="kt-pk-empty" onClick={() => void candidates.refetch()}>
            <RefreshCw size={20} />
            <small>{t("Try again")}</small>
          </button>
        )}
        {hosts?.length === 0 && (
          <div className="kt-pk-empty">
            <span>
              <Radio size={22} />
            </span>
            <strong>{t("No hosts are free right now")}</strong>
            <small>{t("Try a random match, or check back in a moment.")}</small>
          </div>
        )}
        {hosts?.map((h) => (
          <div key={h.room_id} className="kt-pk-row">
            <button type="button" onClick={() => onProfile(h.host_id)}>
              <Avatar src={h.avatar_url} name={h.name} size={46} live />
              <span>
                <strong>
                  {h.name} <LevelBadge level={h.level ?? 1} userId={h.host_id} />
                </strong>
                <small>
                  {h.pk_hosts > 0 && (
                    <em className="kt-pk-inpk">
                      <Swords size={11} /> PK · {h.pk_hosts}/{PK_MAX_HOSTS}
                    </em>
                  )}
                  <Users size={12} /> {compactNumber(h.viewers, locale)} · {h.title}
                </small>
              </span>
            </button>
            {h.pk_hosts > 0 ? (
              <button
                type="button"
                className="kt-pk-invite is-join"
                disabled={
                  Boolean(outgoing) || Boolean(joinOut) || search.searching || Boolean(busy)
                }
                onClick={() => void askToJoin(h.room_id)}
              >
                {busy === h.room_id ? (
                  <LoaderCircle className="spinner" size={16} />
                ) : (
                  <Swords size={16} />
                )}
                {t("Ask to join")}
              </button>
            ) : (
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
            )}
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
  const me = battle.participants.find((x) => x.user_id === selfId);
  const connect = battle.link_mode === "connect";
  const left = Math.max(
    0,
    Math.ceil((Date.parse(battle.invitation_expires_at ?? "") - now - skew) / 1000),
  );
  // The countdown bar runs from the time left when the request first showed.
  const [total] = useState(() => Math.max(left, 1));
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
    <div
      className="kt-pk-incoming is-invite"
      role="alertdialog"
      aria-live="assertive"
      aria-label={t(connect ? "LIVE together request" : "PK battle request")}
    >
      <span className="kt-pk-inc-time" aria-hidden="true">
        <i style={{ transform: `scaleX(${Math.min(1, left / total)})` }} />
      </span>
      <div className="kt-pk-inc-top">
        <span className="kt-pk-inc-kind">
          <MatchIcon size={16} />
          {t(connect ? "LIVE together request" : "PK battle request")}
        </span>
        <em>{left}s</em>
      </div>
      <div className="kt-pk-inc-faces">
        <button
          type="button"
          className="kt-pk-inc-face is-them"
          aria-label={from?.name ?? ""}
          onClick={() => from && onProfile(from.user_id)}
        >
          <Avatar src={from?.avatar_url} name={from?.name} size={58} />
        </button>
        <span className="kt-pk-inc-link" aria-hidden="true">
          {connect ? <ArrowLeftRight size={16} /> : <b>VS</b>}
        </span>
        <span className="kt-pk-inc-face is-me">
          <Avatar src={me?.avatar_url} name={me?.name} size={58} />
        </span>
      </div>
      <button
        type="button"
        className="kt-pk-inc-who"
        onClick={() => from && onProfile(from.user_id)}
      >
        <strong data-fit-row>
          <FitName name={from?.name ?? "—"} className="kt-pk-inc-name" />
          <LevelBadge level={from?.level ?? 1} userId={from?.user_id} />
        </strong>
        <small>
          {connect
            ? t("wants to go LIVE side by side with you")
            : `${t("wants to battle you")} · ${Math.round(battle.battle_seconds / 60)} ${t("min")}`}
        </small>
      </button>
      <div className="kt-pk-incoming-actions">
        <button
          type="button"
          className="kt-btn kt-pk-inc-no"
          disabled={busy}
          onClick={() => void answer("decline")}
        >
          {t("Decline")}
        </button>
        <button
          type="button"
          className="kt-btn kt-pk-inc-yes"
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
  // "request": a host outside asks to join my PK; otherwise hosts LIVE together invite me.
  const asking = invite.direction === "request";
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
          <strong>{t(asking ? "Join request" : "LIVE together request")}</strong>
          <small>{left}s</small>
        </div>
      </div>
      <button
        type="button"
        className="kt-pk-incoming-from"
        onClick={() => onProfile(invite.from_id ?? invite.invited_by)}
      >
        <Avatar src={invite.avatar_url} name={invite.name} size={44} live />
        <span>
          <strong>
            {invite.name}{" "}
            <LevelBadge level={invite.level ?? 1} userId={invite.from_id ?? invite.invited_by} />
          </strong>
          <small>
            {asking
              ? t("wants to join your PK ({n} hosts now)").replace(
                  "{n}",
                  String(invite.hosts.length),
                )
              : t("invites you to join {n} hosts LIVE together").replace(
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
          {t(asking ? "Accept" : "Join")}
        </button>
      </div>
      {error && <p className="kt-error">{error}</p>}
    </div>
  );
}

const bySeat = (hosts: Host[]) =>
  [...hosts].sort((a, b) => (a.seat ?? 9) - (b.seat ?? 9) || a.user_id.localeCompare(b.user_id));

/**
 * After a PK action: the room pulls the small battle snapshot at once (the new phase, the
 * agreed hosts) and the heavier room and inbox reads refresh in the background, so buttons
 * answer as soon as the server has, not after the whole room reloaded.
 */
export function refreshPk(cache: ReturnType<typeof useQueryClient>) {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("kt-pk-changed"));
  void cache.invalidateQueries({ queryKey: ["community-room"] });
  void cache.invalidateQueries({ queryKey: ["community-inbox"] });
}

/** One host in a team column or the solo row; a check once they have agreed. */
function HostChip({
  host,
  you,
  ready,
  picked,
  size = 44,
  onClick,
}: {
  host: Host;
  you: boolean;
  ready?: boolean | undefined;
  picked?: boolean | undefined;
  size?: number;
  onClick?: (() => void) | undefined;
}) {
  const { t } = useI18n();
  const body = (
    <>
      <span className="kt-pk-chip-pic">
        <Avatar src={host.avatar_url} name={host.name} size={size} />
        {ready && (
          <i className="kt-pk-chip-ok" aria-label={t("Accepted")}>
            <Check size={10} strokeWidth={3.5} />
          </i>
        )}
      </span>
      <span className="kt-pk-chip-name">{you ? t("You") : host.name}</span>
    </>
  );
  return onClick ? (
    <button
      type="button"
      className={`kt-pk-chip ${picked ? "is-picked" : ""}`}
      aria-pressed={picked}
      onClick={onClick}
    >
      {body}
    </button>
  ) : (
    <span className="kt-pk-chip">{body}</span>
  );
}

/** The two 2 vs 2 columns (pink and blue) for a team list; `onPick` makes the hosts tappable. */
function TeamBoard({
  hosts,
  team1,
  selfId,
  ready,
  picked,
  onPick,
}: {
  hosts: Host[];
  team1: string[];
  selfId: string;
  ready?: Set<string>;
  picked?: string | null;
  onPick?: (id: string) => void;
}) {
  const { t } = useI18n();
  const column = (inOne: boolean) =>
    bySeat(hosts)
      .filter((h) => team1.includes(h.user_id) === inOne)
      .map((h) => (
        <HostChip
          key={h.user_id}
          host={h}
          you={h.user_id === selfId}
          ready={ready?.has(h.user_id)}
          picked={picked === h.user_id}
          size={onPick ? 48 : 34}
          onClick={onPick ? () => onPick(h.user_id) : undefined}
        />
      ));
  return (
    <div className={`kt-pk-teams ${onPick ? "" : "is-small"}`}>
      <div className="kt-pk-team is-pink">
        <b>{t("Team")} 1</b>
        {column(true)}
      </div>
      <span className="kt-pk-teams-vs">VS</span>
      <div className="kt-pk-team is-blue">
        <b>{t("Team")} 2</b>
        {column(false)}
      </div>
    </div>
  );
}

/**
 * TikTok's match setup for three or four connected hosts: everyone for themselves, or 2 vs 2
 * where this host arranges the teams (tap two hosts to swap them), then the request goes to the
 * other hosts, who accept, decline or answer with their own arrangement.
 */
export function PkMatchSetup({
  battle,
  selfId,
  initial,
  onSent,
}: {
  battle: Connection;
  selfId: string;
  initial?: MatchDraft | null;
  onSent: () => void;
}) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const hosts = bySeat(battle.participants);
  const four = hosts.length === 4;
  const [format, setFormat] = useState<MatchDraft["format"]>(
    four && initial?.format === "teams" ? "teams" : "solo",
  );
  const [team1, setTeam1] = useState<string[]>(() => {
    const ids = hosts.map((h) => h.user_id);
    const given = (initial?.team1 ?? []).filter((id) => ids.includes(id));
    if (given.length === 2) return given;
    const others = ids.filter((id) => id !== selfId);
    return [selfId, others[0] ?? ""];
  });
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function pick(id: string) {
    if (!picked || picked === id) return setPicked(picked === id ? null : id);
    const sameTeam = team1.includes(picked) === team1.includes(id);
    if (sameTeam) return setPicked(id);
    // Swap the two hosts between the teams.
    setTeam1((list) => list.map((x) => (x === picked ? id : x === id ? picked : x)));
    setPicked(null);
  }

  async function send() {
    setBusy(true);
    setError("");
    try {
      const mine = team1.includes(selfId)
        ? team1
        : hosts.map((h) => h.user_id).filter((id) => !team1.includes(id));
      const partner = hosts.find((h) => h.user_id !== selfId && mine.includes(h.user_id));
      await pkAction(
        format === "teams" && partner
          ? {
              action: "match_request",
              battleId: battle.id,
              format: "teams",
              partnerRoomId: partner.room_id,
            }
          : { action: "match_request", battleId: battle.id, format: "solo" },
      );
      refreshPk(cache);
      onSent();
    } catch {
      setError(t("Try again"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="kt-pk-setup">
      <div className="kt-pk-modes" role="radiogroup" aria-label={t("Match type")}>
        <button
          type="button"
          role="radio"
          aria-checked={format === "solo"}
          className={format === "solo" ? "is-on" : ""}
          onClick={() => setFormat("solo")}
        >
          <Users size={22} />
          <strong>{t("Solo match")}</strong>
          <small>{t("Everyone for themselves")}</small>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={format === "teams"}
          className={format === "teams" ? "is-on" : ""}
          disabled={!four}
          onClick={() => setFormat("teams")}
        >
          <Swords size={22} />
          <strong>{t("Team match")}</strong>
          <small>{four ? t("2 vs 2") : t("Needs 4 hosts")}</small>
        </button>
      </div>
      {format === "teams" ? (
        <>
          <TeamBoard hosts={hosts} team1={team1} selfId={selfId} picked={picked} onPick={pick} />
          <p className="kt-pk-setup-hint">
            <ArrowLeftRight size={14} /> {t("Tap two hosts to swap their teams")}
          </p>
        </>
      ) : (
        <div className="kt-pk-solo">
          {hosts.map((h) => (
            <HostChip key={h.user_id} host={h} you={h.user_id === selfId} />
          ))}
        </div>
      )}
      <button
        type="button"
        className="kt-btn kt-btn-grad"
        disabled={busy}
        onClick={() => void send()}
      >
        {busy ? <LoaderCircle className="spinner" size={17} /> : <Swords size={17} />}
        {t("Send match invite")}
      </button>
      <p className="kt-pk-setup-hint">{t("The match starts when every host accepts")}</p>
      {error && <p className="kt-error">{error}</p>}
    </div>
  );
}

/**
 * Pop-up for a host of a 3–4 host connection when another host asks for a match: the format,
 * the proposed teams with a check on everyone who has agreed, and Decline / Change / Accept.
 */
export function PkMatchIncoming({
  battle,
  selfId,
  at,
  onProfile,
  onChange,
}: {
  battle: Connection;
  selfId: string;
  /** Server time now (ms). */
  at: number;
  onProfile: (id: string) => void;
  onChange: (draft: MatchDraft) => void;
}) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const request = matchRequest(battle, at);
  if (!request?.by) return null;
  const { by, ready, format, team1, seconds } = request;
  async function answer(action: "match_request" | "match_decline") {
    setBusy(action);
    setError("");
    try {
      await pkAction({ action, battleId: battle.id });
      refreshPk(cache);
    } catch {
      setError(t("Try again"));
    } finally {
      setBusy("");
    }
  }
  return (
    <div className="kt-pk-incoming is-match" role="alertdialog" aria-live="assertive">
      <div className="kt-pk-incoming-head">
        <span className="kt-pk-incoming-icon">
          <Swords size={20} />
        </span>
        <div>
          <strong>{t("Match request")}</strong>
          <small>{seconds}s</small>
        </div>
      </div>
      <button type="button" className="kt-pk-incoming-from" onClick={() => onProfile(by.user_id)}>
        <Avatar src={by.avatar_url} name={by.name} size={40} live />
        <span>
          <strong>{by.name}</strong>
          <small>
            {format === "teams"
              ? t("invites you to a Team match · 2 vs 2")
              : t("invites you to a Solo match · everyone for themselves")}
          </small>
        </span>
      </button>
      {format === "teams" ? (
        <TeamBoard hosts={battle.participants} team1={team1} selfId={selfId} ready={ready} />
      ) : (
        <div className="kt-pk-solo is-small">
          {bySeat(battle.participants).map((h) => (
            <HostChip
              key={h.user_id}
              host={h}
              you={h.user_id === selfId}
              ready={ready.has(h.user_id)}
              size={34}
            />
          ))}
        </div>
      )}
      <div className="kt-pk-incoming-actions is-three">
        <button
          type="button"
          className="kt-btn kt-btn-ghost"
          disabled={Boolean(busy)}
          onClick={() => void answer("match_decline")}
        >
          <X size={17} />
          {t("Decline")}
        </button>
        <button
          type="button"
          className="kt-btn kt-btn-ghost"
          disabled={Boolean(busy)}
          onClick={() => onChange({ format, team1 })}
        >
          <ArrowLeftRight size={16} />
          {t("Change")}
        </button>
        <button
          type="button"
          className="kt-btn kt-btn-grad"
          disabled={Boolean(busy)}
          onClick={() => void answer("match_request")}
        >
          {busy === "match_request" ? (
            <LoaderCircle className="spinner" size={17} />
          ) : (
            <Check size={17} />
          )}
          {t("Accept")}
        </button>
      </div>
      {error && <p className="kt-error">{error}</p>}
    </div>
  );
}
