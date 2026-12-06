import { createFileRoute } from "@tanstack/react-router";
import { ProfilePage } from "@/components/community-account";
import { directoryQuery, profileQuery } from "@/lib/community-queries";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/profile/$userId")({
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(directoryQuery()),
      context.queryClient.ensureQueryData(profileQuery(params.userId)),
    ]);
  },
  head: () =>
    pageHead("Creator profile", "Kurd Tik creator profile, followers and community connections."),
  component: Page,
});
function Page() {
  const { userId } = Route.useParams();
  return <ProfilePage id={userId} />;
}
