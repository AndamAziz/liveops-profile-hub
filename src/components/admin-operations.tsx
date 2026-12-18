import { useState, type FormEvent } from "react";
import { useSuspenseQuery, queryOptions, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Plus, Save, Pencil } from "lucide-react";
import { adminCommunity } from "@/lib/admin-community.functions";
import { useI18n } from "@/lib/i18n";
import { packageSchema, type AdminCommunityRequest } from "@/lib/community-schemas";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Switch } from "./ui/switch";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "./ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { AdminHeading, ListToolbar, Pagination } from "./admin-list";
import { DailyPanel, dailySchema } from "./admin-daily";
import { FirebasePanel } from "./admin-firebase";
import type { ListInput } from "@/lib/phase2-schemas";
export type AdminOperation =
  "reports" | "audit" | "ledger" | "packages" | "analytics" | "integrations" | "deletions";
const labels: Record<AdminOperation, string> = {
  reports: "Reports",
  audit: "Audit log",
  ledger: "Transactions",
  packages: "Coin packages",
  analytics: "Analytics",
  integrations: "Integrations",
  deletions: "Account cleanup",
};
export const adminOperationQuery = (op: AdminOperation, input: ListInput) =>
  queryOptions({
    queryKey: ["admin-operations", op, input],
    queryFn: () => adminCommunity({ data: { op, ...input } }),
  });
