import { createFileRoute } from "@tanstack/react-router";
import { AccountPage } from "@/components/community-account";
import { directoryQuery } from "@/lib/community-queries";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/account")({
  loader: ({ context }) => context.queryClient.ensureQueryData(directoryQuery()),
  head: () =>
    pageHead(
      "Account settings",
      "Manage Kurd Tik notification preferences, blocked users and account deletion.",
    ),
  component: AccountPage,
});
