import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ShieldBan, VolumeX, ShieldCheck } from "lucide-react";
import { moderateUser } from "@/lib/live.functions";
import { moderationQuery } from "@/lib/live-queries";
import { Button } from "./ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

export function ModerationPanel({ userId }: { userId: string }) {
  const [action, setAction] = useState<"mute" | "ban" | "unban">("mute");
  const [reason, setReason] = useState("");
  const [minutes, setMinutes] = useState(10);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const { data = [] } = useQuery(moderationQuery(userId));
  const run = useServerFn(moderateUser);
  const cache = useQueryClient();
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await run({ data: { userId, action, reason, minutes } });
      setNotice(
        action === "mute"
          ? `Muted for ${minutes} minutes.`
          : action === "ban"
            ? "User banned."
            : "Ban lifted.",
      );
      await cache.invalidateQueries({ queryKey: ["admin-moderation", userId] });
      await cache.invalidateQueries({ queryKey: ["admin-live-rooms"] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to apply moderation.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="moderation-panel">
      <h3>Moderation</h3>
      <form onSubmit={submit}>
        <div className="editor-pair">
          <div>
            <label>Action</label>
            <Select
              value={action}
              onValueChange={(v) => {
                if (v === "mute" || v === "ban" || v === "unban") setAction(v);
              }}
            >
              <SelectTrigger aria-label="Moderation action">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mute">Mute</SelectItem>
                <SelectItem value="ban">Ban</SelectItem>
                <SelectItem value="unban">Lift ban</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {action === "mute" && (
            <div>
              <label htmlFor="mute-minutes">Minutes</label>
              <input
                id="mute-minutes"
                className="editor-input"
                type="number"
                min={1}
                max={1440}
                required
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
              />
            </div>
          )}
        </div>
        <label htmlFor="moderation-reason">Reason</label>
        <input
          id="moderation-reason"
          className="editor-input"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={1000}
          required
        />
        <div className="editor-footer">
          <Button
            type="submit"
            variant={action === "ban" ? "destructive" : "default"}
            disabled={busy}
          >
            {action === "mute" ? <VolumeX /> : action === "ban" ? <ShieldBan /> : <ShieldCheck />}
            {busy
              ? "Saving…"
              : action === "mute"
                ? "Mute user"
                : action === "ban"
                  ? "Ban user"
                  : "Lift ban"}
          </Button>
        </div>
      </form>
      {notice && (
        <p className="form-notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="moderation-history">
        {data.slice(0, 5).map((a) => (
          <div key={a.id}>
            <strong>
              {a.action === "unban" ? "Ban lifted" : a.action === "ban" ? "Banned" : "Muted"}
            </strong>
            <span>{a.reason}</span>
            <small>
              {new Date(a.created_at).toLocaleString()}
              {a.expires_at ? ` · Until ${new Date(a.expires_at).toLocaleTimeString()}` : ""}
            </small>
          </div>
        ))}
      </div>
    </section>
  );
}
