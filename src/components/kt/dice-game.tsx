import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Crown, LoaderCircle } from "lucide-react";
import { Avatar } from "./avatar";
import { FitName } from "./fit-name";
import { useI18n } from "@/lib/i18n";
import {
  DICE_RESULT_MS,
  DICE_ROLL_MS,
  diceFace,
  diceWinners,
  type DiceRoll,
  type DiceRound,
} from "@/lib/dice-game";

/** Pip spots (3×3 grid cells 1–9) for each value. */
const PIPS: Record<number, number[]> = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9],
};
const FACES: { v: number; cls: string }[] = [
  { v: 1, cls: "is-front" },
  { v: 2, cls: "is-right" },
  { v: 3, cls: "is-top" },
  { v: 4, cls: "is-bottom" },
  { v: 5, cls: "is-left" },
  { v: 6, cls: "is-back" },
];

/** One ivory 3D die that tumbles (when `rolling`) and lands showing `value`. */
export function Die({
  value,
  rolling,
  spin = 0,
  size = 34,
  className = "",
}: {
  value: number;
  rolling: boolean;
  /** Varies the tumble so two dice never turn alike. */
  spin?: number;
  size?: number;
  className?: string;
}) {
  const f = diceFace(value);
  const style = {
    "--ds": `${size}px`,
    "--fx": `${f.x}deg`,
    "--fy": `${f.y}deg`,
    "--sx": `${f.x + 720 + spin * 90}deg`,
    "--sy": `${f.y + 540 - spin * 90}deg`,
    "--sz": `${spin % 2 ? -360 : 360}deg`,
  } as CSSProperties;
  return (
    <span className={`kt-die ${rolling ? "is-rolling" : ""} ${className}`} style={style}>
      <span className="kt-die-toss">
        <span className="kt-die-cube">
          <span className="kt-die-core" />
          {FACES.map((face) => (
            <span key={face.v} className={`kt-die-face ${face.cls} is-v${face.v}`}>
              {PIPS[face.v]!.map((cell) => (
                <i key={cell} style={{ gridArea: `c${cell}` }} />
              ))}
            </span>
          ))}
        </span>
      </span>
      <span className="kt-die-shadow" />
    </span>
  );
}

/** A pair of dice, tumbling for DICE_ROLL_MS after `at`, then the total. */
function DicePair({
  roll,
  now,
  size,
  win,
}: {
  roll: DiceRoll;
  now: number;
  size: number;
  win?: boolean;
}) {
  const rolling = now - roll.at < DICE_ROLL_MS;
  return (
    <span className={`kt-dice-pair ${rolling ? "is-rolling" : "is-landed"} ${win ? "is-win" : ""}`}>
      <Die value={roll.d1} rolling={rolling} spin={1} size={size} />
      <Die value={roll.d2} rolling={rolling} spin={2} size={size} />
      {!rolling && <b className="kt-dice-total">{roll.total}</b>}
    </span>
  );
}

export type Spot = { id: string; left: number; top: number; size: number };

