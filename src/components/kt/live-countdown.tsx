import { useEffect, useState } from "react";
import { takeCountdown } from "@/lib/live-device";

/**
 * TikTok-style 3-2-1 shown to the host right after Go LIVE, over the stage while the
 * media connection starts. It shows once per Go LIVE and never blocks taps.
 */
export function LiveCountdown({ roomId }: { roomId: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (takeCountdown(roomId)) setN(3);
  }, [roomId]);
  useEffect(() => {
    if (n <= 0) return;
    const timer = setTimeout(() => setN(n - 1), 1000);
    return () => clearTimeout(timer);
  }, [n]);
  if (n <= 0) return null;
  return (
    <div className="kt-countdown" role="status" aria-live="assertive">
      <span key={n}>{n}</span>
    </div>
  );
}
