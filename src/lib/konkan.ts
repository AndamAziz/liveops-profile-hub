/**
 * Konkan (Kurdish/Iraqi rummy) for the LIVE stage: the host and mic guests play, viewers watch.
 * Pure game rules shared by the server (authoritative) and the client (hints and display).
 *
 * Played with tiles, Kurdish style: 106 tiles = numbers 1–13 in four colours, twice, plus two
 * jokers. Tiles are numbers 0–105 (id % 52: colour = ⌊/13⌋, number = %13 + 1) and the jokers are
 * 104 and 105. Values: 2–13 count their number; a 1 counts 1 at the low end of a run (1-2-3) and
 * 11 everywhere else (sets of 1s, after 13 in 12-13-1, left in the hand). For fun only: no coins.
 */

export type Card = number;
export type Meld = { id: number; owner: string; cards: Card[] };
export type RoundResult = {
  round: number;
  winner: string | null;
  penalties: Record<string, number>;
};
export type KonkanState = {
  players: string[];
  round: number;
  /** Who starts this round (index into players). */
  starter: number;
  turn: number;
  /** "draw": the player still has to take a card; "play": lay, add, swap, then discard. */
  phase: "draw" | "play";
  stock: Card[];
  discard: Card[];
  hands: Record<string, Card[]>;
  melds: Meld[];
  opened: string[];
  out: string[];
  totals: Record<string, number>;
  timeouts: Record<string, number>;
  /** The discard taken this turn: it must be used before the turn ends. */
  took: Card | null;
  /** The card drawn from the stock this turn (a timed-out turn throws it back). */
  drew: Card | null;
  /** Laid, added or swapped this turn (a taken discard can no longer be put back). */
  acted: boolean;
  reshuffled: boolean;
  rounds: RoundResult[];
  nextMeld: number;
};

export const ROUNDS = 3;
export const HAND = 14;
export const OPEN_MIN = 51;
export const MAX_PLAYERS = 4;
export const TURN_SECONDS = 30;
export const LOBBY_SECONDS = 20;
export const BETWEEN_SECONDS = 7;
export const NOT_OPENED_PENALTY = 100;
export const LEAVE_PENALTY = 100;
export const JOKER_PENALTY = 25;
export const MAX_TIMEOUTS = 3;

export const isJoker = (c: Card) => c >= 104;
/** 1 (ace) … 13 (king); 0 for a joker. */
export const rankOf = (c: Card) => (isJoker(c) ? 0 : ((c % 52) % 13) + 1);
/** 0 ♠, 1 ♥, 2 ♦, 3 ♣; -1 for a joker. */
export const suitOf = (c: Card) => (isJoker(c) ? -1 : Math.floor((c % 52) / 13));
/** Tile colours by `suitOf`: black, red, yellow, blue. */
export const TILE_COLORS = ["black", "red", "yellow", "blue"] as const;

/** A card's value inside a set (ace 11, faces 10). */
const setValue = (rank: number) => (rank === 1 ? 11 : rank);
/** A position's value inside a run: 1 is the low ace, 14 the high ace. */
const runValue = (pos: number) => (pos === 1 ? 1 : pos === 14 ? 11 : pos);
/** Penalty points of a card left in the hand. */
export const cardPoints = (c: Card) => (isJoker(c) ? JOKER_PENALTY : setValue(rankOf(c)));

export type MeldInfo = {
  kind: "set" | "run";
  value: number;
  /** The cards in table order (a joker in its place). */
  order: Card[];
};