/** Where each roller's stage tile is, relative to the layer (re-measured while shown). */
export function useTileSpots(
  layer: React.RefObject<HTMLDivElement | null>,
  ids: string[],
  hostId: string,
) {
  const [spots, setSpots] = useState<Spot[]>([]);
  const key = ids.join();
  useLayoutEffect(() => {
    const measure = () => {
      const el = layer.current;
      if (!el) return;
      const scope: ParentNode = el.closest(".kt-room") ?? document;
      const box = el.getBoundingClientRect();
      const esc = (v: string) => (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(v) : v);
      const next: Spot[] = [];
      for (const id of ids) {
        // In a PK, only this room's own side (its compact stage) is searched.
        const tile =
          scope.querySelector<HTMLElement>(`.kt-tile[data-member="${esc(id)}"]`) ??
          (id === hostId ? scope.querySelector<HTMLElement>(".kt-tile[data-host]") : null);
        if (!tile) continue;
        const r = tile.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const short = Math.min(r.width, r.height);
        next.push({
          id,
          left: r.left - box.left + r.width / 2,
          top: r.top - box.top + Math.min(r.height * 0.5, r.width * 0.9),
          size: Math.round(Math.max(20, Math.min(54, short * 0.22))),
        });
      }
      setSpots((cur) => (JSON.stringify(cur) === JSON.stringify(next) ? cur : next));
    };
    measure();
    const timer = setInterval(measure, 500);
    window.addEventListener("resize", measure);
    return () => {
      clearInterval(timer);
      window.removeEventListener("resize", measure);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ids are keyed by `key`
  }, [key, hostId, layer]);
  return spots;
}

/**
 * The stage dice game as everyone in the LIVE sees it: dice tumbling on each roller's tile, a
 * board with the countdown and the totals (with a Roll button for stage members who have not
 * rolled yet), then the winner card. Calls onResult once when the round ends and onDone after.
 */
export function DiceLayer({
  round,
  hostId,
  canRoll,
  selfId,
  busy,
  onRoll,
  onResult,
  onDone,
}: {
  round: DiceRound;
  hostId: string;
  canRoll: boolean;
  selfId: string;
  busy: boolean;
  onRoll: () => void;
  onResult: (round: DiceRound) => void;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const layer = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(timer);
  }, []);
  const ended = now >= round.endsAt;
  const reported = useRef("");
  useEffect(() => {
    if (!ended || reported.current === round.id) return;
    reported.current = round.id;
    onResult(round);
  }, [ended, round, onResult]);
  useEffect(() => {
    if (now > round.endsAt + DICE_RESULT_MS) onDone();
  }, [now, round.endsAt, onDone]);
  const spots = useTileSpots(
    layer,
    round.rolls.map((r) => r.userId),
    hostId,
  );
  const result = ended ? diceWinners(round) : null;
  const winners = new Set(result?.winners.map((w) => w.userId));
  const rolled = round.rolls.some((r) => r.userId === selfId);
  const left = Math.max(0, Math.ceil((round.endsAt - now) / 1000));
  const lastLanding = Math.max(...round.rolls.map((r) => r.at)) + DICE_ROLL_MS;
  // The winner shows once the last dice have landed.
  const reveal = ended && now >= lastLanding;
  const sorted = [...round.rolls].sort((a, b) => b.total - a.total || a.at - b.at);
  return (
    <div ref={layer} className={`kt-dice-layer ${reveal ? "is-over" : ""}`} aria-live="polite">
      {spots.map((spot) => {
        const roll = round.rolls.find((r) => r.userId === spot.id);
        if (!roll) return null;
        const win = reveal && winners.has(roll.userId);
        return (
          <div
            key={spot.id}
            className={`kt-dice-spot ${win ? "is-win" : reveal && result ? "is-lose" : ""}`}
            style={{ left: spot.left, top: spot.top }}
          >
            {win && <Crown className="kt-dice-crown" size={Math.round(spot.size * 0.7)} />}
            <DicePair roll={roll} now={now} size={spot.size} win={win} />
          </div>
        );
      })}
      {!reveal && (
        <div className="kt-dice-board">
          <span className="kt-dice-board-head">
            <Die value={5} rolling={false} size={16} />
            <b>{t("Dice game")}</b>
            <em className={left <= 5 ? "is-low" : ""}>{left}s</em>
          </span>
          <span className="kt-dice-board-list">
            {sorted.map((r) => (
              <span key={r.userId} className="kt-dice-chip">
                <Avatar src={r.avatar} name={r.name} size={20} />
                <b>{now - r.at < DICE_ROLL_MS ? "…" : r.total}</b>
              </span>
            ))}
          </span>
          {canRoll && !rolled && !ended && (
            <button type="button" className="kt-dice-roll" disabled={busy} onClick={onRoll}>
              {busy ? <LoaderCircle className="spinner" size={14} /> : t("Roll")}
            </button>
          )}
        </div>
      )}
      {reveal && (
        <div
          className={`kt-dice-win ${result && result.winners.length > 1 ? "is-draw" : ""}`}
          role="status"
        >
          <span className="kt-dice-win-rays" aria-hidden="true" />
          {result ? (
            <>
              <span className="kt-dice-win-faces">
                {result.winners.slice(0, 4).map((w) => (
                  <span key={w.userId} className="kt-dice-win-face">
                    <Avatar
                      src={w.avatar}
                      name={w.name}
                      size={result.winners.length > 1 ? 44 : 58}
                    />
                    <Crown size={18} className="kt-dice-win-crown" />
                  </span>
                ))}
              </span>
              <strong className="kt-dice-win-title" data-fit-row>
                {result.winners.length > 1 ? (
                  t("Draw!")
                ) : (
                  <FitName name={t("{name} wins!").replace("{name}", result.winners[0]!.name)} />
                )}
              </strong>
              {result.winners.length > 1 && (
                <small className="kt-dice-win-names">
                  {result.winners.map((w) => w.name).join(" · ")}
                </small>
              )}
              <span className="kt-dice-win-score">
                <Die value={result.winners[0]!.d1} rolling={false} size={22} />
                <Die value={result.winners[0]!.d2} rolling={false} size={22} />
                <b>{result.top}</b>
              </span>
              <span className="kt-dice-win-rest">
                {sorted
                  .filter((r) => !winners.has(r.userId))
                  .slice(0, 5)
                  .map((r) => (
                    <span key={r.userId}>
                      <Avatar src={r.avatar} name={r.name} size={18} />
                      {r.total}
                    </span>
                  ))}
              </span>
              <span className="kt-dice-confetti" aria-hidden="true">
                {Array.from({ length: 14 }, (_, i) => (
                  <i key={i} style={{ "--i": i } as CSSProperties} />
                ))}
              </span>
            </>
          ) : (
            <>
              <strong className="kt-dice-win-title is-small">{t("Nobody else rolled")}</strong>
              {round.rolls[0] && (
                <span className="kt-dice-win-score">
                  <Die value={round.rolls[0].d1} rolling={false} size={20} />
                  <Die value={round.rolls[0].d2} rolling={false} size={20} />
                  <b>{round.rolls[0].total}</b>
                </span>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
