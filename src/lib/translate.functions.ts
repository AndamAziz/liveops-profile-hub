import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { translateRequestSchema } from "./translate-schemas";

/** Signed-in viewers translate a LIVE comment into their device language. */
export const translate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(translateRequestSchema)
  .handler(async ({ context, data }) => {
    const { translateText } = await import("./translate.server");
    return translateText(context.userId, data);
  });
