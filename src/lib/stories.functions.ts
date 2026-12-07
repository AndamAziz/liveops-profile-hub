import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { storyRequestSchema } from "./stories-schemas";

export const stories = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(storyRequestSchema)
  .handler(async ({ context, data }) => {
    const { storyOperation } = await import("./stories.server");
    return storyOperation(context.userId, data);
  });
