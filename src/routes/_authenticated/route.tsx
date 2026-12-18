import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { sharePath } from "@/lib/public-card";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (data.user) return { user: data.user };
    // A dropped connection is not a sign-out: keep a still-stored session and let the
    // server functions (which verify the bearer themselves) decide. Only a rejected
    // session (401/403) or no session at all goes back to sign-in.
    const rejected = error?.status === 401 || error?.status === 403;
    if (!rejected) {
      const { data: stored } = await supabase.auth.getSession();
      if (stored.session) return { user: stored.session.user };
    }
    // A shared video, profile or LIVE opens on its public page for someone without an account.
    const shared = sharePath(location.pathname);
    if (shared?.kind === "video")
      throw redirect({ to: "/v/$videoId", params: { videoId: shared.id }, replace: true });
    if (shared?.kind === "profile")
      throw redirect({ to: "/u/$userId", params: { userId: shared.id }, replace: true });
    if (shared?.kind === "room")
      throw redirect({ to: "/l/$roomId", params: { roomId: shared.id }, replace: true });
    throw redirect({ to: "/auth" });
  },
  component: Outlet,
});
