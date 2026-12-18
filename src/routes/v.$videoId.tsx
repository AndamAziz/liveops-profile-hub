import { createFileRoute } from "@tanstack/react-router";
import { loadCard } from "@/lib/public-card.functions";
import { shareMeta } from "@/lib/public-card";
import { PublicVideoPage } from "@/components/kt/public-pages";

/** A shared video for people without an account (signed-in people are sent to the app's page). */
export const Route = createFileRoute("/v/$videoId")({
  loader: ({ params }) => loadCard("video", params.videoId),
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? shareMeta(loaderData, "", "").title : "Kurd Tik" }],
  }),
  component: Page,
});

function Page() {
  const card = Route.useLoaderData();
  const { videoId } = Route.useParams();
  return <PublicVideoPage card={card} id={videoId} />;
}
