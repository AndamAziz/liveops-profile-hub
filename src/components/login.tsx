import { useEffect, useState, type FormEvent } from "react";
import { AppBadges } from "./kt/app-badges";
import { LegalLinks } from "./coins-policy-page";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, AtSign, LockKeyhole, Eye, EyeOff, LoaderCircle, Mail } from "lucide-react";
import { signInWithProvider } from "@/lib/oauth";
import { appReturnUrl, nativeAuth, takeAppLogin } from "@/lib/app-login";
import { takeAfterAuth } from "@/lib/public-card";
import { supabase } from "@/integrations/supabase/client";
import { forgetPushDevice } from "@/lib/push";
import { verifyAdmin } from "@/lib/admin.functions";
import { signInAccount, signUpAccount } from "@/lib/account-auth.functions";
import { accountLoginSchema, accountSignUpSchema } from "@/lib/account-auth-schemas";
import { BrandMark } from "./brand";
import { useI18n } from "@/lib/i18n";
import { LanguagePicker } from "./language-picker";
export function Login({
  denied = false,
  adminOnly = false,
  autoEnter = false,
}: {
  denied?: boolean;
  adminOnly?: boolean;
  /** Go straight into the app when a session is stored on this device (the app's start page). */
  autoEnter?: boolean;
}) {
  const navigate = useNavigate();
  const router = useRouter();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const checkAdmin = useServerFn(verifyAdmin);
  const signInFn = useServerFn(signInAccount);
  const signUpFn = useServerFn(signUpAccount);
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
  // Back in the browser from a Google sign-in the Android app started: hand it to the app.
  const [appReturn, setAppReturn] = useState<string | null>(null);
  useEffect(() => {
    const found = takeAppLogin();
    const url = found && appReturnUrl(found.f, found.n);
    if (!url) return;
    setAppReturn(url);
    window.location.href = url;
  }, []);
  // The start page (and the Android app, which always opens it) skips sign-in when this
  // device already holds a session: the stored one is read locally, with no network wait.
  const [entering, setEntering] = useState(autoEnter);
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (autoEnter && data.session) {
        const shared = takeAfterAuth();
        if (shared) router.history.replace(shared);
        else void navigate({ to: "/home", replace: true });
        return;
      }
      setEntering(false);
      setAccount(data.session?.user.email ?? null);
      // Then confirm with the server; a dropped connection keeps the stored account shown.
      void supabase.auth.getUser().then(({ data: fresh, error }) => {
        if (!active) return;
        if (fresh.user) setAccount(fresh.user.email ?? null);
        else if (error?.status === 401 || error?.status === 403) setAccount(null);
      });
    });
    return () => {
      active = false;
    };
  }, [autoEnter, navigate, router]);
  async function enter() {
    if (!adminOnly) {
      // Signed up from a shared link: open what was shared (once), else the home feed.
      const shared = takeAfterAuth();
      if (shared) router.history.push(shared);
      else await navigate({ to: "/home" });
      return;
    }
    try {
      await checkAdmin();
      await navigate({ to: "/admin/users", search: { page: 0, q: "" } });
    } catch {
      setError("This account does not have administrator access.");
    }
  }
  /** Signs in on the server (email or username) and keeps the session on this device. */
  async function signInWith(login: string, pass: string) {
    const session = await signInFn({ data: { login, password: pass } });
    const { data, error: failed } = await supabase.auth.setSession(session);
    if (failed || !data.user) throw new Error("Unable to sign in. Please try again.");
    setAccount(data.user.email ?? null);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (mode === "signup") {
      const parsed = accountSignUpSchema.safeParse({ email, password });
      if (!parsed.success) {
        setError(
          password.length < 8
            ? "Use a password with at least 8 characters."
            : "Enter a valid email address and password.",
        );
        return;
      }
    } else if (!accountLoginSchema.safeParse({ login: email, password }).success) {
      setError("Enter your username or email and your password.");
      return;
    }
    setBusy(true);
    try {
      // New accounts can sign in at once: no confirmation email to wait for.
      if (mode === "signup") await signUpFn({ data: { email: email.trim(), password } });
      await signInWith(email.trim(), password);
      setPassword("");
      await enter();
    } catch (e) {
      setError(
        e instanceof Error && e.message ? e.message : "Sign-in is unavailable. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function social(provider: "google") {
    // Inside the Android app: Google only signs in from a real browser, so the app opens one
    // and gets the session back (src/lib/app-login.ts). Older app versions sign in as before.
    const native = adminOnly ? null : nativeAuth();
    if (native) {
      setError("");
      setNotice(t("Continue with Google in your browser. You will come back here signed in."));
      native.openAuth(provider);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await signInWithProvider(
        provider,
        `${window.location.origin}${adminOnly ? "/admin-login" : "/auth"}`,
      );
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
    await forgetPushDevice();
    await supabase.auth.signOut({ scope: "local" });
    setAccount(null);
    setError("");
    setBusy(false);
  }
  if (appReturn)
    return (
      <div className="kt-auth-entering kt-app-return" role="status">
        <BrandMark size={64} />
        <p>{t("You are signed in. Go back to the Kurd Tik app.")}</p>
        <a className="kt-btn kt-btn-grad kt-btn-lg" href={appReturn}>
          {t("Open Kurd Tik")}
        </a>
      </div>
    );
  if (entering)
    return (
      <div className="kt-auth-entering" role="status" aria-label={t("Loading…")}>
        <LoaderCircle className="spinner" size={28} />
      </div>
    );
  return (
    <div className="kt-auth">
      <div className="kt-auth-glow" aria-hidden="true" />
      <header className="kt-auth-top">
        <LanguagePicker />
      </header>
      <main className="kt-auth-main">
        <div className="kt-auth-brand">
          <span className="kt-auth-logo">
            <BrandMark size={76} />
          </span>
          <span className="kt-wordmark kt-auth-word">
            Kurd<span>Tik</span>
          </span>
          <p>
            {adminOnly ? (
              "Admin console"
            ) : (
              <>
                {t("Your stage.")} <span>{t("Your voice.")}</span>
              </>
            )}
          </p>
        </div>
        <section
          className="kt-auth-card"
          aria-label={adminOnly ? "Administrator sign in" : "User sign in"}
        >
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
                {t("Use another account")}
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
                  <span className="sr-only">
                    {t(mode === "signup" ? "Email address" : "Email or username")}
                  </span>
                  <span className="kt-input-icon">
                    {mode === "signup" ? <Mail size={18} /> : <AtSign size={18} />}
                    <input
                      id="email"
                      name="email"
                      type={mode === "signup" ? "email" : "text"}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      dir="ltr"
                      autoComplete="username"
                      maxLength={254}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t(mode === "signup" ? "Email address" : "Email or username")}
                      required
                    />
                  </span>
                </label>
                <label className="kt-field">
                  <span className="sr-only">{t("Password")}</span>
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
                      placeholder={mode === "signup" ? t("At least 8 characters") : t("Password")}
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
        </section>
        {!adminOnly && (
          <p className="kt-auth-legal">
            {t("By continuing you confirm you are 18 or older and agree to these:")}
            <LegalLinks />
          </p>
        )}
        {!adminOnly && (
          <footer className="kt-auth-apps">
            <AppBadges />
          </footer>
        )}
      </main>
    </div>
  );
}
