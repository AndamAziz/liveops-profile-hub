import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { LoaderCircle } from "lucide-react";
import { pageHead } from "@/lib/validation";
import { rememberAppLogin } from "@/lib/app-login";
import { signInWithProvider } from "@/lib/oauth";
import { useI18n } from "@/lib/i18n";

/**
 * Opened by the Android app in the phone's browser (Google refuses sign-in inside the app):
 * remembers the app's one-time code here, then goes to Google. The way back is /auth.
 */
export const Route = createFileRoute("/app-login")({
  head: () => ({
    meta: [
      ...pageHead("Sign in", "Sign in to the Kurd Tik app with Google.").meta,
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AppLogin,
});

function AppLogin() {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const nonce = new URLSearchParams(window.location.search).get("n") ?? "";
    if (navigator.userAgent.includes("KurdTikAndroid") || !rememberAppLogin(nonce)) {
      setFailed(true);
      return;
    }
    void signInWithProvider("google", `${window.location.origin}/auth`)
      .then((r) => {
        if (r.error) setFailed(true);
      })
      .catch(() => setFailed(true));
  }, []);
  return (
    <div className="kt-auth-entering" role="status">
      {failed ? (
        <p className="kt-app-login-note">{t("Unable to sign in. Please try again.")}</p>
      ) : (
        <LoaderCircle className="spinner" size={28} />
      )}
    </div>
  );
}
