import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Store } from "lucide-react";
import { adminCommunity } from "@/lib/admin-community.functions";
import { RESELLER_PLACES, RESELLER_PLACE_NAMES, type ResellerPlace } from "@/lib/reseller";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

type Row = {
  id: string;
  username: string;
  name: string | null;
  active: boolean;
  place: string | null;
  balance: number;
  unlimited: boolean;
  sales: number;
  coins: number;
  today: number;
};

/** Admin: who may sell coins to customers. Fund a reseller with "Add coins" above. */
export function AdminResellers() {
  const run = useServerFn(adminCommunity);
  const cache = useQueryClient();
  const list = useQuery({
    queryKey: ["admin-resellers"],
    queryFn: async () => {
      const r = (await run({ data: { op: "resellers" } })) as { resellers: Row[] };
      return r.resellers;
    },
  });
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function set(name: string, active: boolean) {
    setBusy(true);
    setError("");
    try {
      const r = (await run({ data: { op: "reseller_set", username: name, active } })) as {
        resellers: Row[];
      };
      cache.setQueryData(["admin-resellers"], r.resellers);
      void cache.invalidateQueries({ queryKey: ["reseller-list"] });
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

  async function setPlace(userId: string, place: ResellerPlace | "") {
    setBusy(true);
    setError("");
    try {
      const r = (await run({ data: { op: "reseller_place", userId, place } })) as {
        resellers: Row[];
      };
      cache.setQueryData(["admin-resellers"], r.resellers);
      void cache.invalidateQueries({ queryKey: ["reseller-list"] });
    } catch {
      setError("Unable to save the city. Try again.");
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

  return (
    <section className="admin-coin-grant">
      <h2>
        <Store size={18} /> Coin resellers
      </h2>
      <p className="muted-copy">
        A reseller sends coins from their own balance to customers by username (Wallet → Reseller
        dashboard). Fund them with “Add coins” above; they can never create coins. Choose each
        reseller's city: the Wallet lists resellers by city.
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
          <Store /> Make reseller
        </Button>
      </form>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <div className="data-table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Reseller</th>
              <th>City</th>
              <th>Balance</th>
              <th>Sold today</th>
              <th>Sold in all</th>
              <th>Sales</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(list.data ?? []).map((r) => (
              <tr key={r.id} className={r.active ? "" : "muted-copy"}>
                <td dir="ltr">
                  {r.name || r.username} (@{r.username}){r.active ? "" : " · removed"}
                </td>
                <td>
                  <select
                    className="admin-reseller-place"
                    aria-label={`City of @${r.username}`}
                    value={r.place ?? ""}
                    disabled={busy}
                    onChange={(e) => void setPlace(r.id, e.target.value as ResellerPlace | "")}
                  >
                    <option value="">No city</option>
                    {RESELLER_PLACES.map((p) => (
                      <option key={p} value={p}>
                        {RESELLER_PLACE_NAMES[p]}
                      </option>
                    ))}
                  </select>
                </td>
                <td>{r.unlimited ? "∞" : r.balance.toLocaleString()}</td>
                <td>{r.today.toLocaleString()}</td>
                <td>{r.coins.toLocaleString()}</td>
                <td>{r.sales.toLocaleString()}</td>
                <td>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => void set(r.username, !r.active)}
                  >
                    {r.active ? "Remove" : "Restore"}
                  </Button>
                </td>
              </tr>
            ))}
            {list.data?.length === 0 && (
              <tr>
                <td colSpan={7}>No resellers yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
