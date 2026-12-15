import { useEffect, useMemo, useRef, useState } from "react";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownUp,
  ChevronDown,
  Crown,
  LoaderCircle,
  Spade,
  Trophy,
  Undo2,
  X,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Avatar } from "./avatar";
import { KonkanBadge } from "./konkan-level";
import { authenticatedApi } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import {
  OPEN_MIN,
  RANKS,
  ROUNDS,
  SUITS,
  isJoker,
  isRed,
  meldInfo,
  rankOf,
  sortHand,
  suitOf,
  type Card,
  type KonkanView,
} from "@/lib/konkan";

export type KonkanGame = {
  id: string;
  status: "lobby" | "playing" | "between" | "finished" | "stopped";
  version: number;
  createdBy: string;
  hostId: string;
  lobbyPlayers: string[];
  lobbyEndsAt: string | null;
  turnEndsAt: string | null;
  nextAt: string | null;
  winners: string[];
  people: Record<string, { name: string; avatar: string | null; konkanLevel?: number }>;
  /** XP each player got when the game finished, with their Konkan level before and after. */
  awards?: { user: string; xp: number; from: number; to: number }[];
  view: KonkanView | null;
};
type KonkanAnswer = { serverTime: string; game: KonkanGame | null };

const OPEN_STATES = ["lobby", "playing", "between"];
const parse = (raw: unknown): KonkanAnswer => {
  const r = (raw ?? {}) as Partial<KonkanAnswer>;
  return { serverTime: r.serverTime ?? new Date().toISOString(), game: r.game ?? null };
};

export const konkanQuery = (roomId: string) =>
  queryOptions({
    queryKey: ["konkan", roomId],
    queryFn: async () =>
      parse(await authenticatedApi("live/interactions", { op: "konkan", roomId, action: "state" })),
    staleTime: 1000,
    // Polling also settles turns that ran out of time; signals bring every other change at once.
    refetchInterval: (q) => {
      const g = q.state.data?.game;
      return g && OPEN_STATES.includes(g.status) ? 3000 : g ? 6000 : false;
    },
  });

type Move =
  | { action: "create" | "join" | "leave" | "start" | "stop" | "draw" | "take" | "return" }
  | { action: "lay"; melds: Card[][] }
  | { action: "add"; meld: number; cards: Card[] }
  | { action: "swap"; meld: number; card: Card }
  | { action: "discard"; card: Card };

export async function konkanMove(roomId: string, move: Move) {
  return parse(await authenticatedApi("live/interactions", { op: "konkan", roomId, ...move }));
}

/** Opens (or creates) the room's game from Room controls / My seat. */
export const KONKAN_OPEN = "kt-konkan-open";

const REASONS: Record<string, string> = {
  open_51: "The first lay down must be at least 51",
  bad_meld: "These cards don't make a set or a run",
  bad_swap: "This card can't take the joker's place",
  use_taken: "Use the card you took from the pile first",
  not_your_turn: "It's not your turn",
  draw_first: "Take a card first",
  already_drew: "You already took a card",
  open_first: "Lay down 51 first",
  seat_required: "Only the host and people on the mic can play",
  table_full: "The table is full (4 players)",
  need_two: "At least 2 players are needed",
  no_joker: "This group has no joker",
  cannot_return: "This card can't go back now",
  discard_empty: "The pile is empty",
  not_allowed: "Action not permitted",
};

/** One playing card (or its back). */
export function PlayingCard({
  card,
  size = "md",
  selected = false,
  onClick,
}: {
  card: Card | null;
  size?: "sm" | "md";
  selected?: boolean;
  onClick?: (() => void) | undefined;
}) {
  const cls = `kt-kk-card is-${size} ${card === null ? "is-back" : ""} ${
    card !== null && isJoker(card) ? "is-joker" : card !== null && isRed(card) ? "is-red" : ""
  } ${selected ? "is-sel" : ""}`;
  const body =
    card === null ? (
      <span className="kt-kk-back" />
    ) : isJoker(card) ? (
      <>
        <b>★</b>
        <i>JOKER</i>
      </>
    ) : (
      <>
        <b>{RANKS[rankOf(card)]}</b>
        <i>{SUITS[suitOf(card)]}</i>
      </>
    );
  const suit = card !== null && !isJoker(card) ? SUITS[suitOf(card)] : undefined;
  return onClick ? (
    <button type="button" className={cls} data-suit={suit} onClick={onClick}>
      {body}
    </button>
  ) : (
    <span className={cls} data-suit={suit}>
      {body}
    </span>
  );
}

function useClock(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [on]);
  return now;
}

