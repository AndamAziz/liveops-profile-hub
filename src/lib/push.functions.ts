import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { pushSubscribeSchema, pushUnsubscribeSchema } from "./push-schemas";

/** The server's VAPID public key, or null while push notifications are not set up. */
export const pushConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => (await import("./push.server")).pushPublicKey());

export const pushSubscribe = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(pushSubscribeSchema)
  .handler(async ({ context, data }) =>
    (await import("./push.server")).savePushSubscription(context.userId, data),
  );

export const pushUnsubscribe = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(pushUnsubscribeSchema)
  .handler(async ({ context, data }) =>
    (await import("./push.server")).removePushSubscription(context.userId, data.endpoint),
  );
