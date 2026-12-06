import { createFileRoute } from "@tanstack/react-router";
import { CommunityRoom } from "@/components/community-room";
import { directoryQuery, roomQuery } from "@/lib/community-queries";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/room/$roomId")({
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(directoryQuery()),
      context.queryClient.ensureQueryData(roomQuery(params.roomId)),
    ]);
  },
  head: () =>
    pageHead(
      "Live room",
      "Kurd Tik room activity, gifts, real-time chat and authoritative PK results.",
    ),
  component: Page,
});
function Page() {
  const { roomId } = Route.useParams();
  return <CommunityRoom roomId={roomId} />;
}
