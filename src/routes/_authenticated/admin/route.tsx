import { createFileRoute, redirect } from "@tanstack/react-router";
import { verifyAdmin } from "@/lib/admin.functions";
import { AdminShell } from "@/components/admin-shell";
export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async () => {
    try {
      return { admin: await verifyAdmin() };
    } catch {
      throw redirect({ to: "/admin-login", search: { denied: true } });
    }
  },
  component: AdminShell,
});
