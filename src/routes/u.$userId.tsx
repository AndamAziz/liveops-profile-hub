import { createFileRoute } from "@tanstack/react-router";
import { loadCard } from "@/lib/public-card.functions";
import { shareMeta } from "@/lib/public-card";
import { PublicProfilePage } from "@/components/kt/public-pages";

/** A shared profile for people without an account (signed-in people are sent to the app's page). */
export const Route = createFileRoute("/u/$userId")({
  loader: ({ params }) => loadCard("profile", params.userId),
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? shareMeta(loaderData, "", "").title : "Kurd Tik" }],
  }),
  component: Page,
});

function Page() {
  const card = Route.useLoaderData();
  const { userId } = Route.useParams();
  return <PublicProfilePage card={card} id={userId} />;
}
