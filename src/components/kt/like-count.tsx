import { useSyncExternalStore } from "react";
import type { LikeCount } from "@/lib/like-batch";
import { compactNumber } from "@/lib/video-queries";

/** The LIVE's like count; only this text re-renders on a tap or someone's like signal. */
export function LikeCountText({ count, locale }: { count: LikeCount; locale: string }) {
  const value = useSyncExternalStore(count.subscribe, count.get, count.get);
  return <>{compactNumber(value, locale)}</>;
}
