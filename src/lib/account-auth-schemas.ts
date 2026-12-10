import { z } from "zod";

/** Email or username (with or without "@"). */
const login = z.string().trim().min(2).max(254);

export const accountSignUpSchema = z
  .object({ email: z.string().trim().email().max(254), password: z.string().min(8).max(128) })
  .strict();
export const accountLoginSchema = z
  .object({ login, password: z.string().min(1).max(128) })
  .strict();
export const accountRecoverSchema = z
  .object({
    login,
    redirectTo: z
      .url()
      .max(300)
      .refine((v) => v.startsWith("https://") || v.startsWith("http://localhost")),
  })
  .strict();
export const passwordChangeSchema = z
  .object({ current: z.string().max(128).optional(), password: z.string().min(8).max(128) })
  .strict();

export type AccountSignUp = z.infer<typeof accountSignUpSchema>;
export type AccountLogin = z.infer<typeof accountLoginSchema>;
export type AccountRecover = z.infer<typeof accountRecoverSchema>;
export type PasswordChange = z.infer<typeof passwordChangeSchema>;
