import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  pushAppSchema,
  pushAppUnsubscribeSchema,
  pushSubscribeSchema,
  pushUnsubscribeSchema,
} from "./push-schemas";

/**
 * The server's VAPID public key (browsers) and the Android app's Firebase values (app 1.0.15+),
 * each null while that kind of notification is not set up.
 */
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

/** The Android app's own notifications: its Firebase token for this account. */
export const pushAppSubscribe = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(pushAppSchema)
  .handler(async ({ context, data }) =>
    (await import("./push.server")).saveAppPushDevice(context.userId, data.token, data.lang),
  );

export const pushAppUnsubscribe = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(pushAppUnsubscribeSchema)
  .handler(async ({ context, data }) =>
    (await import("./push.server")).removePushSubscription(context.userId, `fcm:${data.token}`),
  );
