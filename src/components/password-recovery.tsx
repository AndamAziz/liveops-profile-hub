import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { passwordResetSchema } from "@/lib/recovery-schemas";
import { recoverAccount } from "@/lib/account-auth.functions";
import { useI18n } from "@/lib/i18n";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { LanguagePicker } from "./language-picker";
export function PasswordRecovery({ reset = false }: { reset?: boolean }) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const navigate = useNavigate();
  const recover = useServerFn(recoverAccount);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [eligible, setEligible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!reset) return;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (hash.get("type") === "recovery") setEligible(true);
    const stored = Number(sessionStorage.getItem("kurd-tik-recovery-at") ?? 0);
    if (stored && Date.now() - stored < 900000) setEligible(true);
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setEligible(true);
    });
    return () => data.subscription.unsubscribe();
  }, [reset]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (reset) {
        if (password.length < 8) {
          setError(t("Use a password with at least 8 characters."));
          return;
        }
        if (password !== confirmation) {
          setError(t("The two passwords are not the same."));
          return;
        }
        if (!eligible || !passwordResetSchema.safeParse({ password, confirmation }).success) {
          setError(t("Try again"));
          return;
        }
        const user = await supabase.auth.getUser();
        if (!user.data.user) throw new Error("Recovery required");
        const result = await supabase.auth.updateUser({ password });
        if (result.error) throw result.error;
        sessionStorage.removeItem("kurd-tik-recovery-at");
        // The reset link already signed this device in: go straight into the app.
        await cache.cancelQueries();
        cache.clear();
        await navigate({ to: "/home" });
      } else {
        const login = email.trim();
        if (login.length < 2) {
          setError(t("Enter your username or email."));
          return;
        }
        await recover({
          data: { login, redirectTo: `${window.location.origin}/reset-password` },
        });
        setNotice(
          t(
            "If this account exists, we sent a link to its email. Open it to choose a new password.",
          ),
        );
      }
    } catch (e) {
      setError(t(e instanceof Error && e.message ? e.message : "Try again"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="min-h-svh flex flex-col">
      <header className="community-header">
        <h1 className="text-xl font-semibold me-auto">Kurd Tik</h1>
        <LanguagePicker />
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <section className="w-full max-w-sm space-y-6">
          <h2 className="text-2xl font-semibold">
            {t(reset ? "Reset password" : "Forgot password?")}
          </h2>
          <form onSubmit={submit} className="space-y-4">
            {reset ? (
              <>
                <label className="block text-sm">
                  {t("New password")}
                  <Input
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </label>
                <label className="block text-sm">
                  {t("Confirm password")}
                  <Input
                    type="password"
                    autoComplete="new-password"
                    value={confirmation}
                    onChange={(e) => setConfirmation(e.target.value)}
                    required
                  />
                </label>
              </>
            ) : (
              <label className="block text-sm">
                {t("Email or username")}
                <Input
                  type="text"
                  dir="ltr"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  autoComplete="username"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>
            )}
            <Button className="w-full" type="submit" disabled={busy || (reset && !eligible)}>
              {t(reset ? "Save" : "Send reset email")}
            </Button>
          </form>
          {notice && (
            <p role="status" className="text-primary text-sm">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
          <Button asChild variant="ghost" className="w-full">
            <Link to="/auth">{t("Sign in")}</Link>
          </Button>
          {reset && !eligible && (
            <Button asChild variant="outline" className="w-full">
              <Link to="/forgot-password">{t("Send reset email")}</Link>
            </Button>
          )}
        </section>
      </main>
    </div>
  );
}
