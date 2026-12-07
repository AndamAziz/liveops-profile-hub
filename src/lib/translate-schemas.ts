import { z } from "zod";

export const translateRequestSchema = z
  .object({
    text: z.string().trim().min(1).max(500),
    /** Target language from the device, e.g. "en", "ar", "ckb", "zh-CN". */
    to: z.string().regex(/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/),
  })
  .strict();

export const translateResponseSchema = z.object({
  text: z.string(),
  /** Detected source language, when the provider reports it. */
  from: z.string().nullable(),
});
export type TranslateResponse = z.infer<typeof translateResponseSchema>;

/** The phone's own language as a Google Translate code ("en-US" → "en", Chinese keeps its script). */
export function deviceLanguage(): string {
  const raw = (typeof navigator !== "undefined" && navigator.languages?.[0]) || "en";
  const [base = "en", region] = raw.split("-");
  const lang = base.toLowerCase();
  if (lang === "zh") return region?.toUpperCase() === "TW" || region === "Hant" ? "zh-TW" : "zh-CN";
  return /^[a-z]{2,3}$/.test(lang) ? lang : "en";
}
