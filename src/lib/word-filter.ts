import { z } from "zod";

/**
 * The app's blocked words (deploy/moderation/word-filter.sql): one list of Kurdish, Arabic and
 * English swear words for every comment, in LIVEs and under videos. PostgreSQL checks each
 * comment as it is saved (kt_bad_word, so the Android app is covered too) after folding the
 * usual tricks: Arabic and Kurdish letter forms, fancy letters, harakat and tatweel, repeated
 * letters ("fuuuck"), spaced-out letters ("f u c k") and a leading ال / و / یا. A comment with a
 * blocked word is not sent and its writer sees WORDS_MESSAGE. Admin → Words adds and removes them.
 *
 * Match modes: `word` the whole word only (short words that are part of normal words), `start` a
 * word that begins with it (Kurdish and Arabic endings: قەحپەکە), `part` anywhere in a word,
 * and a phrase (with a space) as those words in a row.
 */
export const WORDS_MESSAGE = "This comment has words that aren't allowed";

export const wordModes = ["word", "start", "part"] as const;
export type WordMode = (typeof wordModes)[number];

/** A word or phrase of at most 60 letters. */
const wordText = z.string().trim().min(2).max(60);

export const adminWordOps = [
  z.object({ op: z.literal("words"), q: z.string().trim().max(60).default("") }).strict(),
  z
    .object({
      op: z.literal("word_add"),
      word: wordText,
      /** Without one, short words (3 letters or less) match whole words only. */
      mode: z.enum(wordModes).optional(),
    })
    .strict(),
  z.object({ op: z.literal("word_remove"), word: wordText }).strict(),
  z.object({ op: z.literal("word_test"), text: z.string().max(500) }).strict(),
] as const;

export const blockedWordSchema = z.object({
  word: z.string(),
  mode: z.enum(wordModes),
  created_at: z.string(),
});
export type BlockedWord = z.infer<typeof blockedWordSchema>;

/** The default match mode for a new word: whole word when short, else words that start with it. */
export function defaultMode(word: string): WordMode {
  return [...word.trim()].length <= 3 ? "word" : "start";
}

/** The picture check's last refusals and its week in numbers (admin_media_refusals). */
export const mediaRefusalsSchema = z.object({
  refused: z.array(
    z.object({
      at: z.string(),
      place: z.string(),
      score: z.number().nullable(),
      user: z.object({
        id: z.string().nullable(),
        name: z.string(),
        username: z.string().nullable(),
      }),
    }),
  ),
  week: z.object({
    checked: z.number(),
    refused: z.number(),
    errors: z.number(),
    skipped: z.number(),
  }),
});
export type MediaRefusals = z.infer<typeof mediaRefusalsSchema>;
