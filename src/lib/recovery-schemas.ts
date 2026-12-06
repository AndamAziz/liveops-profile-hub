import { z } from "zod";
export const passwordResetSchema = z
  .object({ password: z.string().min(8).max(128), confirmation: z.string() })
  .strict()
  .refine((v) => v.password === v.confirmation, "Passwords must match");
