import { useId } from "react";

/** Kurd Tik logo: a play mark inside the rising Kurdish sun, on the brand gradient. */
export function BrandMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return {
      x1: 24 + Math.cos(a) * 14.5,
      y1: 24 + Math.sin(a) * 14.5,
      x2: 24 + Math.cos(a) * 18.5,
      y2: 24 + Math.sin(a) * 18.5,
    };
  });
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="Kurd Tik"
    >
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff2e63" />
          <stop offset=".55" stopColor="#ff6a3d" />
          <stop offset="1" stopColor="#ffc53d" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill={`url(#g${id})`} />
      <g stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity=".85">
        {rays.map((r, i) => (
          <line key={i} {...r} />
        ))}
      </g>
      <circle cx="24" cy="24" r="11" fill="#fff" opacity=".18" />
      <path
        d="M20.5 17.6v12.8c0 .8.9 1.3 1.6.9l10-6.4c.6-.4.6-1.3 0-1.7l-10-6.4c-.7-.5-1.6 0-1.6.8z"
        fill="#fff"
      />
    </svg>
  );
}

export function Brand({ admin = false }: { admin?: boolean }) {
  return (
    <div className="brand">
      <BrandMark size={38} />
      <span>
        <span className="kt-wordmark">
          Kurd<span>Tik</span>
        </span>
        {admin && <span className="brand-admin">ADMIN CONSOLE</span>}
      </span>
    </div>
  );
}