function display(v: unknown) {
  return v === null || v === undefined
    ? "—"
    : typeof v === "object"
      ? JSON.stringify(v)
      : String(v);
}
export function AdminOperations({
  op,
  input,
  onSearch,
}: {
  op: AdminOperation;
  input: ListInput;
  onSearch: (v: ListInput) => void;
}) {
  const { data } = useSuspenseQuery(adminOperationQuery(op, input));
  const run = useServerFn(adminCommunity);
  const cache = useQueryClient();
  const { t } = useI18n();
  const [editor, setEditor] = useState<z.infer<typeof packageSchema> | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function mutate(d: AdminCommunityRequest) {
    setBusy(true);
    setError("");
    try {
      await run({ data: d });
      await cache.invalidateQueries({ queryKey: ["admin-operations"] });
      await cache.invalidateQueries({ queryKey: ["admin-users"] });
      setEditor(null);
    } catch {
      setError(t("Try again"));
    } finally {
      setBusy(false);
    }
  }
  const rows = "rows" in data ? z.array(z.record(z.string(), z.unknown())).parse(data.rows) : [];
  const count = "count" in data ? data.count : 0;
  const metrics = "metrics" in data ? z.record(z.string(), z.unknown()).parse(data.metrics) : null;
  const integrations = "integrations" in data ? data.integrations : null;
  const revenue = revenueSchema.safeParse("revenue" in data ? data.revenue : null).data ?? null;
  const daily = dailySchema.safeParse("daily" in data ? data.daily : null).data ?? null;
  const columns =
    op === "reports"
      ? ["reason", "reported_user_id", "status", "created_at"]
      : op === "audit"
        ? ["action", "entity_type", "actor_id", "created_at"]
        : op === "ledger"
          ? ["user_id", "reason", "delta", "balance_after", "created_at"]
          : op === "packages"
            ? ["name", "coins", "price_minor", "currency", "active"]
            : ["user_id", "requested_at", "auth_deleted_at", "storage_deleted_at"];
  return (
    <main className="workspace operational-workspace">
      <AdminHeading
        title={t(labels[op])}
        subtitle="Kurd Tik"
        readOnly={op === "audit" || op === "ledger"}
        action={
          op === "packages" ? (
            <Button
              onClick={() =>
                setEditor({ name: "", coins: 1, price_minor: 1, currency: "USD", active: false })
              }
            >
              <Plus />
              {t("Add package")}
            </Button>
          ) : undefined
        }
      />
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {daily && <DailyPanel daily={daily} />}
      {metrics ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6 border-y border-border py-7">
          {Object.entries(metrics)
            .filter(([, value]) => typeof value === "number")
            .map(([key, value]) => (
              <div key={key}>
                <p className="text-xs text-muted-foreground">{key}</p>
                <strong className="block text-3xl font-semibold mt-2">{display(value)}</strong>
              </div>
            ))}
          {revenue && <RevenuePanel revenue={revenue} />}
        </div>
      ) : integrations ? (
        <>
          <FirebasePanel />
          <div className="divide-y divide-border border-y border-border">
            {Object.entries(integrations).map(([key, value]) => (
              <div key={key} className="flex justify-between py-5">
                <strong>{key}</strong>
                <span className={value ? "text-primary" : "text-muted-foreground"}>
                  {t(value ? "Configured" : "Not configured")}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <ListToolbar input={input} onSearch={onSearch} count={count} label={t(labels[op])} />
          <div className="data-table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c}>{c.replaceAll("_", " ")}</th>
                  ))}
                  <th>{t("Action")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={display(row["id"] ?? row["user_id"] ?? index)}>
                    {columns.map((c) => (
                      <td key={c} className="max-w-48">
                        <span className="block truncate" title={display(row[c])}>
                          {c === "status" ? t(display(row[c])) : display(row[c])}
                        </span>
                      </td>
                    ))}
                    <td>
                      {op === "reports" ? (
                        <Select
                          value={display(row["status"])}
                          onValueChange={(status) => {
                            const id = row["id"];
                            if (
                              typeof id === "string" &&
                              (status === "open" ||
                                status === "reviewed" ||
                                status === "resolved" ||
                                status === "dismissed")
                            )
                              void mutate({ op: "report_status", id, status });
                          }}
                          disabled={busy}
                        >
                          <SelectTrigger className="w-36" aria-label={t("Status")}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {["open", "reviewed", "resolved", "dismissed"].map((s) => (
                              <SelectItem value={s} key={s}>
                                {t(s)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : op === "packages" ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          title={t("Edit profile")}
                          aria-label={t("Edit profile")}
                          onClick={() =>
                            setEditor(
                              packageSchema.parse({
                                id: row["id"],
                                name: row["name"],
                                coins: row["coins"],
                                price_minor: row["price_minor"],
                                currency: row["currency"],
                                active: row["active"],
                              }),
                            )
                          }
                        >
                          <Pencil />
                        </Button>
                      ) : op === "deletions" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => {
                            const id = row["user_id"];
                            if (typeof id === "string") void mutate({ op: "retry_deletion", id });
                          }}
                        >
                          {t("Try again")}
                        </Button>
                      ) : (
                        <details>
                          <summary className="cursor-pointer">{t("Details")}</summary>
                          <pre className="max-w-xs whitespace-pre-wrap break-all text-xs mt-3">
                            {JSON.stringify(row, null, 2)}
                          </pre>
                        </details>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length === 0 && <p className="no-results">{t("No records")}</p>}
          <Pagination input={input} count={count} onChange={onSearch} />
        </>
      )}
      <Dialog
        open={Boolean(editor)}
        onOpenChange={(open) => {
          if (!open) setEditor(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Coin packages")}</DialogTitle>
            <DialogDescription>Kurd Tik</DialogDescription>
          </DialogHeader>
          {editor && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = packageSchema.safeParse(editor);
                if (parsed.success) void mutate({ op: "package_save", values: parsed.data });
                else setError(t("Try again"));
              }}
            >
              <label className="block text-sm">
                {t("Name")}
                <Input
                  required
                  value={editor.name}
                  maxLength={80}
                  onChange={(e) => setEditor({ ...editor, name: e.target.value })}
                />
              </label>
              <label className="block text-sm">
                {t("Coins")}
                <Input
                  type="number"
                  min={1}
                  max={1000000000}
                  value={editor.coins}
                  onChange={(e) => setEditor({ ...editor, coins: Number(e.target.value) })}
                />
              </label>
              <label className="block text-sm">
                {t("Price (minor units)")}
                <Input
                  type="number"
                  min={1}
                  max={1000000000}
                  value={editor.price_minor}
                  onChange={(e) => setEditor({ ...editor, price_minor: Number(e.target.value) })}
                />
              </label>
              <label className="block text-sm">
                {t("Currency")}
                <Input
                  dir="ltr"
                  required
                  maxLength={3}
                  value={editor.currency}
                  onChange={(e) => setEditor({ ...editor, currency: e.target.value.toUpperCase() })}
                />
              </label>
              <div className="flex justify-between">
                <label htmlFor="package-active">{t("Active")}</label>
                <Switch
                  id="package-active"
                  checked={editor.active}
                  onCheckedChange={(v) => setEditor({ ...editor, active: v })}
                />
              </div>
              {error && <p className="form-error">{error}</p>}
              <Button disabled={busy} type="submit">
                <Save />
                {t("Save")}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}

const coinCount = z.coerce.number();
const revenueSchema = z.object({
  rate: coinCount,
  total: coinCount,
  today: coinCount,
  period: coinCount,
  gift_coins: coinCount,
  days: z.array(z.object({ day: z.string(), fee: coinCount, coins: coinCount, gifts: coinCount })),
  top_receivers: z.array(
    z.object({
      id: z.string(),
      name: z.string().nullable(),
      username: z.string().nullable(),
      fee: coinCount,
      coins: coinCount,
    }),
  ),
});

/** The app's share of new gifts (gift_fee_rates); a change never touches gifts already sent. */
function GiftFeeForm({ rate }: { rate: number }) {
  const { t } = useI18n();
  const run = useServerFn(adminCommunity);
  const cache = useQueryClient();
  const [value, setValue] = useState(String(rate));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const next = Number(value);
  const valid = Number.isInteger(next) && next >= 0 && next <= 50;
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!valid || next === rate) return;
    setBusy(true);
    setNote("");
    try {
      await run({ data: { op: "gift_fee", rate: next } });
      await cache.invalidateQueries({ queryKey: ["admin-operations"] });
      setNote(t("Saved"));
    } catch {
      setNote(t("Try again"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save} className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm">
        {t("App share for new gifts (%)")}
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          max={50}
          step={1}
          className="w-28"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      <Button type="submit" disabled={busy || !valid || next === rate}>
        <Save />
        {t("Save")}
      </Button>
      <p className="text-xs text-muted-foreground basis-full">
        {t("Older gifts keep the rate they were sent with.")} {note}
      </p>
    </form>
  );
}

/** App profit: the app's share of every gift sent in a LIVE. */
function RevenuePanel({ revenue }: { revenue: z.infer<typeof revenueSchema> }) {
  const { t } = useI18n();
  const f = (n: number) => n.toLocaleString("en");
  return (
    <section className="col-span-full grid gap-5 border-t border-border pt-6">
      <h2 className="text-lg font-semibold">
        {t("App profit")} ({revenue.rate}%)
      </h2>
      <GiftFeeForm rate={revenue.rate} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {(
          [
            ["Today", revenue.today],
            ["Last 30 days", revenue.period],
            ["All time", revenue.total],
            ["Gift coins (30 days)", revenue.gift_coins],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <p className="text-xs text-muted-foreground">{t(label)}</p>
            <strong className="block text-3xl font-semibold mt-2">{f(value)}</strong>
          </div>
        ))}
      </div>
      {revenue.days.length > 0 && (
        <table className="w-full text-sm">
          <thead className="text-muted-foreground text-left">
            <tr>
              <th className="py-2">{t("Day")}</th>
              <th>{t("Gifts")}</th>
              <th>{t("Gift coins")}</th>
              <th>{t("App profit")}</th>
            </tr>
          </thead>
          <tbody>
            {revenue.days.map((d) => (
              <tr key={d.day} className="border-t border-border">
                <td className="py-2">{d.day}</td>
                <td>{f(d.gifts)}</td>
                <td>{f(d.coins)}</td>
                <td className="font-semibold">{f(d.fee)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {revenue.top_receivers.length > 0 && (
        <div className="grid gap-2">
          <h3 className="font-semibold">{t("Top receivers (30 days)")}</h3>
          {revenue.top_receivers.map((r) => (
            <div
              key={r.id}
              className="flex justify-between gap-4 border-t border-border py-2 text-sm"
            >
              <span>
                {r.name ?? r.username ?? r.id}
                {r.username && <span className="text-muted-foreground"> @{r.username}</span>}
              </span>
              <span>
                {f(r.coins)} → <strong>{f(r.fee)}</strong>
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
