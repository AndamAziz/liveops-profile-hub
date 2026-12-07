import { createFileRoute } from "@tanstack/react-router";
import type { SupabaseClient } from "@supabase/supabase-js";
export const Route = createFileRoute("/api/public/v1/wallet")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { authenticateAndroid, apiResponse } = await import("@/lib/android-api.server");
        const { grantWelcomeCoins } = await import("@/lib/welcome-coins.server");
        try {
          const auth = await authenticateAndroid(request);
          if (!auth) return apiResponse({ error: "unauthorized" }, 401);
          await grantWelcomeCoins(auth.userId);
          // `unlimited` (the owner's wallet) is newer than the generated types.
          const { data, error } = await (auth.client as unknown as SupabaseClient)
            .from("wallets")
            .select("id,balance,updated_at,unlimited")
            .eq("user_id", auth.userId)
            .single();
          if (error) return apiResponse({ error: "wallet_unavailable" }, 503);
          return apiResponse({ wallet: data });
        } catch {
          return apiResponse({ error: "service_unavailable" }, 503);
        }
      },
    },
  },
});
