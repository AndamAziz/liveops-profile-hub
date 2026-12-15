import { createFileRoute } from "@tanstack/react-router";
import { AdminCashouts } from "@/components/admin-cashouts";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/admin/cashouts")({
  head: () => pageHead("Cash out", "Gift coin cash-out requests: pay, decline and rules."),
  component: AdminCashouts,
});
