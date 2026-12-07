/** Kurd Tik logo: the map of Kurdistan in the flag's colours with the golden sun. */
export function BrandMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <img
      src={size > 96 ? "/icon-512.png" : "/icon-192.png"}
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
