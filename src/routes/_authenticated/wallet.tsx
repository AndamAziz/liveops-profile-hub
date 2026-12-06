import { createFileRoute } from "@tanstack/react-router";
import { WalletPage } from "@/components/community-account";
import { directoryQuery, historyQuery } from "@/lib/community-queries";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/wallet")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(directoryQuery()),
      context.queryClient.ensureQueryData(historyQuery()),
    ]);
  },
  head: () =>
    pageHead("Your wallet", "Your Kurd Tik coin balance and immutable transaction history."),
  component: WalletPage,
});
