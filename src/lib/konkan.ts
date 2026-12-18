/**
 * Konkan (Kurdish rummy with tiles, Erbil rules) for the LIVE stage: the host and mic guests play,
 * viewers watch. Pure game rules shared by the server (authoritative) and the client (display).
 *
 * 106 tiles = numbers 1–13 in four colours, twice (ids 0–103: colour = ⌊(id % 52) / 13⌋, number =
 * id % 13 + 1), plus two sun tiles (104, 105). After the deal one tile is turned over (the cap,
 * out of play); the joker is the tile one number below it in the same colour (a 1 makes the 13 the
 * joker). Both copies of the joker are wild; the sun tiles are not wild, they simply are that
 * tile. Values: 2–9 their number, 1 and 10–13 count 10, a joker counts the place it fills.
 * Four players play two against two (seats 1+3 against 2+4); two or three play alone. For fun
 * only: no coins, no stakes.
 */

export type Card = number;
export type Meld = { id: number; owner: string; cards: Card[] };
export type RoundResult = {
  round: number;
  winner: string | null;
  penalties: Record<string, number>;
  /** The draw pile ran out three times and nobody finished: the round is played again. */
  cancelled?: boolean;
  /** The winner went out with a Konkan (10 or more in a row, the whole hand in one turn). */
  konkan?: boolean;
};
export type KonkanState = {
  /** Rules version: games saved under older rules are stopped. */
  v: 2;
  players: string[];
  /** Team per seat (0 or 1) with four players; null when everyone plays alone. */
  teams: number[] | null;
  /** Round number shown to people (a cancelled round is dealt again under the same number). */
  round: number;
  /** Deals so far, cancelled ones included. */
  deal: number;
  /** Who starts this round (index into players). */
  starter: number;
  turn: number;
  /** "draw": the player still has to take a tile; "play": lay, add, swap, then discard. */
  phase: "draw" | "play";
  /** The tile turned over after the deal, out of play. */
  cap: Card;
  /** The joker's face (colour·13 + number − 1). */
  joker: number;
  stock: Card[];
  discard: Card[];
  /** Who threw each tile of the discard pile. */
  discardBy: string[];
  hands: Record<string, Card[]>;
  melds: Meld[];
  opened: string[];
  /** The value each player opened with. */
  openValue: Record<string, number>;
  /** Jokers taken off the table (2 points if left in the hand, not 25). */
  stolen: Card[];
  out: string[];
  totals: Record<string, number>;
  timeouts: Record<string, number>;
  /** A discard taken before opening: it must be used to open this turn, or put back. */
  took: Card | null;
  tookFrom: string | null;
  /** The tile drawn from the stock this turn (a timed-out turn throws it back). */
  drew: Card | null;
  /** Laid, added or swapped this turn (a taken discard can no longer be put back). */
  acted: boolean;
  reshuffles: number;
  rounds: RoundResult[];
  nextMeld: number;
  /**
   * The player who opened during this turn and the id of the first group they laid then: a Konkan
   * counts only groups laid since (null otherwise; missing in games saved before it).
   */
  fresh?: { player: string; from: number } | null;
};

export const ROUNDS = 5;
export const HAND = 14;
export const OPEN_MIN = 81;
export const OPEN_AFTER_PARTNER = 61;
export const MAX_PLAYERS = 4;
export const TURN_SECONDS = 30;
export const LOBBY_SECONDS = 20;
export const BETWEEN_SECONDS = 7;
export const NOT_OPENED_PENALTY = 100;
export const LEAVE_PENALTY = 100;
export const JOKER_PENALTY = 25;
export const STOLEN_JOKER_PENALTY = 2;
export const MAX_RESHUFFLES = 3;
export const MAX_TIMEOUTS = 3;
/**
 * A Konkan (konkan.krd, the game's own finish): a player who never opened lays the whole hand in
 * one turn, with a run of at least 10 tiles of one colour (1-2-…-10 up to 5-…-13-1) and their own
 * groups holding at least 13 tiles (the run plus a group of 3 or 4; at most one tile goes on other
 * groups). The others then pay 200 if they never opened (twice 100), otherwise 100 plus their tiles.
 */
export const KONKAN_RUN = 10;
export const KONKAN_TILES = 13;
export const KONKAN_NOT_OPENED_PENALTY = 200;
export const KONKAN_OPENED_PENALTY = 100;

