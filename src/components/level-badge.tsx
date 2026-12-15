import { badgeForLevel } from "@/lib/phase2-schemas";
import { HIGH_LEVEL_COLORS, levelColors } from "@/lib/levels";
import { useHiddenLevels } from "@/components/kt/verified";

/** Gem shapes per level group, drawn for Kurd Tik: copper, silver, gold, diamond, royal. */
const GEMS: Record<string, React.ReactNode> = {
  bronze: <path d="M8 1.5 14 13H2Z" />,
  silver: <path d="M8 1 15 8 8 15 1 8Z" />,
  gold: (
    <>
      <path d="M8 1 14.5 6 8 15 1.5 6Z" />
      <path d="M1.5 6h13M8 1 5 6l3 9 3-9Z" className="lb-facet" />
    </>
  ),
  diamond: (
    <>
      <path d="M4 2h8l3 4-7 9-7-9Z" />
      <path d="M1 6h14M4 2l1.5 4L8 15l2.5-9L12 2" className="lb-facet" />
    </>
  ),
  legend: (
    <>
      <path d="M1.5 5.5 4.8 8 8 2.2 11.2 8l3.3-2.5-1.6 8.3H3.1Z" />
      <path d="M3.1 13.8h9.8M8 2.2v11.6" className="lb-facet" />
    </>
  ),
  // Levels 51–60: a faceted star.
  mythic: (
    <>
      <path d="M8 .9 10 5.6 15.1 6 11.2 9.3 12.4 14.4 8 11.7 3.6 14.4 4.8 9.3.9 6 6 5.6Z" />
      <path d="M8 .9v10.8M.9 6l7.1 5.7L15.1 6" className="lb-facet" />
    </>
  ),
  // Levels 61–69: a winged diamond.
  supreme: (
    <>
      <path d="M8 2.2 11 6.4 8 14 5 6.4Z" />
      <path d="M5.6 5.2C3.6 4.2 1.8 4.4.6 5.6c1.4.3 2.6 1.1 3.4 2.6M10.4 5.2c2-1 3.8-.8 5 .4-1.4.3-2.6 1.1-3.4 2.6" />
      <path d="M5 6.4h6M8 2.2v11.8" className="lb-facet" />
    </>
  ),
  royal: (
    <>
      <path d="M8 .8 14.5 4.5v7L8 15.2 1.5 11.5v-7Z" />
      <path d="M8 3.5 12 10H4Z" className="lb-facet" />
    </>
  ),
};

/**
 * Tapping a badge opens the level guide (see LevelInfoHost). With `userId`, the badge is left
 * out when that person turned "Show my level" off in Settings.
 */
export function LevelBadge({
  level,
  userId,
}: {
  level: number | null | undefined;
  userId?: string | null | undefined;
}) {
  const hidden = useHiddenLevels(Boolean(userId));
  if (userId && hidden?.has(userId)) return null;
  const value = level ?? 1;
  // Levels 51–69 each have their own colour (HIGH_LEVEL_COLORS) on a star (51–60) or a
  // winged diamond (61–69); 70+ is the owner's golden crown.
  const high = HIGH_LEVEL_COLORS[value];
  const group = high ? (value <= 60 ? "mythic" : "supreme") : badgeForLevel(value);
  // The colour changes every five levels (lb-s1 … lb-s10), levels 40–49 share TikTok's
  // shining purple (lb-tt) and 50 is black with a gold rim; the gem shape changes every ten.
  const shade = high
    ? ` lb-hi${value === 69 ? " lb-69" : ""}`
    : value > 50
      ? ""
      : value >= 40 && value <= 49
        ? " lb-tt"
        : ` lb-s${Math.max(1, Math.ceil(value / 5))}`;
  const style = high
    ? ({
        "--lb-bg": `linear-gradient(135deg, ${high[0]}, ${high[1]})`,
        "--lb-gem": high[2],
        "--lb-glow": high[1],
        color: high[3],
      } as React.CSSProperties)
    : undefined;
  return (
    <span
      style={style}
      className={`level-badge badge-${group}${shade}`}
      data-level={value}
      title={`${group} · Level ${value}`}
      aria-label={`${group} level ${value}`}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        {GEMS[group]}
      </svg>
      {value}
    </span>
  );
}

/** The level's gem on its own, large (TikTok's level card on the person card). */
export function LevelGem({ level, size = 40 }: { level: number; size?: number }) {
  const value = Math.max(1, Math.floor(level));
  const group = HIGH_LEVEL_COLORS[value]
    ? value <= 60
      ? "mythic"
      : "supreme"
    : badgeForLevel(value);
  const [dark, light] = levelColors(value);
  const id = `lg-${value}`;
  return (
    <svg className="kt-level-gem" viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      <g fill={`url(#${id})`}>{GEMS[group]}</g>
    </svg>
  );
}
