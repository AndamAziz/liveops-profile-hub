import { createFileRoute } from "@tanstack/react-router";
import { PkBattlesPage } from "@/components/live-pages";
import { pkBattlesQuery } from "@/lib/live-queries";
import { listSearch } from "@/lib/phase2-schemas";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/admin/pk-battles")({
  validateSearch: listSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(pkBattlesQuery(deps)),
  head: () =>
    pageHead("PK Battles", "Manage Kurd Tik battles, live scores and server-confirmed results."),
  component: Battles,
});
function Battles() {
  const input = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <PkBattlesPage
      input={input}
      onSearch={(search) => {
        void navigate({ search });
      }}
    />
  );
}
