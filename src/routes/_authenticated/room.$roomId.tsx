import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CommunityRoom } from "@/components/community-room";
import { RoomEnded } from "@/components/kt/room-ended";
import { directoryQuery, presentationSchema, roomQuery } from "@/lib/community-queries";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/room/$roomId")({
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(directoryQuery()),
      // An ended or closed LIVE is handled by the page (it shows the end and moves on).
      context.queryClient.ensureQueryData(roomQuery(params.roomId)).catch(() => null),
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
  const query = useQuery(roomQuery(roomId));
  const data = query.data;
  // A LIVE that ended closes for everyone at once: the realtime "changed" signal refetches
  // the room, which then reports an ended status (host/admin) or is no longer accessible.
  const lost = query.isError && /access denied|LIVE ended/i.test(query.error.message);
  if (!data) {
    if (query.isError)
      return <RoomEnded roomId={roomId} hostName="" hostAvatar={null} isHost={false} />;
    return null;
  }
  if (data.room.status === "ended" || lost) {
    const p = presentationSchema.safeParse(data.presentation);
    return (
      <RoomEnded
        roomId={roomId}
        hostName={p.success ? p.data.host_name : data.room.title}
        hostAvatar={p.success ? p.data.host_avatar : null}
        isHost={p.success ? p.data.is_host : false}
      />
    );
  }
  return <CommunityRoom roomId={roomId} />;
}
