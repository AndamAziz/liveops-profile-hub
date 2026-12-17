import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, House, Radio } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { directoryQuery, liveRankQuery } from "@/lib/community-queries";
import { nextLive } from "@/lib/live-rank";
import { Avatar } from "./avatar";
import { DisplayName } from "./display-name";

const LEAVE_AFTER = 3;
/** How long viewers wait for the list of other LIVEs before going to the video feed instead. */
const WAIT_FOR_LIST = 6000;

/**
 * Shown instead of the room once its LIVE has ended (or the viewer lost access): the stage,
 * chat, like button and every open sheet are gone. Viewers and mic guests move on to the
 * most active other LIVE after a short countdown, TikTok style (the For you video feed
 * when no other LIVE is on); the host goes to their LIVE report.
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
  const [stay, setStay] = useState(false);
  const [waited, setWaited] = useState(false);
  const dir = useQuery({ ...directoryQuery(), enabled: !isHost, refetchOnMount: "always" });
  const rank = useQuery({ ...liveRankQuery(), enabled: !isHost, refetchOnMount: "always" });
  const next = useMemo(
    () => (dir.data ? nextLive(dir.data.rooms, rank.data, roomId, dir.data.self.id) : null),
    [dir.data, rank.data, roomId],
  );
  // The list is still loading: give it a moment, then the video feed.
  const loading = !isHost && (dir.isPending || (rank.isPending && !rank.isError)) && !waited;

  useEffect(() => {
    const timer = setInterval(() => setLeft((s) => (s <= 1 ? 0 : s - 1)), 1000);
    const wait = setTimeout(() => setWaited(true), WAIT_FOR_LIST);
    return () => {
      clearInterval(timer);
      clearTimeout(wait);
    };
  }, []);

  useEffect(() => {
    if (left > 0 || stay) return;
    if (isHost) {
      void navigate({ to: "/live-report/$roomId", params: { roomId }, replace: true });
    } else if (next) {
      void navigate({ to: "/room/$roomId", params: { roomId: next.id }, replace: true });
    } else if (!loading) {
      void navigate({ to: "/home", replace: true });
    }
  }, [left, stay, isHost, next, loading, navigate, roomId]);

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
        {isHost ? (
          <>
            <p>{t("Leaving in {n}s…").replace("{n}", String(left))}</p>
            <Link
              to="/live-report/$roomId"
              params={{ roomId }}
              replace
              className="kt-btn kt-btn-grad"
            >
              <BarChart3 size={18} /> {t("LIVE report")}
            </Link>
          </>
        ) : next ? (
          <div className="kt-room-next">
            <span className="kt-room-next-label">
              {stay ? t("Next LIVE") : t("Next LIVE in {n}s…").replace("{n}", String(left))}
            </span>
            <div className="kt-room-next-host">
              <span className="kt-room-next-ring">
                <Avatar src={next.avatar_url} name={next.display_name} size={52} />
                <i>LIVE</i>
              </span>
              <span className="kt-room-next-name">
                <DisplayName name={next.display_name} />
                {next.title && <small>{next.title}</small>}
              </span>
            </div>
            <Link
              to="/room/$roomId"
              params={{ roomId: next.id }}
              replace
              className="kt-btn kt-btn-grad"
            >
              <Radio size={18} /> {t("Watch now")}
            </Link>
            {!stay && (
              <button type="button" className="kt-room-next-skip" onClick={() => setStay(true)}>
                {t("Not now")}
              </button>
            )}
            {stay && (
              <Link to="/home" replace className="kt-room-next-skip">
                <House size={16} /> {t("For you")}
              </Link>
            )}
          </div>
        ) : (
          <>
            <p>
              {loading
                ? t("Finding another LIVE…")
                : t("Leaving in {n}s…").replace("{n}", String(left))}
            </p>
            <Link to="/home" replace className="kt-btn kt-btn-grad">
              <House size={18} /> {t("For you")}
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
