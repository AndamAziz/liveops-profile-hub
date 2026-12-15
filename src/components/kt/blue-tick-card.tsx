import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Clock, LoaderCircle, Lock, Send } from "lucide-react";
import { community } from "@/lib/community.functions";
import { useI18n } from "@/lib/i18n";
import { VERIFY_LEVEL, coinsFor } from "@/lib/levels";
import { verifyState, verifyStatusSchema } from "@/lib/verify-request";
import { LevelBadge } from "../level-badge";

/**
 * Settings → Blue tick: at level 69 a person can ask for the blue tick, and the owner
 * approves it from Admin → Users. Below 69 it shows how far there is to go.
 */
export function BlueTickCard({ coins }: { coins: number }) {
  const { t, locale } = useI18n();
  const cache = useQueryClient();
  const fmt = (n: number) => n.toLocaleString(locale === "ckb" ? "en" : locale);
  const status = useQuery({
    queryKey: ["verify-status"],
    queryFn: async () =>
      verifyStatusSchema.parse(await community({ data: { op: "verify_status" } })),
    staleTime: 30_000,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const state = verifyState(status.data, VERIFY_LEVEL);
  async function ask() {
    setBusy(true);
    setError("");
    try {
      const next = verifyStatusSchema.parse(await community({ data: { op: "verify_request" } }));
      cache.setQueryData(["verify-status"], next);
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      setError(
        /Try again later/.test(m)
          ? t("You can ask again 24 hours after a declined request.")
          : /Level 69/.test(m)
            ? t("Reach level 69 to ask for the blue tick.")
            : t("Unable to send the request"),
      );
    } finally {
      setBusy(false);
    }
  }
  const need = Math.max(0, coinsFor(VERIFY_LEVEL) - coins);
  return (
    <section className="kt-card kt-bluetick">
      <h2 className="kt-card-title">
        <BadgeCheck size={18} className="kt-bluetick-ico" /> {t("Blue tick")}
      </h2>
      {state === "loading" ? (
        <p className="kt-muted text-sm">
          <LoaderCircle size={14} className="spinner" />
        </p>
      ) : state === "verified" ? (
        <p className="kt-bluetick-state is-done">
          <BadgeCheck size={16} /> {t("Your account has the blue tick.")}
        </p>
      ) : state === "pending" ? (
        <p className="kt-bluetick-state is-wait">
          <Clock size={16} /> {t("Request sent. The Kurd Tik owner will review it.")}
        </p>
      ) : state === "locked" ? (
        <div className="kt-bluetick-lock">
          <p className="kt-muted text-sm">
            <Lock size={14} /> {t("Reach level 69 to ask for the blue tick.")}
          </p>
          <p className="kt-bluetick-need">
            <LevelBadge level={VERIFY_LEVEL} />
            <span dir="ltr">
              {fmt(need)} {t("coins to level")} {VERIFY_LEVEL}
            </span>
          </p>
        </div>
      ) : (
        <>
          <p className="kt-muted text-sm mb-2">
            {state === "rejected"
              ? t("Your last request was declined. You can ask again 24 hours after a declined request.")
              : t("You reached level 69. Ask the Kurd Tik owner for the blue tick.")}
          </p>
          <button
            type="button"
            className="kt-btn kt-btn-grad"
            disabled={busy || state === "rejected"}
            onClick={() => void ask()}
          >
            {busy ? <LoaderCircle size={16} className="spinner" /> : <Send size={16} />}{" "}
            {t("Request the blue tick")}
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </section>
  );
}
