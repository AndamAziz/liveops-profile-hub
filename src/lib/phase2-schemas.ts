import { z } from "zod";

export const rarities = ["common", "rare", "epic", "legendary"] as const;
export const artworkKeys = [
  "gift",
  "rose",
  "daf",
  "fire",
  "pomegranate",
  "eagle",
  "dress",
  "dance",
  "sun_flag",
  "castle",
  "nergiz",
  "tea",
  "mota",
  "kew",
  "waterfall",
  "halgurd",
  "lalish",
  "peshmerga",
  "klaw",
  "tembur",
  "newroz",
  "big_lion",
  "big_wolf",
  "lion_family",
  "romantic_dance",
  "red_dino",
  "dragon",
  "boss",
  "royal_dance",
  "fire_dragon",
  "dark_dragon",
  "roaring_lion",
  "fox_lion",
  "big_whale",
  "phoenix",
  "kings_crown",
  "golden_supercar",
  "dragon_king",
  "golden_eagle",
  "storm_eagle",
  "royal_lion",
  "love_jet",
  "blue_eagle",
  "royal_leopard",
  "moon_wolf",
  "white_lion",
  "white_leopard",
  "sky_ship",
  "blue_dragon",
  "blue_thunder_dragon",
  "royal_trend",
  "inferno_lord",
  "gold_lion",
  "red_scorpion",
  "thunder_train",
  "kiss_heart",
  "cool_glasses",
  "top_hat",
  "flower_crown",
  "royal_crown",
  "heart_eyes",
  "cat_face",
  "mouth_rose",
  "big_beard",
  "jamana",
  "angel_halo",
  "magic_kiss",
] as const;
export const giftEditSchema = z
  .object({
    id: z.uuid().optional(),
    name: z.string().trim().min(1).max(80),
    coin_cost: z.number().int().min(1).max(1000000),
    animation_type: z.enum(["small", "medium", "fullscreen"]).default("small"),
    rarity: z.enum(rarities),
    art_key: z.enum(artworkKeys),
    active: z.boolean(),
  })
  .strict();
export const listSchema = z
  .object({
    page: z.number().int().min(0).max(100000).default(0),
    q: z.string().trim().max(80).default(""),
  })
  .strict();
export type ListInput = z.infer<typeof listSchema>;
export function listSearch(search: Record<string, unknown>): ListInput {
  const page = Number(search["page"] ?? 0);
  return {
    page: Number.isInteger(page) && page >= 0 && page <= 100000 ? page : 0,
    q: typeof search["q"] === "string" ? search["q"].slice(0, 80) : "",
  };
}
export const badgeGroups = ["bronze", "silver", "gold", "diamond", "royal", "legend"] as const;
export type BadgeGroup = (typeof badgeGroups)[number];
// Presentation only: the level itself always comes from the database.
export function badgeForLevel(level: number): BadgeGroup {
  return level <= 10
    ? "bronze"
    : level <= 20
      ? "silver"
      : level <= 30
        ? "gold"
        : level <= 40
          ? "diamond"
          : level <= 50
            ? "royal"
            : "legend";
}
