import { createFileRoute } from "@tanstack/react-router";
import { KonkanTopPage } from "@/components/kt/konkan-level";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/konkan")({
  head: () => pageHead("Konkan · best players", "Konkan levels and the best players."),
  component: KonkanTopPage,
});
