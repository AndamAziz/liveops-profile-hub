import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ShieldCheck, LockKeyhole, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { verifyAdmin } from "@/lib/admin.functions";
import { loginSchema } from "@/lib/validation";
import { Button } from "./ui/button";
import { Brand } from "./brand";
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
    <div className="login-page compact-login">
      <header className="login-header">
        <Brand admin={adminOnly} />
        <LanguagePicker />
        <span className="secure-label">
          <ShieldCheck size={15} />
          {adminOnly ? "Administrator access only" : t("Secure sign in")}
        </span>
      </header>
      <main className="login-main">
        <div className="login-intro">
          {adminOnly && <div className="eyebrow">KURD TIK ADMIN CONSOLE</div>}
          <h1>Kurd Tik</h1>
          <p>{adminOnly ? "Welcome to your admin workspace." : "Welcome to your community."}</p>
        </div>
        <section
          className="login-panel"
          aria-label={adminOnly ? "Administrator sign in" : "User sign in"}
        >
          <div className="panel-title">
            <h2>{t(mode === "signup" ? "Create account" : "Sign in to Kurd Tik")}</h2>
            <LockKeyhole size={17} />
          </div>
          {account ? (
            <div className="signed-in">
              <span className="eyebrow">SIGNED IN AS</span>
              <p>{account}</p>
              {error && (
                <div className="form-error" role="alert">
                  {error}
                </div>
              )}
              <Button
                className="login-primary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await enter();
                  setBusy(false);
                }}
              >
                {adminOnly ? "Open admin console" : t("Continue")}
                <ArrowRight />
              </Button>
              <Button variant="ghost" className="switch-account" disabled={busy} onClick={signOut}>
                Sign out and use another account
              </Button>
            </div>
          ) : (
            <>
              <form onSubmit={submit} noValidate>
                <label htmlFor="email">{t("Email address")}</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  required
                />
                <label htmlFor="password">{t("Password")}</label>
                <div className="password-field">
                  <input
                    id="password"
                    name="password"
                    type={visible ? "text" : "password"}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === "signup" ? "At least 8 characters" : "Enter your password"
                    }
                    required
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    type="button"
                    aria-label={visible ? "Hide password" : "Show password"}
                    title={visible ? "Hide password" : "Show password"}
                    onClick={() => setVisible(!visible)}
                  >
                    {visible ? <EyeOff size={16} /> : <Eye size={16} />}
                  </Button>
                </div>
                {error && (
                  <div className="form-error" role="alert">
                    {error}
                  </div>
                )}
                {notice && (
                  <div className="form-notice" role="status">
                    {notice}
                  </div>
                )}
                <Button type="submit" className="login-primary" disabled={busy}>
                  {busy ? (
                    <LoaderCircle className="spinner" />
                  ) : (
                    <>
                      {t(mode === "signup" ? "Create account" : "Sign in")}
                      <ArrowRight />
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="switch-account"
                  disabled={busy}
                  onClick={() => {
                    setMode(mode === "signup" ? "signin" : "signup");
                    setError("");
                    setNotice("");
                  }}
                >
                  {t(mode === "signup" ? "Sign in" : "Create account")}
                </Button>
                {mode === "signin" && (
                  <Button asChild variant="ghost" className="switch-account">
                    <Link to="/forgot-password">{t("Forgot password?")}</Link>
                  </Button>
                )}
              </form>
              <div className="login-divider">
                <span>or continue with</span>
              </div>
              <div className="social-buttons">
                <Button variant="outline" disabled={busy} onClick={() => social("google")}>
                  <svg aria-hidden="true" viewBox="0 0 24 24">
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
                </Button>
              </div>
            </>
          )}
          <div className="login-panel-foot">
            <ShieldCheck size={14} />
            {adminOnly ? "Secure, role-verified access" : "Secure account access"}
          </div>
        </section>
        {adminOnly && <p className="login-note">Access is limited to authorized administrators.</p>}
      </main>
      <footer className="login-footer">
        <span>© {new Date().getUTCFullYear()} Kurd Tik</span>
        <span>{adminOnly ? "Private workspace" : "Community"}</span>
      </footer>
    </div>
  );
}
