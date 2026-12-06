import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { DiscoverPage } from "@/components/kt/discover";
import { directoryQuery } from "@/lib/community-queries";
import { pageHead } from "@/lib/validation";

const search = z.object({
  q: z.string().max(80).optional().catch(undefined),
  tag: z.string().max(60).optional().catch(undefined),
});

export const Route = createFileRoute("/_authenticated/discover")({
  validateSearch: search,
  loader: ({ context }) => context.queryClient.ensureQueryData(directoryQuery()),
  head: () => pageHead("Discover", "Search creators, hashtags, videos and LIVE rooms on Kurd Tik."),
  component: Page,
});

function Page() {
  const { q, tag } = Route.useSearch();
  return <DiscoverPage q={q ?? ""} tag={tag ?? ""} />;
}
