import { createFileRoute } from "@tanstack/react-router";
import { AdminOperations, adminOperationQuery } from "@/components/admin-operations";
import { listSearch } from "@/lib/phase2-schemas";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/admin/transactions")({
  validateSearch: listSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(adminOperationQuery("ledger", deps)),
  head: () => pageHead("Transactions", "Read immutable Kurd Tik wallet ledger entries."),
  component: Page,
});
function Page() {
  const input = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <AdminOperations
      op="ledger"
      input={input}
      onSearch={(search) => {
        void navigate({ search });
      }}
    />
  );
}
