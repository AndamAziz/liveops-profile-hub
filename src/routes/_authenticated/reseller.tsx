import { createFileRoute } from "@tanstack/react-router";
import { ResellerPage } from "@/components/kt/reseller";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/reseller")({
  head: () => pageHead("Reseller dashboard", "Send coins to your customers by username."),
  component: ResellerPage,
});
