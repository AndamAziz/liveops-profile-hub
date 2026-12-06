import { createFileRoute } from "@tanstack/react-router";
import { BattleSettingsPage, battleSettingsQuery } from "@/components/battle-settings-page";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/admin/settings")({
  loader: ({ context }) => context.queryClient.ensureQueryData(battleSettingsQuery()),
  head: () =>
    pageHead(
      "Battle settings",
      "Configure Kurd Tik battle timing, victory laps and the first-gift booster.",
    ),
  component: BattleSettingsPage,
});
