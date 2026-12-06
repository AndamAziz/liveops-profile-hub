import { createFileRoute } from "@tanstack/react-router";
import { LivePage } from "@/components/kt/live";
import { directoryQuery } from "@/lib/community-queries";
import { pageHead } from "@/lib/validation";

export const Route = createFileRoute("/_authenticated/live")({
  loader: ({ context }) => context.queryClient.ensureQueryData(directoryQuery()),
  head: () => pageHead("LIVE", "Watch Kurdish creators LIVE and join PK battles on Kurd Tik."),
  component: LivePage,
});
