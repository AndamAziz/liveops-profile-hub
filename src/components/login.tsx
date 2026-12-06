import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ShieldCheck,
  LockKeyhole,
  Eye,
  EyeOff,
  LoaderCircle,
  Mail,
  Radio,
  Swords,
  Clapperboard,
} from "lucide-react";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { verifyAdmin } from "@/lib/admin.functions";
import { loginSchema } from "@/lib/validation";
import { Brand, BrandMark } from "./brand";
import { useI18n } from "@/lib/i18n";
import { LanguagePicker } from "./language-picker";
export function Login({
  denied = false,
  adminOnly = false,
}: {
  denied?: boolean;
  adminOnly?: boolean;
}) {
  const navigate = useNavigate();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const checkAdmin = useServerFn(verifyAdmin);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    denied ? "This account does not have administrator access." : "",
  );
  const [account, setAccount] = useState<string | null>(null);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) setAccount(data.user?.email ?? null);
    });
    return () => {
      active = false;
    };
  }, []);
  async function enter() {
    if (!adminOnly) {
      await navigate({ to: "/home" });
      return;
    }
    try {
      await checkAdmin();
      await navigate({ to: "/admin/users", search: { page: 0, q: "" } });
    } catch {
      setError("This account does not have administrator access.");
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError("Enter a valid email address and password.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      if (mode === "signup") {
        if (password.length < 8) {
          setError("Use a password with at least 8 characters.");
          return;
        }
        const { error: signUpError } = await supabase.auth.signUp({
          ...parsed.data,
          options: {
            emailRedirectTo: `${window.location.origin}${adminOnly ? "/admin-login" : "/auth"}`,
          },
        });
        if (signUpError) {
          setError("Unable to create the account. Please try again.");
          return;
        }
        setPassword("");
        setMode("signin");
        setNotice("Check your email to confirm your account, then sign in.");
        return;
      }
      const { data, error: signInError } = await supabase.auth.signInWithPassword(parsed.data);
      if (signInError || !data.user) {
        setError("Unable to sign in. Check your email and password.");
        return;
      }
      setAccount(data.user.email ?? null);
      await enter();
    } catch {
      setError("Sign-in is unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function social(provider: "google") {
    setBusy(true);
    setError("");
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: `${window.location.origin}${adminOnly ? "/admin-login" : "/auth"}`,
      });
      if (result.error) {
        setError("Unable to sign in. Please try again.");
        return;
      }
      if (result.redirected) return;
      const { data } = await supabase.auth.getUser();
      setAccount(data.user?.email ?? null);
      await enter();
    } catch {
      setError("Unable to sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    setBusy(true);
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    setAccount(null);
    setError("");
    setBusy(false);
  }
  return (
    <div className="kt-auth">
      <section className="kt-auth-hero" aria-hidden={false}>
        <div className="kt-auth-hero-top">
          <Brand admin={adminOnly} />
          <LanguagePicker />
        </div>
        <div className="kt-auth-hero-body">
          <h1>
            {adminOnly ? (
              "Admin console"
            ) : (
              <>
                {t("Your stage.")} <span>{t("Your voice.")}</span>
              </>
            )}
          </h1>
          <p>
            {adminOnly
              ? "Role-verified operations workspace."
              : t(
                  "Short videos, LIVE and PK battles from Kurdish creators — in Kurdish, Arabic and English.",
                )}
          </p>
          {!adminOnly && (
            <ul className="kt-auth-points">
              <li>
                <Clapperboard size={18} /> {t("Post short videos")}
              </li>
              <li>
                <Radio size={18} /> {t("Go LIVE and receive gifts")}
              </li>
              <li>
                <Swords size={18} /> {t("PK battles with real-time scores")}
              </li>
            </ul>
          )}
        </div>
        <div className="kt-auth-phones" aria-hidden="true">
          <span className="kt-auth-phone p1">
            <i />
          </span>
          <span className="kt-auth-phone p2">
            <i />
          </span>
          <span className="kt-auth-phone p3">
            <i />
          </span>
        </div>
      </section>
      <main className="kt-auth-main">
        <section
          className="kt-auth-card"
          aria-label={adminOnly ? "Administrator sign in" : "User sign in"}
        >
          <div className="kt-auth-card-head">
            <BrandMark size={52} />
            <h2>{t(mode === "signup" ? "Create account" : "Sign in to Kurd Tik")}</h2>
            <p>
              {adminOnly
                ? "Administrator access only"
                : t(mode === "signup" ? "Join the Kurdish creator community" : "Welcome back")}
            </p>
          </div>
          {account ? (
            <div className="kt-auth-signed">
              <span className="kt-muted">{t("Signed in as")}</span>
              <p dir="ltr">{account}</p>
              {error && (
                <div className="kt-error" role="alert">
                  {error}
                </div>
              )}
              <button
                type="button"
                className="kt-btn kt-btn-grad kt-btn-lg kt-auth-submit"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await enter();
                  setBusy(false);
                }}
              >
                {adminOnly ? "Open admin console" : t("Continue")}
                <ArrowRight size={18} className="rtl:rotate-180" />
              </button>
              <button type="button" className="kt-auth-switch" disabled={busy} onClick={signOut}>
                {t("Sign out and use another account")}
              </button>
            </div>
          ) : (
            <>
              {!adminOnly && (
                <div className="kt-segment kt-auth-mode">
                  <button
                    type="button"
                    className={mode === "signin" ? "is-active" : ""}
                    onClick={() => {
                      setMode("signin");
                      setError("");
                      setNotice("");
                    }}
                  >
                    {t("Sign in")}
                  </button>
                  <button
                    type="button"
                    className={mode === "signup" ? "is-active" : ""}
                    onClick={() => {
                      setMode("signup");
                      setError("");
                      setNotice("");
                    }}
                  >
                    {t("Create account")}
                  </button>
                </div>
              )}
              <button
                type="button"
                className="kt-btn kt-btn-light kt-btn-lg kt-auth-google"
                disabled={busy}
                onClick={() => social("google")}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                {t("Continue with Google")}
              </button>
              <div className="kt-auth-divider">
                <span>{t("or")}</span>
              </div>
              <form onSubmit={submit} noValidate>
                <label className="kt-field">
                  <span>{t("Email address")}</span>
                  <span className="kt-input-icon">
                    <Mail size={18} />
                    <input
                      id="email"
                      name="email"
                      type="email"
                      dir="ltr"
                      autoComplete="username"
                      maxLength={254}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                    />
                  </span>
                </label>
                <label className="kt-field">
                  <span>{t("Password")}</span>
                  <span className="kt-input-icon">
                    <LockKeyhole size={18} />
                    <input
                      id="password"
                      name="password"
                      type={visible ? "text" : "password"}
                      dir="ltr"
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === "signup" ? t("At least 8 characters") : "••••••••"}
                      required
                    />
                    <button
                      type="button"
                      className="kt-input-eye"
                      aria-label={visible ? "Hide password" : "Show password"}
                      title={visible ? "Hide password" : "Show password"}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </span>
                </label>
                {mode === "signin" && (
                  <Link to="/forgot-password" className="kt-auth-forgot">
                    {t("Forgot password?")}
                  </Link>
                )}
                {error && (
                  <div className="kt-error" role="alert">
                    {t(error)}
                  </div>
                )}
                {notice && (
                  <div className="kt-ok" role="status">
                    {t(notice)}
                  </div>
                )}
                <button
                  type="submit"
                  className="kt-btn kt-btn-grad kt-btn-lg kt-auth-submit"
                  disabled={busy}
                >
                  {busy ? (
                    <LoaderCircle className="spinner" size={20} />
                  ) : (
                    <>
                      {t(mode === "signup" ? "Create account" : "Sign in")}
                      <ArrowRight size={18} className="rtl:rotate-180" />
                    </>
                  )}
                </button>
              </form>
            </>
          )}
          <p className="kt-auth-foot">
            <ShieldCheck size={14} />
            {adminOnly ? "Secure, role-verified access" : t("Secure account access")}
          </p>
        </section>
        {!adminOnly && (
          <p className="kt-auth-legal">
            {t("By continuing you agree to the Kurd Tik community guidelines.")}
          </p>
        )}
        <p className="kt-auth-copy">© {new Date().getUTCFullYear()} Kurd Tik</p>
      </main>
    </div>
  );
}