/** The two sun tiles: they stand for the joker's face, they are not wild. */
export const isSun = (c: Card) => c >= 104;
/** A wild tile: one of the two copies of this round's joker. */
export const isWild = (c: Card, joker: number) => c < 104 && c % 52 === joker;
/** Number 1–13 printed on a tile; 0 for a sun tile. */
export const rankOf = (c: Card) => (isSun(c) ? 0 : (c % 13) + 1);
/** Colour index (TILE_COLORS) of a tile; -1 for a sun tile. */
export const suitOf = (c: Card) => (isSun(c) ? -1 : Math.floor((c % 52) / 13));
/** Tile colours by `suitOf`: black, red, yellow, blue. */
export const TILE_COLORS = ["black", "red", "yellow", "blue"] as const;
export const faceRank = (f: number) => (f % 13) + 1;
export const faceColour = (f: number) => Math.floor(f / 13);
/** The joker's face for a turned-over tile: one number lower, same colour (1 → 13). */
export function jokerFor(cap: Card) {
  const f = cap % 52;
  const r = faceRank(f);
  return faceColour(f) * 13 + (r === 1 ? 13 : r - 1) - 1;
}
/** What a tile is in a meld: its face, the joker's face for a sun tile, -1 for a wild. */
const faceOf = (c: Card, joker: number) => (isWild(c, joker) ? -1 : isSun(c) ? joker : c % 52);

/** A number's value: 2–9 count their number, 1 and 10–13 count 10. */
export const tileValue = (rank: number) => (rank === 1 || rank >= 10 ? 10 : rank);
/** Penalty points of a tile left in the hand. */
export function cardPoints(c: Card, joker: number, stolen: Card[] = []) {
  if (isWild(c, joker)) return stolen.includes(c) ? STOLEN_JOKER_PENALTY : JOKER_PENALTY;
  return tileValue(faceRank(faceOf(c, joker)));
}

export type MeldInfo = {
  kind: "set" | "run";
  value: number;
  /** The tiles in table order (a wild in its place). */
  order: Card[];
};

/**
 * A valid set or run and its value, or null. Sets: 3–4 of one number, every colour different.
 * Runs: 3+ in a row of one colour, 1 low (1-2-3) or high (12-13-1), never 13-1-2. A meld of three
 * holds at most one wild, a longer one at most two, and two only where their places are certain.
 * `loose` drops that last condition (only used to tell people why two jokers did not fit).
 */
export function meldInfo(cards: Card[], joker: number, loose = false): MeldInfo | null {
  const n = cards.length;
  if (n < 3 || new Set(cards).size !== n) return null;
  const wild = cards.filter((c) => isWild(c, joker));
  const real = cards.filter((c) => !isWild(c, joker));
  const w = wild.length;
  if (w > (n === 3 ? 1 : 2) || real.length < 2) return null;
  const face = (c: Card) => faceOf(c, joker);
  const rank = faceRank(face(real[0]!));
  if (n <= 4 && real.every((c) => faceRank(face(c)) === rank)) {
    if (new Set(real.map((c) => faceColour(face(c)))).size !== real.length) return null;
    return {
      kind: "set",
      value: tileValue(rank) * n,
      order: [...real].sort((a, b) => face(a) - face(b)).concat(wild),
    };
  }
  const colour = faceColour(face(real[0]!));
  if (!real.every((c) => faceColour(face(c)) === colour)) return null;
  let best: MeldInfo | null = null;
  for (const high of [false, true]) {
    const pos = (c: Card) => (high && faceRank(face(c)) === 1 ? 14 : faceRank(face(c)));
    const sorted = [...real].sort((a, b) => pos(a) - pos(b));
    const ps = sorted.map(pos);
    if (new Set(ps).size !== ps.length) continue;
    let lo = ps[0]!;
    let hi = ps[ps.length - 1]!;
    const gaps = hi - lo + 1 - ps.length;
    if (gaps > w) continue;
    const extra = w - gaps;
    // A second wild at an end could stand on either side: not allowed.
    if (extra > 0 && w > 1 && !loose) continue;
    let ok = true;
    for (let k = 0; k < extra; k++) {
      if (hi < 14) hi += 1;
      else if (lo > 1) lo -= 1;
      else ok = false;
    }
    if (!ok || hi - lo + 1 !== n || n > 13) continue;
    const order: Card[] = [];
    let value = 0;
    let i = 0;
    let j = 0;
    for (let p = lo; p <= hi; p++) {
      value += tileValue(p === 14 ? 1 : p);
      if (i < sorted.length && ps[i] === p) order.push(sorted[i++]!);
      else order.push(wild[j++]!);
    }
    if (!best || value > best.value) best = { kind: "run", value, order };
  }
  return best;
}

