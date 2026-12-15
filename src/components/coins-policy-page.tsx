import { Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Coins } from "lucide-react";
import { LanguagePicker } from "./language-picker";
import { useI18n } from "@/lib/i18n";
import { coinsPolicy } from "@/lib/coins-policy";

/** Kurd Tik's Coins & Gifts Policy, readable without signing in, in the app's language. */
export function CoinsPolicyPage() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const doc = coinsPolicy(locale);
  return (
    <main className="kt-policy">
      <header className="kt-policy-top">
        <button
          type="button"
          className="kt-policy-back"
          aria-label={t("Back")}
          onClick={() =>
            window.history.length > 1 ? router.history.back() : router.navigate({ to: "/" })
          }
        >
          <ArrowLeft size={20} className="rtl:rotate-180" />
        </button>
        <LanguagePicker />
      </header>
      <article className="kt-policy-doc">
        <div className="kt-policy-mark" aria-hidden="true">
          <Coins size={26} />
        </div>
        <h1>{doc.title}</h1>
        <p className="kt-policy-date">{doc.updated}</p>
        <p className="kt-policy-intro">{doc.intro}</p>
        <section className="kt-policy-short">
          <h2>{doc.shortTitle}</h2>
          <ul>
            {doc.short.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>
        {doc.sections.map((s) => (
          <section key={s.title} className="kt-policy-sec">
            <h2>{s.title}</h2>
            {s.list && (
              <ul>
                {s.list.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            )}
            {s.text?.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </section>
        ))}
        <p className="kt-policy-foot">
          <Link to="/">Kurd Tik</Link>
        </p>
      </article>
    </main>
  );
}

/** A quiet link to the policy, for the wallet, settings, sign-in page and gift rules. */
export function CoinsPolicyLink({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  return (
    <Link to="/coins-policy" className={`kt-policy-link ${className}`}>
      {t("Coins & Gifts Policy")}
    </Link>
  );
}
