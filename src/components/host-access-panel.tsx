import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck, Crown, Radio } from "lucide-react";
import { adminCommunity } from "@/lib/admin-community.functions";
import { Button } from "./ui/button";

/** Admin control for the LIVE hosting role; the database rejects hosting for administrators. */
export function HostAccessPanel({ userId }: { userId: string }) {
  const run = useServerFn(adminCommunity);
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const status = useQuery({
    queryKey: ["admin-host-status", userId],
    queryFn: async () => {
      const r = await adminCommunity({ data: { op: "host_status", id: userId } });
      return r as { host: boolean; admin: boolean; verified: boolean; levelGrant: number };
    },
  });
  async function toggle(grant: boolean) {
    setBusy(true);
    setError("");
    try {
      await run({ data: { op: grant ? "host_grant" : "host_revoke", id: userId } });
      await cache.invalidateQueries({ queryKey: ["admin-host-status", userId] });
    } catch {
      setError("Unable to change LIVE hosting.");
    } finally {
      setBusy(false);
    }
  }
  const host = status.data?.host ?? false;
  async function badge(op: "verify_grant" | "verify_revoke" | "level_grant", level = 0) {
    setBusy(true);
    setError("");
    try {
      await run({
        data: op === "level_grant" ? { op, id: userId, level } : { op, id: userId },
      });
      await cache.invalidateQueries({ queryKey: ["admin-host-status", userId] });
    } catch {
      setError("Unable to change the badge.");
    } finally {
      setBusy(false);
    }
  }
  const verified = status.data?.verified ?? false;
  // The database keeps golden levels (above 50) for the owner's own account.
  const maxGrant = status.data?.admin ? 99 : 50;
  return (
    <div className="activity-sections">
      <h3>
        <BadgeCheck size={16} />
        Blue tick
      </h3>
      <div className="level-event">
        <div>
          <strong>{verified ? "Verified account" : "Not verified"}</strong>
          <span>The blue tick shows next to this member's name across Kurd Tik.</span>
        </div>
        <Button
          type="button"
          variant={verified ? "outline" : "default"}
          disabled={busy || status.isPending}
          onClick={() => void badge(verified ? "verify_revoke" : "verify_grant")}
        >
          {verified ? "Remove blue tick" : "Give blue tick"}
        </Button>
      </div>
      <h3>
        <Crown size={16} />
        Honorary level
      </h3>
      <div className="level-event">
        <div>
          <strong>
            {status.data?.levelGrant ? `Level ${status.data.levelGrant}` : "No honorary level"}
          </strong>
          <span>
            Shown when higher than the level earned from gifts. Levels above 50 (the golden badge)
            are reserved for the owner.
          </span>
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const v = Number(new FormData(e.currentTarget).get("level"));
            if (Number.isInteger(v) && v >= 0 && v <= maxGrant) void badge("level_grant", v);
          }}
        >
          <input
            key={status.data?.levelGrant ?? 0}
            name="level"
            type="number"
            min={0}
            max={maxGrant}
            defaultValue={status.data?.levelGrant ?? 0}
            aria-label="Honorary level (0 removes it)"
            className="w-20 rounded-md border border-input bg-transparent px-2"
          />
          <Button type="submit" variant="outline" disabled={busy || status.isPending}>
            Save
          </Button>
        </form>
      </div>
      <h3>
        <Radio size={16} />
        LIVE hosting
      </h3>
      {status.isPending ? (
        <p className="muted-copy">Loading…</p>
      ) : status.data?.admin ? (
        <p className="muted-copy">Administrator accounts cannot host LIVE rooms.</p>
      ) : (
        <div className="level-event">
          <div>
            <strong>{host ? "Can go LIVE" : "Cannot go LIVE"}</strong>
            <span>
              {host
                ? "This member can open LIVE rooms and PK battles."
                : "Grant hosting so this member can start LIVE rooms."}
            </span>
          </div>
          <Button
            type="button"
            variant={host ? "outline" : "default"}
            disabled={busy}
            onClick={() => toggle(!host)}
          >
            {host ? "Revoke hosting" : "Grant hosting"}
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </div>
  );
}
