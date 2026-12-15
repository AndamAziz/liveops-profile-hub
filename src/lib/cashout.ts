import { z } from "zod";

/**
 * Cash out: gift coins (after the hold) are bought back for money, and coin packages are sold.
 * The server (deploy/finance/cashout.sql) owns every rule; these helpers only show the same numbers.
 */
export const IQD_PER_USD = 1450;

export const cashoutSettingsSchema = z.object({
  enabled: z.boolean(),
  iqd_per_million: z.number(),
  usd_per_million: z.coerce.number(),
  min_coins: z.number(),
  weekly_max_coins: z.number(),
  hold_days: z.number(),
});
export type CashoutSettings = z.infer<typeof cashoutSettingsSchema>;

export const cashoutNumbersSchema = z.object({
  balance: z.number(),
  unlimited: z.boolean().default(false),
  cashable: z.number(),
  waiting: z.number(),
  next_ready_at: z.string().nullable().default(null),
  week_used: z.number(),
  week_left: z.number(),
});
export type CashoutNumbers = z.infer<typeof cashoutNumbersSchema>;

export const cashoutStatusEnum = z.enum(["pending", "paid", "rejected", "cancelled"]);
export const cashoutRequestSchema = z.object({
  id: z.string(),
  coins: z.number(),
  iqd: z.number(),
  usd: z.coerce.number(),
  method: z.string().default("cash"),
  status: cashoutStatusEnum,
  created_at: z.string(),
  decided_at: z.string().nullable().default(null),
  note: z.string().default(""),
});
export type CashoutRequest = z.infer<typeof cashoutRequestSchema>;

export const cashoutStateSchema = z.object({
  settings: cashoutSettingsSchema,
  numbers: cashoutNumbersSchema,
  verified: z.boolean().default(false),
  /** The caller is an admin: sees the pages while cash out is still closed (additive). */
  admin: z.boolean().default(false),
  contact: z
    .object({ full_name: z.string(), phone: z.string(), city: z.string().default("") })
    .nullable()
    .default(null),
  requests: z.array(cashoutRequestSchema).default([]),
});
export type CashoutState = z.infer<typeof cashoutStateSchema>;

export const coinPackageSchema = z.object({
  id: z.string(),
  name: z.string(),
  coins: z.number(),
  price: z.number(),
  currency: z.string(),
});
export type CoinPackage = z.infer<typeof coinPackageSchema>;

export const adminCashoutSchema = cashoutRequestSchema.extend({
  user: z.object({
    id: z.string(),
    username: z.string().nullable(),
    name: z.string().nullable(),
    avatar_url: z.string().nullable(),
  }),
  full_name: z.string(),
  phone: z.string(),
  city: z.string().default(""),
  verified: z.boolean(),
  verified_name: z.string().nullable().default(null),
  paid_before: z.number().default(0),
  senders: z
    .array(
      z.object({
        username: z.string().nullable(),
        coins: z.number(),
        bought: z.number(),
        granted: z.number(),
      }),
    )
    .default([]),
});
export type AdminCashout = z.infer<typeof adminCashoutSchema>;

const MAX_COINS = 100_000_000_000;
export const cashoutOps = [
  z.object({ op: z.literal("cashout_status") }).strict(),
  z.object({ op: z.literal("coin_packages") }).strict(),
  z
    .object({
      op: z.literal("cashout_request"),
      coins: z.number().int().min(1).max(MAX_COINS),
      full_name: z.string().trim().min(2).max(80),
      phone: z.string().trim().min(7).max(24),
      city: z.string().trim().max(60).default(""),
      key: z.uuid(),
    })
    .strict(),
  z.object({ op: z.literal("cashout_cancel"), id: z.uuid() }).strict(),
] as const;

