import { badgeForLevel } from "@/lib/phase2-schemas";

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
  royal: (
    <>
      <path d="M8 .8 14.5 4.5v7L8 15.2 1.5 11.5v-7Z" />
      <path d="M8 3.5 12 10H4Z" className="lb-facet" />
    </>
  ),
};

export function LevelBadge({ level }: { level: number | null }) {
  const value = level ?? 1;
  const group = badgeForLevel(value);
  return (
    <span
      className={`level-badge badge-${group}`}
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
