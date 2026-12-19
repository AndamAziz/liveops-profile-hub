/**
 * The end of the free test coins. On 23 Dec 2026 at 00:00 Baghdad time the database job
 * run_coin_reset (deploy/finance/founders-only-reset.sql, row in coin_resets) sets every normal
 * wallet to 0, and founders' wallets to the starter gift (owner, 19 Dec 2026: some people hold
 * two or three accounts). The owner chooses founders in Admin → Users. Keep this date equal to
 * coin_resets.run_at.
 */
import type { Locale } from "./i18n";

export const COIN_RESET_AT = Date.parse("2026-12-22T21:00:00Z");
export const COIN_RESET_STARTER = 10_000;

const CKB_MONTHS = [
  "کانوونی دووەم",
  "شوبات",
  "ئازار",
  "نیسان",
  "ئایار",
  "حوزەیران",
  "تەممووز",
  "ئاب",
  "ئەیلوول",
  "تشرینی یەکەم",
  "تشرینی دووەم",
  "کانوونی یەکەم",
];

/** "23 December" / "23ی کانوونی یەکەم" / "23 ديسمبر", in Baghdad time. */
export function coinResetDay(locale: Locale, at = COIN_RESET_AT) {
  const d = new Date(at + 3 * 3600_000);
  const day = d.getUTCDate();
  if (locale === "ckb") return `${day}ی ${CKB_MONTHS[d.getUTCMonth()]}`;
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-IQ" : "en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "Asia/Baghdad",
    numberingSystem: "latn",
  }).format(at);
}

/** Days left until the reset (1 on its last day), 0 once it has happened. */
export function coinResetDaysLeft(now = Date.now(), at = COIN_RESET_AT) {
  return now >= at ? 0 : Math.ceil((at - now) / 86_400_000);
}
