import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Heart } from "lucide-react";
import { HEART_COLORS } from "@/lib/heart-colors";

export type LikeHeartsHandle = {
  /** Small hearts rising on the right; several are staggered so they never pile up. */
  float: (count?: number) => void;
  /** A big heart where the finger landed (stage coordinates). */
  tap: (x: number, y: number) => void;
};

type Floating = { id: number; dx: number; size: number; color: string };
type Tapped = { id: number; x: number; y: number; r: number };

let seq = 0;
const pick = () => HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)] ?? "#fe2c55";

/**
 * The LIVE like hearts live in their own component: a burst of taps only re-renders these few
 * hearts, never the whole room, which is what made them stutter on phones.
 */
export const LikeHearts = forwardRef<LikeHeartsHandle>(function LikeHearts(_props, ref) {
  const [floating, setFloating] = useState<Floating[]>([]);
  const [tapped, setTapped] = useState<Tapped[]>([]);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const later = (fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      fn();
    }, ms);
    timers.current.add(timer);
  };
  const one = () => {
    const id = ++seq;
    setFloating((list) => [
      ...list.slice(-16),
      {
        id,
        dx: Math.round(Math.random() * 56 - 28),
        size: 24 + Math.round(Math.random() * 8),
        color: pick(),
      },
    ]);
    later(() => setFloating((list) => list.filter((h) => h.id !== id)), 2100);
  };
  useImperativeHandle(ref, () => ({
    float(count = 1) {
      const n = Math.max(1, Math.min(5, count));
      for (let i = 0; i < n; i++) later(one, i * 150);
    },
    tap(x, y) {
      const id = ++seq;
      setTapped((list) => [
        ...list.slice(-6),
        { id, x, y, r: Math.round(Math.random() * 36 - 18) },
      ]);
      later(() => setTapped((list) => list.filter((h) => h.id !== id)), 900);
    },
  }));
  // Clear pending timers when the room closes.
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);
  return (
    <>
      <div className="kt-hearts" aria-hidden="true">
        {floating.map((h) => (
          <Heart
            key={h.id}
            fill="currentColor"
            style={{
              ["--dx" as string]: `${h.dx}px`,
              width: h.size,
              height: h.size,
              color: h.color,
            }}
          />
        ))}
      </div>
      <div className="kt-tap-hearts" aria-hidden="true">
        {tapped.map((h) => (
          <Heart
            key={h.id}
            fill="currentColor"
            style={{ left: h.x, top: h.y, ["--r" as string]: `${h.r}deg` }}
          />
        ))}
      </div>
    </>
  );
});
