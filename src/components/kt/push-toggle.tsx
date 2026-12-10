import { useEffect, useState } from "react";
import { BellRing, LoaderCircle, Share, SquarePlus, X } from "lucide-react";
import { Switch } from "../ui/switch";
import { useI18n } from "@/lib/i18n";
import {
  disablePush,
  enablePush,
  pushEnabled,
  pushSupport,
  type PushLang,
  type PushSupport,
} from "@/lib/push";

function usePush() {
  const { locale } = useI18n();
  const [support, setSupport] = useState<PushSupport>("unsupported");
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const s = pushSupport();
    setSupport(s);
    if (s !== "ok") return;
    setBlocked(Notification.permission === "denied");
    void pushEnabled().then(setOn);
  }, []);
  const toggle = async (next: boolean) => {
    setNote("");
    setBusy(true);
    try {
      if (!next) {
        await disablePush();
        setOn(false);
        return;
      }
      const r = await enablePush(locale as PushLang);
      if (r === "on") setOn(true);
      else if (r === "denied") {
        setBlocked(Notification.permission === "denied");
        setNote("Notifications are blocked. Allow them for Kurd Tik in your phone's settings.");
      } else setNote("Notifications are not available yet.");
    } catch (e) {
      setNote(e instanceof Error && e.message ? e.message : "Try again");
    } finally {
      setBusy(false);
    }
  };
  return { support, on, busy, note, blocked, toggle };
}

/** Settings → Notifications: push notifications on this device. */
export function PushToggle() {
  const { t } = useI18n();
  const p = usePush();
  if (p.support === "unsupported" || p.support === "app") return null;
  if (p.support === "ios-install")
    return (
      <div className="kt-push-row">
        <span>
          <strong>
            <BellRing size={16} /> {t("Push notifications")}
          </strong>
          <small>
            {t("On iPhone, add Kurd Tik to your Home Screen first:")} <Share size={13} />{" "}
            {t("Share")} → <SquarePlus size={13} /> {t("Add to Home Screen")}
          </small>
        </span>
      </div>
    );
  return (
    <>
      <div className="kt-push-row">
        <span>
          <strong>
            <BellRing size={16} /> {t("Push notifications")}
          </strong>
          <small>{t("Get LIVE, follower, like and comment notices on this device")}</small>
        </span>
        {p.busy ? (
          <LoaderCircle className="spinner" size={20} />
        ) : (
          <Switch
            checked={p.on}
            disabled={p.blocked && !p.on}
            onCheckedChange={(v) => void p.toggle(v)}
            aria-label={t("Push notifications")}
          />
        )}
      </div>
      {(p.note || (p.blocked && !p.on)) && (
        <p className="kt-muted text-sm">
          {t(
            p.note ||
              "Notifications are blocked. Allow them for Kurd Tik in your phone's settings.",
          )}
        </p>
      )}
    </>
  );
}

const DISMISS = "kt-push-ask";

/** Inbox: one quiet card asking to turn notifications on, until it is answered or closed. */
export function PushAsk() {
  const { t } = useI18n();
  const p = usePush();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    setHidden(Date.now() - Number(localStorage.getItem(DISMISS) || 0) < 7 * 24 * 3600 * 1000);
  }, []);
  if (hidden || p.support !== "ok" || p.on || p.blocked) return null;
  return (
    <div className="kt-push-ask">
      <BellRing size={22} />
      <span>
        <strong>{t("Turn on notifications")}</strong>
        <small>{t("Know when people you follow go LIVE")}</small>
        {p.note && <small>{t(p.note)}</small>}
      </span>
      <button
        type="button"
        className="kt-btn kt-btn-grad kt-btn-sm"
        disabled={p.busy}
        onClick={() => void p.toggle(true)}
      >
        {p.busy ? <LoaderCircle className="spinner" size={15} /> : t("Turn on")}
      </button>
      <button
        type="button"
        className="kt-push-ask-x"
        aria-label={t("Close")}
        onClick={() => {
          localStorage.setItem(DISMISS, String(Date.now()));
          setHidden(true);
        }}
      >
        <X size={16} />
      </button>
    </div>
  );
}
