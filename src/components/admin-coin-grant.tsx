import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Coins } from "lucide-react";
import { adminCommunity } from "@/lib/admin-community.functions";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

type Granted = { username: string; name: string; amount: number; balance: number };

/** Admin: add coins to any member's balance by username. Every grant is ledgered and audited. */
export function AdminCoinGrant() {
  const run = useServerFn(adminCommunity);
  const cache = useQueryClient();
  const [username, setUsername] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Granted | null>(null);
  // One key per intended grant, so a double tap or a retry never credits twice.
  const [key, setKey] = useState(() => crypto.randomUUID());

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!/^@?[A-Za-z0-9_]{3,34}$/.test(username.trim())) {
      setError("Enter a valid username.");
      return;
    }
    if (!Number.isInteger(value) || value < 1 || value > 1_000_000_000) {
      setError("Enter a whole number of coins (1 – 1,000,000,000).");
      return;
    }
    setBusy(true);
    setError("");
    setDone(null);
    try {
      const r = (await run({
        data: { op: "coin_grant", username: username.trim(), amount: value, key, note },
      })) as Granted;
      setDone(r);
      setKey(crypto.randomUUID());
      setAmount("");
      setNote("");
      void cache.invalidateQueries();
    } catch (err) {
      setError(
        err instanceof Error && err.message === "User not found"
          ? "No member with that username."
          : "Unable to add coins. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-coin-grant">
      <h2>
        <Coins size={18} /> Add coins to a member
      </h2>
      <p className="muted-copy">
        The coins go straight to the member's balance and appear in their wallet history.
      </p>
      <form onSubmit={submit} className="admin-coin-grant-form">
        <label>
          <span>Username</span>
          <Input
            dir="ltr"
            placeholder="@username"
            value={username}
            maxLength={35}
            onChange={(e) => {
              setUsername(e.target.value);
              setKey(crypto.randomUUID());
            }}
            required
          />
        </label>
        <label>
          <span>Coins</span>
          <Input
            dir="ltr"
            type="number"
            inputMode="numeric"
            min={1}
            max={1000000000}
            placeholder="1000"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setKey(crypto.randomUUID());
            }}
            required
          />
        </label>
        <label className="admin-coin-grant-note">
          <span>Note (optional)</span>
          <Input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        </label>
        <Button type="submit" disabled={busy}>
          <Coins /> {busy ? "Adding…" : "Add coins"}
        </Button>
      </form>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {done && (
        <p role="status" className="admin-coin-grant-ok">
          Added {done.amount.toLocaleString()} coins to {done.name || done.username} (@
          {done.username}). New balance: {done.balance.toLocaleString()}.
        </p>
      )}
    </section>
  );
}
