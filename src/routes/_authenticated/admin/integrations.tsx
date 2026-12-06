import { createFileRoute } from "@tanstack/react-router";
import { AdminOperations, adminOperationQuery } from "@/components/admin-operations";
import { listSearch } from "@/lib/phase2-schemas";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/admin/integrations")({
  validateSearch: listSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(adminOperationQuery("integrations", deps)),
  head: () => pageHead("Integrations", "Review Kurd Tik external service configuration status."),
  component: Page,
});
function Page() {
  const input = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <AdminOperations
      op="integrations"
      input={input}
      onSearch={(search) => {
        void navigate({ search });
      }}
    />
  );
}
