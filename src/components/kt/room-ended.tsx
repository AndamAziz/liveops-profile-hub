import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { BarChart3, Compass } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { Avatar } from "./avatar";
import { DisplayName } from "./display-name";

const LEAVE_AFTER = 3;

/**
 * Shown instead of the room once its LIVE has ended (or the viewer lost access):
 * the stage, chat, like button and every open sheet are gone, and viewers are
 * sent to Discover (videos and posts) after a short countdown.
 */
export function RoomEnded({
  roomId,
  hostName,
  hostAvatar,
  isHost,
}: {
  roomId: string;
  hostName: string;
  hostAvatar: string | null;
  isHost: boolean;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [left, setLeft] = useState(LEAVE_AFTER);
  useEffect(() => {
    const leave = () =>
      isHost
        ? navigate({ to: "/live-report/$roomId", params: { roomId }, replace: true })
        : navigate({ to: "/discover", replace: true });
    const timer = setInterval(() => {
      setLeft((s) => {
        if (s <= 1) {
          clearInterval(timer);
          void leave();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isHost, navigate, roomId]);
  return (
    <div className="kt-room-ended" role="alertdialog" aria-live="assertive">
      <div className="kt-room-ended-card">
        {hostName && (
          <>
            <Avatar src={hostAvatar} name={hostName} size={84} />
            <strong>
              <DisplayName name={hostName} />
            </strong>
          </>
        )}
        <h1>{t(isHost ? "Your LIVE has ended" : "This LIVE has ended")}</h1>
        <p>{t("Leaving in {n}s…").replace("{n}", String(left))}</p>
        {isHost ? (
          <Link
            to="/live-report/$roomId"
            params={{ roomId }}
            replace
            className="kt-btn kt-btn-grad"
          >
            <BarChart3 size={18} /> {t("LIVE report")}
          </Link>
        ) : (
          <Link to="/discover" replace className="kt-btn kt-btn-grad">
            <Compass size={18} /> {t("Discover")}
          </Link>
        )}
      </div>
    </div>
  );
}
