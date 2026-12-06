import { createFileRoute } from "@tanstack/react-router";
import { CommunityHome } from "@/components/community-home";
import { directoryQuery } from "@/lib/community-queries";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/home")({
  loader: ({ context }) => context.queryClient.ensureQueryData(directoryQuery()),
  head: () =>
    pageHead("Kurd Tik community", "Explore real Kurd Tik broadcasts and connect with creators."),
  component: CommunityHome,
});
