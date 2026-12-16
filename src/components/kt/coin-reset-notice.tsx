import { Hourglass } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { COIN_RESET_STARTER, coinResetDay, coinResetDaysLeft } from "@/lib/coin-reset";

/** Wallet card while the free test coins still run: when they end and what everyone keeps. */
export function CoinResetNotice({ now = Date.now() }: { now?: number }) {
  const { t, locale } = useI18n();
  const left = coinResetDaysLeft(now);
  if (left <= 0) return null;
  return (
    <section className="kt-reset-note" role="note">
      <span className="kt-reset-ico" aria-hidden="true">
        <Hourglass size={20} />
      </span>
      <div>
        <strong>
          {t("Test coins end on {date}").replace("{date}", coinResetDay(locale))}
          <em>{t("{n} days left").replace("{n}", String(left))}</em>
        </strong>
        <p>
          {t(
            "On that day every wallet goes back to {n} coins. Coins you bought from a seller stay. Everyone here now gets the Founder badge.",
          ).replace("{n}", COIN_RESET_STARTER.toLocaleString("en"))}
        </p>
      </div>
    </section>
  );
}
