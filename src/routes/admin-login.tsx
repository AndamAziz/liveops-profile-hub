import { createFileRoute } from "@tanstack/react-router";
import { Login } from "@/components/login";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/admin-login")({
  validateSearch: (search: Record<string, unknown>): { denied?: boolean } =>
    search["denied"] === true || search["denied"] === "true" ? { denied: true } : {},
  head: () => ({
    ...pageHead(
      "Administrator sign in",
      "Private Kurd Tik administrator sign-in with verified role access.",
    ),
    meta: [
      ...pageHead(
        "Administrator sign in",
        "Private Kurd Tik administrator sign-in with verified role access.",
      ).meta,
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminLogin,
});
function AdminLogin() {
  const { denied } = Route.useSearch();
  return <Login adminOnly denied={denied === true} />;
}
