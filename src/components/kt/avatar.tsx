import { UserRound } from "lucide-react";

/** Round member avatar with an initial fallback and an optional animated LIVE ring. */
export function Avatar({
  src,
  name,
  size = 44,
  live = false,
  className = "",
}: {
  src: string | null | undefined;
  name?: string | null | undefined;
  size?: number;
  live?: boolean;
  className?: string;
}) {
  const initial = (name ?? "").trim().charAt(0).toUpperCase();
  return (
    <span
      className={`kt-avatar ${live ? "kt-avatar-live" : ""} ${className}`}
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.38) }}
    >
      {src ? (
        <img src={src} alt="" loading="lazy" />
      ) : initial ? (
        <span aria-hidden="true">{initial}</span>
      ) : (
        <UserRound size={size * 0.5} />
      )}
    </span>
  );
}
