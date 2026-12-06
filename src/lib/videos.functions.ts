import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { videoRequestSchema } from "./videos-schemas";

export const videos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(videoRequestSchema)
  .handler(async ({ context, data }) => {
    const { videoOperation } = await import("./videos.server");
    return videoOperation(context.userId, data);
  });
