import { createFileRoute } from "@tanstack/react-router";
import { BuyCoinsPage, coinPackagesQuery } from "@/components/kt/cashout";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/wallet_/buy")({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(coinPackagesQuery());
  },
  head: () =>
    pageHead("Buy coins", "Kurd Tik coin packages, paid in cash to an approved reseller."),
  component: BuyCoinsPage,
});