/**
 * Why tiles make no group, when a joker is the reason: two jokers never go in a group of three, in
 * a longer one both need a certain place (between real tiles), and a sun tile is only the joker's
 * own tile, never a joker (said when the tiles would make a group with a joker in its place).
 */
export function meldProblem(
  cards: Card[],
  joker: number,
): "joker_three" | "joker_place" | "sun_tile" | null {
  if (meldInfo(cards, joker)) return null;
  if (cards.filter((c) => isWild(c, joker)).length >= 2) {
    if (cards.length === 3) return "joker_three";
    if (meldInfo(cards, joker, true)) return "joker_place";
  }
  const suns = cards.filter(isSun);
  const free = [joker, joker + 52].filter((w) => !cards.includes(w));
  if (!suns.length || suns.length > free.length) return null;
  let k = 0;
  const asJokers = cards.map((c) => (isSun(c) ? free[k++]! : c));
  return meldInfo(asJokers, joker, true) ? "sun_tile" : null;
}

/**
 * A joker that can no longer be taken: one standing in a set of four next to three real tiles
 * (konkan.krd: "3 real tiles and one joker", dead until the round ends).
 */
export function deadJoker(cards: Card[], joker: number) {
  return (
    cards.length === 4 &&
    cards.filter((c) => isWild(c, joker)).length === 1 &&
    meldInfo(cards, joker)?.kind === "set"
  );
}

/**
 * Taking a joker off the table: the real tile goes where the joker stood (in a run exactly the
 * number it stood for, in a set a missing colour) and the joker comes back. Null when the tile
 * cannot take any joker's place in this group (or its joker is dead).
 */
export function jokerSwap(cards: Card[], card: Card, joker: number) {
  if (isWild(card, joker) || deadJoker(cards, joker)) return null;
  const now = meldInfo(cards, joker);
  if (!now) return null;
  for (const j of cards.filter((c) => isWild(c, joker))) {
    const info = meldInfo([...cards.filter((c) => c !== j), card], joker);
    if (!info) continue;
    // In a run the real tile must be exactly the one the joker stood for.
    if (
      now.kind === "run" &&
      info.order.join() !== now.order.map((c) => (c === j ? card : c)).join()
    )
      continue;
    return { joker: j, order: info.order };
  }
  return null;
}

/** What a joker in a group stands for: its number, and the colour (or colours) it can be. */
export type JokerFace = { rank: number; colours: number[] };

/**
 * A group as it lies on the table, with what each joker in it stands for: in a run the number and
 * colour of its place, in a set its number and the colours still missing. A joker used to show its
 * own number there (a 9 in 7-?-9), so nobody saw which real tile takes it back. Tiles that make no
 * group come back as they are, without faces.
 */
export function meldFaces(cards: Card[], joker: number) {
  const info = meldInfo(cards, joker);
  if (!info) return { order: cards, faces: cards.map((): JokerFace | null => null) };
  const { order } = info;
  const at = order.findIndex((c) => !isWild(c, joker));
  const first = faceOf(order[at]!, joker);
  const rank = faceRank(first);
  if (info.kind === "set") {
    const have = new Set(
      order.filter((c) => !isWild(c, joker)).map((c) => faceColour(faceOf(c, joker))),
    );
    const colours = [0, 1, 2, 3].filter((k) => !have.has(k));
    return {
      order,
      faces: order.map((c): JokerFace | null => (isWild(c, joker) ? { rank, colours } : null)),
    };
  }
  // A run counts up from its first real tile; an ace after other tiles is the high one.
  const start = (rank === 1 && at > 0 ? 14 : rank) - at;
  const colours = [faceColour(first)];
  return {
    order,
    faces: order.map((c, k): JokerFace | null =>
      isWild(c, joker) ? { rank: start + k === 14 ? 1 : start + k, colours } : null,
    ),
  };
}

/**
 * The best groups in a hand, for the "Find groups" helper: every set and run the tiles can make
 * (each checked by meldInfo), then the combination worth the most points (more tiles on a tie);
 * a Konkan (the whole hand at once with 10 or more in a row) comes before any other choice.
 * With `must`, only combinations that use that tile (a discard taken before opening).
 */
