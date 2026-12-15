import { Suspense, lazy, useEffect, useState } from "react";

const LevelInfoSheet = lazy(() => import("./level-info"));

/**
 * Tapping any level badge opens the level guide. One capture listener serves every badge,
 * so badges inside buttons, links or the LIVE tap-to-like surface never trigger their parent.
 */
export function LevelInfoHost() {
  const [level, setLevel] = useState<number | null>(null);
  // Stays mounted after the first tap so the sheet can animate closed.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const badgeOf = (e: Event) =>
      e.target instanceof Element
        ? e.target.closest<HTMLElement>(".level-badge[data-level], [data-level-guide]")
        : null;
    const swallow = (e: Event) => {
      if (badgeOf(e)) e.stopPropagation();
    };
    const open = (e: MouseEvent) => {
      const badge = badgeOf(e);
      if (!badge) return;
      e.preventDefault();
      e.stopPropagation();
      setMounted(true);
      setLevel(Number(badge.dataset["level"] ?? badge.dataset["levelGuide"]) || 1);
    };
    document.addEventListener("pointerdown", swallow, true);
    document.addEventListener("pointerup", swallow, true);
    document.addEventListener("click", open, true);
    return () => {
      document.removeEventListener("pointerdown", swallow, true);
      document.removeEventListener("pointerup", swallow, true);
      document.removeEventListener("click", open, true);
    };
  }, []);
  if (!mounted) return null;
  return (
    <Suspense fallback={null}>
      <LevelInfoSheet level={level} onClose={() => setLevel(null)} />
    </Suspense>
  );
}
