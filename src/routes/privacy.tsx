import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/coins-policy-page";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/privacy")({
  head: () =>
    pageHead(
      "Privacy Policy",
      "What Kurd Tik collects, why, who it is shared with and your choices.",
    ),
  component: () => <LegalPage kind="privacy" />,
});