/** A valid set or run and its value, or null. At most one joker per meld. */
export function meldInfo(cards: Card[]): MeldInfo | null {
  if (cards.length < 3 || new Set(cards).size !== cards.length) return null;
  const jokers = cards.filter(isJoker);
  const real = cards.filter((c) => !isJoker(c));
  if (jokers.length > 1 || real.length < 2) return null;
  // Set: 3 or 4 of one rank, every suit different.
  const rank = rankOf(real[0]!);
  if (cards.length <= 4 && real.every((c) => rankOf(c) === rank)) {
    if (new Set(real.map(suitOf)).size === real.length)
      return {
        kind: "set",
        value: setValue(rank) * cards.length,
        order: [...real].sort((a, b) => suitOf(a) - suitOf(b)).concat(jokers),
      };
    return null;
  }
  // Run: one suit, in a row; the ace is low (A-2-3) or high (Q-K-A), never both.
  const suit = suitOf(real[0]!);
  if (!real.every((c) => suitOf(c) === suit)) return null;
  let best: MeldInfo | null = null;
  for (const high of [false, true]) {
    const pos = (c: Card) => (high && rankOf(c) === 1 ? 14 : rankOf(c));
    const sorted = [...real].sort((a, b) => pos(a) - pos(b));
    const ps = sorted.map(pos);
    if (new Set(ps).size !== ps.length) continue;
    let lo = ps[0]!;
    let hi = ps[ps.length - 1]!;
    const gaps = hi - lo + 1 - ps.length;
    if (gaps > jokers.length) continue;
    if (gaps < jokers.length) {
      // The joker stands at an end: above when there is room, otherwise below.
      if (hi < 14) hi += 1;
      else if (lo > 1) lo -= 1;
      else continue;
    }
    if (hi > 14 || lo < 1 || hi - lo + 1 !== cards.length) continue;
    const order: Card[] = [];
    let value = 0;
    let i = 0;
    for (let p = lo; p <= hi; p++) {
      value += runValue(p);
      if (i < sorted.length && ps[i] === p) order.push(sorted[i++]!);
      else order.push(jokers[0]!);
    }
    if (!best || value > best.value) best = { kind: "run", value, order };
  }
  return best;
}

export class KonkanError extends Error {
  constructor(public code: string) {
    super(code);
  }
}
const fail = (code: string): never => {
  throw new KonkanError(code);
};

export type Rng = () => number;
export function shuffle<T>(list: T[], rng: Rng): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
export const fullDeck = () => Array.from({ length: 106 }, (_, i) => i);

/** Players still in the game, in seat order. */
export const activePlayers = (s: KonkanState) => s.players.filter((p) => !s.out.includes(p));

/** A new game: round 1 dealt, the first player holds 15 cards and starts by discarding. */
export function newGame(players: string[], rng: Rng): KonkanState {
  const s: KonkanState = {
    players: [...players],
    round: 0,
    starter: -1,
    turn: 0,
    phase: "play",
    stock: [],
    discard: [],
    hands: {},
    melds: [],
    opened: [],
    out: [],
    totals: Object.fromEntries(players.map((p) => [p, 0])),
    timeouts: {},
    took: null,
    drew: null,
    acted: false,
    reshuffled: false,
    rounds: [],
    nextMeld: 1,
  };
  return dealRound(s, rng);
}

/** Deals the next round; the starting seat moves on each round. */
export function dealRound(prev: KonkanState, rng: Rng): KonkanState {
  const s = clone(prev);
  s.round += 1;
  const n = s.players.length;
  let start = (s.starter + 1) % n;
  for (let k = 0; k < n && s.out.includes(s.players[start]!); k++) start = (start + 1) % n;
  s.starter = start;
  s.turn = start;
  const deck = shuffle(fullDeck(), rng);
  s.hands = {};
  for (let k = 0; k < n; k++) {
    const p = s.players[(start + k) % n]!;
    if (s.out.includes(p)) continue;
    s.hands[p] = deck.splice(0, k === 0 ? HAND + 1 : HAND);
  }
  s.stock = deck;
  s.discard = [];
  s.melds = [];
  s.opened = [];
  s.phase = "play";
  s.took = null;
  s.drew = null;
  s.acted = false;
  s.reshuffled = false;
  return s;
}

function clone(s: KonkanState): KonkanState {
  return structuredClone(s);
}

export const currentPlayer = (s: KonkanState) => s.players[s.turn]!;

