import { createFileRoute } from "@tanstack/react-router";
import { AdminWords } from "@/components/admin-words";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/admin/words")({
  head: () => pageHead("Words & pictures", "Blocked comment words and the picture check."),
  component: AdminWords,
});
