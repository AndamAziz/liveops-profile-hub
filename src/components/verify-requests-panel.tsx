import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck, Check, X } from "lucide-react";
import { adminCommunity } from "@/lib/admin-community.functions";
import type { AdminVerifyRow } from "@/lib/verify-request";
import { LevelBadge } from "./level-badge";
import { Button } from "./ui/button";

/** Admin → Users: blue tick requests from level 69 members; approve gives the tick (audited). */
export function VerifyRequestsPanel() {
  const run = useServerFn(adminCommunity);
  const cache = useQueryClient();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const list = useQuery({
    queryKey: ["admin-verify-requests"],
    queryFn: async () =>
      ((await run({ data: { op: "verify_requests" } })) as { requests: AdminVerifyRow[] }).requests,
    refetchInterval: 30_000,
  });
  async function decide(id: string, approve: boolean) {
    setBusy(id);
    setError("");
    try {
      const r = (await run({ data: { op: "verify_decide", id, approve } })) as {
        requests: AdminVerifyRow[];
      };
      cache.setQueryData(["admin-verify-requests"], r.requests);
      void cache.invalidateQueries({ queryKey: ["verified-accounts"] });
    } catch {
      setError("Unable to save the decision.");
    } finally {
      setBusy("");
    }
  }
  const rows = list.data ?? [];
  const open = rows.filter((r) => r.status === "pending");
  return (
    <section className="activity-sections verify-requests">
      <h3>
        <BadgeCheck size={16} />
        Blue tick requests {open.length > 0 && <span className="verify-count">{open.length}</span>}
      </h3>
      {list.isPending ? (
        <p className="muted-copy">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="muted-copy">No requests yet. Members can ask once they reach level 69.</p>
      ) : (
        rows.map((r) => (
          <div className="level-event" key={r.id}>
            <LevelBadge level={r.level} />
            <div>
              <strong>
                {r.name || r.username} <small dir="ltr">@{r.username}</small>
              </strong>
              <span>
                {r.total_coins_sent.toLocaleString("en")} coins sent ·{" "}
                {new Date(r.created_at).toLocaleString()}
                {r.status !== "pending" && ` · ${r.status === "approved" ? "Approved" : "Declined"}`}
              </span>
            </div>
            {r.status === "pending" && (
              <span className="flex gap-2">
                <Button
                  type="button"
                  disabled={busy === r.id}
                  onClick={() => void decide(r.id, true)}
                >
                  <Check size={15} /> Approve
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy === r.id}
                  onClick={() => void decide(r.id, false)}
                >
                  <X size={15} /> Decline
                </Button>
              </span>
            )}
          </div>
        ))
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </section>
  );
}
