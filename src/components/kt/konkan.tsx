import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownUp,
  ChevronDown,
  Crown,
  LoaderCircle,
  Maximize2,
  Minimize2,
  Spade,
  Trophy,
  Info,
  Undo2,
  WandSparkles,
  X,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Avatar } from "./avatar";
import { useTileSpots } from "./dice-game";
import { KonkanBadge } from "./konkan-level";
import { useI18n } from "@/lib/i18n";
import { RACK_COLS, moveInRack, sortedRack, syncRack, type Rack } from "@/lib/konkan-rack";
import { konkanRequest, newerKonkan } from "@/lib/konkan-sync";
import { enterLandscape, exitLandscape, onFullscreenLeft } from "@/lib/landscape";
import {
  ROUNDS,
  TILE_COLORS,
  deadJoker,
  faceColour,
  faceRank,
  isSun,
  isWild,
  jokerSwap,
  meldFaces,
  meldInfo,
  meldProblem,
  rankOf,
  suitOf,
  suggestMelds,
  tableSides,
  type Card,
  type JokerFace,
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

/** One Konkan request, read into an answer (it gives up after `ms`, see konkanRequest). */
const konkanCall = async (body: Record<string, unknown>, ms: number, signal?: AbortSignal) =>
  parse(await konkanRequest(body, ms, signal));

export const konkanQuery = (roomId: string) =>
  queryOptions({
    queryKey: ["konkan", roomId],
    queryFn: ({ signal }) => konkanCall({ op: "konkan", roomId, action: "state" }, 8000, signal),
    structuralSharing: newerKonkan,
    staleTime: 1000,
    // Polling also settles turns that ran out of time; signals bring every other change at once.
    refetchInterval: (q) => {
      const g = q.state.data?.game;
      return g && OPEN_STATES.includes(g.status) ? 3000 : g ? 6000 : false;
    },
  });

type Move =
  | {
      action:
        "create" | "join" | "leave" | "start" | "stop" | "draw" | "take" | "return" | "rejoin";
    }
  | { action: "lay"; melds: Card[][] }
  | { action: "add"; meld: number; cards: Card[] }
  | { action: "swap"; meld: number; card: Card }
  | { action: "discard"; card: Card };

export async function konkanMove(roomId: string, move: Move) {
  return konkanCall({ op: "konkan", roomId, ...move }, 10000);
}

/** Opens (or creates) the room's game from Room controls / My seat. */
export const KONKAN_OPEN = "kt-konkan-open";
/** Two taps on the same rack tile within this time throw it. */
export const DOUBLE_TAP_MS = 380;
/** A press on a tile, the deck or the pile that slips less than this is still a tap. */
const TAP_SLIP = 36;
/** Refusals that mean this phone's table was behind: it reads the table again at once. */
const STALE = new Set([
  "not_your_turn",
  "already_drew",
  "draw_first",
  "no_game",
  "round_over",
  "use_taken",
  "no_meld",
  "not_in_hand",
  "cannot_return",
  "discard_empty",
  "no_lobby",
]);

const REASONS: Record<string, string> = {
  open_min: "Your first lay down needs more points",
  partner_discard: "You can't take your partner's tile",
  dead_joker: "A joker in a set of four stays there",
  bad_meld: "These cards don't make a set or a run",
  bad_swap: "This card can't take the joker's place",
  use_taken: "Use the card you took from the pile first",
  not_your_turn: "It's not your turn",
  draw_first: "Take a card first",
  already_drew: "You already took a card",
  open_first: "Open first: lay down your groups",
  seat_required: "Only the host and people on the mic can play",
  table_full: "The table is full (4 players)",
  need_two: "At least 2 players are needed",
  no_joker: "This group has no joker",
  cannot_return: "This card can't go back now",
  discard_empty: "The pile is empty",
  not_allowed: "Action not permitted",
  cannot_rejoin: "You can come back when the next round starts",
  joker_three: "A group of three can hold only one joker",
  joker_place: "Two jokers need a clear place: put them between tiles",
  sun_tile: "The sun tile is only the number it shows: the gold tile is the joker",
  keep_one: "Keep one tile to throw last: the round ends with a throw",
};

/** The joker tile's mark: our own golden Kurdish sun. */
function SunMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <g fill="#f4b400">
        {Array.from({ length: 21 }, (_, i) => (
          <path
            key={i}
            d="M16 1.5 17.4 8.6 14.6 8.6Z"
            transform={`rotate(${(i * 360) / 21} 16 16)`}
          />
        ))}
      </g>
      <circle cx="16" cy="16" r="7" fill="#ffcd2e" stroke="#e08a00" strokeWidth="1.2" />
    </svg>
  );
}

/**
 * One Konkan tile (or its back). A joker in the hand is the gold tile with the big sun (its own
 * number small under it); on the table it shows the tile it stands for (number and colour, or the
 * colours still missing in a set) with a small sun; a sun tile is only the joker's own number, so
 * it looks like that number with a small sun on white.
 */
