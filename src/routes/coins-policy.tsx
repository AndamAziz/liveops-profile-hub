import { createFileRoute } from "@tanstack/react-router";
import { CoinsPolicyPage } from "@/components/coins-policy-page";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/coins-policy")({
  head: () =>
    pageHead(
      "Coins & Gifts Policy",
      "How coins, gifts, levels and approved resellers work on Kurd Tik.",
    ),
  component: CoinsPolicyPage,
});
