import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { BadgeCheck, Coins, Hourglass, TrendingUp } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { COIN_RESET_AT, COIN_RESET_STARTER, coinResetDay } from "@/lib/coin-reset";

const PAGES = /^\/(home|live|discover)(\/|$)/;
const resetCardKey = (id: string) => `kt-reset-card:${id}`;

export function resetCardSeen(id: string) {
  try {
    return localStorage.getItem(resetCardKey(id)) === "1";
  } catch {
    return true;
  }
}

/**
 * One-time card before the free test coins end (owner's choice, 18 Dec 2026): when, what
 * happens to wallets, the Founder badge and that levels stay. Shown once per account on
 * this device, only on the main pages (never over a LIVE) and never over the welcome steps.
 */
export function CoinResetCard({
  userId,
  pathname,
  now = Date.now,
  delay = 2500,
}: {
  userId: string;
  pathname: string;
  now?: () => number;
  delay?: number;
}) {
  const { t, locale } = useI18n();
  const [show, setShow] = useState(false);
  const eligible = PAGES.test(pathname);
  useEffect(() => {
    if (!eligible || now() >= COIN_RESET_AT || resetCardSeen(userId)) return undefined;
    // Wait for the welcome steps of a new account (kt/welcome-steps.tsx) to finish first.
    const timer = setInterval(() => {
      if (document.querySelector(".kt-welcome")) return;
      clearInterval(timer);
      setShow(true);
    }, delay);
    return () => clearInterval(timer);
  }, [eligible, userId, now, delay]);
  if (!show || !eligible) return null;
  const close = () => {
    try {
      localStorage.setItem(resetCardKey(userId), "1");
    } catch {
      // Private mode: the card simply shows again next time.
    }
    setShow(false);
  };
  return (
    <div className="kt-reset-card" role="dialog" aria-modal="true" aria-labelledby="kt-reset-title">
      <div className="kt-reset-card-box">
        <span className="kt-reset-card-ico" aria-hidden="true">
          <Hourglass size={28} />
        </span>
        <h2 id="kt-reset-title">
          {t("Test coins end on {date}").replace("{date}", coinResetDay(locale))}
        </h2>
        <p className="kt-reset-card-when">{t("At 12 midnight, Erbil time")}</p>
        <ul>
          <li>
            <Coins size={18} />
            <span>
              {t("Every wallet goes back to {n} coins.").replace(
                "{n}",
                COIN_RESET_STARTER.toLocaleString("en"),
              )}
            </span>
          </li>
          <li>
            <BadgeCheck size={18} />
            <span>{t("Everyone here now gets the Founder badge.")}</span>
          </li>
          <li>
            <TrendingUp size={18} />
            <span>{t("Your level stays as it is.")}</span>
          </li>
        </ul>
        <button type="button" className="kt-reset-card-ok" onClick={close}>
          {t("Got it")}
        </button>
        <Link to="/wallet" className="kt-reset-card-link" onClick={close}>
          {t("Open wallet")}
        </Link>
      </div>
    </div>
  );
}