function nextTurn(s: KonkanState) {
  const n = s.players.length;
  let t = s.turn;
  for (let k = 0; k < n; k++) {
    t = (t + 1) % n;
    if (!s.out.includes(s.players[t]!)) break;
  }
  s.turn = t;
  s.phase = "draw";
  s.took = null;
  s.drew = null;
  s.acted = false;
}

function removeCards(hand: Card[], cards: Card[]) {
  const left = [...hand];
  for (const c of cards) {
    const i = left.indexOf(c);
    if (i < 0) fail("not_in_hand");
    left.splice(i, 1);
  }
  return left;
}

/** Ends the round: the winner scores 0, the others their hand (100 if they never opened). */
function endRound(s: KonkanState, winner: string | null) {
  const penalties: Record<string, number> = {};
  for (const p of activePlayers(s)) {
    if (p === winner) penalties[p] = 0;
    else if (!s.opened.includes(p)) penalties[p] = NOT_OPENED_PENALTY;
    else penalties[p] = (s.hands[p] ?? []).reduce((sum, c) => sum + cardPoints(c), 0);
    s.totals[p] = (s.totals[p] ?? 0) + penalties[p]!;
  }
  if (winner === null) {
    // Nobody finished: the lowest penalty takes the round.
    const low = Math.min(...Object.values(penalties));
    const best = Object.keys(penalties).filter((p) => penalties[p] === low);
    winner = best.length === 1 ? best[0]! : null;
  }
  s.rounds.push({ round: s.round, winner, penalties });
}

export type Outcome = "turn" | "round" | "game";
/** After a round ends: the next round, or the whole game when it was the last. */
export function roundOver(s: KonkanState) {
  return s.rounds.length === s.round;
}
export function gameOver(s: KonkanState) {
  return activePlayers(s).length <= 1 || (roundOver(s) && s.round >= ROUNDS);
}
/** The game's winners: the players still in with the fewest penalty points. */
export function gameWinners(s: KonkanState) {
  const left = activePlayers(s);
  if (!left.length) return [];
  const low = Math.min(...left.map((p) => s.totals[p] ?? 0));
  return left.filter((p) => (s.totals[p] ?? 0) === low);
}

function finishIfEmpty(s: KonkanState, p: string) {
  if ((s.hands[p] ?? []).length === 0) endRound(s, p);
}

/** Draws one card from the stock, reshuffling the discards once; null when the round ran dry. */
function drawStock(s: KonkanState): Card | null {
  if (!s.stock.length) {
    if (s.reshuffled || s.discard.length < 2) return null;
    const top = s.discard.pop()!;
    s.stock = shuffle(s.discard, Math.random);
    s.discard = [top];
    s.reshuffled = true;
  }
  return s.stock.shift() ?? null;
}

export type Action =
  | { type: "draw" }
  | { type: "take" }
  | { type: "return" }
  | { type: "lay"; melds: Card[][] }
  | { type: "add"; meld: number; cards: Card[] }
  | { type: "swap"; meld: number; card: Card }
  | { type: "discard"; card: Card };

