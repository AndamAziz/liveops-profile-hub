/** Kurd Tik logo: the golden 21-ray Kurdish sun with a red play button. */
export function BrandMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <img
      src={size > 96 ? "/icon-512.png?v=2" : "/icon-192.png?v=2"}
      width={size}
      height={size}
      alt="Kurd Tik"
      draggable={false}
      className={`kt-brand-mark ${className}`}
      style={{ borderRadius: Math.round(size * 0.27) }}
    />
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
