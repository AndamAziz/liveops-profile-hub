import { isJoker, rankOf, sortHand, suitOf, type Card } from "./konkan";

/**
 * The player's wooden rack, like a real Konkan rack: two rows of fixed places. A tile sits in a
 * place, places may stay empty (to keep groups apart), and the arrangement is the player's own:
 * the server only knows which tiles are in the hand.
 */
export const RACK_COLS = 10;
export const RACK_SLOTS = RACK_COLS * 2;

export type Rack = (Card | null)[];

export const emptyRack = (): Rack => Array<Card | null>(RACK_SLOTS).fill(null);

/**
 * Keeps the rack in step with the hand: tiles that left are taken off, new tiles go to `prefer`
 * when that place is free (where the player dropped a drawn tile), else to the first free place.
 */
export function syncRack(rack: Rack, hand: Card[], prefer: number | null = null): Rack {
  const inHand = new Set(hand);
  const next = rack.map((c) => (c !== null && inHand.has(c) ? c : null));
  const placed = new Set(next.filter((c): c is Card => c !== null));
  for (const c of hand) {
    if (placed.has(c)) continue;
    let at =
      prefer !== null && prefer >= 0 && prefer < next.length && next[prefer] === null ? prefer : -1;
    prefer = null;
    if (at < 0) at = next.indexOf(null);
    if (at < 0) next.push(c);
    else next[at] = c;
    placed.add(c);
  }
  return next;
}

/** Sorted rack: by colour then number (or number then colour), a free place between groups. */
export function sortedRack(hand: Card[], by: "suit" | "rank"): Rack {
  const sorted = sortHand(hand, by);
  const key = (c: Card) => (isJoker(c) ? -1 : by === "suit" ? suitOf(c) : rankOf(c));
  const groups: Card[][] = [];
  for (const c of sorted) {
    const last = groups[groups.length - 1];
    if (last && key(last[0]!) === key(c)) last.push(c);
    else groups.push([c]);
  }
  if (sorted.length > RACK_SLOTS) return sorted;
  const rack = emptyRack();
  let gapsLeft = groups.length - 1;
  let tilesLeft = sorted.length;
  let i = 0;
  for (const g of groups) {
    // A group that would break across the rows starts the second row when everything still fits.
    if (i < RACK_COLS && i + g.length > RACK_COLS && tilesLeft + gapsLeft <= RACK_COLS)
      i = RACK_COLS;
    for (const c of g) rack[i++] = c;
    tilesLeft -= g.length;
    // A free place between groups, while there is room for every tile still to come.
    if (gapsLeft > 0) {
      if (i % RACK_COLS !== 0 && RACK_SLOTS - i - 1 >= tilesLeft) i++;
      gapsLeft--;
    }
  }
  return rack;
}

/** Moves a tile to place `to`: into a free place, or swapping with the tile already there. */
export function moveInRack(rack: Rack, card: Card, to: number): Rack {
  const from = rack.indexOf(card);
  if (from < 0 || to < 0 || to >= rack.length || from === to) return rack;
  const next = [...rack];
  next[from] = next[to] ?? null;
  next[to] = card;
  return next;
}
