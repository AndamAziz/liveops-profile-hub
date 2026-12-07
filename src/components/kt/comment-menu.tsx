import { useState } from "react";
import {
  ChevronRight,
  Flag,
  Languages,
  LoaderCircle,
  MessageCircleMore,
  Settings2,
} from "lucide-react";
import { community } from "@/lib/community.functions";
import { useI18n } from "@/lib/i18n";
import type { LiveSnapshot } from "@/lib/phase3-schemas";
import { DisplayName } from "./display-name";

type RoomMessage = LiveSnapshot["messages"][number];

const REASONS = [
  "Spam",
  "Harassment or bullying",
  "Hate speech",
  "Sexual content",
  "Other",
] as const;

/** TikTok-style comment menu: reply, translate, +1 copy to send, manage (moderators) and report. */
export function CommentMenu({
  message,
  roomId,
  own,
  canReply,
  canSend,
  canManage,
  translated,
  onReply,
  onTranslate,
  onSendCopy,
  onManage,
  onClose,
}: {
  message: RoomMessage;
  roomId: string;
  own: boolean;
  canReply: boolean;
  canSend: boolean;
  canManage: boolean;
  translated: boolean;
  onReply: () => void;
  onTranslate: () => void;
  onSendCopy: () => Promise<void>;
  onManage: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [reporting, setReporting] = useState(false);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");

  async function report(reason: string) {
    setBusy(reason);
    setNote("");
    try {
      await community({
        data: {
          op: "report",
          target: message.user_id,
          room: roomId,
          reason,
          details: `LIVE comment: ${message.body}`.slice(0, 2000),
        },
      });
      setNote(t("Report sent"));
      setReporting(false);
    } catch {
      setNote(t("Try again"));
    } finally {
      setBusy("");
    }
  }

  if (reporting)
    return (
      <div className="kt-cmenu">
        <p className="kt-cmenu-hint">{t("Why are you reporting this comment?")}</p>
        {REASONS.map((r) => (
          <button key={r} type="button" disabled={Boolean(busy)} onClick={() => void report(r)}>
            <span>{t(r)}</span>
            {busy === r ? (
              <LoaderCircle className="spinner" size={18} />
            ) : (
              <ChevronRight size={18} />
            )}
          </button>
        ))}
      </div>
    );

  return (
    <div className="kt-cmenu">
      {canReply && (
        <button type="button" onClick={onReply}>
          <MessageCircleMore size={22} />
          <span>
            {t("Reply to")}{" "}
            <b>
              <DisplayName name={message.name} />
            </b>
          </span>
        </button>
      )}
      <button type="button" onClick={onTranslate}>
        <Languages size={22} />
        <span>{t(translated ? "Show original" : "Translate")}</span>
      </button>
      {canSend && (
        <button
          type="button"
          disabled={busy === "copy"}
          onClick={async () => {
            setBusy("copy");
            try {
              await onSendCopy();
              onClose();
            } catch (e) {
              setNote(e instanceof Error ? t(e.message) : t("Try again"));
            } finally {
              setBusy("");
            }
          }}
        >
          {busy === "copy" ? (
            <LoaderCircle className="spinner" size={22} />
          ) : (
            <b className="kt-cmenu-plus">+1</b>
          )}
          <span>{t("Copy to send")}</span>
        </button>
      )}
      {canManage && (
        <button type="button" onClick={onManage}>
          <Settings2 size={22} />
          <span>{t("Manage comment")}</span>
        </button>
      )}
      {!own && (
        <>
          <hr />
          <button type="button" className="is-danger" onClick={() => setReporting(true)}>
            <Flag size={22} />
            <span>{t("Report")}</span>
            <ChevronRight size={18} className="kt-cmenu-end" />
          </button>
        </>
      )}
      {note && (
        <p className="kt-cmenu-note" role="status">
          {note}
        </p>
      )}
    </div>
  );
}
