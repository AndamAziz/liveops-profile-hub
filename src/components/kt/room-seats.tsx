import { useState } from "react";
import { STAGE_LAYOUTS, STAGE_LAYOUT_LABELS, type StageLayout } from "@/lib/stage-layout";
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
  Maximize2,
  Minimize2,
} from "lucide-react";
import { authenticatedApi } from "@/lib/community-queries";
import { seatAction, SEAT_CAPACITY, type Seat, type SeatAction } from "@/lib/live-room";
import { useI18n } from "@/lib/i18n";
import { setFacing, useCameraChoice, useFacing } from "@/lib/camera-facing";
import { CameraSidePick } from "./camera-side";
import { Avatar } from "./avatar";
import { LevelBadge } from "../level-badge";

const SEAT_ERRORS: Record<string, string> = {
  "reason:seats_full": "All 10 seats are taken",
  "reason:guest_busy": "This person is busy in another LIVE",
  "reason:guest_ineligible": "This person cannot join the stage",
  "reason:host_on_stage": "The host is already on stage",
};

function useSeatRunner(roomId: string) {
  const cache = useQueryClient();
  const { t } = useI18n();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  /** Resolves true when the action went through, so sheets can close themselves. */
  async function run(
    action: SeatAction,
    extra: { targetId?: string; media?: "audio" | "video" } = {},
  ): Promise<boolean> {
    setBusy(`${action}:${extra.targetId ?? ""}:${extra.media ?? ""}`);
    setError("");
    try {
      await seatAction(roomId, action, extra);
      // Close the sheet at once; the room refreshes in the background.
      void cache.invalidateQueries({ queryKey: ["community-room", roomId] });
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(
        t(
          SEAT_ERRORS[msg] ??
            (msg === "Action not permitted" || msg.startsWith("reason:")
              ? "This action is not available right now"
              : "Try again"),
        ),
      );
      return false;
    } finally {
      setBusy("");
    }
  }
  return { run, busy, error };
}

/** How many small blocks draw each layout's picture in the picker. */
const LAYOUT_ICON_PARTS: Record<StageLayout, number> = {
  full: 1,
  panel: 4,
  fixed: 6,
  grid: 6,
  spotlight: 5,
  roundtable: 5,
};

/** Viewer side: TikTok-style sheet to request a guest seat (mic only or with camera). */

