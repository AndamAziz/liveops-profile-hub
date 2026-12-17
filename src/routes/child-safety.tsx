import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/coins-policy-page";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/child-safety")({
  head: () =>
    pageHead(
      "Child Safety Standards",
      "Kurd Tik's standards against child sexual abuse and exploitation, and how to report.",
    ),
  component: () => <LegalPage kind="safety" />,
});
