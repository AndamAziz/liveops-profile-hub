import {
  Ban,
  MessageSquare,
  MessageSquareOff,
  Mic,
  MicOff,
  ShieldBan,
  ShieldCheck,
  ShieldMinus,
  ShieldPlus,
  Trash2,
  Undo2,
  UserMinus,
} from "lucide-react";
import { Avatar } from "@/components/kt/avatar";
import { DisplayName } from "@/components/kt/display-name";
import { useI18n } from "@/lib/i18n";
import {
  MOD_TEXT,
  STAFF_NAME,
  modParts,
  modTone,
  type ModKind,
  type ModNotice,
} from "@/lib/mod-notice";

function ModIcon({ kind, size }: { kind: ModKind; size: number }) {
  switch (kind) {
    case "chat_mute":
    case "app_mute":
    case "comments_off":
      return <MessageSquareOff size={size} />;
    case "comments_on":
      return <MessageSquare size={size} />;
    case "block":
      return <Ban size={size} />;
    case "app_ban":
      return <ShieldBan size={size} />;
    case "chat_unmute":
    case "unblock":
    case "app_unban":
      return <Undo2 size={size} />;
    case "seat_kick":
      return <UserMinus size={size} />;
    case "mic_mute":
      return <MicOff size={size} />;
    case "mic_unmute":
      return <Mic size={size} />;
    case "comment_hidden":
      return <Trash2 size={size} />;
    case "admin_add":
      return <ShieldPlus size={size} />;
    case "admin_remove":
      return <ShieldMinus size={size} />;
  }
}

/** "Saman muted Snow's comments · 10 min" in the app language, with both names in bold. */
export function ModSentence({ notice }: { notice: ModNotice }) {
  const { t } = useI18n();
  const actor = notice.staff ? t(STAFF_NAME) : notice.actorName;
  return (
    <>
      {modParts(t(MOD_TEXT[notice.kind]), notice.minutes).map((part, i) =>
        "text" in part ? (
          <span key={i}>{part.text}</span>
        ) : (
          <b key={i} className={part.who === "a" ? "kt-mod-who" : "kt-mod-whom"}>
            <DisplayName name={part.who === "a" ? actor : notice.targetName} />
          </b>
        ),
      )}
    </>
  );
}

/**
 * The 3-second notice at the top of the LIVE: who did it (their picture, or a shield for the
 * Kurd Tik team) with the action's mark, and the sentence. Red for removing someone, amber for
 * muting, green for undoing, blue for the Kurd Tik team.
 */
export function ModNoticeBar({ notice }: { notice: ModNotice }) {
  const { t } = useI18n();
  const tone = modTone(notice.kind, notice.staff);
  return (
    <div className={`kt-mod-notice is-${tone}`} role="status" aria-live="polite">
      <span className="kt-mod-notice-face">
        {notice.staff ? (
          <span className="kt-mod-notice-staff" title={t(STAFF_NAME)}>
            <ShieldCheck size={16} />
          </span>
        ) : (
          <Avatar src={notice.actorAvatar} name={notice.actorName} size={28} />
        )}
        <i aria-hidden="true">
          <ModIcon kind={notice.kind} size={10} />
        </i>
      </span>
      <span className="kt-mod-notice-text">
        <ModSentence notice={notice} />
      </span>
    </div>
  );
}

/** The quiet line the same notice leaves in the chat. */
export function ModChatLine({ notice }: { notice: ModNotice }) {
  const tone = modTone(notice.kind, notice.staff);
  return (
    <div className={`kt-room-line is-quiet is-mod is-${tone}`}>
      <span className="kt-room-line-ico" aria-hidden="true">
        <ModIcon kind={notice.kind} size={15} />
      </span>
      <span className="kt-room-line-text">
        <ModSentence notice={notice} />
      </span>
    </div>
  );
}
