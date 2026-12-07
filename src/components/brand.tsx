import { useId } from "react";

/**
 * Kurd Tik logo: a bold "K" whose open side holds a play button — Kurdish creators, on air.
 * The geometry matches public/icon.svg.
 */
export const BRAND_K =
  "M14.2 11c1.77 0 3.2 1.43 3.2 3.2v6.1l10.4-10a3.2 3.2 0 1 1 4.44 4.62L22.6 24l9.64 9.08a3.2 3.2 0 1 1-4.4 4.65L17.4 27.8v6.1a3.2 3.2 0 1 1-6.4 0V14.2c0-1.77 1.43-3.2 3.2-3.2z";
export const BRAND_PLAY =
  "M29.2 19.6v8.8c0 .9 1 1.4 1.7.9l6.2-4.4c.6-.45.6-1.35 0-1.8l-6.2-4.4c-.7-.5-1.7 0-1.7.9z";

export function BrandMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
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
        <radialGradient id={`s${id}`} cx=".25" cy=".15" r=".9">
          <stop offset="0" stopColor="#fff" stopOpacity=".28" />
          <stop offset=".6" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill={`url(#g${id})`} />
      <rect width="48" height="48" rx="13" fill={`url(#s${id})`} />
      <path d={BRAND_K} fill="#fff" />
      <path d={BRAND_PLAY} fill="#fff" />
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
