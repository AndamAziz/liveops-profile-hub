import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  Mic,
  Video,
  Check,
  X,
  MicOff,
  UserMinus,
  UserPlus,
  LoaderCircle,
  Clock,
} from "lucide-react";
import { authenticatedApi } from "@/lib/community-queries";
import { seatAction, SEAT_CAPACITY, type Seat, type SeatAction } from "@/lib/live-room";
import { useI18n } from "@/lib/i18n";
import { Avatar } from "./avatar";
import { LevelBadge } from "../level-badge";

function useSeatRunner(roomId: string) {
  const cache = useQueryClient();
  const { t } = useI18n();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function run(
    action: SeatAction,
    extra: { targetId?: string; media?: "audio" | "video" } = {},
  ) {
    setBusy(`${action}:${extra.targetId ?? ""}:${extra.media ?? ""}`);
    setError("");
    try {
      await seatAction(roomId, action, extra);
      await cache.invalidateQueries({ queryKey: ["community-room", roomId] });
    } catch (e) {
      setError(
        e instanceof Error && e.message === "Action not permitted"
          ? t("Seats are full or this action is not available")
          : t("Try again"),
      );
    } finally {
      setBusy("");
    }
  }
  return { run, busy, error };
}

/** Viewer side: ask for a mic or camera seat, follow the request, or leave the stage. */
export function ViewerSeatPanel({
  roomId,
  mine,
  active,
}: {
  roomId: string;
  mine: Seat | undefined;
  active: Seat[];
}) {
  const { t } = useI18n();
  const { run, busy, error } = useSeatRunner(roomId);
  const full = active.length >= SEAT_CAPACITY;
  return (
    <div className="kt-seats">
      <div className="kt-seats-head">
        <strong>{t("Join the LIVE")}</strong>
        <span className="kt-seats-count">
          {active.length}/{SEAT_CAPACITY}
        </span>
      </div>
      <SeatStrip seats={active} />
      {mine?.status === "active" ? (
        <div className="kt-seats-state">
          <Mic size={18} />
          <span>{t("You are on stage")}</span>
          <button type="button" className="kt-btn kt-btn-ghost" onClick={() => run("leave")}>
            {t("Leave seat")}
          </button>
        </div>
      ) : mine?.status === "requested" ? (
        <div className="kt-seats-state">
          <Clock size={18} />
          <span>{t("Request sent. Waiting for the host…")}</span>
          <button type="button" className="kt-btn kt-btn-ghost" onClick={() => run("cancel")}>
            {t("Cancel")}
          </button>
        </div>
      ) : mine?.status === "invited" ? (
        <div className="kt-seats-state is-invite">
          <span>{t("The host invited you to join")}</span>
          <div>
            <button type="button" className="kt-btn kt-btn-grad" onClick={() => run("accept")}>
              {t("Accept")}
            </button>
            <button type="button" className="kt-btn kt-btn-ghost" onClick={() => run("decline")}>
              {t("Decline")}
            </button>
          </div>
        </div>
      ) : (
        <div className="kt-seats-options">
          {(["audio", "video"] as const).map((media) => (
            <button
              key={media}
              type="button"
              disabled={full || Boolean(busy)}
              onClick={() => run("request", { media })}
            >
              <span className={`kt-seats-icon is-${media}`}>
                {media === "audio" ? <Mic size={24} /> : <Video size={24} />}
              </span>
              <strong>{t(media === "audio" ? "Join with mic" : "Join with camera")}</strong>
              <small>
                {t(
                  media === "audio"
                    ? "Voice only — your camera stays off"
                    : "Camera and mic, you can turn either off",
                )}
              </small>
              {busy === `request::${media}` && <LoaderCircle className="spinner" size={16} />}
            </button>
          ))}
        </div>
      )}
      {full && !mine && <p className="kt-muted kt-center">{t("All seats are taken")}</p>}
      {error && (
        <p className="kt-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Host side: approve requests, manage the people on stage and invite viewers. */
export function HostSeatPanel({
  roomId,
  seats,
  onProfile,
}: {
  roomId: string;
  seats: Seat[];
  onProfile: (id: string) => void;
}) {
  const { t } = useI18n();
  const { run, busy, error } = useSeatRunner(roomId);
  const active = seats.filter((s) => s.status === "active");
  const pending = seats.filter((s) => s.status === "requested" || s.status === "invited");
  const [tab, setTab] = useState<"requests" | "stage" | "invite">(
    pending.some((s) => s.status === "requested") ? "requests" : "stage",
  );
  const seated = new Set(seats.map((s) => s.user_id));
  const viewers = useQuery({
    queryKey: ["community-viewers", roomId, "seats"],
    enabled: tab === "invite",
    queryFn: async () =>
      z
        .object({
          viewers: z.array(
            z.object({
              user_id: z.string(),
              profiles: z
                .object({
                  display_name: z.string(),
                  username: z.string().nullable(),
                  avatar_url: z.string().nullable().optional(),
                  level: z.number().nullable().optional(),
                })
                .nullable(),
            }),
          ),
        })
        .parse(await authenticatedApi("live/interactions", { op: "viewers", roomId })).viewers,
  });
  const full = active.length >= SEAT_CAPACITY;
  const requests = pending.filter((s) => s.status === "requested").length;
  return (
    <div className="kt-seats">
      <div className="kt-segment kt-seats-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "requests"}
          className={tab === "requests" ? "is-active" : ""}
          onClick={() => setTab("requests")}
        >
          {t("Requests")}
          {requests > 0 && <em>{requests}</em>}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "stage"}
          className={tab === "stage" ? "is-active" : ""}
          onClick={() => setTab("stage")}
        >
          {t("On stage")} {active.length}/{SEAT_CAPACITY}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "invite"}
          className={tab === "invite" ? "is-active" : ""}
          onClick={() => setTab("invite")}
        >
          {t("Invite")}
        </button>
      </div>
      <div className="kt-seats-list">
        {tab === "requests" &&
          (pending.length === 0 ? (
            <p className="kt-muted kt-center">{t("No requests yet")}</p>
          ) : (
            pending.map((s) => (
              <SeatRow key={s.id} seat={s} onProfile={onProfile}>
                {s.status === "requested" ? (
                  <>
                    <button
                      type="button"
                      className="kt-seat-btn is-ok"
                      disabled={full || Boolean(busy)}
                      title={t("Approve")}
                      aria-label={t("Approve")}
                      onClick={() => run("approve", { targetId: s.user_id })}
                    >
                      <Check size={18} />
                    </button>
                    <button
                      type="button"
                      className="kt-seat-btn"
                      disabled={Boolean(busy)}
                      title={t("Reject")}
                      aria-label={t("Reject")}
                      onClick={() => run("reject", { targetId: s.user_id })}
                    >
                      <X size={18} />
                    </button>
                  </>
                ) : (
                  <>
                    <span className="kt-seat-tag">{t("Invited")}</span>
                    <button
                      type="button"
                      className="kt-seat-btn"
                      disabled={Boolean(busy)}
                      title={t("Cancel")}
                      aria-label={t("Cancel")}
                      onClick={() => run("reject", { targetId: s.user_id })}
                    >
                      <X size={18} />
                    </button>
                  </>
                )}
              </SeatRow>
            ))
          ))}
        {tab === "stage" &&
          (active.length === 0 ? (
            <p className="kt-muted kt-center">{t("Nobody is on stage yet")}</p>
          ) : (
            active.map((s) => (
              <SeatRow key={s.id} seat={s} onProfile={onProfile}>
                <button
                  type="button"
                  className={`kt-seat-btn ${s.host_muted ? "is-on" : ""}`}
                  disabled={Boolean(busy)}
                  title={t(s.host_muted ? "Unmute" : "Mute")}
                  aria-label={t(s.host_muted ? "Unmute" : "Mute")}
                  onClick={() => run(s.host_muted ? "unmute" : "mute", { targetId: s.user_id })}
                >
                  {s.host_muted ? <MicOff size={18} /> : <Mic size={18} />}
                </button>
                <button
                  type="button"
                  className="kt-seat-btn is-danger"
                  disabled={Boolean(busy)}
                  title={t("Remove from stage")}
                  aria-label={t("Remove from stage")}
                  onClick={() => run("kick", { targetId: s.user_id })}
                >
                  <UserMinus size={18} />
                </button>
              </SeatRow>
            ))
          ))}
        {tab === "invite" &&
          (viewers.isPending ? (
            <p className="kt-muted kt-center">{t("Loading…")}</p>
          ) : (viewers.data ?? []).filter((v) => !seated.has(v.user_id)).length === 0 ? (
            <p className="kt-muted kt-center">{t("No viewers to invite right now")}</p>
          ) : (
            (viewers.data ?? [])
              .filter((v) => !seated.has(v.user_id))
              .map((v) => (
                <div key={v.user_id} className="kt-seat-row">
                  <button type="button" onClick={() => onProfile(v.user_id)}>
                    <Avatar
                      src={v.profiles?.avatar_url ?? null}
                      name={v.profiles?.display_name || v.profiles?.username}
                      size={42}
                    />
                    <span>
                      <strong>{v.profiles?.display_name || v.profiles?.username || "—"}</strong>
                      {v.profiles?.username && <small dir="ltr">@{v.profiles.username}</small>}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="kt-seat-invite"
                    disabled={full || Boolean(busy)}
                    onClick={() => run("invite", { targetId: v.user_id, media: "audio" })}
                  >
                    <UserPlus size={16} />
                    {t("Invite")}
                  </button>
                </div>
              ))
          ))}
      </div>
      {error && (
        <p className="kt-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function SeatRow({
  seat,
  onProfile,
  children,
}: {
  seat: Seat;
  onProfile: (id: string) => void;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="kt-seat-row">
      <button type="button" onClick={() => onProfile(seat.user_id)}>
        <Avatar src={seat.avatar_url} name={seat.name || seat.username} size={42} />
        <span>
          <strong>
            {seat.name || seat.username || "—"} <LevelBadge level={seat.level ?? 1} />
          </strong>
          <small>
            {seat.media === "audio" ? <Mic size={12} /> : <Video size={12} />}
            {t(seat.media === "audio" ? "Mic" : "Camera")}
          </small>
        </span>
      </button>
      <div className="kt-seat-actions">{children}</div>
    </div>
  );
}

function SeatStrip({ seats }: { seats: Seat[] }) {
  return (
    <div className="kt-seat-strip">
      {Array.from({ length: SEAT_CAPACITY }, (_, i) => {
        const s = seats[i];
        return (
          <span key={i} className={`kt-seat-slot ${s ? "is-taken" : ""}`}>
            {s ? <Avatar src={s.avatar_url} name={s.name} size={34} /> : <em>{i + 1}</em>}
          </span>
        );
      })}
    </div>
  );
}

/** Pop-up for a viewer the host invited to the stage. */
export function SeatInvitePrompt({ roomId, seat }: { roomId: string; seat: Seat }) {
  const { t } = useI18n();
  const { run, busy } = useSeatRunner(roomId);
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <div className="kt-invite-pop" role="dialog" aria-live="polite">
      <span className="kt-invite-pop-icon">
        {seat.media === "audio" ? <Mic size={20} /> : <Video size={20} />}
      </span>
      <div>
        <strong>{t("The host invited you to join")}</strong>
        <small>{t(seat.media === "audio" ? "Join with mic" : "Join with camera")}</small>
      </div>
      <button
        type="button"
        className="kt-btn kt-btn-grad"
        disabled={Boolean(busy)}
        onClick={() => run("accept")}
      >
        {t("Join")}
      </button>
      <button
        type="button"
        className="kt-invite-pop-x"
        aria-label={t("Decline")}
        onClick={() => {
          setHidden(true);
          void run("decline");
        }}
      >
        <X size={18} />
      </button>
    </div>
  );
}
