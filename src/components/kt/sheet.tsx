import type { ReactNode } from "react";
import { Drawer as DrawerPrimitive } from "vaul";

/** Bottom sheet styled for the dark Kurd Tik surfaces (comments, share, gifts). */
export function Sheet({
  open,
  onOpenChange,
  title,
  children,
  className = "",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <DrawerPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DrawerPrimitive.Portal>
        <DrawerPrimitive.Overlay className="kt-sheet-overlay" />
        <DrawerPrimitive.Content className={`kt-sheet ${className}`}>
          <div className="kt-sheet-handle" />
          <DrawerPrimitive.Title className="kt-sheet-title">{title}</DrawerPrimitive.Title>
          <DrawerPrimitive.Description className="sr-only">Kurd Tik</DrawerPrimitive.Description>
          <div className="kt-sheet-body">{children}</div>
        </DrawerPrimitive.Content>
      </DrawerPrimitive.Portal>
    </DrawerPrimitive.Root>
  );
}
