import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  accountLoginSchema,
  accountRecoverSchema,
  accountSignUpSchema,
  passwordChangeSchema,
} from "./account-auth-schemas";

/** Create an account that signs in at once (no confirmation email). */
export const signUpAccount = createServerFn({ method: "POST" })
  .inputValidator(accountSignUpSchema)
  .handler(async ({ data }) => (await import("./account-auth.server")).signUpAccount(data));

/** Sign in with an email or a username and a password. */
export const signInAccount = createServerFn({ method: "POST" })
  .inputValidator(accountLoginSchema)
  .handler(async ({ data }) => (await import("./account-auth.server")).signInAccount(data));

/** Send a password reset link, found from an email or a username. */
export const recoverAccount = createServerFn({ method: "POST" })
  .inputValidator(accountRecoverSchema)
  .handler(async ({ data }) => (await import("./account-auth.server")).recoverAccount(data));

export const passwordStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) =>
    (await import("./account-auth.server")).passwordStatus(context.userId),
  );

export const changePassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(passwordChangeSchema)
  .handler(async ({ context, data }) =>
    (await import("./account-auth.server")).changePassword(context.userId, data),
  );
