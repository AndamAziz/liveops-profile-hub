import { StageEmoji } from "./stage-emoji";
import { useI18n } from "@/lib/i18n";
import { REACTION_NAMES, REACTION_ROWS, type StageReaction } from "@/lib/stage-reactions";

/** The emoji rows at the top of Room controls / My seat: a tap sends that reaction. */
export function ReactionPicker({ onPick }: { onPick: (reaction: StageReaction) => void }) {
  const { t } = useI18n();
  return (
    <div className="kt-react-pick" role="group" aria-label={t("Reactions")} data-no-swipe>
      <p className="kt-react-pick-title">{t("Reactions")}</p>
      {REACTION_ROWS.map((row) => (
        <div key={row.id} className="kt-react-pick-row">
          {row.keys.map((key) => (
            <button
              key={key}
              type="button"
              title={t(REACTION_NAMES[key])}
              aria-label={t(REACTION_NAMES[key])}
              onClick={() => onPick(key)}
            >
              <StageEmoji kind={key} />
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

/** A reaction on the stage: pops in by the person's name, moves, and fades after 3.2s. */
export function ReactBubble({
  emoji,
  className = "",
}: {
  emoji: StageReaction;
  className?: string;
}) {
  return (
    <span className={`kt-react ${className}`} aria-hidden="true">
      <StageEmoji kind={emoji} />
    </span>
  );
}
