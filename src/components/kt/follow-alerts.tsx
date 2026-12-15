import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";
import { Sheet } from "./sheet";
import { community } from "@/lib/community.functions";
import { useI18n } from "@/lib/i18n";
import type { AlertLevel, FollowAlerts } from "@/lib/community-schemas";

export const followAlertsQuery = (target: string) =>
  queryOptions({
    queryKey: ["follow-alerts", target],
    queryFn: async () => {
      const r = await community({ data: { op: "follow_alerts", target } });
      return ("alerts" in r ? r.alerts : null) as FollowAlerts | null;
    },
    staleTime: 60_000,
  });

const LEVELS: [AlertLevel, string][] = [
  ["all", "All"],
  ["personalised", "Personalised"],
  ["none", "None"],
];

/** The bell beside Share on someone's profile you follow: which of their posts and LIVEs notify you. */
export function FollowAlertsButton({ userId, name }: { userId: string; name: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const q = useQuery(followAlertsQuery(userId));
  const a = q.data;
  const off = a && a.posts === "none" && a.lives === "none";
  const all = a && a.posts === "all" && a.lives === "all";
  return (
    <>
      <button
        type="button"
        className={`kt-btn kt-btn-ghost kt-btn-icon kt-alert-btn ${off ? "is-off" : ""}`}
        aria-label={t("Notification settings")}
        onClick={() => setOpen(true)}
      >
        {off ? <BellOff size={17} /> : all ? <BellRing size={17} /> : <Bell size={17} />}
      </button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={t("Notification settings")}
        className="kt-alerts-sheet"
      >
        <FollowAlertsBody userId={userId} name={name} alerts={a ?? null} />
      </Sheet>
    </>
  );
}

export function FollowAlertsBody({
  userId,
  name,
  alerts,
}: {
  userId: string;
  name: string;
  alerts: FollowAlerts | null;
}) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const [error, setError] = useState("");
  const value = alerts ?? { following: true, posts: "personalised", lives: "personalised" };
  async function choose(kind: "posts" | "lives", level: AlertLevel) {
    if (value[kind] === level) return;
    const prev = alerts;
    setError("");
    // The choice shows at once; the server's answer replaces it (or the old one comes back).
    cache.setQueryData(followAlertsQuery(userId).queryKey, { ...value, [kind]: level });
    try {
      const r = await community({
        data: { op: "set_follow_alerts", target: userId, [kind]: level },
      });
      if ("alerts" in r) cache.setQueryData(followAlertsQuery(userId).queryKey, r.alerts);
    } catch {
      cache.setQueryData(followAlertsQuery(userId).queryKey, prev);
      setError(t("Unable to save notification settings"));
    }
  }
  const groups: ["posts" | "lives", string][] = [
    ["posts", t("{name}'s posts").replace("{name}", name)],
    ["lives", t("{name}'s LIVE streams").replace("{name}", name)],
  ];
  return (
    <div className="kt-alerts">
      <p className="kt-alerts-note">
        {t(
          "Personalised sends fewer alerts: at most one LIVE alert every 30 minutes and one post alert every 6 hours from this account.",
        )}
      </p>
      {groups.map(([kind, title]) => (
        <section key={kind} className="kt-alerts-group" role="radiogroup" aria-label={title}>
          <h3 dir="auto">{title}</h3>
          {LEVELS.map(([level, label]) => (
            <button
              key={level}
              type="button"
              role="radio"
              aria-checked={value[kind] === level}
              className={`kt-alerts-row ${value[kind] === level ? "is-on" : ""}`}
              onClick={() => void choose(kind, level)}
            >
              <span>{t(label)}</span>
              <i aria-hidden="true" />
            </button>
          ))}
        </section>
      ))}
      {error && <p className="kt-alerts-error">{error}</p>}
    </div>
  );
}
