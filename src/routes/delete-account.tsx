import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/coins-policy-page";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/delete-account")({
  head: () =>
    pageHead(
      "Delete your account",
      "How to delete your Kurd Tik account, and what is deleted and kept.",
    ),
  component: () => <LegalPage kind="delete" />,
});
