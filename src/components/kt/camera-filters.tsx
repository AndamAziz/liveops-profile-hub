import { useEffect, useRef, useState } from "react";
import {
  Ban,
  CircleDot,
  EyeOff,
  FlipHorizontal2,
  Flower2,
  Heart,
  Palette,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  SunDim,
  Tv,
  Wand2,
  Zap,
} from "lucide-react";
import {
  DEFAULT_BRIGHT,
  DEFAULT_SMOOTH,
  setCameraLook,
  useCameraLook,
  type BeautyLevel,
} from "@/lib/beauty";
import {
  DEFAULT_INTENSITY,
  FILTER_GROUPS,
  filterGroup,
  filtersOf,
  paintColor,
  type ColorFilter,
  type FilterGroup,
} from "@/lib/color-filters";
import { CAMERA_FX, type CameraFx } from "@/lib/camera-fx";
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

const GROUP_LABEL: Record<FilterGroup, string> = {
  portrait: "Portrait",
  landscape: "Landscape",
  food: "Food",
  vibe: "Vibe",
};

const COLOR_LABEL: Record<ColorFilter, string> = {
  none: "Normal",
  fair: "Fair",
  rosy: "Rosy",
  peach: "Peach",
  milk: "Milk tea",
  honey: "Honey",
  porcelain: "Porcelain",
  warm: "Warm",
  cool: "Cool",
  pink: "Pink",
  soft: "Soft",
  vivid: "Vivid",
  fresh: "Fresh",
  sky: "Sky",
  forest: "Forest",
  sunset: "Sunset",
  golden: "Golden hour",
  ocean: "Ocean",
  autumn: "Autumn",
  crisp: "Crisp",
  tasty: "Tasty",
  sweet: "Sweet",
  cafe: "Café",
  juicy: "Juicy",
  vintage: "Vintage",
  moody: "Moody",
  bw: "B&W",
  film: "Film",
  retro: "Retro",
  noir: "Noir",
  sepia: "Sepia",
  cinema: "Cinema",
  dream: "Dreamy",
  neon: "Neon",
  lavender: "Lavender",
  faded: "Faded",
  cyber: "Cyber",
  y2k: "Y2K",
  night: "Night",
};

const FX: Record<CameraFx, { label: string; icon: React.ReactNode }> = {
  none: { label: "None", icon: <Ban size={20} /> },
  sparkle: { label: "Sparkle", icon: <Sparkles size={20} /> },
  hearts: { label: "Hearts", icon: <Heart size={20} /> },
  snow: { label: "Snow", icon: <Snowflake size={20} /> },
  bokeh: { label: "Bokeh", icon: <CircleDot size={20} /> },
  petals: { label: "Petals", icon: <Flower2 size={20} /> },
  stars: { label: "Stars", icon: <Star size={20} /> },
  mirror: { label: "Mirror", icon: <FlipHorizontal2 size={20} /> },
  glitch: { label: "Glitch", icon: <Zap size={20} /> },
  leak: { label: "Light leak", icon: <SunDim size={20} /> },
  vhs: { label: "VHS", icon: <Tv size={20} /> },
};

/**
 * A small preview of a colour filter: a little scene (sky, sun, hills and a face) painted
 * through the very same recipe the camera uses, so what you see is what viewers get.
 */
