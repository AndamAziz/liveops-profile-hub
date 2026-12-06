import { createFileRoute } from "@tanstack/react-router";
import { communityRequestSchema } from "@/lib/community-schemas";

export const Route = createFileRoute("/api/public/v1/community")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticateAndroid, boundedJson, apiResponse } =
          await import("@/lib/android-api.server");
        try {
          const auth = await authenticateAndroid(request);
          if (!auth) return apiResponse({ error: "unauthorized" }, 401);
          let body: unknown;
          try {
            body = await boundedJson(request);
          } catch {
            return apiResponse({ error: "invalid_json" }, 400);
          }
          const parsed = communityRequestSchema.safeParse(body);
          if (!parsed.success) return apiResponse({ error: "invalid_input" }, 400);
          const { communityOperation } = await import("@/lib/community.server");
          return apiResponse(await communityOperation(auth.userId, auth.client, parsed.data));
        } catch (error) {
          return apiResponse(
            { error: error instanceof Error ? error.message : "service_unavailable" },
            403,
          );
        }
      },
    },
  },
});
