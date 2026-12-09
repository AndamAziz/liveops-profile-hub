import { badgeForLevel } from "@/lib/phase2-schemas";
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
  const group = badgeForLevel(value);
  // The colour changes every five levels (lb-s1 … lb-s10), levels 40–49 share TikTok's
  // shining purple (lb-tt) and 50 is black with a gold rim; the gem shape changes every ten.
  const shade =
    value > 50
      ? ""
      : value >= 40 && value <= 49
        ? " lb-tt"
        : ` lb-s${Math.max(1, Math.ceil(value / 5))}`;
  return (
    <span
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