/** Applies one player's move; throws KonkanError when it breaks a rule. */
export function play(prev: KonkanState, actor: string, a: Action): KonkanState {
  if (roundOver(prev)) fail("round_over");
  if (currentPlayer(prev) !== actor) fail("not_your_turn");
  const s = clone(prev);
  s.timeouts[actor] = 0;
  const hand = s.hands[actor] ?? [];
  const opened = s.opened.includes(actor);
  switch (a.type) {
    case "draw": {
      if (s.phase !== "draw") fail("already_drew");
      const c = drawStock(s);
      if (c === null) {
        endRound(s, null);
        return s;
      }
      s.hands[actor] = [...hand, c];
      s.drew = c;
      s.phase = "play";
      return s;
    }
    case "take": {
      if (s.phase !== "draw") fail("already_drew");
      const c = s.discard.pop();
      if (c === undefined) fail("discard_empty");
      s.hands[actor] = [...hand, c!];
      s.took = c!;
      s.phase = "play";
      return s;
    }
    case "return": {
      if (s.took === null || s.acted || !hand.includes(s.took)) fail("cannot_return");
      s.hands[actor] = removeCards(hand, [s.took!]);
      s.discard.push(s.took!);
      s.took = null;
      s.phase = "draw";
      return s;
    }
    case "lay": {
      if (s.phase !== "play") fail("draw_first");
      if (!a.melds.length) fail("bad_meld");
      const all = a.melds.flat();
      const left = removeCards(hand, all);
      let total = 0;
      const infos = a.melds.map((m) => meldInfo(m) ?? fail("bad_meld"));
      for (const i of infos) total += i.value;
      if (!opened && total < OPEN_MIN) fail("open_51");
      if (!opened) s.opened.push(actor);
      for (const i of infos) s.melds.push({ id: s.nextMeld++, owner: actor, cards: i.order });
      s.hands[actor] = left;
      s.acted = true;
      finishIfEmpty(s, actor);
      return s;
    }
    case "add": {
      if (s.phase !== "play") fail("draw_first");
      if (!opened) fail("open_first");
      if (!a.cards.length) fail("bad_meld");
      const m = s.melds.find((x) => x.id === a.meld) ?? fail("no_meld");
      const left = removeCards(hand, a.cards);
      const info = meldInfo([...m.cards, ...a.cards]) ?? fail("bad_meld");
      m.cards = info.order;
      s.hands[actor] = left;
      s.acted = true;
      finishIfEmpty(s, actor);
      return s;
    }
    case "swap": {
      if (s.phase !== "play") fail("draw_first");
      if (!opened) fail("open_first");
      if (isJoker(a.card)) fail("bad_meld");
      const m = s.melds.find((x) => x.id === a.meld) ?? fail("no_meld");
      const joker = m.cards.find(isJoker);
      if (joker === undefined) fail("no_joker");
      const left = removeCards(hand, [a.card]);
      const info = meldInfo([...m.cards.filter((c) => c !== joker), a.card]) ?? fail("bad_swap");
      m.cards = info.order;
      s.hands[actor] = [...left, joker!];
      s.acted = true;
      return s;
    }
    case "discard": {
      if (s.phase !== "play") fail("draw_first");
      if (s.took !== null && hand.includes(s.took) && a.card !== s.took) fail("use_taken");
      if (s.took === a.card) fail("use_taken");
      s.hands[actor] = removeCards(hand, [a.card]);
      s.discard.push(a.card);
      if (!s.hands[actor]!.length) {
        endRound(s, actor);
        return s;
      }
      nextTurn(s);
      return s;
    }
  }
}

/** A player leaves (seat given up, too many timeouts): 100 penalty points and out of the game. */
export function removePlayer(prev: KonkanState, p: string): KonkanState {
  if (prev.out.includes(p) || !prev.players.includes(p)) return prev;
  const s = clone(prev);
  const wasTurn = currentPlayer(s) === p && !roundOver(s);
  s.out.push(p);
  s.totals[p] = (s.totals[p] ?? 0) + LEAVE_PENALTY;
  // Their cards leave the table with them.
  delete s.hands[p];
  if (wasTurn && activePlayers(s).length > 0) nextTurn(s);
  return s;
}

/** A turn that ran out of time: the system draws and throws back a card for the player. */
export function timeoutTurn(prev: KonkanState): KonkanState {
  const p = currentPlayer(prev);
  let s = clone(prev);
  // Undo a taken discard that was not used yet.
  if (s.phase === "play" && s.took !== null && !s.acted && s.hands[p]?.includes(s.took)) {
    s.hands[p] = removeCards(s.hands[p]!, [s.took]);
    s.discard.push(s.took);
    s.took = null;
    s.phase = "draw";
  }
  if (s.phase === "draw") {
    const c = drawStock(s);
    if (c === null) {
      endRound(s, null);
      return s;
    }
    s.hands[p] = [...(s.hands[p] ?? []), c];
    s.drew = c;
    s.phase = "play";
  }
  const hand = s.hands[p] ?? [];
  let card = s.drew !== null && hand.includes(s.drew) ? s.drew : hand[hand.length - 1];
  if (card === s.took) card = hand.find((c) => c !== s.took);
  if (card !== undefined) {
    s.hands[p] = removeCards(hand, [card]);
    s.discard.push(card);
  }
  const misses = (s.timeouts[p] ?? 0) + 1;
  s.timeouts[p] = misses;
  if (!(s.hands[p] ?? []).length) {
    endRound(s, p);
    return s;
  }
  nextTurn(s);
  if (misses >= MAX_TIMEOUTS) s = removePlayer(s, p);
  return s;
}

