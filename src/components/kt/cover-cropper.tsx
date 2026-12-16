import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Move, X, ZoomIn, ZoomOut } from "lucide-react";
import {
  MAX_ZOOM,
  clampView,
  panView,
  placement,
  startView,
  zoomView,
  type CoverSource,
  type CoverView,
} from "@/lib/cover-crop";
import { useI18n } from "@/lib/i18n";

/**
 * Full-screen cropper for the cover photo: a fixed 3:1 frame (the standard cover shape) over
 * the photo; drag to move, pinch / mouse wheel / slider to zoom. Save hands back the view,
 * which the caller renders at 1500x500.
 */
export function CoverCropper({
  source,
  busy,
  error,
  onCancel,
  onSave,
}: {
  source: CoverSource;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onSave: (view: CoverView) => void;
}) {
  const { t } = useI18n();
  const { width: w, height: h } = source;
  const [view, setView] = useState<CoverView>(() => startView(w, h));
  const [frameW, setFrameW] = useState(0);
  const frame = useRef<HTMLDivElement>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => setFrameW(el.getBoundingClientRect().width);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && !busy && onCancel();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [busy, onCancel]);

  // Wheel zoom (computers) needs a non-passive listener to keep the page from scrolling.
  useEffect(() => {
    const el = frame.current?.parentElement;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const fw = frame.current?.getBoundingClientRect();
      if (!fw?.width) return;
      setView((v) =>
        zoomView(
          v,
          Math.exp(-e.deltaY * 0.0015),
          w,
          h,
          fw.width,
          e.clientX - fw.left,
          e.clientY - fw.top,
        ),
      );
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [w, h]);

  function frameXY(x: number, y: number) {
    const r = frame.current?.getBoundingClientRect();
    return r ? { x: x - r.left, y: y - r.top, fw: r.width } : { x, y, fw: frameW };
  }

  function down(e: React.PointerEvent) {
    if (busy) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pinch.current = null;
  }

  function move(e: React.PointerEvent) {
    const p = pointers.current;
    const last = p.get(e.pointerId);
    if (!last) return;
    const next = { x: e.clientX, y: e.clientY };
    if (p.size >= 2) {
      p.set(e.pointerId, next);
      const [a, b] = [...p.values()];
      if (!a || !b) return;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = frameXY((a.x + b.x) / 2, (a.y + b.y) / 2);
      if (pinch.current && dist > 0 && mid.fw) {
        const f = dist / pinch.current;
        setView((v) => zoomView(v, f, w, h, mid.fw, mid.x, mid.y));
      }
      pinch.current = dist;
      return;
    }
    p.set(e.pointerId, next);
    const fw = frameXY(0, 0).fw;
    if (fw) setView((v) => panView(v, next.x - last.x, next.y - last.y, w, h, fw));
  }

  function up(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    pinch.current = null;
  }

  const place = frameW ? placement(view, w, h, frameW) : null;

  return createPortal(
    <div className="kt-crop" role="dialog" aria-modal="true" aria-label={t("Crop cover photo")}>
      <header className="kt-crop-head">
        <button
          type="button"
          className="kt-crop-x"
          aria-label={t("Cancel")}
          disabled={busy}
          onClick={onCancel}
        >
          <X size={22} />
        </button>
        <h2>{t("Crop cover photo")}</h2>
        <button
          type="button"
          className="kt-crop-save"
          disabled={busy}
          onClick={() => onSave(clampView(viewRef.current, w, h))}
        >
          {busy ? <Loader2 size={17} className="kt-cover-spin" /> : t("Save")}
        </button>
      </header>
      <div
        className="kt-crop-stage"
        data-no-swipe
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <div className="kt-crop-frame" ref={frame}>
          <img
            src={source.url}
            alt=""
            draggable={false}
            style={
              place
                ? {
                    left: `${place.left}px`,
                    top: `${place.top}px`,
                    width: `${place.width}px`,
                    height: `${place.height}px`,
                  }
                : { visibility: "hidden" }
            }
          />
          <i className="kt-crop-grid" aria-hidden />
        </div>
      </div>
      <footer className="kt-crop-foot">
        <p className="kt-crop-hint">
          <Move size={15} />
          {t("Drag to move, pinch or slide to zoom")}
        </p>
        <label className="kt-crop-zoom">
          <ZoomOut size={18} />
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={view.zoom}
            aria-label={t("Zoom")}
            disabled={busy}
            onChange={(e) => {
              const z = Number(e.target.value);
              setView((v) => zoomView(v, z / v.zoom, w, h, frameW || 300));
            }}
          />
          <ZoomIn size={18} />
        </label>
        {error && <p className="kt-error kt-crop-error">{error}</p>}
      </footer>
    </div>,
    document.body,
  );
}
