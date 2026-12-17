import { Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Coins, FileText, ShieldCheck, Trash2, UserLock } from "lucide-react";
import type { ReactNode } from "react";
import { LanguagePicker } from "./language-picker";
import { useI18n } from "@/lib/i18n";
import { coinsPolicy, type PolicyDoc } from "@/lib/coins-policy";
import { LEGAL_CONTACT, LEGAL_PATHS, legalDoc, type LegalKind } from "@/lib/legal-docs";

/** Kurd Tik's Coins & Gifts Policy, readable without signing in, in the app's language. */
export function CoinsPolicyPage() {
  const { locale } = useI18n();
  return <PolicyView doc={coinsPolicy(locale)} icon={<Coins size={26} />} />;
}

const LEGAL_ICONS: Record<LegalKind, ReactNode> = {
  privacy: <UserLock size={26} />,
  terms: <FileText size={26} />,
  delete: <Trash2 size={26} />,
  safety: <ShieldCheck size={26} />,
};

/** Privacy Policy, Terms of Use, Delete your account, Child Safety Standards (public pages). */
export function LegalPage({ kind }: { kind: LegalKind }) {
  const { locale } = useI18n();
  return <PolicyView doc={legalDoc(kind, locale)} icon={LEGAL_ICONS[kind]} links />;
}

function PolicyView({ doc, icon, links }: { doc: PolicyDoc; icon: ReactNode; links?: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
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
          {icon}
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
        {links && (
          <p className="kt-policy-contact" dir="ltr">
            <a href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>
          </p>
        )}
        <LegalLinks className="is-foot" />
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

/** Quiet links to the legal pages (sign-in page, Settings, policy pages). */
export function LegalLinks({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  return (
    <nav className={`kt-legal-links ${className}`} aria-label={t("Legal")}>
      <Link to={LEGAL_PATHS.terms}>{t("Terms of Use")}</Link>
      <Link to={LEGAL_PATHS.privacy}>{t("Privacy Policy")}</Link>
      <Link to="/coins-policy">{t("Coins & Gifts Policy")}</Link>
      <Link to={LEGAL_PATHS.safety}>{t("Child Safety")}</Link>
      <Link to={LEGAL_PATHS.delete}>{t("Delete account")}</Link>
    </nav>
  );
}
