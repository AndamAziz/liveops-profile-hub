import { Sun } from "lucide-react";
export function Brand({ admin = true }: { admin?: boolean }) {
  return (
    <div className="brand">
      <span className="brand-mark">
        <Sun size={23} strokeWidth={2.4} />
      </span>
      <span>Kurd Tik{admin && <span className="brand-admin">ADMIN CONSOLE</span>}</span>
    </div>
  );
}
