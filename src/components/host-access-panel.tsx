import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Radio } from "lucide-react";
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
      return r as { host: boolean; admin: boolean };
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
  return (
    <div className="activity-sections">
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
