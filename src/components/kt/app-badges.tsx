import { useState } from "react";
import { Share, SquarePlus, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/** The newest Android app version (raise with every APK release, like versionName). */
export const APP_VERSION = "1.0.13";
/**
 * The signed Android app, always the newest build (deploy replaces this file). The version in
 * the link keeps a phone's browser from handing out an older copy it kept (the file is served
 * without cache headers, so browsers may reuse a download for hours).
 */
export const APK_URL = `/app/kurdtik.apk?v=${APP_VERSION}`;

/** Our own Android mark (a phone with a download arrow): no store or trademark logos. */
function AndroidMark() {
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
      <defs>
        <linearGradient id="kt-badge-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3ddc84" />
          <stop offset="1" stopColor="#1fa463" />
        </linearGradient>
      </defs>
      <rect x="7" y="2.5" width="18" height="27" rx="4" fill="url(#kt-badge-a)" />
      <rect x="9.5" y="6" width="13" height="18" rx="1.6" fill="#0b0b10" opacity=".9" />
      <path
        d="M16 9.5v8.2m0 0-3.4-3.3m3.4 3.3 3.4-3.3"
        stroke="#3ddc84"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path d="M12 21h8" stroke="#3ddc84" strokeWidth="2" strokeLinecap="round" />
      <circle cx="16" cy="26.6" r="1.2" fill="#0b0b10" opacity=".55" />
    </svg>
  );
}

/** Our own iPhone mark (a phone with the app's sun): no Apple logo. */
function IphoneMark() {
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
      <rect
        x="7.5"
        y="2"
        width="17"
        height="28"
        rx="4.5"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
      />
      <rect x="13" y="4.6" width="6" height="1.7" rx=".85" fill="#fff" />
      <circle cx="16" cy="16" r="4.2" fill="#f5c542" />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        return (
          <line
            key={i}
            x1={16 + Math.cos(a) * 5.6}
            y1={16 + Math.sin(a) * 5.6}
            x2={16 + Math.cos(a) * 7.4}
            y2={16 + Math.sin(a) * 7.4}
            stroke="#f5c542"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        );
      })}
    </svg>
  );
}

/**
 * "Get the app" badges in the familiar store-badge look (black pill, mark, two lines of text),
 * but our own marks and words: Kurd Tik is not in Google Play or the App Store, so it never
 * shows their logos or names. Android downloads the signed APK; iPhone shows the two steps to
 * add the web app to the Home Screen. Hidden inside the Android app, and the iPhone badge is
 * hidden in the home-screen app (CSS on html.kt-native / html.kt-standalone).
 */
export function AppBadges({
  compact = false,
  title = true,
}: {
  compact?: boolean;
  title?: boolean;
}) {
  const { t } = useI18n();
  const [steps, setSteps] = useState(false);
  return (
    <div className={`kt-appbadges${compact ? " is-compact" : ""}`}>
      {title && <p className="kt-appbadges-title">{t("Get the Kurd Tik app")}</p>}
      <div className="kt-appbadges-row">
        <a className="kt-appbadge is-android" href={APK_URL} download="KurdTik.apk">
          <AndroidMark />
          <span>
            <small>{t("Download for")}</small>
            <strong>Android</strong>
          </span>
        </a>
        <button
          type="button"
          className="kt-appbadge is-iphone"
          aria-expanded={steps}
          onClick={() => setSteps((s) => !s)}
        >
          <IphoneMark />
          <span>
            <small>{t("Add to")}</small>
            <strong>iPhone</strong>
          </span>
        </button>
      </div>
      {steps && (
        <div className="kt-appbadges-steps" role="note">
          <button
            type="button"
            className="kt-appbadges-close"
            aria-label={t("Close")}
            onClick={() => setSteps(false)}
          >
            <X size={14} />
          </button>
          <ol>
            <li>{t("Open tik.andam.uk in Safari")}</li>
            <li>
              {t("Tap")} <Share size={15} aria-label={t("Share")} />
            </li>
            <li>
              <SquarePlus size={15} /> {t("Add to Home Screen")}
            </li>
          </ol>
        </div>
      )}
    </div>
  );
}
