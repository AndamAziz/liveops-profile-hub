import { createFileRoute } from "@tanstack/react-router";
import { CommunityStudio } from "@/components/community-studio";
import { directoryQuery } from "@/lib/community-queries";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/studio")({
  loader: ({ context }) => context.queryClient.ensureQueryData(directoryQuery()),
  head: () =>
    pageHead(
      "Broadcaster studio",
      "Host Kurd Tik rooms and manage consent-based guest and battle invitations.",
    ),
  component: CommunityStudio,
});
