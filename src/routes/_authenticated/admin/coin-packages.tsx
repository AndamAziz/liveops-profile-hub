import { createFileRoute } from "@tanstack/react-router";
import { AdminOperations, adminOperationQuery } from "@/components/admin-operations";
import { listSearch } from "@/lib/phase2-schemas";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/admin/coin-packages")({
  validateSearch: listSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(adminOperationQuery("packages", deps)),
  head: () =>
    pageHead(
      "Coin packages",
      "Manage Kurd Tik coin package definitions without activating payments.",
    ),
  component: Page,
});
function Page() {
  const input = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <AdminOperations
      op="packages"
      input={input}
      onSearch={(search) => {
        void navigate({ search });
      }}
    />
  );
}
