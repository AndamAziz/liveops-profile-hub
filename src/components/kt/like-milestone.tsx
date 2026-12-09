import { useEffect, useMemo } from "react";
import { Heart } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { HEART_COLORS } from "@/lib/heart-colors";

/**
 * Every 100 of your own likes in a LIVE: a small pill by the like count ("You sent 100 likes")
 * with fine confetti bursting out of it, gone after a few seconds.
 */
export function LikeMilestone({ count, onDone }: { count: number; onDone: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    const timer = setTimeout(onDone, 2800);
    return () => clearTimeout(timer);
  }, [onDone]);
  const bits = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const angle = (i / 18) * Math.PI * 2 + Math.random() * 0.3;
        const dist = 34 + Math.random() * 30;
        return {
          x: Math.round(Math.cos(angle) * dist * 1.6),
          y: Math.round(Math.sin(angle) * dist),
          r: Math.round(Math.random() * 360),
          color: HEART_COLORS[i % HEART_COLORS.length],
          delay: Math.round(Math.random() * 120),
          round: i % 3 === 0,
        };
      }),
    [],
  );
  return (
    <div className="kt-like-milestone" role="status">
      <span className="kt-like-confetti" aria-hidden="true">
        {bits.map((b, i) => (
          <i
            key={i}
            className={b.round ? "is-round" : undefined}
            style={{
              ["--x" as string]: `${b.x}px`,
              ["--y" as string]: `${b.y}px`,
              ["--r" as string]: `${b.r}deg`,
              background: b.color,
              animationDelay: `${b.delay}ms`,
            }}
          />
        ))}
      </span>
      <Heart size={14} fill="currentColor" />
      <span>{t("You sent {n} likes").replace("{n}", count.toLocaleString())}</span>
    </div>
  );
}