/** The hand sorted for display: by suit, then rank, jokers last. */
export function sortHand(hand: Card[], by: "suit" | "rank" = "suit") {
  return [...hand].sort((a, b) => {
    if (isJoker(a) !== isJoker(b)) return isJoker(a) ? 1 : -1;
    const ka = by === "suit" ? suitOf(a) * 100 + rankOf(a) : rankOf(a) * 10 + suitOf(a);
    const kb = by === "suit" ? suitOf(b) * 100 + rankOf(b) : rankOf(b) * 10 + suitOf(b);
    return ka - kb || a - b;
  });
}

/** What one person sees: their own hand only, everyone else's card count. */
export type KonkanView = {
  round: number;
  rounds: RoundResult[];
  turn: string;
  phase: "draw" | "play";
  stock: number;
  discardTop: Card | null;
  discardCount: number;
  melds: Meld[];
  players: {
    id: string;
    cards: number;
    opened: boolean;
    total: number;
    out: boolean;
    misses: number;
  }[];
  hand: Card[] | null;
  took: Card | null;
  acted: boolean;
};
export function viewFor(s: KonkanState, me: string): KonkanView {
  const isPlayer = s.players.includes(me) && !s.out.includes(me);
  return {
    round: s.round,
    rounds: s.rounds,
    turn: currentPlayer(s),
    phase: s.phase,
    stock: s.stock.length,
    discardTop: s.discard[s.discard.length - 1] ?? null,
    discardCount: s.discard.length,
    melds: s.melds,
    players: s.players.map((p) => ({
      id: p,
      cards: s.hands[p]?.length ?? 0,
      opened: s.opened.includes(p),
      total: s.totals[p] ?? 0,
      out: s.out.includes(p),
      misses: s.timeouts[p] ?? 0,
    })),
    hand: isPlayer ? (s.hands[me] ?? []) : null,
    took: currentPlayer(s) === me ? s.took : null,
    acted: currentPlayer(s) === me ? s.acted : false,
  };
}

/** Konkan levels (separate from gift levels): level k → k+1 costs 50·k XP, 30 is the top. */
export const KONKAN_MAX_LEVEL = 30;
export const konkanXpFor = (level: number) => 25 * level * (level - 1);
export function konkanLevel(xp: number) {
  let l = 1;
  while (l < KONKAN_MAX_LEVEL && xp >= konkanXpFor(l + 1)) l++;
  return l;
}
export const KONKAN_TIERS = [
  { from: 1, to: 4, name: "Beginner", key: "k1" },
  { from: 5, to: 9, name: "Player", key: "k2" },
  { from: 10, to: 14, name: "Skilled", key: "k3" },
  { from: 15, to: 19, name: "Master", key: "k4" },
  { from: 20, to: 24, name: "Champion", key: "k5" },
  { from: 25, to: 29, name: "Konkan King", key: "k6" },
  { from: 30, to: 30, name: "Konkan Legend", key: "k7" },
] as const;
export const konkanTier = (level: number) =>
  KONKAN_TIERS.find((t) => level >= t.from && level <= t.to) ?? KONKAN_TIERS[0];
/** Progress inside the current level (0–1) and the XP still missing. */
export function konkanProgress(xp: number) {
  const level = konkanLevel(xp);
  if (level >= KONKAN_MAX_LEVEL) return { level, frac: 1, need: 0 };
  const a = konkanXpFor(level);
  const b = konkanXpFor(level + 1);
  return { level, frac: (xp - a) / (b - a), need: b - xp };
}
