import { z } from "zod";

/** Coin resellers: people the owner trusts to pass their own coins on to customers. */
export const RESELLER_MAX = 100_000_000;
export const RESELLER_AMOUNTS = [100, 500, 1_000, 5_000, 10_000, 50_000] as const;

/** A username as people paste it: "@name", "name", a profile link or text with spaces. */
export function cleanUsername(raw: string): string {
  let s = (raw ?? "").trim();
  const link = /\/@([A-Za-z0-9_]{3,34})(?:[/?#]|$)/.exec(s);
  if (link) s = link[1]!;
  s = s.replace(/^@+/, "").trim();
  return /^[A-Za-z0-9_]{3,34}$/.test(s) ? s.toLowerCase() : "";
}

/** Cities a reseller can be listed under (same list as resellers_place_check). */
export const RESELLER_PLACES = ["erbil", "sulaimani", "duhok", "kirkuk", "europe"] as const;
export type ResellerPlace = (typeof RESELLER_PLACES)[number];
export const RESELLER_PLACE_NAMES: Record<ResellerPlace, string> = {
  erbil: "Erbil",
  sulaimani: "Sulaymaniyah",
  duhok: "Duhok",
  kirkuk: "Kirkuk",
  europe: "Europe",
};

/** Resellers grouped by city in the fixed order, then those without a city ("other"). */
export function groupByPlace<T extends { place?: string | null }>(
  people: readonly T[],
): { place: ResellerPlace | "other"; people: T[] }[] {
  const known = new Set<string>(RESELLER_PLACES);
  const groups = [...RESELLER_PLACES, "other" as const].map((place) => ({
    place,
    people: people.filter((p) =>
      place === "other" ? !p.place || !known.has(p.place) : p.place === place,
    ),
  }));
  return groups.filter((g) => g.people.length > 0);
}

export const resellerPersonSchema = z.object({
  id: z.string(),
  username: z.string(),
  name: z.string().nullable().default(""),
  avatar_url: z.string().nullable().default(null),
  verified: z.boolean().nullable().default(false),
  level: z.number().nullable().default(0),
  place: z.string().nullable().default(null),
});
export type ResellerPerson = z.infer<typeof resellerPersonSchema>;

export const resellerListSchema = z.object({
  me: z.boolean().default(false),
  resellers: z.array(resellerPersonSchema).default([]),
});

const statSchema = z.object({ count: z.number(), coins: z.number(), customers: z.number() });
export const resellerDashboardSchema = z.object({
  balance: z.number(),
  unlimited: z.boolean().default(false),
  today: statSchema,
  total: statSchema,
  recent: z
    .array(
      z.object({
        id: z.string(),
        amount: z.number(),
        note: z.string().default(""),
        created_at: z.string(),
        customer: resellerPersonSchema,
      }),
    )
    .default([]),
});
export type ResellerDashboard = z.infer<typeof resellerDashboardSchema>;

export const resellerCustomerSchema = resellerPersonSchema
  .extend({ self: z.boolean().default(false) })
  .nullable();

export const resellerSentSchema = z.object({
  id: z.string(),
  amount: z.number(),
  balance: z.number(),
  customer_balance: z.number(),
  customer: resellerPersonSchema,
  repeated: z.boolean().default(false),
});
export type ResellerSent = z.infer<typeof resellerSentSchema>;

export const adminResellerSchema = resellerPersonSchema.extend({
  active: z.boolean(),
  balance: z.number(),
  unlimited: z.boolean().default(false),
  sales: z.number(),
  coins: z.number(),
  today: z.number(),
});

const usernameInput = z
  .string()
  .trim()
  .regex(/^@?[A-Za-z0-9_]{3,34}$/);
export const resellerOps = [
  z.object({ op: z.literal("reseller_list") }).strict(),
  z.object({ op: z.literal("reseller_dashboard") }).strict(),
  z.object({ op: z.literal("reseller_lookup"), username: usernameInput }).strict(),
  z
    .object({
      op: z.literal("reseller_send"),
      username: usernameInput,
      amount: z.number().int().min(1).max(RESELLER_MAX),
      key: z.uuid(),
      note: z.string().trim().max(200).default(""),
    })
    .strict(),
] as const;
export const adminResellerOps = [
  z.object({ op: z.literal("resellers") }).strict(),
  z
    .object({ op: z.literal("reseller_set"), username: usernameInput, active: z.boolean() })
    .strict(),
  z
    .object({
      op: z.literal("reseller_place"),
      userId: z.uuid(),
      place: z.enum([...RESELLER_PLACES, ""]),
    })
    .strict(),
] as const;

/** Server error text → a sentence for people. */
export function resellerError(message: string): string {
  if (/not enough/i.test(message)) return "You don't have enough coins.";
  if (/not found/i.test(message)) return "No account with that username.";
  if (/yourself/i.test(message)) return "You can't send coins to yourself.";
  if (/required/i.test(message)) return "Only resellers can do this.";
  return "Unable to send coins. Try again.";
}
