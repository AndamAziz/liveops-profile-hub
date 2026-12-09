import { useEffect, useRef, useState } from "react";
import { WifiOff, Wifi } from "lucide-react";
import { useOnline } from "@/hooks/use-online";
import { useI18n } from "@/lib/i18n";

/**
 * One notice for the whole app: "You're offline" stays while the network is gone, and
 * "Back online" shows for 2.5s when it returns (React Query and the LIVE channels refetch then).
 */
export function NetworkStatus() {
  const online = useOnline();
  const { t } = useI18n();
  const [back, setBack] = useState(false);
  const wasOffline = useRef(false);
  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
      setBack(false);
      return undefined;
    }
    if (!wasOffline.current) return undefined;
    wasOffline.current = false;
    setBack(true);
    const timer = setTimeout(() => setBack(false), 2500);
    return () => clearTimeout(timer);
  }, [online]);
  if (online && !back) return null;
  return (
    <div className={`kt-net ${online ? "is-back" : "is-off"}`} role="status" aria-live="polite">
      {online ? <Wifi size={15} /> : <WifiOff size={15} />}
      <span>{online ? t("Back online") : t("You're offline")}</span>
    </div>
  );
}
