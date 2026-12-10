/** TikTok's default picture: a white head and shoulders on light grey. */
function DefaultFace() {
  return (
    <svg className="kt-avatar-default" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="25" r="11" />
      <path d="M11 56c1.6-10.6 10.3-17 21-17s19.4 6.4 21 17a32 32 0 0 1-42 0Z" />
    </svg>
  );
}

/** Round member avatar with TikTok's grey default picture and an optional animated LIVE ring. */
export function Avatar({
  src,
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
  return (
    <span
      className={`kt-avatar ${src ? "" : "is-default"} ${live ? "kt-avatar-live" : ""} ${className}`}
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.38) }}
    >
      {src ? <img src={src} alt="" loading="lazy" /> : <DefaultFace />}
    </span>
  );
}
