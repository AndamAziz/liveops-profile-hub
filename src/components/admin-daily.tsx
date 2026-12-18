import { z } from "zod";
import { useI18n } from "@/lib/i18n";

const count = z.coerce.number();
// Percentages and the typical LIVE length are null when there is nothing to measure yet.
const maybe = z.coerce.number().nullable();
const dayStats = z.object({
  active: count,
  new: count,
  lives: count,
  hosts: count,
  gifts: count,
  coins: count,
  fee: count,
  views: count,
});

/** admin_daily_report (deploy/admin/daily-report.sql): Baghdad days, newest first. */
export const dailySchema = z.object({
  today: dayStats,
  yesterday: dayStats,
  week: z.object({
    active: count,
    new: count,
    lives: count,
    hosts: count,
    no_viewers_pct: maybe,
    median_minutes: maybe,
    gifts: count,
    coins: count,
    fee: count,
    resold: count,
    buyers: count,
    videos: count,
    views: count,
    watch_pct: maybe,
    completed_pct: maybe,
  }),
  month_active: count,
  return: z.object({ joined: count, back: count }),
  push: z.object({ devices: count, people: count }),
  days: z.array(dayStats.extend({ day: z.string() })),
});
export type DailyReport = z.infer<typeof dailySchema>;

const full = (n: number) => n.toLocaleString("en");
/** Millions and more as 11.1M / 2.4B so cards never overflow on a phone; the full number is the title. */
export const short = (n: number) =>
  Math.abs(n) >= 1_000_000
    ? new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n)
    : full(n);
const percent = (n: number | null) => (n === null ? "—" : `${n}%`);

type Card = { label: string; value: string; title?: string; note?: string };

function Cards({ cards }: { cards: Card[] }) {
  const { t } = useI18n();
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6">
      {cards.map((c) => (
        <div key={c.label} data-daily={c.label}>
          <p className="text-xs text-muted-foreground">{t(c.label)}</p>
          <strong className="block text-2xl font-semibold mt-1 tabular-nums" title={c.title}>
            {c.value}
          </strong>
          {c.note && <p className="text-xs text-muted-foreground mt-1">{c.note}</p>}
        </div>
      ))}
    </div>
  );
}

/** The owner's morning numbers: today against yesterday, the last 7 days, and 14 days in a table. */
export function DailyPanel({ daily }: { daily: DailyReport }) {
  const { t } = useI18n();
  const { today: d, yesterday: y, week: w } = daily;
  const yesterday = (n: number) => `${t("Yesterday")}: ${short(n)}`;
  const back = daily.return.joined
    ? Math.round((100 * daily.return.back) / daily.return.joined)
    : null;
  const todayCards: Card[] = (
    [
      ["Active people", d.active, y.active],
      ["New accounts", d.new, y.new],
      ["LIVEs", d.lives, y.lives],
      ["Hosts", d.hosts, y.hosts],
      ["Gifts", d.gifts, y.gifts],
      ["Gift coins", d.coins, y.coins],
      ["App profit", d.fee, y.fee],
      ["Video views", d.views, y.views],
    ] as const
  ).map(([label, now, before]) => ({
    label,
    value: short(now),
    title: full(now),
    note: yesterday(before),
  }));
  const weekCards: Card[] = [
    {
      label: "Active people",
      value: short(w.active),
      note: `${t("New accounts")}: ${short(w.new)}`,
    },
    { label: "Active in 30 days", value: short(daily.month_active) },
    {
      label: "Came back the next day",
      value: percent(back),
      note: `${daily.return.back} / ${daily.return.joined}`,
    },
    {
      label: "LIVEs nobody watched",
      value: percent(w.no_viewers_pct),
      note: `${t("LIVEs")}: ${short(w.lives)} · ${t("Hosts")}: ${short(w.hosts)}`,
    },
    {
      label: "Typical LIVE length",
      value:
        w.median_minutes === null ? "—" : t("{n} min").replace("{n}", String(w.median_minutes)),
    },
    {
      label: "Gift coins",
      value: short(w.coins),
      title: full(w.coins),
      note: `${t("Gifts")}: ${short(w.gifts)}`,
    },
    { label: "App profit", value: short(w.fee), title: full(w.fee) },
    {
      label: "Coins sold by resellers",
      value: short(w.resold),
      title: full(w.resold),
      note: `${t("Buyers")}: ${short(w.buyers)}`,
    },
    {
      label: "Video views",
      value: short(w.views),
      note: `${t("New videos")}: ${short(w.videos)}`,
    },
    { label: "Watched on average", value: percent(w.watch_pct) },
    { label: "Watched to the end", value: percent(w.completed_pct) },
    {
      label: "Notifications on",
      value: short(daily.push.devices),
      note: t("{n} people").replace("{n}", short(daily.push.people)),
    },
  ];
  return (
    <section
      className="kt-daily grid gap-6 border-y border-border py-7"
      aria-label={t("Daily numbers")}
    >
      <div>
        <h2 className="text-lg font-semibold">{t("Daily numbers")}</h2>
        <p className="text-xs text-muted-foreground">{t("Days follow Erbil time.")}</p>
      </div>
      <h3 className="font-semibold -mb-2">{t("Today")}</h3>
      <Cards cards={todayCards} />
      <h3 className="font-semibold -mb-2">{t("Last 7 days")}</h3>
      <Cards cards={weekCards} />
      {daily.days.length > 0 && (
        <div className="data-table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t("Day")}</th>
                <th>{t("Active people")}</th>
                <th>{t("New accounts")}</th>
                <th>{t("LIVEs")}</th>
                <th>{t("Gifts")}</th>
                <th>{t("Gift coins")}</th>
                <th>{t("App profit")}</th>
                <th>{t("Video views")}</th>
              </tr>
            </thead>
            <tbody>
              {daily.days.map((r) => (
                <tr key={r.day}>
                  <td>{r.day}</td>
                  <td className="numeric">{full(r.active)}</td>
                  <td className="numeric">{full(r.new)}</td>
                  <td className="numeric">{full(r.lives)}</td>
                  <td className="numeric">{full(r.gifts)}</td>
                  <td className="numeric">{full(r.coins)}</td>
                  <td className="numeric">{full(r.fee)}</td>
                  <td className="numeric">{full(r.views)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
