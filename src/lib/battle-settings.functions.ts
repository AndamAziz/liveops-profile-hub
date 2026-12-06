import { createServerFn } from "@tanstack/react-start";
import { adminAccess } from "./admin-data.functions";
import { battleSettingsSchema } from "./phase3-schemas";

export const getBattleSettings = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .handler(async ({ context }) => {
    const r = await context.supabase
      .from("battle_settings")
      .select("battle_seconds,victory_seconds,booster_enabled")
      .eq("singleton", true)
      .single();
    if (r.error) throw new Error("Unable to load battle settings.");
    return battleSettingsSchema.parse(r.data);
  });
export const saveBattleSettings = createServerFn({ method: "POST" })
  .middleware([adminAccess])
  .inputValidator(battleSettingsSchema)
  .handler(async ({ context, data }) => {
    const r = await context.supabase
      .from("battle_settings")
      .update(data)
      .eq("singleton", true)
      .select("battle_seconds,victory_seconds,booster_enabled")
      .single();
    if (r.error) throw new Error("Unable to save battle settings.");
    return battleSettingsSchema.parse(r.data);
  });
