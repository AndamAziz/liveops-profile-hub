import type { ModNotice } from "@/lib/mod-notice";
/** A system line in the chat: someone joined, liked, shared, sent a gift, or a match began. */
export type FeedLine = {
  id: string;
  kind:
    | "join"
    | "like"
    | "share"
    | "gift"
    | "match"
    | "result"
    | "level"
    | "dice"
    | "dicewin"
    | "konkanwin"
    | "konkanlevel"
    | "mod";
  at: number;
  userId: string;
  name: string;
  avatar: string | null;
  level: number | null;
  /** `to`/`toId`: who the gift went to (gift_sent recipientName/recipientId). */
  gift?: {
    name: string;
    art: string;
    quantity: number;
    to?: string | undefined;
    toId?: string | undefined;
  };
  /** Level-up lines: the level reached (level holds the one before the gift). */
  to?: number;
  /** Match result lines: the winning side's top supporter (name is the winner, "" on a draw). */
  mvp?: string;
  /** 3–4 hosts each for themselves: this room's host's place when they did not win. */
  place?: number;
  placeName?: string;
  /** Dice game: the two dice a person rolled. */
  dice?: { d1: number; d2: number };
  /** Dice game result: the winning total (name holds the winner, or every name on a draw). */
  diceTop?: number;
  diceDraw?: boolean;
  /** Konkan result: the names of everyone who lost, and the winner's XP from the game. */
  lost?: string;
  xp?: number;
  /** Moderation line: who did what to whom (src/lib/mod-notice.ts). */
  mod?: ModNotice;
};
/**
 * Adds chat lines, keeping one gift line per person, gift and recipient: a repeat raises that line's
 * count and moves it to the bottom, instead of a new "sent Rose ×1" line for every tap.
 */
export function mergeFeed(list: FeedLine[], lines: FeedLine[]) {
  const out = [...list];
  for (const l of lines) {
    const g = l.gift;
    if (l.kind === "gift" && g) {
      const i = out.findIndex(
        (o) =>
          o.kind === "gift" &&
          o.userId === l.userId &&
          o.gift?.art === g.art &&
          o.gift.name === g.name &&
          o.gift.toId === g.toId,
      );
      const prev = i >= 0 ? out[i] : undefined;
      if (prev?.gift) {
        out.splice(i, 1);
        out.push({ ...l, id: prev.id, gift: { ...g, quantity: prev.gift.quantity + g.quantity } });
        continue;
      }
    }
    out.push(l);
  }
  return out.slice(-60);
}
