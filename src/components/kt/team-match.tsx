import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Crown, LoaderCircle, Timer, Square } from "lucide-react";
import type { z } from "zod";
import { authenticatedApi, type presentationSchema } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import { Avatar } from "./avatar";
import { DisplayName } from "./display-name";

type Team = NonNullable<z.infer<typeof presentationSchema>["team"]>;
type Person = { id: string; name: string; avatar: string | null };

const DURATIONS = [180, 300, 600] as const;

/** Live score bar for a team match between the people on the mic. */
export function TeamMatchBar({
  team,
  now,
  onProfile,
}: {
  team: Team;
  /** Server-corrected clock in ms. */
  now: number;
  onProfile: (id: string) => void;
}) {
  const { t } = useI18n();
  const a = team.members.filter((m) => m.team === 1);
  const b = team.members.filter((m) => m.team === 2);
  const sa = a.reduce((n, m) => n + m.score, 0);
  const sb = b.reduce((n, m) => n + m.score, 0);
  const total = sa + sb;
  const share = total > 0 ? Math.min(88, Math.max(12, (sa / total) * 100)) : 50;
  const left = Math.max(0, Math.ceil((Date.parse(team.ends_at) - now) / 1000));
  const active = team.phase === "active";
  const verdict = (side: 1 | 2) =>
    active || team.result === "stopped"
      ? null
      : team.result === "draw" || !team.winner_team
        ? "draw"
        : team.winner_team === side
          ? "win"
          : "lose";
  const faces = (list: typeof a, side: 1 | 2) => (
    <div className={`kt-team-faces is-${side === 1 ? "red" : "blue"}`}>
      {list.slice(0, 6).map((m) => (
        <button
          key={m.user_id}
          type="button"
          title={`${m.name} · ${m.score.toLocaleString()}`}
          onClick={() => onProfile(m.user_id)}
        >
          <Avatar src={m.avatar_url} name={m.name} size={22} />
        </button>
      ))}
      {list.length > 6 && <span className="kt-team-more">+{list.length - 6}</span>}
      {verdict(side) && (
        <span className={`kt-team-verdict is-${verdict(side)}`}>
          {verdict(side) === "win" ? (
            <>
              <Crown size={11} /> {t("WIN")}
            </>
          ) : verdict(side) === "lose" ? (
            t("LOSE")
          ) : (
            t("DRAW")
          )}
        </span>
      )}
    </div>
  );
  return (
    <section className="kt-team" aria-label={t("Team match")}>
      <div className="kt-team-bar">
        <span className="kt-team-red" style={{ width: `${share}%` }}>
          {sa.toLocaleString()}
        </span>
        <span className="kt-team-blue">{sb.toLocaleString()}</span>
        <em className="kt-team-clock">
          <Timer size={11} />
          {active
            ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`
            : t(team.result === "stopped" ? "Stopped" : "Final")}
        </em>
      </div>
      <div className="kt-team-row">
        {faces(a, 1)}
        {faces(b, 2)}
      </div>
    </section>
  );
}

/** Team matches whose winner was already celebrated on this page (once per match). */
const celebrated = new Set<string>();

/**
 * The end of a red / blue team match: a golden crown comes down over the LIVE with
 * "Congratulations! Red team won", the final score and the winners' faces and names, each
 * under a small crown, for 8 seconds. Shown once per match (also to someone who joins while
 * the finished match is still shown), never for a draw or a stopped match.
 */
export function TeamWinCelebration({ team }: { team: Team }) {
  const { t } = useI18n();
  const win = team.phase === "ended" && team.result !== "stopped" && team.result !== "draw";
  const side = win ? team.winner_team : null;
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (side !== 1 && side !== 2) return undefined;
    if (celebrated.has(team.id)) return undefined;
    // Someone joining long after the match ended sees the result bar only.
    if (Date.now() - Date.parse(team.ends_at) > 90000) return undefined;
    celebrated.add(team.id);
    setShow(true);
    const timer = setTimeout(() => setShow(false), 8000);
    return () => clearTimeout(timer);
  }, [team.id, side]);
  if (!show || (side !== 1 && side !== 2)) return null;
  const winners = team.members.filter((m) => m.team === side).sort((x, y) => y.score - x.score);
  const score = (n: number) =>
    team.members.filter((m) => m.team === n).reduce((a, m) => a + m.score, 0);
  const red = side === 1;
  return (
    <div
      className={`kt-team-win is-${red ? "red" : "blue"}`}
      role="status"
      onClick={() => setShow(false)}
    >
      <div className="kt-team-win-card">
        <span className="kt-team-win-rays" aria-hidden="true" />
        <span className="kt-team-win-crown" aria-hidden="true">
          <Crown size={64} strokeWidth={1.6} />
        </span>
        <strong className="kt-team-win-title">{t("Congratulations!")}</strong>
        <span className="kt-team-win-team">{t(red ? "Red team won" : "Blue team won")}</span>
        <span className="kt-team-win-score">
          <b className="is-red">{score(1).toLocaleString()}</b>
          <i>:</i>
          <b className="is-blue">{score(2).toLocaleString()}</b>
        </span>
        <small className="kt-team-win-label">{t("Winners")}</small>
        <ul className="kt-team-win-people">
          {winners.map((m, i) => (
            <li key={m.user_id} style={{ animationDelay: `${0.5 + i * 0.12}s` }}>
              <span className="kt-team-win-face">
                <Crown size={16} className="kt-team-win-mini" aria-hidden="true" />
                <Avatar src={m.avatar_url} name={m.name} size={44} />
              </span>
              <bdi className="kt-team-win-name">{m.name}</bdi>
              <em>{m.score.toLocaleString()}</em>
            </li>
          ))}
        </ul>
        <span className="kt-team-win-confetti" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <i key={i} />
          ))}
        </span>
      </div>
    </div>
  );
}

/**
 * Host / LIVE admin sheet: split the host and the people on the mic into two teams and start a
 * timed match, or stop the running one. Gifts to a member score for their team.
 */
export function TeamMatchPanel({
  roomId,
  host,
  guests,
  team,
  onDone,
}: {
  roomId: string;
  host: Person;
  guests: Person[];
  team: Team | null;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const people = [host, ...guests];
  // Alternate the starting split so both teams have players.
  const [teams, setTeams] = useState<Record<string, 0 | 1 | 2>>(() =>
    Object.fromEntries(people.map((p, i) => [p.id, (i % 2 === 0 ? 1 : 2) as 1 | 2])),
  );
  const [seconds, setSeconds] = useState<number>(300);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = team?.phase === "active";
  const chosen = people.filter((p) => (teams[p.id] ?? 0) > 0);
  const ready = chosen.some((p) => teams[p.id] === 1) && chosen.some((p) => teams[p.id] === 2);

  async function send(action: "start" | "stop") {
    setBusy(true);
    setError("");
    try {
      await authenticatedApi("live/interactions", {
        op: "team",
        roomId,
        action,
        seconds,
        teams:
          action === "start"
            ? chosen.map((p) => ({ userId: p.id, team: teams[p.id] as 1 | 2 }))
            : [],
      });
      await cache.invalidateQueries({ queryKey: ["community-room", roomId] });
      onDone();
    } catch {
      setError(t("Try again"));
    } finally {
      setBusy(false);
    }
  }

  if (running)
    return (
      <div className="kt-team-panel">
        <p className="kt-muted">{t("A team match is running.")}</p>
        <button
          type="button"
          className="kt-join-main is-quiet"
          disabled={busy}
          onClick={() => void send("stop")}
        >
          <Square size={15} /> {t("Stop the match")}
        </button>
        {error && <p className="kt-error">{error}</p>}
      </div>
    );

  return (
    <div className="kt-team-panel">
      <p className="kt-muted">
        {t(
          "Split the people on the mic into two teams. Gifts sent to a player count for their team — the team with more points wins.",
        )}
      </p>
      {guests.length === 0 ? (
        <p className="kt-team-empty">{t("Invite at least one person to the mic first.")}</p>
      ) : (
        <ul className="kt-team-list">
          {people.map((p) => {
            const v = teams[p.id] ?? 0;
            return (
              <li key={p.id}>
                <Avatar src={p.avatar} name={p.name} size={36} />
                <strong>
                  <DisplayName name={p.name} />
                </strong>
                <div className="kt-team-pick" role="radiogroup" aria-label={p.name}>
                  {(
                    [
                      [1, "Red"],
                      [2, "Blue"],
                      [0, "Out"],
                    ] as const
                  ).map(([n, label]) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={v === n}
                      className={`is-${n === 1 ? "red" : n === 2 ? "blue" : "out"} ${v === n ? "is-active" : ""}`}
                      onClick={() => setTeams((s) => ({ ...s, [p.id]: n }))}
                    >
                      {t(label)}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="kt-team-time" role="radiogroup" aria-label={t("Duration")}>
        {DURATIONS.map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={seconds === d}
            className={seconds === d ? "is-active" : ""}
            onClick={() => setSeconds(d)}
          >
            {d / 60} {t("min")}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="kt-join-main"
        disabled={busy || !ready}
        onClick={() => void send("start")}
      >
        {busy ? <LoaderCircle className="spinner" size={18} /> : t("Start team match")}
      </button>
      {error && <p className="kt-error">{error}</p>}
    </div>
  );
}
