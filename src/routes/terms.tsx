import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/coins-policy-page";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/terms")({
  head: () => pageHead("Terms of Use", "The rules for using Kurd Tik."),
  component: () => <LegalPage kind="terms" />,
});
