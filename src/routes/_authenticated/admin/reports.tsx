import { createFileRoute } from "@tanstack/react-router";
import { AdminOperations, adminOperationQuery } from "@/components/admin-operations";
import { listSearch } from "@/lib/phase2-schemas";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/admin/reports")({
  validateSearch: listSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(adminOperationQuery("reports", deps)),
  head: () => pageHead("Reports", "Review and resolve Kurd Tik user and live-room reports."),
  component: Page,
});
function Page() {
  const input = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <AdminOperations
      op="reports"
      input={input}
      onSearch={(search) => {
        void navigate({ search });
      }}
    />
  );
}
