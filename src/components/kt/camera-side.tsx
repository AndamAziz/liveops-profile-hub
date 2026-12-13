import { SwitchCamera, UserRound } from "lucide-react";
import type { Facing } from "@/lib/camera-facing";
import { useI18n } from "@/lib/i18n";

/**
 * Front or back camera, chosen before the camera opens (TikTok asks the same when you start):
 * the choice is remembered and the camera opens on that side from its first frame.
 */
export function CameraSidePick({
  value,
  onPick,
  className = "",
}: {
  value: Facing;
  onPick: (f: Facing) => void;
  className?: string;
}) {
  const { t } = useI18n();
  const sides: { f: Facing; label: string; icon: React.ReactNode }[] = [
    { f: "user", label: "Front camera", icon: <UserRound size={16} /> },
    { f: "environment", label: "Back camera", icon: <SwitchCamera size={16} /> },
  ];
  return (
    <div
      className={`kt-camside ${className}`}
      role="radiogroup"
      aria-label={t("Choose a camera")}
      data-no-swipe
    >
      {sides.map((s) => (
        <button
          key={s.f}
          type="button"
          role="radio"
          aria-checked={value === s.f}
          className={value === s.f ? "is-on" : ""}
          onClick={() => onPick(s.f)}
        >
          {s.icon}
          <span>{t(s.label)}</span>
        </button>
      ))}
    </div>
  );
}
