import { createFileRoute } from "@tanstack/react-router";
import { AdminOperations, adminOperationQuery } from "@/components/admin-operations";
import { listSearch } from "@/lib/phase2-schemas";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/admin/audit-log")({
  validateSearch: listSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(adminOperationQuery("audit", deps)),
  head: () => pageHead("Audit log", "Read Kurd Tik administrative and financial audit records."),
  component: Page,
});
function Page() {
  const input = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <AdminOperations
      op="audit"
      input={input}
      onSearch={(search) => {
        void navigate({ search });
      }}
    />
  );
}
