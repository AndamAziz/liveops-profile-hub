import { useI18n } from "@/lib/i18n";
import { Avatar } from "./avatar";

export type BlockedPerson = {
  id: string;
  name: string | null;
  username: string | null;
  avatar: string | null;
  /** Blocked from the LIVE (else only muted). */
  blocked: boolean;
  muted: boolean;
};

function actions(p: BlockedPerson): ("unblock" | "unmute")[] {
  const out: ("unblock" | "unmute")[] = [];
  if (p.blocked) out.push("unblock");
  if (p.muted) out.push("unmute");
  return out;
}

/** People blocked or muted, each with one-tap Unblock / Unmute (LIVE controls, Settings). */
export function BlockedPeople({
  people,
  busy,
  onUndo,
}: {
  people: BlockedPerson[];
  /** "<id>:<action>" while that answer is pending. */
  busy: string;
  onUndo: (id: string, action: "unblock" | "unmute") => void;
}) {
  const { t } = useI18n();
  if (!people.length) return <p className="kt-muted">{t("Nobody is blocked")}</p>;
  return (
    <ul className="kt-blocked-list">
      {people.map((p) => (
        <li key={p.id}>
          <Avatar src={p.avatar} name={p.name} size={36} />
          <span className="kt-blocked-who">
            <bdi className="kt-name">{p.name || p.username || "—"}</bdi>
            <small>
              {p.blocked ? t("Blocked") : t("Muted")}
              {p.username ? ` · @${p.username}` : ""}
            </small>
          </span>
          {actions(p).map((a) => (
            <button
              key={a}
              type="button"
              className="kt-btn kt-btn-ghost kt-btn-sm"
              disabled={busy === `${p.id}:${a}`}
              onClick={() => onUndo(p.id, a)}
            >
              {t(a === "unblock" ? "Unblock" : "Unmute")}
            </button>
          ))}
        </li>
      ))}
    </ul>
  );
}
