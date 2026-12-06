import { createFileRoute } from "@tanstack/react-router";
import { NotificationsPage } from "@/components/community-account";
import { directoryQuery, notificationsQuery } from "@/lib/community-queries";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/notifications")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(directoryQuery()),
      context.queryClient.ensureQueryData(notificationsQuery()),
    ]);
  },
  head: () =>
    pageHead(
      "Your notifications",
      "Kurd Tik follower, guest invitation and verified live notifications.",
    ),
  component: NotificationsPage,
});
