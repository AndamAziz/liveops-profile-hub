import { z } from "zod";

/** One person's Konkan card (konkan_profile). */
export const konkanProfileSchema = z.object({
  xp: z.number(),
  games: z.number(),
  wins: z.number(),
  rounds_won: z.number(),
  level: z.number(),
  rank: z.number().nullable(),
});
export type KonkanProfile = z.infer<typeof konkanProfileSchema>;

/** The best Konkan players (konkan_leaderboard). */
export const konkanTopSchema = z.array(
  z.object({
    n: z.number(),
    id: z.string(),
    name: z.string(),
    username: z.string().nullable(),
    avatar: z.string().nullable(),
    xp: z.number(),
    games: z.number(),
    wins: z.number(),
    level: z.number(),
  }),
);
export type KonkanTop = z.infer<typeof konkanTopSchema>;