export const adminCashoutOps = [
  z
    .object({
      op: z.literal("cashouts"),
      status: z.enum(["pending", "paid", "rejected", "cancelled", "all"]).default("pending"),
    })
    .strict(),
  z
    .object({
      op: z.literal("cashout_decide"),
      id: z.uuid(),
      paid: z.boolean(),
      note: z.string().trim().max(300).default(""),
      id_checked: z.boolean().default(false),
    })
    .strict(),
  z
    .object({
      op: z.literal("cashout_settings"),
      enabled: z.boolean().optional(),
      iqd_per_million: z.number().int().min(1).max(100_000_000).optional(),
      usd_per_million: z.number().positive().max(100_000).optional(),
      min_coins: z.number().int().min(1).max(1_000_000_000).optional(),
      weekly_max_coins: z.number().int().min(1).max(MAX_COINS).optional(),
      hold_days: z.number().int().min(0).max(60).optional(),
    })
    .strict(),
] as const;

/** Server reasons that may be shown (anything else becomes a general failure). */
export const CASHOUT_REASONS = [
  "Cash out is paused",
  "Name required",
  "Phone required",
  "Invalid city",
  "Below the minimum",
  "A request is already waiting",
  "Wallet unavailable",
  "Not enough gift coins",
  "Weekly limit reached",
  "Request not found",
  "Request already decided",
  "Account unavailable",
  "Check the ID first",
] as const;
export function cashoutReason(message: string, fallback: string): string {
  return CASHOUT_REASONS.find((r) => message.includes(r)) ?? fallback;
}

/**
 * Buying and cash out open together. While closed (testing with free coins), people see
 * "Coming soon" and only admins see the real pages as a preview; the server refuses requests.
 */
export function cashoutAccess(st: CashoutState | undefined) {
  if (!st) return "loading" as const;
  if (st.settings.enabled) return "open" as const;
  return st.admin ? ("preview" as const) : ("soon" as const);
}

/** The same rounding as the server: whole dinars and whole cents, always down. */
export function cashoutIqd(coins: number, s: Pick<CashoutSettings, "iqd_per_million">) {
  return Math.floor((coins * s.iqd_per_million) / 1_000_000);
}
export function cashoutUsd(coins: number, s: Pick<CashoutSettings, "usd_per_million">) {
  return Math.floor((coins * s.usd_per_million) / 10_000) / 100;
}

/** A request may be sent: enabled, at least the minimum, within what is ready and this week's room. */
export function cashoutProblem(coins: number, st: CashoutState): string | null {
  const { settings: s, numbers: n } = st;
  if (!s.enabled) return "Cash out is paused";
  if (n.unlimited) return "Wallet unavailable";
  if (st.requests.some((r) => r.status === "pending")) return "A request is already waiting";
  if (!Number.isFinite(coins) || coins < s.min_coins) return "Below the minimum";
  if (coins > n.cashable) return "Not enough gift coins";
  if (coins > n.week_left) return "Weekly limit reached";
  return null;
}

/** The biggest amount someone can ask for right now. */
export function cashoutMax(st: CashoutState) {
  return Math.max(0, Math.min(st.numbers.cashable, st.numbers.week_left));
}

/** Discount of a package against the dearest per-coin price (floored, so never overstated). */
export function packageDiscount(p: CoinPackage, all: CoinPackage[]) {
  const base = Math.max(...all.map((x) => x.price / x.coins));
  if (!Number.isFinite(base) || base <= 0) return 0;
  return Math.max(0, Math.floor((1 - p.price / p.coins / base) * 100 + 1e-9));
}

export function aboutUsd(iqd: number) {
  return Math.round(iqd / IQD_PER_USD);
}

/** 250000 → "250K", 1000000 → "1M". */
export function shortCoins(n: number) {
  if (n >= 1_000_000 && n % 100_000 === 0) return `${n / 1_000_000}M`;
  if (n >= 1_000 && n % 1_000 === 0) return `${n / 1_000}K`;
  return n.toLocaleString("en");
}

export function newKey() {
  return crypto.randomUUID();
}