export function suggestMelds(hand: Card[], joker: number, must: Card | null = null) {
  const byFace = new Map<number, Card[]>();
  const wilds: Card[] = [];
  for (const c of hand) {
    const f = faceOf(c, joker);
    if (f < 0) wilds.push(c);
    else byFace.set(f, [...(byFace.get(f) ?? []), c]);
  }
  const has = (f: number) => (byFace.get(f)?.length ?? 0) > 0;
  // A candidate is a list of faces plus how many wilds it needs.
  const cands: { faces: number[]; w: number }[] = [];
  for (let rank = 1; rank <= 13; rank++) {
    const cols = [0, 1, 2, 3].filter((col) => has(col * 13 + rank - 1));
    const faces = cols.map((col) => col * 13 + rank - 1);
    const pick = (start: number, cur: number[]) => {
      for (let w = 0; w <= 2; w++) {
        const n = cur.length + w;
        if (n >= 3 && n <= 4 && cur.length >= 2) cands.push({ faces: [...cur], w });
      }
      for (let i = start; i < faces.length; i++) pick(i + 1, [...cur, faces[i]!]);
    };
    pick(0, []);
  }
  for (let col = 0; col < 4; col++) {
    const face = (p: number) => col * 13 + (p === 14 ? 0 : p - 1);
    for (let lo = 1; lo <= 12; lo++) {
      let w = 0;
      const faces: number[] = [];
      for (let hi = lo; hi <= 14 && hi - lo < 13; hi++) {
        if (hi === 14 && lo === 1) break;
        if (has(face(hi))) faces.push(face(hi));
        else w++;
        if (w > 2) break;
        if (hi - lo >= 2 && faces.length >= 2) cands.push({ faces: [...faces], w });
      }
    }
  }
  // Keep the ones meldInfo accepts, with real cards standing in for the faces.
  type Cand = { faces: number[]; w: number; value: number };
  const valid: Cand[] = [];
  const seen = new Set<string>();
  for (const c of cands) {
    const cards = c.faces.map((f) => byFace.get(f)![0]!);
    if (c.w > wilds.length) continue;
    const info = meldInfo([...cards, ...wilds.slice(0, c.w)], joker);
    if (!info) continue;
    const key = `${c.faces.join(",")}|${c.w}`;
    if (seen.has(key)) continue;
    seen.add(key);
    valid.push({ ...c, value: info.value });
  }
  valid.sort((a, b) => b.value - a.value);
  const used = new Map<number, number>();
  let wildsUsed = 0;
  type Best = { value: number; tiles: number; konkan: boolean; pick: Cand[] };
  const none = (): Best => ({ value: 0, tiles: 0, konkan: false, pick: [] });
  // Going out with a Konkan makes the others pay more, so it wins over more points.
  const better = (a: Best, b: Best) =>
    a.konkan !== b.konkan
      ? a.konkan
      : a.value > b.value || (a.value === b.value && a.tiles > b.tiles);
  const wholeHand = Math.max(KONKAN_TILES, hand.length - 1);
  let best = none();
  const chosen: Cand[] = [];
  let steps = 0;
  const fits = (c: Cand) =>
    wildsUsed + c.w <= wilds.length &&
    c.faces.every((f) => (used.get(f) ?? 0) < byFace.get(f)!.length);
  const walk = (from: number, value: number, tiles: number) => {
    if (++steps > 200000) return;
    const konkan = tiles >= wholeHand && chosen.some((c) => c.faces.length + c.w >= KONKAN_RUN);
    if (better({ value, tiles, konkan, pick: chosen }, best))
      best = { value, tiles, konkan, pick: [...chosen] };
    for (let i = from; i < valid.length; i++) {
      const c = valid[i]!;
      // One tile always stays in the hand to throw last.
      if (tiles + c.faces.length + c.w >= hand.length || !fits(c)) continue;
      for (const f of c.faces) used.set(f, (used.get(f) ?? 0) + 1);
      wildsUsed += c.w;
      chosen.push(c);
      walk(i, value + c.value, tiles + c.faces.length + c.w);
      chosen.pop();
      wildsUsed -= c.w;
      for (const f of c.faces) used.set(f, used.get(f)! - 1);
    }
  };
  // With a tile that must be used, try each candidate holding it first.
  if (must !== null) {
    const mf = faceOf(must, joker);
    let top = none();
    for (const c of valid) {
      if (mf >= 0 ? !c.faces.includes(mf) : c.w === 0) continue;
      best = none();
      for (const f of c.faces) used.set(f, (used.get(f) ?? 0) + 1);
      wildsUsed += c.w;
      chosen.push(c);
      walk(0, c.value, c.faces.length + c.w);
      chosen.pop();
      wildsUsed -= c.w;
      for (const f of c.faces) used.set(f, used.get(f)! - 1);
      if (better(best, top)) top = best;
    }
    best = top;
  } else walk(0, 0, 0);
  // Real cards: each face takes its next copy (the taken tile first), wilds in hand order.
  const pool = new Map(
    [...byFace].map(([f, cs]) => [
      f,
      must !== null && cs.includes(must) ? [must, ...cs.filter((x) => x !== must)] : [...cs],
    ]),
  );
  const wildPool =
    must !== null && wilds.includes(must) ? [must, ...wilds.filter((x) => x !== must)] : [...wilds];
  const melds = best.pick.map((c) => {
    const cards = [...c.faces.map((f) => pool.get(f)!.shift()!), ...wildPool.splice(0, c.w)];
    return meldInfo(cards, joker)!.order;
  });
  return { melds, value: best.value, konkan: best.konkan };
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
export const teamOf = (s: KonkanState, p: string) =>
  s.teams ? (s.teams[s.players.indexOf(p)] ?? null) : null;
/** The partner across the table (four players only). */
export function partnerOf(s: KonkanState, p: string) {
  const t = teamOf(s, p);
  if (t === null) return null;
  return s.players.find((q) => q !== p && teamOf(s, q) === t) ?? null;
}
const sameSide = (s: KonkanState, a: string, b: string | null | undefined) =>
  !!b && (a === b || (s.teams !== null && teamOf(s, a) === teamOf(s, b)));

/**
 * The points a first lay down needs: 81; 61 once your partner has opened; once every opponent
 * still playing has opened, one more than the highest of their openings (never below 81).
 */
export function openNeed(s: KonkanState, p: string) {
  const partner = partnerOf(s, p);
  if (partner && s.opened.includes(partner) && !s.out.includes(partner)) return OPEN_AFTER_PARTNER;
  const opps = activePlayers(s).filter((q) => !sameSide(s, p, q));
  if (opps.length && opps.every((q) => s.opened.includes(q)))
    return Math.max(OPEN_MIN, Math.max(...opps.map((q) => s.openValue[q] ?? 0)) + 1);
  return OPEN_MIN;
}

/** A new game: round 1 dealt to a random starter, who holds 15 tiles and starts by discarding. */
export function newGame(players: string[], rng: Rng): KonkanState {
  const s: KonkanState = {
    v: 2,
    players: [...players],
    teams: players.length === 4 ? [0, 1, 0, 1] : null,
    round: 0,
    deal: 0,
    starter: Math.floor(rng() * players.length),
    turn: 0,
    phase: "play",
    cap: 0,
    joker: 0,
    stock: [],
    discard: [],
    discardBy: [],
    hands: {},
    melds: [],
    opened: [],
    openValue: {},
    stolen: [],
    out: [],
    totals: Object.fromEntries(players.map((p) => [p, 0])),
    timeouts: {},
    took: null,
    tookFrom: null,
    drew: null,
    acted: false,
    reshuffles: 0,
    rounds: [],
    nextMeld: 1,
    fresh: null,
  };
  return dealRound(s, rng);
}

/**
 * Deals a round. The first round's starter is drawn at random, then the last round's winner
 * starts; a cancelled round is dealt again by the same starter.
 */
export function dealRound(prev: KonkanState, rng: Rng): KonkanState {
  const s = clone(prev);
  const last = s.rounds[s.rounds.length - 1];
  s.deal += 1;
  if (!last?.cancelled) s.round += 1;
  const n = s.players.length;
  let start = s.starter;
  if (last && !last.cancelled) {
    const w = last.winner ? s.players.indexOf(last.winner) : -1;
    start = w >= 0 && !s.out.includes(last.winner!) ? w : (start + 1) % n;
  }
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
  const at = deck.findIndex((c) => !isSun(c));
  s.cap = deck.splice(at, 1)[0]!;
  s.joker = jokerFor(s.cap);
  s.stock = deck;
  s.discard = [];
  s.discardBy = [];
  s.melds = [];
  s.opened = [];
  s.openValue = {};
  s.stolen = [];
  s.phase = "play";
  s.took = null;
  s.tookFrom = null;
  s.drew = null;
  s.acted = false;
  s.reshuffles = 0;
  s.fresh = null;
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
  s.tookFrom = null;
  s.drew = null;
  s.acted = false;
  s.fresh = null;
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

/** Penalty points of a hand that never left the table. */
export const handPoints = (s: KonkanState, p: string) =>
  (s.hands[p] ?? []).reduce((sum, c) => sum + cardPoints(c, s.joker, s.stolen), 0);

/**
 * Whether `p` goes out with a Konkan: they opened during this turn (their hand was closed before
 * it), and the groups they laid since hold a run of 10 or more and at least 13 tiles in all.
 */
export function konkanFinish(s: KonkanState, p: string) {
  const fresh = s.fresh;
  if (!fresh || fresh.player !== p) return false;
  const mine = s.melds.filter((m) => m.owner === p && m.id >= fresh.from);
  const tiles = mine.reduce((n, m) => n + m.cards.length, 0);
  return (
    tiles >= KONKAN_TILES &&
    mine.some((m) => m.cards.length >= KONKAN_RUN && meldInfo(m.cards, s.joker)?.kind === "run")
  );
}

/**
 * Ends the round. The winner and their partner pay nothing; everyone else pays 100 if they never
 * opened, otherwise the tiles left in their hand (a joker 25, a joker taken off the table 2).
 * After a Konkan: 200 if they never opened, otherwise 100 plus their tiles.
 * With no winner the round is cancelled: nobody pays and it is dealt again.
 */
function endRound(s: KonkanState, winner: string | null) {
  const konkan = winner !== null && konkanFinish(s, winner);
  const penalties: Record<string, number> = {};
  for (const p of activePlayers(s)) {
    if (winner === null || sameSide(s, p, winner)) penalties[p] = 0;
    else if (!s.opened.includes(p))
      penalties[p] = konkan ? KONKAN_NOT_OPENED_PENALTY : NOT_OPENED_PENALTY;
    else penalties[p] = (konkan ? KONKAN_OPENED_PENALTY : 0) + handPoints(s, p);
    s.totals[p] = (s.totals[p] ?? 0) + penalties[p]!;
  }
  s.rounds.push({
    round: s.round,
    winner,
    penalties,
    ...(winner === null ? { cancelled: true } : {}),
    ...(konkan ? { konkan: true } : {}),
  });
}

export type Outcome = "turn" | "round" | "game";
export function roundOver(s: KonkanState) {
  return s.rounds.length === s.deal;
}
const playedRounds = (s: KonkanState) => s.rounds.filter((r) => !r.cancelled).length;
const sidesLeft = (s: KonkanState) =>
  s.teams ? new Set(activePlayers(s).map((p) => teamOf(s, p))).size : activePlayers(s).length;
export function gameOver(s: KonkanState) {
  return sidesLeft(s) <= 1 || (roundOver(s) && playedRounds(s) >= ROUNDS);
}
/** A team's total: both partners' penalty points (a partner who left still counts). */
export const teamTotal = (s: KonkanState, team: number) =>
  s.players.filter((p) => teamOf(s, p) === team).reduce((sum, p) => sum + (s.totals[p] ?? 0), 0);
/** The game's winners: the player (or team) still in with the fewest penalty points. */
export function gameWinners(s: KonkanState) {
  const left = activePlayers(s);
  if (!left.length) return [];
  const score = (p: string) => (s.teams ? teamTotal(s, teamOf(s, p)!) : (s.totals[p] ?? 0));
  const low = Math.min(...left.map(score));
  return left.filter((p) => score(p) === low);
}

/** Draws from the stock; an empty stock takes the discards (all but the top) up to three times. */
function drawStock(s: KonkanState): Card | null {
  if (!s.stock.length) {
    if (s.reshuffles >= MAX_RESHUFFLES || s.discard.length < 2) return null;
    const top = s.discard.pop()!;
    const by = s.discardBy.pop()!;
    s.stock = shuffle(s.discard, Math.random);
    s.discard = [top];
    s.discardBy = [by];
    s.reshuffles += 1;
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
      if (!s.discard.length) fail("discard_empty");
      const by = s.discardBy[s.discardBy.length - 1] ?? null;
      if (by && by !== actor && sameSide(s, actor, by)) fail("partner_discard");
      const c = s.discard.pop()!;
      s.discardBy.pop();
      s.hands[actor] = [...hand, c];
      // Before opening, a taken discard must open this turn (or go back).
      s.took = opened ? null : c;
      s.tookFrom = by;
      s.phase = "play";
      return s;
    }
    case "return": {
      if (s.took === null || s.acted || !hand.includes(s.took)) fail("cannot_return");
      s.hands[actor] = removeCards(hand, [s.took!]);
      s.discard.push(s.took!);
      s.discardBy.push(s.tookFrom ?? actor);
      s.took = null;
      s.tookFrom = null;
      s.phase = "draw";
      return s;
    }
    case "lay": {
      if (s.phase !== "play") fail("draw_first");
      if (!a.melds.length) fail("bad_meld");
      const left = removeCards(hand, a.melds.flat());
      const infos = a.melds.map(
        (m) => meldInfo(m, s.joker) ?? fail(meldProblem(m, s.joker) ?? "bad_meld"),
      );
      const total = infos.reduce((sum, i) => sum + i.value, 0);
      // A round ends with a throw: one tile always stays in the hand to throw last.
      if (!left.length) fail("keep_one");
      // A pile tile taken before opening must be in the groups that open the hand.
      if (!opened && s.took !== null && hand.includes(s.took) && left.includes(s.took))
        fail("use_taken");
      // Laying the whole hand at once (one tile left to throw) finishes without the minimum.
      if (!opened && total < openNeed(s, actor) && left.length > 1) fail("open_min");
      if (!opened) {
        s.opened.push(actor);
        s.openValue[actor] = total;
        s.fresh = { player: actor, from: s.nextMeld };
      }
      for (const i of infos) s.melds.push({ id: s.nextMeld++, owner: actor, cards: i.order });
      s.hands[actor] = left;
      s.acted = true;
      return s;
    }
    case "add": {
      if (s.phase !== "play") fail("draw_first");
      if (!opened) fail("open_first");
      if (!a.cards.length) fail("bad_meld");
      const m = s.melds.find((x) => x.id === a.meld) ?? fail("no_meld");
      const left = removeCards(hand, a.cards);
      if (!left.length) fail("keep_one");
      const grown = [...m.cards, ...a.cards];
      const info = meldInfo(grown, s.joker) ?? fail(meldProblem(grown, s.joker) ?? "bad_meld");
      m.cards = info.order;
      s.hands[actor] = left;
      s.acted = true;
      return s;
    }
    case "swap": {
      if (s.phase !== "play") fail("draw_first");
      if (!opened) fail("open_first");
      if (isWild(a.card, s.joker)) fail("bad_swap");
      const m = s.melds.find((x) => x.id === a.meld) ?? fail("no_meld");
      if (!m.cards.some((c) => isWild(c, s.joker))) fail("no_joker");
      // A joker next to three real tiles of one number is dead: it stays for the rest of the round.
      if (deadJoker(m.cards, s.joker)) fail("dead_joker");
      const left = removeCards(hand, [a.card]);
      const done = jokerSwap(m.cards, a.card, s.joker) ?? fail("bad_swap");
      m.cards = done.order;
      s.hands[actor] = [...left, done.joker];
      s.stolen.push(done.joker);
      s.acted = true;
      return s;
    }
    case "discard": {
      if (s.phase !== "play") fail("draw_first");
      if (s.took !== null && hand.includes(s.took)) fail("use_taken");
      s.hands[actor] = removeCards(hand, [a.card]);
      s.discard.push(a.card);
      s.discardBy.push(actor);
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
  // Their tiles leave the table with them.
  delete s.hands[p];
  if (wasTurn && activePlayers(s).length > 0) nextTurn(s);
  return s;
}

/** Tiles that must stay in the stock after dealing a player who comes back in the middle of a round. */
export const REJOIN_STOCK_MIN = 6;
/**
 * Whether a player who went out (left the mic, missed three turns) can come back now: the game is
 * still on, and either the round is over (they are dealt in with everyone) or the stock still holds
 * a fresh hand for them. The 100 points for leaving stay.
 */
export function canRejoin(s: KonkanState, p: string) {
  if (!s.players.includes(p) || !s.out.includes(p) || gameOver(s)) return false;
  return roundOver(s) || s.stock.length >= HAND + REJOIN_STOCK_MIN;
}
/** A player who went out comes back: a fresh hand of 14 mid-round, or dealt in at the next round. */
export function rejoinPlayer(prev: KonkanState, p: string): KonkanState {
  if (!canRejoin(prev, p)) fail("cannot_rejoin");
  const s = clone(prev);
  s.out = s.out.filter((q) => q !== p);
  s.timeouts[p] = 0;
  if (!roundOver(s)) {
    // A fresh hand opens again from the start (groups they laid before stay on the table).
    s.hands[p] = s.stock.splice(0, HAND);
    s.opened = s.opened.filter((q) => q !== p);
    delete s.openValue[p];
  }
  return s;
}

/** A turn that ran out of time: the system draws and throws back a tile for the player. */
export function timeoutTurn(prev: KonkanState): KonkanState {
  const p = currentPlayer(prev);
  let s = clone(prev);
  // Put back a taken discard that was not used yet.
  if (s.phase === "play" && s.took !== null && !s.acted && s.hands[p]?.includes(s.took)) {
    s.hands[p] = removeCards(s.hands[p]!, [s.took]);
    s.discard.push(s.took);
    s.discardBy.push(s.tookFrom ?? p);
    s.took = null;
    s.tookFrom = null;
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
  // The tile just drawn goes back, but never a joker while another tile can go instead.
  const spare = (c: Card) => c !== s.took && !isWild(c, s.joker);
  let card = s.drew !== null && hand.includes(s.drew) ? s.drew : hand[hand.length - 1];
  if (card === undefined || !spare(card)) card = [...hand].reverse().find(spare) ?? card;
  if (card === s.took) card = hand.find((c) => c !== s.took);
  if (card !== undefined) {
    s.hands[p] = removeCards(hand, [card]);
    s.discard.push(card);
    s.discardBy.push(p);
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

/** The hand sorted for display: by colour then number (or number then colour), jokers last. */
export function sortHand(hand: Card[], by: "suit" | "rank" = "suit", joker = -1) {
  const key = (c: Card) => {
    const f = faceOf(c, joker);
    if (f < 0) return 10000 + c;
    return by === "suit" ? faceColour(f) * 100 + faceRank(f) : faceRank(f) * 10 + faceColour(f);
  };
  return [...hand].sort((a, b) => key(a) - key(b) || a - b);
}
/** A tile's sort group on the rack: its colour (or number); -1 for a joker. */
export function rackGroup(c: Card, by: "suit" | "rank", joker: number) {
  const f = faceOf(c, joker);
  return f < 0 ? -1 : by === "suit" ? faceColour(f) : faceRank(f);
}

/** What one person sees: their own hand only, everyone else's tile count. */
export type KonkanView = {
  round: number;
  rounds: RoundResult[];
  turn: string;
  phase: "draw" | "play";
  cap: Card;
  joker: number;
  stock: number;
  discardTop: Card | null;
  /** Who threw the top of the pile. */
  discardBy: string | null;
  discardCount: number;
  /** Every tile in the pool (the discard pile), oldest first, with who threw it (additive). */
  pool?: { card: Card; by: string }[];
  reshuffles: number;
  melds: Meld[];
  players: {
    id: string;
    cards: number;
    opened: boolean;
    openValue: number | null;
    total: number;
    out: boolean;
    misses: number;
    team: number | null;
  }[];
  /** Team totals (two teams) when four play two against two. */
  teamTotals: [number, number] | null;
  hand: Card[] | null;
  /**
   * Every player's tiles, only for people watching who are not in this game (players never see
   * each other's): tapping a player at the table shows their rack.
   */
  hands?: Record<string, Card[]> | null;
  /** The points this person's first lay down needs now. */
  need: number;
  took: Card | null;
  acted: boolean;
  /** This person went out and may come back into the game now (additive). */
  rejoin?: boolean;
};

/**
 * The two sides of the table: with four players each team sits together on its own side (team 1,
 * seats 1 and 3, on the start side; team 2 on the other), so partners are never mixed with their
 * opponents; playing alone, the seats alternate between the sides. Turns go seat by seat, so they
 * pass from one side to the other.
 */
export function tableSides(players: KonkanView["players"]): [string[], string[]] {
  const sides: [string[], string[]] = [[], []];
  players.forEach((p, i) => sides[(p.team ?? i % 2) === 0 ? 0 : 1].push(p.id));
  return sides;
}

export function viewFor(s: KonkanState, me: string): KonkanView {
  const isPlayer = s.players.includes(me) && !s.out.includes(me);
  return {
    round: s.round,
    rounds: s.rounds,
    turn: currentPlayer(s),
    phase: s.phase,
    cap: s.cap,
    joker: s.joker,
    stock: s.stock.length,
    discardTop: s.discard[s.discard.length - 1] ?? null,
    discardBy: s.discardBy[s.discardBy.length - 1] ?? null,
    discardCount: s.discard.length,
    pool: s.discard.map((card, i) => ({ card, by: s.discardBy[i] ?? "" })),
    reshuffles: s.reshuffles,
    melds: s.melds,
    players: s.players.map((p) => ({
      id: p,
      cards: s.hands[p]?.length ?? 0,
      opened: s.opened.includes(p),
      openValue: s.openValue[p] ?? null,
      total: s.totals[p] ?? 0,
      out: s.out.includes(p),
      misses: s.timeouts[p] ?? 0,
      team: teamOf(s, p),
    })),
    teamTotals: s.teams ? [teamTotal(s, 0), teamTotal(s, 1)] : null,
    hand: isPlayer ? (s.hands[me] ?? []) : null,
    hands: s.players.includes(me) ? null : { ...s.hands },
    need: isPlayer ? openNeed(s, me) : OPEN_MIN,
    took: currentPlayer(s) === me ? s.took : null,
    acted: currentPlayer(s) === me ? s.acted : false,
    rejoin: canRejoin(s, me),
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
