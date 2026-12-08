import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { LoaderCircle, MonitorSmartphone } from "lucide-react";
import { authenticatedApi } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import { Button } from "../ui/button";

/**
 * Shown on a device that did not start the host's LIVE: going LIVE here first ends the LIVE on
 * the other device (its viewers see it end), so one account never broadcasts twice and never
 * takes the stream from its other device without asking.
 */
export function LiveElsewhere({
  roomId,
  title,
  onEnded,
  className = "",
}: {
  roomId: string;
  title?: string | undefined;
  /** After the other LIVE has ended; defaults to the Go LIVE page. */
  onEnded?: () => void;
  className?: string;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function endThere() {
    setBusy(true);
    setError("");
    try {
      await authenticatedApi("live/interactions", { op: "end_room", roomId });
      await cache.invalidateQueries({ queryKey: ["community-inbox"] });
      void cache.invalidateQueries({ queryKey: ["community-directory"] });
      if (onEnded) onEnded();
      else await navigate({ to: "/studio", replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try again");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={`kt-live-elsewhere ${className}`} role="alertdialog" aria-labelledby="kt-le-h">
      <span className="kt-live-elsewhere-icon" aria-hidden="true">
        <MonitorSmartphone size={30} />
      </span>
      <h2 id="kt-le-h">{t("You are LIVE on another device")}</h2>
      {title && (
        <p className="kt-live-elsewhere-title">
          <span className="kt-live-badge">LIVE</span> {title}
        </p>
      )}
      <p className="kt-muted">
        {t(
          "Do you want to end that LIVE and go LIVE here? Its viewers will see the LIVE end on the other device.",
        )}
      </p>
      <Button className="kt-live-elsewhere-go" disabled={busy} onClick={() => void endThere()}>
        {busy && <LoaderCircle className="spinner" />}
        {t("End it there and go LIVE here")}
      </Button>
      <Button variant="outline" disabled={busy} onClick={() => void navigate({ to: "/home" })}>
        {t("Not now")}
      </Button>
      {error && (
        <p className="kt-error" role="alert">
          {t(error)}
        </p>
      )}
    </div>
  );
}
