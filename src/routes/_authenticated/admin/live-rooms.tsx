import { createFileRoute } from "@tanstack/react-router";
import { LiveRoomsPage } from "@/components/live-pages";
import { liveRoomsQuery } from "@/lib/live-queries";
import { listSearch } from "@/lib/phase2-schemas";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/admin/live-rooms")({
  validateSearch: listSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(liveRoomsQuery(deps)),
  head: () => pageHead("Live Rooms", "Monitor Kurd Tik live rooms, chat and viewer counts."),
  component: Rooms,
});
function Rooms() {
  const input = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <LiveRoomsPage
      input={input}
      onSearch={(search) => {
        void navigate({ search });
      }}
    />
  );
}
