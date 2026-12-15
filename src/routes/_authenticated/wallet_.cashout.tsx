import { createFileRoute } from "@tanstack/react-router";
import { CashoutPage, cashoutQuery } from "@/components/kt/cashout";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/wallet_/cashout")({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(cashoutQuery());
  },
  head: () => pageHead("Cash out", "Turn the gift coins you received into money."),
  component: CashoutPage,
});
