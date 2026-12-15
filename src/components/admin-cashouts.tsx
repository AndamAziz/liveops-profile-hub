import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck, Banknote, Check, Phone, Save, ShieldAlert, X } from "lucide-react";
import { adminCommunity } from "@/lib/admin-community.functions";
import type { AdminCashout, CashoutSettings } from "@/lib/cashout";
import { AdminHeading } from "./admin-list";
import { Button } from "./ui/button";

type Tab = "pending" | "paid" | "rejected" | "all";
type Loaded = { requests: AdminCashout[]; settings: CashoutSettings };
const fmt = (n: number) => n.toLocaleString("en");

/** Admin → Cash out: requests to pay in cash (ID checked the first time), decline, and the rules. */
export function AdminCashouts() {
  const run = useServerFn(adminCommunity);
  const cache = useQueryClient();
  const [tab, setTab] = useState<Tab>("pending");
  const [error, setError] = useState("");
  const key = ["admin-cashouts", tab];
  const list = useQuery({
    queryKey: key,
    queryFn: async () => (await run({ data: { op: "cashouts", status: tab } })) as Loaded,
    refetchInterval: 30_000,
  });
  async function decide(r: AdminCashout, paid: boolean, note: string, idChecked: boolean) {
    setError("");
    try {
      await run({ data: { op: "cashout_decide", id: r.id, paid, note, id_checked: idChecked } });
      await cache.invalidateQueries({ queryKey: ["admin-cashouts"] });
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Unable to save the decision");
    }
  }
  const rows = list.data?.requests ?? [];
  const waiting = rows.filter((r) => r.status === "pending");
  return (
    <main className="workspace operational-workspace admin-cashouts">
      <AdminHeading
        title="Cash out"
        subtitle="Gift coins people asked to turn into money. Pay in cash, then mark it paid."
      />
      <div className="co-tabs" role="tablist">
        {(["pending", "paid", "rejected", "all"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            className={tab === k ? "is-on" : ""}
            onClick={() => setTab(k)}
          >
            {k === "pending"
              ? "Waiting"
              : k === "paid"
                ? "Paid"
                : k === "rejected"
                  ? "Declined"
                  : "All"}
            {k === "pending" && tab === "pending" && waiting.length > 0 && (
              <span className="verify-count">{waiting.length}</span>
            )}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {list.isPending ? (
        <p className="muted-copy">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="muted-copy">No requests here.</p>
      ) : (
        <div className="co-list">
          {rows.map((r) => (
            <CashoutCard key={r.id} r={r} onDecide={decide} />
          ))}
        </div>
      )}
      {list.data && (
        <SettingsForm
          s={list.data.settings}
          onSaved={() => void cache.invalidateQueries({ queryKey: ["admin-cashouts"] })}
        />
      )}
    </main>
  );
}

function CashoutCard({
  r,
  onDecide,
}: {
  r: AdminCashout;
  onDecide: (r: AdminCashout, paid: boolean, note: string, idChecked: boolean) => Promise<void>;
}) {
  const [note, setNote] = useState("");
  const [idChecked, setIdChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const risky = r.senders.filter((s) => s.granted > s.bought && s.granted > 0);
  async function go(paid: boolean) {
    setBusy(true);
    await onDecide(r, paid, note.trim(), idChecked);
    setBusy(false);
  }
  return (
    <article className={`co-card is-${r.status}`}>
      <header>
        <div>
          <strong>
            {r.user.name || r.user.username} <small dir="ltr">@{r.user.username}</small>
          </strong>
          <span>
            {new Date(r.created_at).toLocaleString()} · {r.paid_before} paid before
          </span>
        </div>
        <span className={`co-st is-${r.status}`}>{r.status}</span>
      </header>
      <div className="co-money">
        <span>
          <b>{fmt(r.coins)}</b> coins
        </span>
        <span>
          <b>{fmt(r.iqd)}</b> IQD
        </span>
        <span>
          <b>${r.usd}</b>
        </span>
      </div>
      <dl className="co-facts">
        <div>
          <dt>Name</dt>
          <dd>{r.full_name}</dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd>
            <a href={`tel:${r.phone}`} dir="ltr">
              <Phone size={13} /> {r.phone}
            </a>
          </dd>
        </div>
        {r.city && (
          <div>
            <dt>City</dt>
            <dd>{r.city}</dd>
          </div>
        )}
        <div>
          <dt>ID</dt>
          <dd>
            {r.verified ? (
              <span className="co-ok">
                <BadgeCheck size={14} /> Checked{r.verified_name ? ` · ${r.verified_name}` : ""}
              </span>
            ) : (
              <span className="co-warn">
                <ShieldAlert size={14} /> Not checked yet
              </span>
            )}
          </dd>
        </div>
      </dl>
      {r.senders.length > 0 && (
        <div className="co-senders">
          <span>Top gift senders to them (30 days)</span>
          <ul>
            {r.senders.map((s, i) => (
              <li key={`${s.username}-${i}`} className={risky.includes(s) ? "is-risk" : ""}>
                <b dir="ltr">@{s.username}</b> {fmt(s.coins)} coins · bought {fmt(s.bought)} · given{" "}
                {fmt(s.granted)}
              </li>
            ))}
          </ul>
          {risky.length > 0 && (
            <small className="co-warn">
              Some of these coins came from free or admin coins, not bought ones. Check before
              paying.
            </small>
          )}
        </div>
      )}
      {r.note && <p className="muted-copy">Note: {r.note}</p>}
      {r.status === "pending" && (
        <div className="co-decide">
          {!r.verified && (
            <label className="co-check">
              <input
                type="checkbox"
                checked={idChecked}
                onChange={(e) => setIdChecked(e.target.checked)}
              />
              I saw their ID and the name matches
            </label>
          )}
          <input
            className="co-note"
            placeholder="Note for them (optional)"
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <span className="flex gap-2">
            <Button
              type="button"
              disabled={busy || (!r.verified && !idChecked)}
              onClick={() => void go(true)}
            >
              <Check size={15} /> Paid
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => void go(false)}>
              <X size={15} /> Decline
            </Button>
          </span>
        </div>
      )}
    </article>
  );
}

function SettingsForm({ s, onSaved }: { s: CashoutSettings; onSaved: () => void }) {
  const run = useServerFn(adminCommunity);
  const [v, setV] = useState({
    enabled: s.enabled,
    iqd: String(s.iqd_per_million),
    usd: String(s.usd_per_million),
    min: String(s.min_coins),
    week: String(s.weekly_max_coins),
    hold: String(s.hold_days),
  });
  const [msg, setMsg] = useState("");
  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    try {
      await run({
        data: {
          op: "cashout_settings",
          enabled: v.enabled,
          iqd_per_million: Number(v.iqd),
          usd_per_million: Number(v.usd),
          min_coins: Number(v.min),
          weekly_max_coins: Number(v.week),
          hold_days: Number(v.hold),
        },
      });
      setMsg("Saved");
      onSaved();
    } catch {
      setMsg("Unable to save the settings");
    }
  }
  const field = (k: keyof typeof v, label: string) => (
    <label>
      <span>{label}</span>
      <input
        inputMode="decimal"
        value={String(v[k])}
        onChange={(e) => setV({ ...v, [k]: e.target.value })}
      />
    </label>
  );
  return (
    <form className="activity-sections co-settings" onSubmit={save}>
      <h3>
        <Banknote size={16} /> Cash-out rules
      </h3>
      <label className="co-check">
        <input
          type="checkbox"
          checked={v.enabled}
          onChange={(e) => setV({ ...v, enabled: e.target.checked })}
        />
        Cash out is open
      </label>
      <div className="co-fields">
        {field("iqd", "Dinars per 1,000,000 coins")}
        {field("usd", "Dollars per 1,000,000 coins")}
        {field("min", "Minimum coins")}
        {field("week", "Most coins per week")}
        {field("hold", "Days before gift coins are ready")}
      </div>
      <span className="flex items-center gap-3">
        <Button type="submit">
          <Save size={15} /> Save
        </Button>
        {msg && <span className="muted-copy">{msg}</span>}
      </span>
      <p className="muted-copy">New rules apply to new requests only.</p>
    </form>
  );
}
