import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, KeyRound, LoaderCircle, Save } from "lucide-react";
import { changePassword, passwordStatus } from "@/lib/account-auth.functions";
import { useI18n } from "@/lib/i18n";

/**
 * Settings → Password: set one (Google accounts have none yet) or change it. Afterwards the
 * person can also sign in with their username (or email) and this password.
 */
export function PasswordCard({ username }: { username: string | null }) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const getStatus = useServerFn(passwordStatus);
  const save = useServerFn(changePassword);
  const status = useQuery({ queryKey: ["password-status"], queryFn: () => getStatus() });
  const has = status.data?.hasPassword === true;
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (has && !current) return setError(t("Enter your current password."));
    if (password.length < 8) return setError(t("Use a password with at least 8 characters."));
    if (password !== again) return setError(t("The two passwords are not the same."));
    setBusy(true);
    try {
      await save({ data: { current: has ? current : undefined, password } });
      setCurrent("");
      setPassword("");
      setAgain("");
      setNotice(t(has ? "Your password was changed." : "Your password is set."));
      await cache.invalidateQueries({ queryKey: ["password-status"] });
    } catch (err) {
      setError(t(err instanceof Error && err.message ? err.message : "Try again"));
    } finally {
      setBusy(false);
    }
  }
  const type = visible ? "text" : "password";
  return (
    <section className="kt-card kt-password-card">
      <h2 className="kt-card-title">
        <KeyRound size={18} /> {t(has || status.isPending ? "Change password" : "Set a password")}
      </h2>
      <p className="kt-muted text-sm">
        {t("You can sign in with your username or your email and your password.")}{" "}
        {username && <b dir="ltr">@{username}</b>}
      </p>
      <form onSubmit={submit} noValidate>
        {has && (
          <label className="kt-field">
            <span>{t("Current password")}</span>
            <input
              type={type}
              dir="ltr"
              autoComplete="current-password"
              maxLength={128}
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </label>
        )}
        <label className="kt-field">
          <span>{t("New password")}</span>
          <span className="kt-password-row">
            <input
              type={type}
              dir="ltr"
              autoComplete="new-password"
              maxLength={128}
              placeholder={t("At least 8 characters")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="kt-input-eye"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </label>
        <label className="kt-field">
          <span>{t("Confirm password")}</span>
          <input
            type={type}
            dir="ltr"
            autoComplete="new-password"
            maxLength={128}
            value={again}
            onChange={(e) => setAgain(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="kt-error">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="kt-ok">
            {notice}
          </p>
        )}
        <div className="kt-password-actions">
          <button
            type="submit"
            className="kt-btn kt-btn-grad kt-btn-sm"
            disabled={busy || status.isPending}
          >
            {busy ? <LoaderCircle className="spinner" size={16} /> : <Save size={16} />}
            {t("Save")}
          </button>
          {has && (
            <Link to="/forgot-password" className="kt-auth-forgot">
              {t("Forgot password?")}
            </Link>
          )}
        </div>
      </form>
    </section>
  );
}
