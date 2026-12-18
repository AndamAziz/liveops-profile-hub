import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useRoomLayer } from "@/lib/room-layer";

/**
 * Opens a sound's page, TikTok style (the spinning disc and the ♫ line under a post): inside a
 * LIVE it opens in the layer over the room, so the LIVE keeps playing. Without a sound that can
 * be used it is plain text.
 */
export function SoundLink({
  sound,
  className,
  label,
  onOpen,
  children,
}: {
  sound: { id: string; usable?: boolean } | null | undefined;
  className?: string;
  label?: string;
  /** Runs first (the story viewer closes itself). */
  onOpen?: () => void;
  children: ReactNode;
}) {
  const layer = useRoomLayer();
  if (!sound || sound.usable === false) return <div className={className}>{children}</div>;
  if (layer)
    return (
      <button
        type="button"
        className={className}
        aria-label={label}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onOpen?.();
          layer.open({ kind: "sound", id: sound.id });
        }}
      >
        {children}
      </button>
    );
  return (
    <Link
      to="/sound/$soundId"
      params={{ soundId: sound.id }}
      className={className}
      aria-label={label}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onOpen?.();
      }}
    >
      {children}
    </Link>
  );
}
