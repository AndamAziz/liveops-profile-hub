import { useEffect, useState } from "react";
import { Share, SquarePlus, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const KEY = "kt-ios-install-hint";
const QUIET_MS = 14 * 24 * 3600 * 1000;
const PAGES = /^\/(home|live|discover)(\/|$)/;

/**
 * iPhone has no install prompt: Safari only adds a web app through Share → Add to Home Screen.
 * This card shows those two steps once in a while on the main pages, only on an iPhone/iPad
 * browser that is not already the home-screen app.
 */
export function IosInstallHint({ pathname }: { pathname: string }) {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  const eligible = PAGES.test(pathname);
  useEffect(() => {
    if (!eligible) {
      setShow(false);
      return undefined;
    }
    const cls = document.documentElement.classList;
    if (!cls.contains("kt-ios") || cls.contains("kt-standalone") || cls.contains("kt-native"))
      return undefined;
    const last = Number(localStorage.getItem(KEY) || 0);
    if (Date.now() - last < QUIET_MS) return undefined;
    // Never over the one-time welcome steps of a new account (kt/welcome-steps.tsx).
    const timer = setTimeout(() => {
      if (!document.querySelector(".kt-welcome")) setShow(true);
    }, 6000);
    return () => clearTimeout(timer);
  }, [eligible]);
  if (!show) return null;
  const close = () => {
    localStorage.setItem(KEY, String(Date.now()));
    setShow(false);
  };
  return (
    <div className="kt-ios-hint" role="dialog" aria-label={t("Install Kurd Tik")}>
      <img src="/apple-touch-icon.png?v=2" alt="" width={44} height={44} />
      <div className="kt-ios-hint-text">
        <strong>{t("Install Kurd Tik")}</strong>
        <span>
          {t("Tap")} <Share size={15} aria-label={t("Share")} /> {t("then")}{" "}
          <b>
            <SquarePlus size={15} /> {t("Add to Home Screen")}
          </b>
        </span>
      </div>
      <button type="button" onClick={close} aria-label={t("Close")}>
        <X size={18} />
      </button>
    </div>
  );
}
