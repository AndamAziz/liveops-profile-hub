import { createFileRoute } from "@tanstack/react-router";
import { loadCard } from "@/lib/public-card.functions";
import { shareMeta } from "@/lib/public-card";
import { PublicLivePage } from "@/components/kt/public-pages";

/** A shared room for people without an account (signed-in people are sent to the app's page). */
export const Route = createFileRoute("/l/$roomId")({
  loader: ({ params }) => loadCard("room", params.roomId),
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? shareMeta(loaderData, "", "").title : "Kurd Tik" }],
  }),
  component: Page,
});

function Page() {
  const card = Route.useLoaderData();
  const { roomId } = Route.useParams();
  return <PublicLivePage card={card} id={roomId} />;
}
