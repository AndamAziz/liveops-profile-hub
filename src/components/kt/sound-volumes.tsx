import { Music2, X } from "lucide-react";
import { soundName, type SoundChoice } from "@/lib/sounds-schemas";
import { useI18n } from "@/lib/i18n";

/** "♫ Add sound", or the chosen sound's name with × to take it off (TikTok's sound pill). */
export function SoundPill({
  choice,
  onOpen,
  onClear,
  disabled = false,
}: {
  choice: SoundChoice | null;
  onOpen: () => void;
  onClear: () => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className={`kt-sound-pill ${choice ? "is-on" : ""}`}>
      <button type="button" className="kt-sound-pill-main" disabled={disabled} onClick={onOpen}>
        <Music2 size={15} />
        <span dir="auto">
          {choice ? soundName(choice.sound, t("Original sound")) : t("Add sound")}
        </span>
      </button>
      {choice && (
        <button
          type="button"
          className="kt-sound-pill-x"
          aria-label={t("Remove sound")}
          disabled={disabled}
          onClick={onClear}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

export type Volumes = { original: number; added: number };

/** Volume of the post's own sound and of the added sound (0–200%, mixed by the server). */
export function SoundVolumes({
  value,
  onChange,
  showOriginal,
  disabled = false,
}: {
  value: Volumes;
  onChange: (v: Volumes) => void;
  showOriginal: boolean;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const rows: [keyof Volumes, string][] = showOriginal
    ? [
        ["original", "Original sound"],
        ["added", "Added sound"],
      ]
    : [["added", "Added sound"]];
  return (
    <div className="kt-volumes">
      {rows.map(([key, label]) => (
        <label key={key} className="kt-volume">
          <span>
            {t(label)} <em>{Math.round(value[key] * 100)}%</em>
          </span>
          <input
            type="range"
            min={0}
            max={200}
            step={5}
            disabled={disabled}
            value={Math.round(value[key] * 100)}
            onChange={(e) => onChange({ ...value, [key]: Number(e.target.value) / 100 })}
          />
        </label>
      ))}
    </div>
  );
}
