import { useState, type FormEvent } from "react";
import { useSuspenseQuery, queryOptions, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getBattleSettings, saveBattleSettings } from "@/lib/battle-settings.functions";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Switch } from "./ui/switch";
import { Save } from "lucide-react";
import { AdminHeading } from "./admin-list";

export const battleSettingsQuery = () =>
  queryOptions({ queryKey: ["admin-battle-settings"], queryFn: () => getBattleSettings() });
export function BattleSettingsPage() {
  const { data } = useSuspenseQuery(battleSettingsQuery());
  const [values, setValues] = useState(data);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const save = useServerFn(saveBattleSettings);
  const cache = useQueryClient();
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await save({ data: values });
      await cache.invalidateQueries({ queryKey: ["admin-battle-settings"] });
      setNotice("Saved for new invitations.");
    } catch {
      setError("Unable to save. Check the timing values.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="workspace operational-workspace">
      <AdminHeading title="Battle settings" subtitle="Timing and first-gift booster." />
      <form onSubmit={submit} className="max-w-lg space-y-6 border-t border-border pt-6">
        <div>
          <label htmlFor="battle-seconds" className="mb-2 block text-sm">
            Battle time (seconds)
          </label>
          <Input
            id="battle-seconds"
            type="number"
            min={60}
            max={1800}
            step={1}
            value={values.battle_seconds}
            required
            onChange={(e) => setValues({ ...values, battle_seconds: Number(e.target.value) })}
          />
        </div>
        <div>
          <label htmlFor="victory-seconds" className="mb-2 block text-sm">
            Victory lap (seconds)
          </label>
          <Input
            id="victory-seconds"
            type="number"
            min={1}
            max={300}
            step={1}
            value={values.victory_seconds}
            required
            onChange={(e) => setValues({ ...values, victory_seconds: Number(e.target.value) })}
          />
        </div>
        <div className="flex items-center justify-between gap-4">
          <label htmlFor="battle-booster" className="text-sm">
            First gift per host · x3 points
          </label>
          <Switch
            id="battle-booster"
            checked={values.booster_enabled}
            onCheckedChange={(v) => setValues({ ...values, booster_enabled: v })}
          />
        </div>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="form-notice">
            {notice}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          <Save size={16} />
          {busy ? "Saving…" : "Save settings"}
        </Button>
      </form>
    </main>
  );
}
