import { useEffect, useRef } from "react";
import { Ban, EyeOff, Sparkles, Sun, Wand2 } from "lucide-react";
import { setCameraLook, useCameraLook, type BeautyLevel } from "@/lib/beauty";
import { CAMERA_MASKS, drawMask, type CameraMask } from "@/lib/camera-masks";
import { useI18n } from "@/lib/i18n";

const BEAUTY: { level: BeautyLevel; label: string; icon: React.ReactNode }[] = [
  { level: "off", label: "Off", icon: <Ban size={18} /> },
  { level: "natural", label: "Natural", icon: <Sparkles size={18} /> },
  { level: "glow", label: "Glow", icon: <Sun size={18} /> },
];

const MASK_LABEL: Record<CameraMask, string> = {
  none: "None",
  sun: "Sun",
  panda: "Panda",
  cat: "Cat",
  cool: "Cool",
  blur: "Blur",
};

/** A small picture of the mask itself, drawn with the same art the camera uses. */
function MaskPreview({ kind }: { kind: CameraMask }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    drawMask(ctx, kind, { x: 32, y: 32, r: 25, roll: 0, blink: 0, jaw: 0.15 });
  }, [kind]);
  if (kind === "none") return <Ban size={20} />;
  if (kind === "blur") return <EyeOff size={20} />;
  return <canvas ref={ref} width={64} height={64} aria-hidden="true" />;
}

/**
 * Camera filters (room Settings): the beauty look (Natural is the default, Glow brightens and
 * smooths the face itself) and fun masks that cover the face, so people can turn the camera on
 * without showing who they are. Remembered on this device.
 */
export function CameraFilters({ disabled }: { disabled: boolean }) {
  const { t } = useI18n();
  const look = useCameraLook();
  return (
    <div className="kt-filters" data-no-swipe aria-disabled={disabled || undefined}>
      <p className="kt-filters-title">
        <Wand2 size={14} /> {t("Beauty")}
      </p>
      <div className="kt-filters-row" role="radiogroup" aria-label={t("Beauty")}>
        {BEAUTY.map((b) => (
          <button
            key={b.level}
            type="button"
            role="radio"
            aria-checked={look.beauty === b.level}
            className={`kt-filter ${look.beauty === b.level ? "is-on" : ""} ${b.level === "glow" ? "is-special" : ""}`}
            disabled={disabled}
            onClick={() => setCameraLook({ beauty: b.level })}
          >
            <i>{b.icon}</i>
            <span>{t(b.label)}</span>
          </button>
        ))}
      </div>
      <p className="kt-filters-title">
        <EyeOff size={14} /> {t("Fun masks")}
      </p>
      <div className="kt-filters-row is-masks" role="radiogroup" aria-label={t("Fun masks")}>
        {CAMERA_MASKS.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={look.mask === m}
            className={`kt-filter ${look.mask === m ? "is-on" : ""}`}
            disabled={disabled}
            onClick={() => setCameraLook({ mask: m })}
          >
            <i>
              <MaskPreview kind={m} />
            </i>
            <span>{t(MASK_LABEL[m])}</span>
          </button>
        ))}
      </div>
      {look.mask !== "none" && (
        <p className="kt-filters-note">{t("Your face stays hidden while a mask is on")}</p>
      )}
    </div>
  );
}