function FilterSwatch({ kind }: { kind: ColorFilter }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const w = c.width;
    const h = c.height;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#5aa9e6");
    sky.addColorStop(0.55, "#bfe0f5");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(w * 0.8, h * 0.2, w * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5f9e4a";
    ctx.beginPath();
    ctx.ellipse(w * 0.2, h * 1.02, w * 0.6, h * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3f7d3a";
    ctx.beginPath();
    ctx.ellipse(w * 0.95, h * 1.05, w * 0.5, h * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    // A face with dark hair.
    ctx.fillStyle = "#2b1d16";
    ctx.beginPath();
    ctx.ellipse(w * 0.42, h * 0.5, w * 0.22, h * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f1c4a3";
    ctx.beginPath();
    ctx.ellipse(w * 0.42, h * 0.56, w * 0.16, h * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e0566f";
    ctx.fillRect(w * 0.18, h * 0.8, w * 0.48, h * 0.2);
    paintColor(ctx, kind, w, h, DEFAULT_INTENSITY);
  }, [kind]);
  return <canvas ref={ref} width={92} height={92} aria-hidden="true" />;
}

/** TikTok's thin slider with the value beside it. */
function LookSlider({
  label,
  value,
  fallback,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  fallback: number;
  disabled: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <label className="kt-filter-slider">
      <span>{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={() => onChange(fallback)}
        style={{ "--v": `${value}%` } as React.CSSProperties}
      />
      <b>{value}</b>
    </label>
  );
}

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
export type FilterPart = "beauty" | "color" | "masks";

export function CameraFilters({
  disabled,
  only,
}: {
  disabled: boolean;
  /** Show one part only (the Go LIVE preview opens each from its own tool button). */
  only?: FilterPart;
}) {
  const { t } = useI18n();
  const look = useCameraLook();
  const [group, setGroup] = useState<FilterGroup>(() => filterGroup(look.filter));
  const show = (p: FilterPart) => !only || only === p;
  return (
    <div
      className={`kt-filters${only ? " is-one" : ""}`}
      data-no-swipe
      aria-disabled={disabled || undefined}
    >
      {show("beauty") && (
        <>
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
          {look.beauty !== "off" && (
            <div className="kt-filter-sliders">
              <LookSlider
                label={t("Smooth")}
                value={look.smooth}
                fallback={DEFAULT_SMOOTH}
                disabled={disabled}
                onChange={(smooth) => setCameraLook({ smooth })}
              />
              <LookSlider
                label={t("Brighten")}
                value={look.bright}
                fallback={DEFAULT_BRIGHT}
                disabled={disabled}
                onChange={(bright) => setCameraLook({ bright })}
              />
            </div>
          )}
        </>
      )}
      {show("color") && (
        <>
          <p className="kt-filters-title">
            <Palette size={14} /> {t("Filters")}
          </p>
          <div className="kt-filter-tabs" role="tablist" aria-label={t("Filters")}>
            {FILTER_GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                role="tab"
                aria-selected={group === g}
                className={group === g ? "is-on" : ""}
                onClick={() => setGroup(g)}
              >
                {t(GROUP_LABEL[g])}
              </button>
            ))}
          </div>
          <div
            className="kt-filters-row is-colors"
            role="radiogroup"
            aria-label={t(GROUP_LABEL[group])}
          >
            {filtersOf(group).map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={look.filter === c}
                className={`kt-filter ${look.filter === c ? "is-on" : ""}`}
                disabled={disabled}
                onClick={() => setCameraLook({ filter: c })}
              >
                <i aria-hidden="true">
                  {c === "none" ? <Ban size={18} /> : <FilterSwatch kind={c} />}
                </i>
                <span>{t(COLOR_LABEL[c])}</span>
              </button>
            ))}
          </div>
          {look.filter !== "none" && (
            <div className="kt-filter-sliders">
              <LookSlider
                label={t(COLOR_LABEL[look.filter])}
                value={look.intensity}
                fallback={DEFAULT_INTENSITY}
                disabled={disabled}
                onChange={(intensity) => setCameraLook({ intensity })}
              />
            </div>
          )}
        </>
      )}
      {show("masks") && (
        <>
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
          <p className="kt-filters-title">
            <Sparkles size={14} /> {t("Effects")}
          </p>
          <div className="kt-filters-row is-fx" role="radiogroup" aria-label={t("Effects")}>
            {CAMERA_FX.map((f) => (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={look.fx === f}
                className={`kt-filter ${look.fx === f ? "is-on" : ""}`}
                disabled={disabled}
                onClick={() => setCameraLook({ fx: f })}
              >
                <i>{FX[f].icon}</i>
                <span>{t(FX[f].label)}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