export function PlayingCard({
  card,
  size = "md",
  joker = -1,
  stands = null,
  selected = false,
  hint = false,
  glow = false,
  onClick,
  onPointerDown,
  dragging = false,
  style,
}: {
  card: Card | null;
  size?: "sm" | "md" | "lg";
  /** This round's joker face: its two copies are jokers, a sun tile shows the face it stands for. */
  joker?: number;
  /** For a joker lying in a group on the table: the tile it stands for there. */
  stands?: JokerFace | null;
  selected?: boolean;
  /** Part of a group the player could lay down: a soft green mark. */
  hint?: boolean;
  /** A joker the player can take now, or the tile of theirs that takes it: a gold ring. */
  glow?: boolean;
  onClick?: (() => void) | undefined;
  onPointerDown?: ((e: ReactPointerEvent<HTMLElement>) => void) | undefined;
  dragging?: boolean;
  style?: React.CSSProperties;
}) {
  const sun = card !== null && isSun(card);
  const wild = card !== null && joker >= 0 && isWild(card, joker);
  const placed = wild ? stands : null;
  const colour =
    card === null
      ? ""
      : placed
        ? placed.colours.length === 1
          ? TILE_COLORS[placed.colours[0]!]
          : "any"
        : sun
          ? joker >= 0
            ? TILE_COLORS[faceColour(joker)]
            : ""
          : TILE_COLORS[suitOf(card)];
  const look = sun ? (joker >= 0 ? "is-sun" : "is-joker") : wild && !placed ? "is-joker" : "";
  const cls = `kt-kk-card is-${size} ${card === null ? "is-back" : ""} ${look} ${
    colour ? `is-c-${colour}` : ""
  } ${wild ? "is-wild" : ""} ${placed ? "is-placed" : ""} ${selected ? "is-sel" : ""} ${hint ? "is-hint" : ""} ${glow ? "is-glow" : ""} ${dragging ? "is-drag" : ""}`;
  const badge = (
    <span className="kt-kk-wild" aria-hidden="true">
      <SunMark />
    </span>
  );
  const body =
    card === null ? (
      <span className="kt-kk-back" />
    ) : sun && joker < 0 ? (
      <SunMark />
    ) : wild && !placed ? (
      <>
        <SunMark />
        <b className="kt-kk-face">{rankOf(card)}</b>
      </>
    ) : (
      <>
        <b>{placed ? placed.rank : sun ? faceRank(joker) : rankOf(card)}</b>
        {placed && placed.colours.length > 1 ? (
          <span className="kt-kk-dots">
            {placed.colours.map((k) => (
              <i key={k} className={`is-c-${TILE_COLORS[k]}`} />
            ))}
          </span>
        ) : (
          <i />
        )}
        {(placed || sun) && badge}
      </>
    );
  return onClick ? (
    <button
      type="button"
      className={cls}
      data-card={card ?? undefined}
      style={style}
      onClick={onClick}
      onPointerDown={onPointerDown}
    >
      {body}
    </button>
  ) : (
    <span className={cls} style={style}>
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
  /** People watching (not playing): whose rack they look at, and the short rules. */
  const [watch, setWatch] = useState<string | null>(null);
  const [rules, setRules] = useState(false);
  /** The player's own full screen (landscape where the phone allows it), only on this device. */
  const [full, setFull] = useState(false);
  useEffect(() => {
    if (!full) return;
    void enterLandscape();
    const off = onFullscreenLeft(() => setFull(false));
    return () => {
      off();
      exitLandscape();
    };
  }, [full]);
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

  // A finished game names its winners (and who lost) in the chat, once.
  useEffect(() => {
    if (game?.status === "finished" && game.winners.length && announced.current !== game.id) {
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

  // A message goes away by itself, so in full screen it never stays over the table.
  useEffect(() => {
    if (!error) return;
    const id = setTimeout(() => setError(""), 5000);
    return () => clearTimeout(id);
  }, [error]);

  // One move at a time (a ref, so two quick taps in the same moment never send two draws).
  const busyRef = useRef(false);
  const run = async (move: Move) => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    setError("");
    const key = konkanQuery(roomId).queryKey;
    try {
      const r = await konkanMove(roomId, move);
      // A table read that left before this move must not bring the old table back.
      await cache.cancelQueries({ queryKey: key });
      cache.setQueryData(key, r);
      if (move.action === "lay") setStaged([]);
      if (["lay", "add", "swap", "discard"].includes(move.action)) setSelected([]);
      return true;
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      const reason = m.startsWith("reason:") ? m.slice(7) : "";
      setError(t(reason ? (REASONS[reason] ?? "Action not permitted") : m));
      // This phone's table was behind, or the answer got lost on the way: read it again now.
      if (!reason || STALE.has(reason)) void cache.invalidateQueries({ queryKey: key });
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  if (!game || game.status === "stopped")
    return full ? <FullOff onOff={() => setFull(false)} /> : null;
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

  if (!open && !full)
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
        {view?.rejoin && canPlay && <em>{t("Come back")}</em>}
      </button>
    );

  const canStop = selfId === game.hostId || selfId === game.createdBy;
  const meOut = Boolean(view?.players.find((p) => p.id === selfId)?.out);
  const panel = (
    <section
      className={`kt-kk ${full ? "is-full" : ""}`}
      data-no-swipe
      data-vaul-no-drag
      data-turned-native
      aria-label={t("Konkan")}
    >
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
        <button
          type="button"
          className={`kt-kk-icon ${rules ? "is-on" : ""}`}
          aria-label={t("How to play")}
          onClick={() => setRules(!rules)}
        >
          <Info size={16} />
        </button>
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
          className={`kt-kk-icon ${full ? "is-on" : ""}`}
          aria-label={t(full ? "Exit full screen" : "Full screen")}
          onClick={() => setFull(!full)}
        >
          {full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
        {!full && (
          <button
            type="button"
            className="kt-kk-icon"
            aria-label={t("Minimise")}
            onClick={() => setOpen(false)}
          >
            <ChevronDown size={18} />
          </button>
        )}
      </header>

      {rules && <KonkanRules watching={!isPlayer} onClose={() => setRules(false)} />}

      {!rules && meOut && game.status !== "finished" && (
        <div className="kt-kk-rejoin">
          <span>
            <b>{t("You're out of the game")}</b>
            <small>
              {!view?.rejoin
                ? t("You can come back when the next round starts")
                : canPlay
                  ? t("The game is still on: come back and play")
                  : t("Take a seat on the mic to come back")}
            </small>
          </span>
          {view?.rejoin && canPlay && (
            <button
              type="button"
              className="kt-kk-btn is-main"
              disabled={busy}
              onClick={() => void run({ action: "rejoin" })}
            >
              {busy ? (
                <LoaderCircle className="animate-spin" size={16} />
              ) : (
                t("Come back to the game")
              )}
            </button>
          )}
        </div>
      )}

      {!rules && game.status === "lobby" && (
        <Lobby game={game} selfId={selfId} canPlay={canPlay} busy={busy} run={run} />
      )}

      {/* The table: each team (or, playing alone, every other seat) on its own side of a map
          table, the deck and pile in its middle, the player's rack along the bottom. */}
      {!rules && view && game.status === "playing" && (
        <div className={`kt-kk-arena ${view.hand ? "is-mine" : "is-watching"}`}>
          <Players
            game={game}
            view={view}
            selfId={selfId}
            now={now}
            picked={view.hands ? watch : null}
            onPick={view.hands ? (id) => setWatch(id === watch ? null : id) : undefined}
          />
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
            watch={watch}
          />
        </div>
      )}
      {!rules && view && (game.status === "between" || game.status === "finished") && (
        <Results game={game} view={view} />
      )}
      {error && (
        <p className="kt-kk-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
  // Full screen leaves the room's stage (whose containers would trap a fixed panel) for the body.
  return full && typeof document !== "undefined" ? createPortal(panel, document.body) : panel;
}

/** Leaves full screen once the game is gone. */
function FullOff({ onOff }: { onOff: () => void }) {
  useEffect(() => onOff(), [onOff]);
  return null;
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
  run: (m: Move) => Promise<boolean>;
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
        {t("2–4 players (4 = two teams) · first lay down 81 · 5 rounds · for fun only")}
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

function Players({
  game,
  view,
  selfId,
  now,
  picked = null,
  onPick,
}: {
  game: KonkanGame;
  view: KonkanView;
  selfId: string;
  now: number;
  /** Watchers: the player whose rack is shown, and a tap to pick one. */
  picked?: string | null;
  onPick?: ((id: string) => void) | undefined;
}) {
  const { t } = useI18n();
  const ends = game.turnEndsAt ? Date.parse(game.turnEndsAt) : 0;
  const frac =
    game.status === "playing" && ends ? Math.max(0, Math.min(1, (ends - now) / 30000)) : 0;
  const teams = view.players.some((p) => p.team !== null);
  return (
    <>
      {tableSides(view.players).map((ids, side) => (
        <div
          key={side}
          className={`kt-kk-side is-${side ? "b" : "a"} ${teams ? `is-team-${side}` : ""}`}
        >
          {teams && <span className="kt-kk-side-tag">{t(side ? "Team 2" : "Team 1")}</span>}
          {ids.map((id) => {
            const p = view.players.find((x) => x.id === id)!;
            const turn = game.status === "playing" && view.turn === p.id;
            return (
              <div
                key={p.id}
                className={`kt-kk-player ${turn ? "is-turn" : ""} ${p.out ? "is-out" : ""} ${
                  p.team !== null ? `is-team-${p.team}` : ""
                } ${onPick ? "is-pick" : ""} ${picked === p.id ? "is-picked" : ""} ${
                  p.id === selfId ? "is-me" : ""
                }`}
                {...(onPick && !p.out
                  ? {
                      role: "button",
                      tabIndex: 0,
                      onClick: () => onPick(p.id),
                      onKeyDown: (e: React.KeyboardEvent) => {
                        if (e.key === "Enter" || e.key === " ") onPick(p.id);
                      },
                    }
                  : {})}
                style={turn ? ({ "--kk-left": frac } as React.CSSProperties) : undefined}
              >
                <span className="kt-kk-ring">
                  <Avatar src={game.people[p.id]?.avatar} size={40} />
                  <KonkanBadge level={game.people[p.id]?.konkanLevel ?? 1} />
                </span>
                <span className="kt-kk-pname">{game.people[p.id]?.name}</span>
                <span className="kt-kk-pmeta">
                  {p.out ? (
                    <em className="is-outtag">{t("Out")}</em>
                  ) : (
                    <>
                      <em className="is-tiles">
                        <i aria-hidden="true" />
                        {p.cards}
                      </em>
                      {p.opened && <em className="is-open">{p.openValue ?? ""} ✓</em>}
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
      ))}
    </>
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
  watch,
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
  run: (m: Move) => Promise<boolean>;
  watch: string | null;
}) {
  const { t } = useI18n();
  const me = view.players.find((p) => p.id === selfId);
  const opened = Boolean(me?.opened);
  // The rack keeps the player's own places: tiles they move stay put, a new tile goes where it
  // was dropped (or to the first free place). Kept per game and round on this device.
  const rackKey = `kt-kk-rack:${game.id}:${view.round}`;
  const [rack, setRack] = useState<Rack>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(rackKey) ?? "null") as Rack | null;
      if (Array.isArray(saved)) return syncRack(saved, view.hand ?? []);
    } catch {
      /* a broken copy is ignored */
    }
    return sortedRack(view.hand ?? [], sortBy, view.joker);
  });
  const dropAt = useRef<number | null>(null);
  const handKey = (view.hand ?? []).join(",");
  useEffect(() => {
    setRack((r) => syncRack(r, view.hand ?? [], dropAt.current));
    dropAt.current = null;
  }, [handKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    try {
      sessionStorage.setItem(rackKey, JSON.stringify(rack));
    } catch {
      /* private mode */
    }
  }, [rack, rackKey]);
  const out = useMemo(() => new Set(staged.flat()), [staged]);
  const [drag, setDrag] = useState<{ key: string; dx: number; dy: number } | null>(null);
  const dragged = useRef(false);
  const canDraw = myTurn && view.phase === "draw" && !busy;
  const canThrow = myTurn && view.phase === "play" && !busy;
  // The pool: every thrown tile, face up like on a real table (its count on the pile opens it).
  const [poolOpen, setPoolOpen] = useState(false);
  const pool = view.pool ?? [];
  /**
   * A tap chooses a tile (or lets it go); a second tap on the same tile right after it throws that
   * tile when it is time to throw, so a tile goes out with a double tap.
   */
  const lastTap = useRef<{ card: Card; at: number } | null>(null);
  const tapTile = (c: Card) => {
    if (!dragged.current) chooseTile(c);
  };
  const chooseTile = (c: Card) => {
    const at = Date.now();
    const prev = lastTap.current;
    // Never a joker: two quick taps on it only choose it and let it go (it is thrown on purpose
    // with Throw or by dragging it onto the pile).
    if (canThrow && prev?.card === c && at - prev.at < DOUBLE_TAP_MS && !isWild(c, view.joker)) {
      lastTap.current = null;
      setSelected(() => [c]);
      void run({ action: "discard", card: c });
      return;
    }
    lastTap.current = { card: c, at };
    setSelected((s) => (s.includes(c) ? s.filter((x) => x !== c) : [...s, c]));
  };
  /**
   * Drags a tile, the deck or the pile (a short tap still works as a tap). Tiles move between
   * the rack's places or onto the pile to throw them; the deck or pile dropped on the rack takes
   * that tile into the place under the finger.
   */
  const startDrag = (
    e: ReactPointerEvent<HTMLElement>,
    key: string,
    drop: (target: Element | null, distance: number) => void,
  ) => {
    if (e.button !== 0) return;
    const sx = e.clientX;
    const sy = e.clientY;
    // In the turned full screen the page is a quarter turn from the glass.
    const turned =
      document.documentElement.classList.contains("kt-land") &&
      window.matchMedia("(orientation: portrait)").matches;
    let moved = false;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx;
      const dy = ev.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 8) return;
      moved = true;
      ev.preventDefault();
      setDrag({ key, dx: turned ? dy : dx, dy: turned ? -dx : dy });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      setDrag(null);
      if (!moved || ev.type === "pointercancel") return;
      dragged.current = true;
      setTimeout(() => (dragged.current = false), 60);
      drop(
        document.elementFromPoint(ev.clientX, ev.clientY),
        Math.hypot(ev.clientX - sx, ev.clientY - sy),
      );
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  const slotOf = (el: Element | null) => {
    const s = el?.closest<HTMLElement>(".kt-kk-hand [data-slot]");
    return s ? Number(s.dataset["slot"]) : null;
  };
  const dragTile = (e: ReactPointerEvent<HTMLElement>, card: Card) =>
    startDrag(e, `c${card}`, (el, distance) => {
      if (el?.closest("[data-drop='discard']")) {
        if (canThrow) void run({ action: "discard", card });
        return;
      }
      // Onto a group of the table: the tile goes on it, or takes the joker it shows.
      const onMeld = el?.closest<HTMLElement>("[data-meld]");
      const target = onMeld
        ? view.melds.find((m) => m.id === Number(onMeld.dataset["meld"]))
        : null;
      if (target) return placeOn(target.id, target.cards, [card]);
      const to = slotOf(el);
      // A finger that only slipped a little still taps: it chooses the tile.
      if (distance <= TAP_SLIP && (to === null || to === rack.indexOf(card)))
        return chooseTile(card);
      if (to !== null) setRack((r) => moveInRack(r, card, to));
    });
  /**
   * The deck or the pile: dropped on the rack, the tile goes to the place under the finger; a
   * press that slipped a little (or ended back on the pile) is a tap and takes the tile. Taps
   * that moved a few pixels used to do nothing at all ("sometimes I can't draw").
   */
  const dragPile = (e: ReactPointerEvent<HTMLElement>, action: "draw" | "take") => {
    if (!canDraw) return;
    const pile = e.currentTarget;
    startDrag(e, action, (el, distance) => {
      const onRack = Boolean(el?.closest(".kt-kk-hand"));
      if (!onRack && distance > TAP_SLIP && !(el && pile.contains(el))) return;
      dropAt.current = onRack ? slotOf(el) : null;
      void run({ action });
    });
  };
  const lift = (key: string) =>
    drag?.key === key ? { style: { translate: `${drag.dx}px ${drag.dy}px` } } : {};
  const play = myTurn && view.phase === "play";
  const sel = selected.length ? meldInfo(selected, view.joker) : null;
  // Two jokers that make no group say why (the Group button tells it instead of staying grey).
  const selProblem = selected.length && !sel ? meldProblem(selected, view.joker) : null;
  const stagedValue = staged.reduce((s, m) => s + (meldInfo(m, view.joker)?.value ?? 0), 0);
  // Laying the whole hand at once (one tile left to throw) finishes without the minimum.
  const leftAfter = (view.hand?.length ?? 0) - staged.flat().length;
  // One tile always stays in the hand: the round ends with a throw.
  const canLay =
    play &&
    staged.length > 0 &&
    leftAfter >= 1 &&
    (opened || stagedValue >= view.need || leftAfter === 1);
  const partnerTile =
    view.discardBy !== null &&
    view.discardBy !== selfId &&
    me?.team != null &&
    view.players.find((p) => p.id === view.discardBy)?.team === me.team;

  // The lay-down helper: the best groups in the free tiles, always counted, so the player sees
  // how close they are, which tiles make them (soft green), and can lay them with one tap.
  const hand = view.hand;
  const mustTile = view.took !== null && !opened && !out.has(view.took) ? view.took : null;
  const best = useMemo(
    () =>
      hand
        ? suggestMelds(
            hand.filter((c) => !out.has(c)),
            view.joker,
            mustTile,
          )
        : null,
    [hand, out, view.joker, mustTile],
  );
  const bestValue = stagedValue + (best?.value ?? 0);
  const bestMelds = [...staged, ...(best?.melds ?? [])];
  const bestLeft = leftAfter - (best?.melds.flat().length ?? 0);
  const ready =
    bestMelds.length > 0 && bestLeft >= 1 && (opened || bestValue >= view.need || bestLeft === 1);
  const hinted = useMemo(() => new Set(best?.melds.flat() ?? []), [best]);
  // Before the draw: would the pile's tile let this player lay down this turn?
  const top = view.discardTop;
  const pileOpens = useMemo(() => {
    if (!hand || opened || top === null || view.phase !== "draw" || !myTurn || partnerTile)
      return false;
    const r = suggestMelds([...hand, top], view.joker, top);
    return r.melds.length > 0 && r.value >= view.need;
  }, [hand, opened, top, view.phase, view.joker, view.need, myTurn, partnerTile]);
  // After opening: tiles that can take a joker off the table, and those jokers (both get a gold
  // ring on the player's turn: put the tile on the joker, or tap the joker, to take it).
  const takes = useMemo(() => {
    const tiles = new Set<Card>();
    const jokers = new Set<Card>();
    if (!hand || !opened) return { tiles, jokers };
    for (const c of hand) {
      if (out.has(c)) continue;
      for (const m of view.melds) {
        const done = jokerSwap(m.cards, c, view.joker);
        if (!done) continue;
        tiles.add(c);
        jokers.add(done.joker);
      }
    }
    return { tiles, jokers };
  }, [hand, opened, out, view.melds, view.joker]);
  const steals = [...takes.tiles];
  // After opening: free tiles that fit groups already on the table (never a joker, and never on
  // a group whose joker that tile could take back instead: adding would bury the joker there).
  const adds = useMemo(() => {
    if (!hand || !opened) return [];
    const melds = view.melds.map((m) => ({ id: m.id, cards: [...m.cards] }));
    const found: { meld: number; card: Card }[] = [];
    for (const c of hand) {
      if (out.has(c) || isWild(c, view.joker)) continue;
      for (const m of melds) {
        if (jokerSwap(m.cards, c, view.joker)) continue;
        const info = meldInfo([...m.cards, c], view.joker);
        if (!info) continue;
        m.cards = info.order;
        found.push({ meld: m.id, card: c });
        break;
      }
    }
    // One tile always stays in the hand to throw last.
    return found.slice(0, Math.max(0, hand.length - out.size - 1));
  }, [hand, opened, out, view.melds, view.joker]);
  const layBest = () => void run({ action: "lay", melds: bestMelds });
  const addAll = async () => {
    for (const a of adds) if (!(await run({ action: "add", meld: a.meld, cards: [a.card] }))) break;
  };

  // "Find groups": the best groups in the hand (with the taken discard when one must be used).
  const findGroups = () => {
    const free = (view.hand ?? []).filter((c) => !out.has(c));
    const must = view.took !== null && !opened && !out.has(view.took) ? view.took : null;
    const found = suggestMelds(free, view.joker, must);
    setSelected(() => []);
    if (!found.melds.length) return setError(t("No groups in your tiles yet"));
    setStaged((g) => [...g, ...found.melds]);
    const total = stagedValue + found.value;
    if (!opened && total < view.need && leftAfter - found.melds.flat().length > 1)
      setError(
        t("Your groups are worth {n}: you need {m} to lay down")
          .replace("{n}", String(total))
          .replace("{m}", String(view.need)),
      );
  };

  /**
   * A chosen tile on a group of the table. The real tile a joker stands for takes that joker back
   * (konkan.krd: put the real tile in its place and take the joker), even where the tile could
   * also be added: adding it used to win, so nobody could ever take a joker, and a set of three
   * then made its joker dead. Only when adding lets the player go out at once is it added.
   */
  const placeOn = (id: number, cards: Card[], tiles: Card[]) => {
    if (!play || !tiles.length) return;
    if (!opened) return setError(t("Open first: lay down your groups"));
    const grown = [...cards, ...tiles];
    const fits = meldInfo(grown, view.joker) !== null;
    const steal = tiles.length === 1 ? jokerSwap(cards, tiles[0]!, view.joker) : null;
    const goingOut = (view.hand?.length ?? 0) - tiles.length <= 1;
    if (steal && !(fits && goingOut))
      return void run({ action: "swap", meld: id, card: tiles[0]! });
    if (fits) return void run({ action: "add", meld: id, cards: tiles });
    const why =
      meldProblem(grown, view.joker) ??
      (tiles.length === 1 && deadJoker(cards, view.joker) ? "dead_joker" : null);
    if (why) return setError(t(REASONS[why]!));
    // One tile on a group with a joker: only the tile that joker shows takes it.
    if (tiles.length === 1 && cards.some((c) => isWild(c, view.joker)))
      return setError(t("Only the tile the joker shows can take it"));
    setError(t("These cards don't fit this group"));
  };
  /**
   * A tap on a group of the table: the chosen tiles go on it (or take its joker). With nothing
   * chosen, a tap on a group with a joker picks the player's tile that takes it (a second tap then
   * takes the joker), or says why it can't be taken now.
   */
  const tapMeld = (id: number, cards: Card[]) => {
    if (!play) return;
    if (selected.length) return placeOn(id, cards, selected);
    if (!cards.some((c) => isWild(c, view.joker))) return;
    if (!opened) return setError(t("Open first, then you can take a joker"));
    const match = (view.hand ?? []).find((c) => !out.has(c) && jokerSwap(cards, c, view.joker));
    if (match !== undefined) return setSelected(() => [match]);
    setError(
      t(
        deadJoker(cards, view.joker)
          ? REASONS["dead_joker"]!
          : "You don't have the tile this joker stands for",
      ),
    );
  };

  const teamOf = (id: string) => view.players.find((p) => p.id === id)?.team ?? null;
  // The table's groups scroll inside their own box: mark when more rows sit below, so nothing looks cut off.
  const meldsRef = useRef<HTMLDivElement>(null);
  const meldsKey = view.melds.map((m) => m.cards.length).join(",");
  const [meldsMore, setMeldsMore] = useState(false);
  useEffect(() => {
    const el = meldsRef.current;
    if (!el) return;
    const check = () => setMeldsMore(el.scrollHeight - el.scrollTop - el.clientHeight > 4);
    check();
    el.addEventListener("scroll", check, { passive: true });
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(check);
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", check);
      ro?.disconnect();
    };
  }, [meldsKey]);

  const hint = !myTurn
    ? ""
    : view.phase === "draw"
      ? pileOpens
        ? t("Take the pile's tile: with it you can lay down!")
        : t("Take a tile: tap the deck")
      : selected.length === 1 && takes.tiles.has(selected[0]!)
        ? t("Now tap the joker on the table to take it")
        : view.took !== null && !view.acted && !ready
          ? t("Use the card you took, or put it back")
          : opened && steals.length
            ? t("You can take a joker: put your glowing tile on it")
            : ready && best?.melds.length
              ? t(
                  best.konkan && !opened
                    ? "You have a Konkan! Tap the green button"
                    : "You can lay down! Tap the green button",
                )
              : !opened
                ? t("Your groups are worth {n}, you need {m}. Throw one tile")
                    .replace("{n}", String(bestValue))
                    .replace("{m}", String(view.need))
                : adds.length
                  ? t("Add your tiles to the table, then throw one tile")
                  : t("Double-tap a tile to throw it and end your turn");

  // Each side's groups lie on its own half of the table, around the deck and pile in the middle.
  const [sideA] = tableSides(view.players);
  const meld = (m: KonkanView["melds"][number]) => {
    const { order, faces } = meldFaces(m.cards, view.joker);
    return (
      <button
        type="button"
        key={m.id}
        data-meld={m.id}
        className={`kt-kk-meld ${play && (selected.length || drag?.key.startsWith("c")) ? "is-target" : ""} ${
          teamOf(m.owner) !== null ? `is-team-${teamOf(m.owner)}` : ""
        }`}
        onClick={() => tapMeld(m.id, m.cards)}
        aria-label={game.people[m.owner]?.name}
      >
        <span className="kt-kk-meld-who" aria-hidden="true">
          <Avatar src={game.people[m.owner]?.avatar} size={16} />
        </span>
        {order.map((c, i) => (
          <PlayingCard
            key={c}
            card={c}
            size="sm"
            joker={view.joker}
            stands={faces[i] ?? null}
            glow={play && takes.jokers.has(c)}
          />
        ))}
      </button>
    );
  };

  return (
    <>
      <div className="kt-kk-board">
        {poolOpen && (
          <KonkanPool
            game={game}
            joker={view.joker}
            pool={pool}
            onClose={() => setPoolOpen(false)}
          />
        )}
        <div className={`kt-kk-melds ${meldsMore ? "is-more" : ""}`} ref={meldsRef}>
          <div className="kt-kk-half is-a">
            {view.melds.filter((m) => sideA.includes(m.owner)).map(meld)}
          </div>
          <div className="kt-kk-half is-b">
            {view.melds.filter((m) => !sideA.includes(m.owner)).map(meld)}
          </div>
          {view.melds.length === 0 && (
            <p className="kt-kk-empty">{t("Nothing on the table yet")}</p>
          )}
        </div>

        <div className="kt-kk-piles">
          <button
            type="button"
            className={`kt-kk-pile is-deck ${canDraw ? "is-go" : ""}`}
            disabled={!canDraw}
            onPointerDown={(e) => dragPile(e, "draw")}
            onClick={() => !dragged.current && void run({ action: "draw" })}
          >
            <PlayingCard card={null} size="lg" dragging={drag?.key === "draw"} {...lift("draw")} />
            <small>{view.stock}</small>
          </button>
          <span className="kt-kk-pilebox">
            <button
              type="button"
              data-drop="discard"
              className={`kt-kk-pile is-discard ${
                canDraw && view.discardTop !== null && !partnerTile ? "is-go" : ""
              } ${pileOpens && canDraw ? "is-win" : ""} ${canThrow ? "is-throw" : ""} ${drag?.key.startsWith("c") && canThrow ? "is-target" : ""}`}
              disabled={
                canThrow
                  ? selected.length !== 1
                  : !canDraw || view.discardTop === null || partnerTile
              }
              onPointerDown={(e) => view.discardTop !== null && !partnerTile && dragPile(e, "take")}
              onClick={() => {
                if (dragged.current) return;
                if (canThrow && selected.length === 1)
                  return void run({ action: "discard", card: selected[0]! });
                void run({ action: "take" });
              }}
            >
              {/* Thrown tiles lie in a loose heap under the top one. */}
              <span
                className="kt-kk-stack"
                data-n={Math.max(0, Math.min(2, view.discardCount - 1))}
              >
                {view.discardTop === null ? (
                  <span className="kt-kk-card is-lg is-slot" />
                ) : (
                  <PlayingCard
                    card={view.discardTop}
                    size="lg"
                    joker={view.joker}
                    dragging={drag?.key === "take"}
                    {...lift("take")}
                  />
                )}
              </span>
              <small>
                {canThrow ? t("Throw here") : partnerTile ? t("Partner's tile") : t("Pile")}
              </small>
            </button>
            {pool.length > 0 && (
              <button
                type="button"
                className="kt-kk-poolbtn"
                aria-label={t("Tiles in the pool")}
                onClick={() => setPoolOpen(true)}
              >
                {pool.length}
              </button>
            )}
          </span>
          <span className="kt-kk-jokerbox" title={t("Joker")}>
            <span className="kt-kk-cap">
              <PlayingCard card={view.cap} size="sm" />
            </span>
            <PlayingCard card={view.joker} size="sm" joker={view.joker} />
            <small>{t("Joker")}</small>
          </span>
        </div>
      </div>
      {hint && <p className={`kt-kk-turnhint ${busy ? "is-busy" : ""}`}>{hint}</p>}

      {!view.hand && view.hands && <WatchRack game={game} view={view} id={watch} />}

      {view.hand && (
        <div className="kt-kk-mine">
          {staged.length > 0 && (
            <div className="kt-kk-staged">
              {staged.map((m, i) => {
                const { order, faces } = meldFaces(m, view.joker);
                return (
                  <button
                    type="button"
                    key={m.join("-")}
                    className="kt-kk-group"
                    onClick={() => setStaged((g) => g.filter((_, k) => k !== i))}
                    aria-label={t("Take back")}
                  >
                    {order.map((c, k) => (
                      <PlayingCard
                        key={c}
                        card={c}
                        size="sm"
                        joker={view.joker}
                        stands={faces[k] ?? null}
                      />
                    ))}
                    <b>{meldInfo(m, view.joker)?.value}</b>
                  </button>
                );
              })}
              {!opened && (
                <span className={`kt-kk-sum ${stagedValue >= view.need ? "is-ok" : ""}`}>
                  {stagedValue}/{view.need}
                </span>
              )}
            </div>
          )}
          {/* The player's buttons: choosing and arranging on one end of the rack, laying down and
              throwing on the other (one row above the rack on a phone held upright). */}
          <div className="kt-kk-actions">
            <div className="kt-kk-act is-l">
              {!opened && (
                <div className={`kt-kk-meter ${bestValue >= view.need ? "is-ok" : ""}`}>
                  <span>{t("Groups in your tiles")}</span>
                  <i>
                    <i style={{ width: `${Math.min(100, (bestValue / view.need) * 100)}%` }} />
                  </i>
                  <b>
                    {bestValue}/{view.need}
                  </b>
                </div>
              )}
              <button
                type="button"
                className="kt-kk-btn is-icon"
                aria-label={t("Sort")}
                onClick={() => {
                  const next = sortBy === "suit" ? "rank" : "suit";
                  setSortBy(next);
                  setRack(sortedRack(view.hand ?? [], next, view.joker));
                }}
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
                  disabled={!sel && !selProblem}
                  onClick={() => {
                    if (!sel) return setError(t(REASONS[selProblem!]!));
                    setStaged((g) => [...g, sel.order]);
                    setSelected(() => []);
                  }}
                >
                  {sel ? t("Group · {n}").replace("{n}", String(sel.value)) : t("Not a group")}
                </button>
              )}
              {play && selected.length < 3 && (
                <button type="button" className="kt-kk-btn" disabled={busy} onClick={findGroups}>
                  <WandSparkles size={15} /> {t("Find groups")}
                </button>
              )}
            </div>
            <div className="kt-kk-act is-r">
              {play && ready && (best?.melds.length ?? 0) > 0 && (
                <button
                  type="button"
                  className="kt-kk-btn is-main is-lay"
                  disabled={busy}
                  onClick={layBest}
                >
                  {t("Lay down · {n}").replace("{n}", String(bestValue))}
                </button>
              )}
              {play && adds.length > 0 && (
                <button
                  type="button"
                  className="kt-kk-btn is-main is-lay"
                  disabled={busy}
                  onClick={() => void addAll()}
                >
                  {t("Add to table ({n})").replace("{n}", String(adds.length))}
                </button>
              )}
              {play && staged.length > 0 && !(ready && (best?.melds.length ?? 0) > 0) && (
                <button
                  type="button"
                  className="kt-kk-btn is-main"
                  disabled={busy || !canLay}
                  onClick={() => void run({ action: "lay", melds: staged })}
                >
                  {t("Lay down")}
                  {!opened && !canLay ? ` ${stagedValue}/${view.need}` : ""}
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
              {busy && <LoaderCircle className="animate-spin kt-kk-busy" size={16} />}
            </div>
          </div>
          <div className="kt-kk-hand" style={{ ["--cols" as string]: RACK_COLS }}>
            {rack.map((c, i) => (
              <span key={i} className="kt-kk-slot" data-slot={i}>
                {c !== null && !out.has(c) && (
                  <PlayingCard
                    card={c}
                    joker={view.joker}
                    selected={selected.includes(c)}
                    hint={hinted.has(c) && !selected.includes(c)}
                    glow={play && takes.tiles.has(c) && !selected.includes(c)}
                    dragging={drag?.key === `c${c}`}
                    {...lift(`c${c}`)}
                    onPointerDown={(e) => dragTile(e, c)}
                    onClick={() => tapTile(c)}
                  />
                )}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/** People watching see the rack of the player they tapped (players never see each other's). */
function WatchRack({ game, view, id }: { game: KonkanGame; view: KonkanView; id: string | null }) {
  const { t } = useI18n();
  const tiles = id ? view.hands?.[id] : undefined;
  if (!id || !tiles)
    return <p className="kt-kk-watchhint">{t("Tap a player to see their tiles")}</p>;
  const rack = sortedRack(tiles, "suit", view.joker);
  return (
    <div className="kt-kk-mine is-watch">
      <p className="kt-kk-watchname">
        <Avatar src={game.people[id]?.avatar} size={20} />
        {t("{name}'s tiles").replace("{name}", game.people[id]?.name ?? "")}
      </p>
      <div className="kt-kk-hand" style={{ ["--cols" as string]: RACK_COLS }}>
        {rack.map((c, i) => (
          <span key={i} className="kt-kk-slot">
            {c !== null && <PlayingCard card={c} joker={view.joker} />}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Every tile thrown into the pool this round, newest first, each with who threw it. */
function KonkanPool({
  game,
  joker,
  pool,
  onClose,
}: {
  game: KonkanGame;
  joker: number;
  pool: { card: Card; by: string }[];
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="kt-kk-pool" role="dialog" aria-label={t("Tiles in the pool")}>
      <header>
        <b>
          {t("Tiles in the pool")} · {pool.length}
        </b>
        <button type="button" className="kt-kk-icon" aria-label={t("Close")} onClick={onClose}>
          <X size={16} />
        </button>
      </header>
      <p>{t("Newest first. Only the top tile can be taken.")}</p>
      <ul>
        {[...pool].reverse().map((p, i) => (
          <li key={`${p.card}-${i}`} className={i === 0 ? "is-top" : ""}>
            <PlayingCard card={p.card} size="sm" joker={joker} />
            <Avatar src={game.people[p.by]?.avatar} size={16} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The short rules, from the ⓘ in the table's header. */
const RULES = [
  "Goal: use all your tiles in groups. After 5 rounds the fewest penalty points wins.",
  "Groups: 3–4 of one number in different colours, or 3 or more numbers in a row in one colour (1-2-3 or 12-13-1).",
  "Joker: the gold tile with the big sun (one number below the turned-over tile, same colour). It stands for any tile. A white tile with a small sun is only the number it shows. On the table a joker shows the tile it stands for: after opening, put that tile on it (drag or tap) to take the joker; a joker beside three real tiles of one number stays.",
  "Each turn: take a tile from the deck or the last thrown tile, lay down or add to groups, then throw one tile. You finish a round by throwing your last tile. Tap the number on the pile to see every thrown tile.",
  "First lay down needs 81 points (61 once your partner has opened; once every opponent has opened, one more than their highest). A thrown tile you take before opening must be in that lay down. 1 and 10–13 count 10, 2–9 their number.",
  "Four players play two teams of two. You can't take your partner's thrown tile.",
  "Penalties: 100 if you never opened, otherwise the tiles left in your hand (a joker 25).",
  "Konkan: lay your whole hand in one turn, before you ever opened, with 10 or more in a row of one colour (like 1 to 10). Then those who never opened pay 200, the others 100 + their tiles.",
];
function KonkanRules({ watching, onClose }: { watching: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <div className="kt-kk-rules">
      <ol>
        {RULES.map((r) => (
          <li key={r}>{t(r)}</li>
        ))}
        {watching && <li>{t("Watching? Tap a player to see their tiles.")}</li>}
      </ol>
      <button type="button" className="kt-kk-btn is-main" onClick={onClose}>
        {t("Got it")}
      </button>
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
          <>
            <p className="kt-kk-round-title">
              {last.winner && <Crown size={18} className="kt-kk-round-crown" />}
              {last.winner
                ? t(last.konkan ? "{name} won round {n} with a Konkan!" : "{name} won round {n}")
                    .replace("{name}", game.people[last.winner]?.name ?? "")
                    .replace("{n}", String(last.round))
                : last.cancelled
                  ? t("Nobody finished: round {n} is dealt again").replace(
                      "{n}",
                      String(last.round),
                    )
                  : t("Round {n} ended").replace("{n}", String(last.round))}
            </p>
            {last.konkan && (
              <p className="kt-kk-konkan-note">
                {t("Konkan: 200 if never opened · 100 + tiles if opened")}
              </p>
            )}
          </>
        )
      )}
      {view.teamTotals && (
        <div className="kt-kk-teams">
          {view.teamTotals.map((total, team) => (
            <span key={team} className={`is-team-${team}`}>
              {t(team === 0 ? "Team 1" : "Team 2")} <b>{total}</b>
            </span>
          ))}
        </div>
      )}
      <ol className="kt-kk-score">
        {order.map((p, i) => {
          const pen = last && !p.out ? (last.penalties[p.id] ?? 0) : null;
          const top = done ? game.winners.includes(p.id) : last?.winner === p.id;
          return (
            <li
              key={p.id}
              className={`${p.out ? "is-out" : ""} ${top ? "is-top" : ""} ${
                p.team !== null ? `is-team-${p.team}` : ""
              }`}
            >
              <span className="kt-kk-score-rank">{i + 1}</span>
              <span className="kt-kk-score-face">
                <Avatar src={game.people[p.id]?.avatar} size={36} />
                {top && <Crown size={15} className="kt-kk-score-crown" />}
              </span>
              <span className="kt-kk-score-who">
                <span className="kt-kk-score-name">{game.people[p.id]?.name}</span>
                <KonkanBadge level={award(p.id)?.to ?? game.people[p.id]?.konkanLevel ?? 1} />
              </span>
              {done && award(p.id) ? (
                <em className="kt-kk-score-add is-xp">+{award(p.id)!.xp} XP</em>
              ) : pen !== null ? (
                <em className={`kt-kk-score-add ${pen ? "is-pen" : "is-zero"}`}>+{pen}</em>
              ) : (
                <em className="kt-kk-score-add" />
              )}
              <b className="kt-kk-score-total">{p.out ? t("Out") : p.total}</b>
            </li>
          );
        })}
      </ol>
      <p className="kt-kk-hint">{t("Fewest penalty points wins · for fun only")}</p>
    </div>
  );
}

/**
 * When a Konkan game ends, everyone in the room sees a golden crown on each winner's stage tile
 * (like the dice game) with the XP they earned, for a few seconds.
 */
export function KonkanCrowns({ roomId, hostId }: { roomId: string; hostId: string }) {
  const q = useQuery(konkanQuery(roomId));
  const game = q.data?.game ?? null;
  const layer = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<{ id: string; until: number } | null>(null);
  const finishedId = game?.status === "finished" && game.winners.length ? game.id : null;
  useEffect(() => {
    if (!finishedId) return;
    setShown((cur) =>
      cur?.id === finishedId ? cur : { id: finishedId, until: Date.now() + KONKAN_CROWN_MS },
    );
  }, [finishedId]);
  useEffect(() => {
    if (!shown) return;
    const left = shown.until - Date.now();
    if (left <= 0) return setShown(null);
    const timer = setTimeout(() => setShown(null), left);
    return () => clearTimeout(timer);
  }, [shown]);
  const on = Boolean(shown && game && shown.id === game.id);
  const winners = on && game ? game.winners : [];
  const spots = useTileSpots(layer, winners, hostId);
  if (!on || !game) return null;
  return (
    <div ref={layer} className="kt-dice-layer kt-kk-wincrowns" aria-hidden="true">
      {spots.map((spot) => {
        const xp = game.awards?.find((a) => a.user === spot.id)?.xp ?? 0;
        const size = Math.round(Math.max(26, Math.min(60, spot.size * 1.15)));
        return (
          <div
            key={spot.id}
            className="kt-kk-wincrown"
            style={{ left: spot.left, top: spot.top - spot.size * 1.35 }}
          >
            <Crown size={size} className="kt-kk-wincrown-ico" />
            {xp > 0 && <b className="kt-kk-wincrown-xp">+{xp} XP</b>}
          </div>
        );
      })}
    </div>
  );
}
const KONKAN_CROWN_MS = 12000;
