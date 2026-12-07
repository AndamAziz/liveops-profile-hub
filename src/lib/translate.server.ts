import type { TranslateResponse } from "./translate-schemas";

const CACHE_LIMIT = 2000;
const PER_MINUTE = 40;
const cache = new Map<string, TranslateResponse>();
const recent = new Map<string, number[]>();

function throttle(userId: string) {
  const now = Date.now();
  const hits = (recent.get(userId) ?? []).filter((t) => now - t < 60_000);
  if (hits.length >= PER_MINUTE) throw new Error("Too many translations. Try again in a minute.");
  hits.push(now);
  recent.set(userId, hits);
  if (recent.size > 5000) recent.clear();
}

/** Official Google Cloud Translation when GOOGLE_TRANSLATE_API_KEY is set on the server. */
async function cloudTranslate(key: string, text: string, to: string): Promise<TranslateResponse> {
  const res = await fetch(
    `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ q: text, target: to, format: "text" }),
      signal: AbortSignal.timeout(6000),
    },
  );
  if (!res.ok) throw new Error("Translation is unavailable right now.");
  const json = (await res.json()) as {
    data?: { translations?: { translatedText?: string; detectedSourceLanguage?: string }[] };
  };
  const first = json.data?.translations?.[0];
  if (!first?.translatedText) throw new Error("Translation is unavailable right now.");
  return { text: first.translatedText, from: first.detectedSourceLanguage ?? null };
}

/** Without a key: Google Translate's public web endpoint (best effort, may be rate limited). */
async function publicTranslate(text: string, to: string): Promise<TranslateResponse> {
  const url = new URL("https://translate.googleapis.com/translate_a/single");
  url.search = new URLSearchParams({
    client: "gtx",
    sl: "auto",
    tl: to,
    dt: "t",
    q: text,
  }).toString();
  const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error("Translation is unavailable right now.");
  let json: [Array<[string | null]> | null, unknown, string | null];
  try {
    json = (await res.json()) as typeof json;
  } catch {
    throw new Error("Translation is unavailable right now.");
  }
  const out = (json[0] ?? []).map((part) => part?.[0] ?? "").join("");
  if (!out) throw new Error("Translation is unavailable right now.");
  return { text: out, from: typeof json[2] === "string" ? json[2] : null };
}

export async function translateText(
  userId: string,
  { text, to }: { text: string; to: string },
): Promise<TranslateResponse> {
  const id = `${to}\u0000${text}`;
  const hit = cache.get(id);
  if (hit) return hit;
  throttle(userId);
  const key = process.env["GOOGLE_TRANSLATE_API_KEY"];
  const result = key ? await cloudTranslate(key, text, to) : await publicTranslate(text, to);
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  cache.set(id, result);
  return result;
}