/**
 * The stage Konkan game over the LIVE: a small pill for everyone, which opens the table. Players
 * (host and mic guests who joined) see their own hand and play their turn; viewers only watch.
 */
export function KonkanLayer({
  roomId,
  selfId,
  canPlay,
  onWin,
}: {
  roomId: string;
  selfId: string;
  canPlay: boolean;
  onWin: (game: KonkanGame) => void;
}) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const q = useQuery(konkanQuery(roomId));
  const game = q.data?.game ?? null;
  const skew = q.data ? Date.parse(q.data.serverTime) - q.dataUpdatedAt : 0;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Card[]>([]);
  const [staged, setStaged] = useState<Card[][]>([]);
  const [sortBy, setSortBy] = useState<"suit" | "rank">("suit");
  const announced = useRef("");
  const live = Boolean(game && game.status !== "stopped");
  const now = useClock(live) + skew;

  // Room controls / My seat: start a game (or join the open one) and show the table.
  useEffect(() => {
    const go = () => {
      setOpen(true);
      void run({ action: "create" });
    };
    window.addEventListener(KONKAN_OPEN, go);
    return () => window.removeEventListener(KONKAN_OPEN, go);
  });

  const view = game?.view ?? null;
  const isPlayer = Boolean(view?.hand) || Boolean(game?.lobbyPlayers.includes(selfId));
  // Players see the table as soon as a game they are in opens.
  const gameId = game?.id;
  useEffect(() => {
    if (gameId && isPlayer) setOpen(true);
  }, [gameId, isPlayer]);

  // A finished game names its winners in the chat, once.
  useEffect(() => {
    if (game?.status === "finished" && game.awards?.length && announced.current !== game.id) {
      announced.current = game.id;
      onWin(game);
    }
  }, [game, onWin]);

  // Cards that left the hand leave the selection and the groups being made.
  const hand = view?.hand ?? null;
  useEffect(() => {
    if (!hand) return;
    setSelected((s) => s.filter((c) => hand.includes(c)));
    setStaged((g) => g.filter((m) => m.every((c) => hand.includes(c))));
  }, [hand]);

  const run = async (move: Move) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await konkanMove(roomId, move);
      cache.setQueryData(konkanQuery(roomId).queryKey, r);
      if (move.action === "lay") setStaged([]);
      if (["lay", "add", "swap", "discard"].includes(move.action)) setSelected([]);
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      setError(t(m.startsWith("reason:") ? (REASONS[m.slice(7)] ?? "Action not permitted") : m));
    } finally {
      setBusy(false);
    }
  };

  if (!game || game.status === "stopped") return null;
  const name = (id: string) => game.people[id]?.name || "…";
  const myTurn = view?.turn === selfId && game.status === "playing";
  const left = (at: string | null) =>
    at ? Math.max(0, Math.ceil((Date.parse(at) - now) / 1000)) : 0;

  const status =
    game.status === "lobby"
      ? t("Starting in {n}s").replace("{n}", String(left(game.lobbyEndsAt)))
      : game.status === "between"
        ? t("Next round in {n}s").replace("{n}", String(left(game.nextAt)))
        : game.status === "finished"
          ? t("{name} won").replace("{name}", game.winners.map(name).join(" · "))
          : myTurn
            ? t("Your turn · {n}s").replace("{n}", String(left(game.turnEndsAt)))
            : t("{name}'s turn").replace("{name}", name(view?.turn ?? ""));

  if (!open)
    return (
      <button type="button" className="kt-kk-pill" data-no-swipe onClick={() => setOpen(true)}>
        <span className="kt-kk-pill-ico">
          <Spade size={13} />
        </span>
        <b>{t("Konkan")}</b>
        <span className={myTurn ? "is-me" : ""}>{status}</span>
        {game.status === "lobby" && canPlay && !game.lobbyPlayers.includes(selfId) && (
          <em>{t("Join")}</em>
        )}
      </button>
    );

  const canStop = selfId === game.hostId || selfId === game.createdBy;
  return (
    <section className="kt-kk" data-no-swipe data-vaul-no-drag aria-label={t("Konkan")}>
      <header className="kt-kk-head">
        <span className="kt-kk-pill-ico">
          <Spade size={13} />
        </span>
        <b>{t("Konkan")}</b>
        {view && game.status !== "lobby" && (
          <small>
            {t("Round {n}/{m}").replace("{n}", String(view.round)).replace("{m}", String(ROUNDS))}
          </small>
        )}
        <span className={`kt-kk-status ${myTurn ? "is-me" : ""}`}>{status}</span>
        <Link to="/konkan" className="kt-kk-icon" aria-label={t("Konkan · best players")}>
          <Trophy size={15} />
        </Link>
        {canStop && game.status !== "finished" && (
          <button
            type="button"
            className="kt-kk-icon"
            aria-label={t("Stop the game")}
            onClick={() => {
              if (window.confirm(t("Stop the game for everyone?"))) void run({ action: "stop" });
            }}
          >
            <X size={16} />
          </button>
        )}
        <button
          type="button"
          className="kt-kk-icon"
          aria-label={t("Minimise")}
          onClick={() => setOpen(false)}
        >
          <ChevronDown size={18} />
        </button>
      </header>

      {game.status === "lobby" && (
        <Lobby game={game} selfId={selfId} canPlay={canPlay} busy={busy} run={run} />
      )}

      {view && game.status !== "lobby" && (
        <>
          <Players game={game} view={view} now={now} />
          {game.status === "playing" ? (
            <Table
              game={game}
              view={view}
              selfId={selfId}
              myTurn={myTurn}
              busy={busy}
              selected={selected}
              setSelected={setSelected}
              staged={staged}
              setStaged={setStaged}
              sortBy={sortBy}
              setSortBy={setSortBy}
              setError={setError}
              run={run}
            />
          ) : (
            <Results game={game} view={view} />
          )}
        </>
      )}
      {error && (
        <p className="kt-kk-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function Lobby({
  game,
  selfId,
  canPlay,
  busy,
  run,
}: {
  game: KonkanGame;
  selfId: string;
  canPlay: boolean;
  busy: boolean;
  run: (m: Move) => Promise<void>;
}) {
  const { t } = useI18n();
  const joined = game.lobbyPlayers.includes(selfId);
  const canStart =
    (selfId === game.createdBy || selfId === game.hostId) && game.lobbyPlayers.length >= 2;
  return (
    <div className="kt-kk-lobby">
      <div className="kt-kk-seats">
        {[0, 1, 2, 3].map((i) => {
          const id = game.lobbyPlayers[i];
          return (
            <div key={i} className={`kt-kk-seat ${id ? "is-in" : ""}`}>
              {id ? (
                <>
                  <Avatar src={game.people[id]?.avatar} size={46} />
                  <span>{game.people[id]?.name}</span>
                  <KonkanBadge level={game.people[id]?.konkanLevel ?? 1} />
                </>
              ) : (
                <>
                  <span className="kt-kk-seat-empty">+</span>
                  <span>{t("Free seat")}</span>
                </>
              )}
            </div>
          );
        })}
      </div>
      <p className="kt-kk-hint">
        {t("2–4 players · 14 cards · first lay down 51 · 3 rounds · for fun only")}
      </p>
      <div className="kt-kk-actions">
        {canPlay && !joined && (
          <button
            type="button"
            className="kt-kk-btn is-main"
            disabled={busy}
            onClick={() => void run({ action: "join" })}
          >
            {t("Join the game")}
          </button>
        )}
        {joined && (
          <button
            type="button"
            className="kt-kk-btn"
            disabled={busy}
            onClick={() => void run({ action: "leave" })}
          >
            {t("Leave")}
          </button>
        )}
        {canStart && (
          <button
            type="button"
            className="kt-kk-btn is-main"
            disabled={busy}
            onClick={() => void run({ action: "start" })}
          >
            {busy ? <LoaderCircle className="animate-spin" size={16} /> : t("Start now")}
          </button>
        )}
        {!canPlay && !joined && <p className="kt-kk-hint">{t("Watch the game here")}</p>}
      </div>
    </div>
  );
}

function Players({ game, view, now }: { game: KonkanGame; view: KonkanView; now: number }) {
  const { t } = useI18n();
  const ends = game.turnEndsAt ? Date.parse(game.turnEndsAt) : 0;
  const frac =
    game.status === "playing" && ends ? Math.max(0, Math.min(1, (ends - now) / 30000)) : 0;
  return (
    <div className="kt-kk-players">
      {view.players.map((p) => {
        const turn = game.status === "playing" && view.turn === p.id;
        return (
          <div
            key={p.id}
            className={`kt-kk-player ${turn ? "is-turn" : ""} ${p.out ? "is-out" : ""}`}
            style={turn ? ({ "--kk-left": frac } as React.CSSProperties) : undefined}
          >
            <span className="kt-kk-ring">
              <Avatar src={game.people[p.id]?.avatar} size={34} />
            </span>
            <span className="kt-kk-pname">
              <KonkanBadge level={game.people[p.id]?.konkanLevel ?? 1} />
              {game.people[p.id]?.name}
            </span>
            <span className="kt-kk-pmeta">
              {p.out ? (
                t("Out")
              ) : (
                <>
                  <em title={t("Cards")}>🂠 {p.cards}</em>
                  {p.opened && <em className="is-open">51 ✓</em>}
                </>
              )}
              <em className="is-pts" title={t("Penalty points")}>
                {p.total}
              </em>
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Table({
  game,
  view,
  selfId,
  myTurn,
  busy,
  selected,
  setSelected,
  staged,
  setStaged,
  sortBy,
  setSortBy,
  setError,
  run,
}: {
  game: KonkanGame;
  view: KonkanView;
  selfId: string;
  myTurn: boolean;
  busy: boolean;
  selected: Card[];
  setSelected: (f: (s: Card[]) => Card[]) => void;
  staged: Card[][];
  setStaged: (f: (s: Card[][]) => Card[][]) => void;
  sortBy: "suit" | "rank";
  setSortBy: (s: "suit" | "rank") => void;
  setError: (s: string) => void;
  run: (m: Move) => Promise<void>;
}) {
  const { t } = useI18n();
  const me = view.players.find((p) => p.id === selfId);
  const opened = Boolean(me?.opened);
  const stagedFlat = staged.flat();
  const hand = useMemo(
    () =>
      sortHand(
        (view.hand ?? []).filter((c) => !stagedFlat.includes(c)),
        sortBy,
      ),
    [view.hand, stagedFlat.join(","), sortBy],
  );
  const play = myTurn && view.phase === "play";
  const sel = selected.length ? meldInfo(selected) : null;
  const stagedValue = staged.reduce((s, m) => s + (meldInfo(m)?.value ?? 0), 0);
  const canLay = play && staged.length > 0 && (opened || stagedValue >= OPEN_MIN);

  const tapMeld = (id: number, cards: Card[]) => {
    if (!play || !selected.length) return;
    if (!opened) return setError(t("Lay down 51 first"));
    if (meldInfo([...cards, ...selected]))
      return void run({ action: "add", meld: id, cards: selected });
    const joker = cards.find(isJoker);
    if (
      selected.length === 1 &&
      joker !== undefined &&
      meldInfo([...cards.filter((c) => c !== joker), selected[0]!])
    )
      return void run({ action: "swap", meld: id, card: selected[0]! });
    setError(t("These cards don't fit this group"));
  };

  const hint = !myTurn
    ? ""
    : view.phase === "draw"
      ? t("Take a card: tap the deck or the pile")
      : view.took !== null && !view.acted
        ? t("Use the card you took, or put it back")
        : !opened
          ? t("Make groups worth 51 to lay down, or discard a card")
          : t("Lay down, add to the table, then discard a card");

  return (
    <div className="kt-kk-table">
      <div className="kt-kk-melds">
        {view.melds.length === 0 && <p className="kt-kk-empty">{t("Nothing on the table yet")}</p>}
        {view.melds.map((m) => (
          <button
            type="button"
            key={m.id}
            className={`kt-kk-meld ${play && selected.length ? "is-target" : ""}`}
            onClick={() => tapMeld(m.id, m.cards)}
            aria-label={game.people[m.owner]?.name}
          >
            {m.cards.map((c) => (
              <PlayingCard key={c} card={c} size="sm" />
            ))}
          </button>
        ))}
      </div>

      <div className="kt-kk-piles">
        <button
          type="button"
          className={`kt-kk-pile ${myTurn && view.phase === "draw" ? "is-go" : ""}`}
          disabled={!myTurn || view.phase !== "draw" || busy}
          onClick={() => void run({ action: "draw" })}
        >
          <PlayingCard card={null} />
          <small>{view.stock}</small>
        </button>
        <button
          type="button"
          className={`kt-kk-pile ${myTurn && view.phase === "draw" && view.discardTop !== null ? "is-go" : ""}`}
          disabled={!myTurn || view.phase !== "draw" || view.discardTop === null || busy}
          onClick={() => void run({ action: "take" })}
        >
          {view.discardTop === null ? (
            <span className="kt-kk-card is-md is-slot" />
          ) : (
            <PlayingCard card={view.discardTop} />
          )}
          <small>{t("Pile")}</small>
        </button>
        {hint && <p className={`kt-kk-turnhint ${busy ? "is-busy" : ""}`}>{hint}</p>}
      </div>

      {view.hand && (
        <div className="kt-kk-mine">
          {staged.length > 0 && (
            <div className="kt-kk-staged">
              {staged.map((m, i) => (
                <button
                  type="button"
                  key={m.join("-")}
                  className="kt-kk-group"
                  onClick={() => setStaged((g) => g.filter((_, k) => k !== i))}
                  aria-label={t("Take back")}
                >
                  {m.map((c) => (
                    <PlayingCard key={c} card={c} size="sm" />
                  ))}
                  <b>{meldInfo(m)?.value}</b>
                </button>
              ))}
              {!opened && (
                <span className={`kt-kk-sum ${stagedValue >= OPEN_MIN ? "is-ok" : ""}`}>
                  {stagedValue}/{OPEN_MIN}
                </span>
              )}
            </div>
          )}
          <div className="kt-kk-hand">
            {hand.map((c) => (
              <PlayingCard
                key={c}
                card={c}
                selected={selected.includes(c)}
                onClick={() =>
                  setSelected((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]))
                }
              />
            ))}
          </div>
          <div className="kt-kk-actions">
            <button
              type="button"
              className="kt-kk-btn is-icon"
              aria-label={t("Sort")}
              onClick={() => setSortBy(sortBy === "suit" ? "rank" : "suit")}
            >
              <ArrowDownUp size={16} />
            </button>
            {play && view.took !== null && !view.acted && (
              <button
                type="button"
                className="kt-kk-btn"
                disabled={busy}
                onClick={() => void run({ action: "return" })}
              >
                <Undo2 size={15} /> {t("Put back")}
              </button>
            )}
            {play && selected.length >= 3 && (
              <button
                type="button"
                className="kt-kk-btn"
                disabled={!sel}
                onClick={() => {
                  setStaged((g) => [...g, sel!.order]);
                  setSelected(() => []);
                }}
              >
                {sel ? t("Group · {n}").replace("{n}", String(sel.value)) : t("Not a group")}
              </button>
            )}
            {canLay && (
              <button
                type="button"
                className="kt-kk-btn is-main"
                disabled={busy}
                onClick={() => void run({ action: "lay", melds: staged })}
              >
                {t("Lay down")}
              </button>
            )}
            {play && selected.length === 1 && (
              <button
                type="button"
                className="kt-kk-btn is-main"
                disabled={busy}
                onClick={() => void run({ action: "discard", card: selected[0]! })}
              >
                {t("Throw card")}
              </button>
            )}
            {busy && <LoaderCircle className="animate-spin" size={16} />}
          </div>
        </div>
      )}
    </div>
  );
}

function Results({ game, view }: { game: KonkanGame; view: KonkanView }) {
  const { t } = useI18n();
  const last = view.rounds[view.rounds.length - 1];
  const done = game.status === "finished";
  const award = (id: string) => game.awards?.find((a) => a.user === id);
  const order = [...view.players].sort(
    (a, b) => Number(a.out) - Number(b.out) || a.total - b.total,
  );
  return (
    <div className={`kt-kk-results ${done ? "is-done" : ""}`}>
      {done ? (
        <div className="kt-kk-winner">
          <div className="kt-kk-winner-faces">
            {game.winners.map((id) => (
              <span key={id} className="kt-kk-winner-face">
                <Crown size={18} className="kt-kk-crown" />
                <Avatar src={game.people[id]?.avatar} size={54} />
              </span>
            ))}
          </div>
          <b>
            {t("{name} won Konkan").replace(
              "{name}",
              game.winners.map((id) => game.people[id]?.name ?? "").join(" · "),
            )}
          </b>
        </div>
      ) : (
        last && (
          <p className="kt-kk-round-title">
            {last.winner
              ? t("{name} won round {n}")
                  .replace("{name}", game.people[last.winner]?.name ?? "")
                  .replace("{n}", String(last.round))
              : t("Round {n} ended").replace("{n}", String(last.round))}
          </p>
        )
      )}
      <ol className="kt-kk-score">
        {order.map((p) => (
          <li key={p.id} className={p.out ? "is-out" : ""}>
            <Avatar src={game.people[p.id]?.avatar} size={24} />
            <span>{game.people[p.id]?.name}</span>
            <KonkanBadge level={award(p.id)?.to ?? game.people[p.id]?.konkanLevel ?? 1} />
            {done && award(p.id) ? (
              <em className="is-xp">+{award(p.id)!.xp} XP</em>
            ) : (
              last && !p.out && <em>+{last.penalties[p.id] ?? 0}</em>
            )}
            <b>{p.out ? t("Out") : p.total}</b>
          </li>
        ))}
      </ol>
      <p className="kt-kk-hint">{t("Fewest penalty points wins · for fun only")}</p>
    </div>
  );
}
