import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CommunityRoom } from "@/components/community-room";
import { RoomEnded } from "@/components/kt/room-ended";
import { LiveElsewhere } from "@/components/kt/live-elsewhere";
import { isLiveHere } from "@/lib/live-device";
import { useEffect, useState } from "react";
import { isFinalError } from "@/lib/query-retry";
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
  // Keyed by room: going to another LIVE (Watch LIVE in a PK) starts a fresh page, so open
  // sheets, dialogs, queued gifts and chat of the previous room never carry over.
  return <RoomPage key={roomId} roomId={roomId} />;
}
function RoomPage({ roomId }: { roomId: string }) {
  const query = useQuery(roomQuery(roomId));
  const data = query.data;
  // Read once: a LIVE started on this device stays here for as long as the page is open.
  const [here] = useState(() => isLiveHere(roomId));
  // A LIVE that ended closes for everyone at once: the realtime "changed" signal refetches
  // the room, which then reports an ended status (host/admin) or is no longer accessible.
  const lost = query.isError && /access denied|LIVE ended/i.test(query.error.message);
  // A slow or failed read (a busy server, a weak network) is never "this LIVE has ended":
  // only a final answer is. Anything else keeps trying quietly until the room loads.
  const final = query.isError && isFinalError(query.error);
  const { refetch, isError, isFetching } = query;
  useEffect(() => {
    if (!isError || final || isFetching) return undefined;
    const timer = setTimeout(() => void refetch(), 2500);
    return () => clearTimeout(timer);
  }, [isError, final, isFetching, refetch]);
  if (!data) {
    if (final) return <RoomEnded roomId={roomId} hostName="" hostAvatar={null} isHost={false} />;
    return (
      <div className="kt-room-wait" role="status" aria-busy="true">
        <div className="kt-stage-spinner" />
      </div>
    );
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
  // The host's own LIVE, broadcast from another device: joining it here would take the stream
  // from that device, so ask first.
  const p = presentationSchema.safeParse(data.presentation);
  // A room the server no longer presents (closing, or not open to this account): its end
  // screen, never a crash of the whole page.
  if (!p.success)
    return (
      <RoomEnded roomId={roomId} hostName={data.room.title} hostAvatar={null} isHost={false} />
    );
  if (p.data.is_host && !here)
    return (
      <div className="kt-live-elsewhere-page">
        <LiveElsewhere roomId={roomId} title={data.room.title} className="kt-card" />
      </div>
    );
  return <CommunityRoom roomId={roomId} />;
}
