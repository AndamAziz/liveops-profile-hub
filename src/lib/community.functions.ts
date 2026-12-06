import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { communityRequestSchema } from "./community-schemas";

export const community = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(communityRequestSchema)
  .handler(async ({ context, data }) => {
    const { communityOperation } = await import("./community.server");
    return communityOperation(context.userId, context.supabase, data);
  });
