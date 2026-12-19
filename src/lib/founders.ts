import { z } from "zod";

/** One founder in Admin → Users (admin_founders). The badge is the owner's choice only. */
export const adminFounderSchema = z.object({
  id: z.string(),
  username: z.string(),
  name: z.string().nullable().default(""),
  avatar_url: z.string().nullable().default(null),
});
export type AdminFounder = z.infer<typeof adminFounderSchema>;
