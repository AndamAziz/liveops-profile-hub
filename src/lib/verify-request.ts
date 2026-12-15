import { z } from "zod";

/** The caller's blue tick state (my_verify_request / request_verification). */
export const verifyStatusSchema = z.object({
  verified: z.boolean(),
  level: z.number(),
  request: z
    .object({
      id: z.string(),
      status: z.enum(["pending", "approved", "rejected"]),
      created_at: z.string(),
      decided_at: z.string().nullable(),
    })
    .nullable(),
});
export type VerifyStatus = z.infer<typeof verifyStatusSchema>;

/** One row of the owner's list (admin_verify_requests). */
export const adminVerifyRowSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  status: z.enum(["pending", "approved", "rejected"]),
  level: z.number(),
  requested_level: z.number(),
  created_at: z.string(),
  decided_at: z.string().nullable(),
  username: z.string().nullable(),
  name: z.string().nullable(),
  avatar_url: z.string().nullable(),
  verified: z.boolean(),
  total_coins_sent: z.number(),
});
export type AdminVerifyRow = z.infer<typeof adminVerifyRowSchema>;

/** What the request card shows: verified, waiting, can ask, or not there yet. */
export function verifyState(s: VerifyStatus | undefined, need = 69) {
  if (!s) return "loading" as const;
  if (s.verified) return "verified" as const;
  if (s.request?.status === "pending") return "pending" as const;
  if (s.level < need) return "locked" as const;
  if (
    s.request?.status === "rejected" &&
    s.request.decided_at &&
    Date.now() - Date.parse(s.request.decided_at) < 24 * 3600_000
  )
    return "rejected" as const;
  return "can" as const;
}
