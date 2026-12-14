import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { FeedPage } from "@/components/kt/feed";
import { directoryQuery } from "@/lib/community-queries";
import { pageHead } from "@/lib/validation";

const search = z.object({ feed: z.enum(["for_you", "following", "friends"]).optional().catch(undefined) });

export const Route = createFileRoute("/_authenticated/home")({
  validateSearch: search,
  loader: ({ context }) => context.queryClient.ensureQueryData(directoryQuery()),
  head: () => pageHead("For you", "Short videos and LIVE from Kurdish creators on Kurd Tik."),
  component: Page,
});

function Page() {
  const { feed } = Route.useSearch();
  return <FeedPage feed={feed ?? "for_you"} />;
}
