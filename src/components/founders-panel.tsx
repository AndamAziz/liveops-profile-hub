import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Star } from "lucide-react";
import { adminCommunity } from "@/lib/admin-community.functions";
import type { AdminFounder } from "@/lib/founders";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

/** Admin → Users: who carries the Founder badge. Nobody gets it by themselves. */
export function FoundersPanel() {
  const run = useServerFn(adminCommunity);
  const cache = useQueryClient();
  const list = useQuery({
    queryKey: ["admin-founders"],
    queryFn: async () =>
      ((await run({ data: { op: "founders" } })) as { founders: AdminFounder[] }).founders,
  });
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function set(name: string, on: boolean) {
    setBusy(true);
    setError("");
    try {
      const r = (await run({ data: { op: "founder_set", username: name, on } })) as {
        founders: AdminFounder[];
      };
      cache.setQueryData(["admin-founders"], r.founders);
      void cache.invalidateQueries({ queryKey: ["verified-accounts"] });
      return true;
    } catch (err) {
      setError(
        err instanceof Error && err.message === "User not found"
          ? "No member with that username."
          : "Unable to save. Try again.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!/^@?[A-Za-z0-9_]{3,34}$/.test(username.trim())) {
      setError("Enter a valid username.");
      return;
    }
    if (await set(username.trim(), true)) setUsername("");
  }

  const rows = list.data ?? [];
  return (
    <section className="admin-coin-grant admin-founders">
      <h2>
        <Star size={18} /> Founders ({rows.length})
      </h2>
      <p className="muted-copy">
        The gold “Founder” badge shows on the profile and person card of the people you add here,
        and only them.
      </p>
      <form onSubmit={add} className="admin-coin-grant-form">
        <label>
          <span>Username</span>
          <Input
            dir="ltr"
            placeholder="@username"
            value={username}
            maxLength={35}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
        <Button type="submit" disabled={busy}>
          <Star /> Make founder
        </Button>
      </form>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <ul className="admin-founder-list">
        {rows.map((f) => (
          <li key={f.id}>
            <span dir="ltr">
              {f.name || f.username} (@{f.username})
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void set(f.username, false)}
            >
              Remove
            </Button>
          </li>
        ))}
        {list.data?.length === 0 && <li className="muted-copy">No founders yet.</li>}
      </ul>
    </section>
  );
}
