import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { passwordResetSchema } from "@/lib/recovery-schemas";
import { useI18n } from "@/lib/i18n";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { LanguagePicker } from "./language-picker";
export function PasswordRecovery({ reset = false }: { reset?: boolean }) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const navigate = useNavigate();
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
        if (!eligible || !passwordResetSchema.safeParse({ password, confirmation }).success) {
          setError(t("Try again"));
          return;
        }
        const user = await supabase.auth.getUser();
        if (!user.data.user) throw new Error("Recovery required");
        const result = await supabase.auth.updateUser({ password });
        if (result.error) throw result.error;
        sessionStorage.removeItem("kurd-tik-recovery-at");
        await cache.cancelQueries();
        cache.clear();
        await supabase.auth.signOut();
        await navigate({ to: "/auth" });
      } else {
        const parsed = z.email().safeParse(email.trim());
        if (!parsed.success) {
          setError(t("Try again"));
          return;
        }
        const result = await supabase.auth.resetPasswordForEmail(parsed.data, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (result.error) throw result.error;
        setNotice(t("Check your email"));
      }
    } catch {
      setError(t("Try again"));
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
                {t("Email address")}
                <Input
                  type="email"
                  autoComplete="email"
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