export function ViewerSeatPanel({
  roomId,
  mine,
  active,
  host,
  self,
  onDone,
}: {
  roomId: string;
  mine: Seat | undefined;
  active: Seat[];
  host: { name: string; avatar: string | null };
  self: { name: string; avatar: string | null };
  /** Called after a request, cancel, accept or leave went through: the sheet closes. */
  onDone?: () => void;
}) {
  const { t } = useI18n();
  const { run: runSeat, busy, error } = useSeatRunner(roomId);
  const run = (action: SeatAction, extra?: { media?: "audio" | "video" }) =>
    void runSeat(action, extra).then((ok) => ok && onDone?.());
  const [camera, setCamera] = useState(false);
  const chooseSide = useCameraChoice();
  const facing = useFacing();
  const full = active.length >= SEAT_CAPACITY;
  return (
    <div className="kt-join">
      <div className="kt-join-faces">
        <Avatar src={host.avatar} name={host.name} size={56} />
        <Avatar src={self.avatar} name={self.name} size={56} />
      </div>
      {mine?.status === "active" ? (
        <>
          <h3>{t("You are on stage")}</h3>
          <p>{t("Everyone in this LIVE can hear you")}</p>
          <button type="button" className="kt-join-main is-quiet" onClick={() => run("leave")}>
            {t("Leave seat")}
          </button>
        </>
      ) : mine?.status === "requested" ? (
        <>
          <h3>{t("Request sent")}</h3>
          <p>{t("You'll join as soon as the host approves.")}</p>
          <div className="kt-join-wait">
            <LoaderCircle className="spinner" size={16} />
            {t("Waiting for the host…")}
          </div>
          <button type="button" className="kt-join-main is-quiet" onClick={() => run("cancel")}>
            {t("Cancel request")}
          </button>
        </>
      ) : mine?.status === "invited" ? (
        <>
          <h3>{t("The host invited you to join")}</h3>
          <p>{t(mine.media === "audio" ? "Join with mic" : "Join with camera")}</p>
          <button type="button" className="kt-join-main" onClick={() => run("accept")}>
            {t("Join")}
          </button>
          <button type="button" className="kt-join-link" onClick={() => run("decline")}>
            {t("Decline")}
          </button>
        </>
      ) : (
        <>
          <h3>{t("Request to join as a guest")}</h3>
          <p>
            {full
              ? t("All seats are taken")
              : `${t("You'll be waitlisted for an available spot.")} ${active.length}/${SEAT_CAPACITY}`}
          </p>
          <label className="kt-join-toggle">
            <span className={`kt-seats-icon is-${camera ? "video" : "audio"}`}>
              {camera ? <Video size={18} /> : <Mic size={18} />}
            </span>
            <span>
              <strong>{t(camera ? "Join with camera" : "Join with mic")}</strong>
              <small>
                {t(
                  camera
                    ? "Camera and mic, you can turn either off"
                    : "Voice only — your camera stays off",
                )}
              </small>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={camera}
              onChange={(e) => setCamera(e.target.checked)}
              aria-label={t("Camera")}
            />
          </label>
          {camera && chooseSide && (
            <CameraSidePick className="is-join" value={facing} onPick={setFacing} />
          )}
          <small className="kt-join-note">
            {t("Gifts sent to you while you are a guest are yours.")}
          </small>
          <button
            type="button"
            className="kt-join-main"
            disabled={full || Boolean(busy)}
            onClick={() => run("request", { media: camera ? "video" : "audio" })}
          >
            {busy ? <LoaderCircle className="spinner" size={18} /> : t("Request")}
          </button>
        </>
      )}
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
  layout,
  onLayout,
  featured,
  onFeature,
  onProfile,
  onDone,
}: {
  roomId: string;
  seats: Seat[];
  layout?: StageLayout;
  onLayout?: ((layout: StageLayout) => void) | undefined;
  /** The guest the host made big (live_rooms.featured_user_id). */
  featured?: string | null;
  /** Host: make a guest big (they take the host's big place), or null for back to normal. */
  onFeature?: ((id: string | null) => void) | undefined;
  onProfile: (id: string) => void;
  /** Called once the last request is answered or an invite is sent: the sheet closes. */
  onDone?: () => void;
}) {
  const { t } = useI18n();
  const { run: runSeat, busy, error } = useSeatRunner(roomId);
  const active = seats.filter((s) => s.status === "active");
  const pending = seats.filter((s) => s.status === "requested" || s.status === "invited");
  const requests = pending.filter((s) => s.status === "requested").length;
  const run = (action: SeatAction, extra: { targetId?: string; media?: "audio" | "video" } = {}) =>
    void runSeat(action, extra).then((ok) => {
      const answered = action === "approve" || action === "reject";
      if (ok && (action === "invite" || (answered && requests <= 1))) onDone?.();
    });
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
  return (
    <div className="kt-seats">
      {onLayout && <p className="kt-seats-label">{t("Room style")}</p>}
      {onLayout && (
        <div className="kt-layout-pick" role="radiogroup" aria-label={t("Room style")}>
          {STAGE_LAYOUTS.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={layout === l}
              className={layout === l ? "is-active" : ""}
              onClick={() => layout !== l && onLayout(l)}
            >
              <span className={`kt-layout-icon is-${l}`} aria-hidden="true">
                {Array.from({ length: LAYOUT_ICON_PARTS[l] }, (_, i) => (
                  <i key={i} />
                ))}
              </span>
              <span>{t(STAGE_LAYOUT_LABELS[l])}</span>
            </button>
          ))}
        </div>
      )}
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
                {onFeature && (
                  <button
                    type="button"
                    className={`kt-seat-btn ${featured === s.user_id ? "is-on" : ""}`}
                    aria-pressed={featured === s.user_id}
                    title={t(featured === s.user_id ? "Back to normal" : "Make big")}
                    aria-label={t(featured === s.user_id ? "Back to normal" : "Make big")}
                    onClick={() => onFeature(featured === s.user_id ? null : s.user_id)}
                  >
                    {featured === s.user_id ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                  </button>
                )}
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
            {seat.name || seat.username || "—"}{" "}
            <LevelBadge level={seat.level ?? 1} userId={seat.user_id} />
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

export function SeatStrip({ seats }: { seats: Seat[] }) {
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
