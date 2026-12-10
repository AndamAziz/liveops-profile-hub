import { useLayoutEffect, useRef } from "react";

/** One window listener for every fitted line. */
const fits = new Set<() => void>();
let frame = 0;
function refitAll() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => fits.forEach((f) => f()));
}

/** Width of the content, measured on one line (scrollWidth also counts what overflows). */
const over = (el: HTMLElement) => el.scrollWidth - el.clientWidth;

/**
 * Fits a short line of text (a gift banner's name and "sent <gift>") inside its pill by
 * scaling all of its text together, through `--fit` (1 = full size), never below `min`.
 * If one line is still too wide at the smallest size, the line becomes two (`is-stack`:
 * name above, the rest below) and is fitted again; only a name wider than the whole pill
 * then wraps inside itself, so nothing ever spills outside the background or gets cut.
 */
export function fitLine(el: HTMLElement, min = 0.68) {
  el.classList.remove("is-stack", "is-wrap");
  el.style.setProperty("--fit", "1");
  if (over(el) <= 0) return;
  const scale = (width: number, extra: number) =>
    Math.max(min, Math.floor(((width - extra - 2) / width) * 100) / 100);
  el.style.setProperty("--fit", String(scale(el.scrollWidth, over(el))));
  // Gaps and the avatar do not scale, so a second, smaller step may be needed.
  if (over(el) > 0) {
    const now = parseFloat(el.style.getPropertyValue("--fit"));
    el.style.setProperty("--fit", String(Math.max(min, now * scale(el.scrollWidth, over(el)))));
  }
  if (over(el) <= 0) return;
  el.classList.add("is-stack");
  el.style.setProperty("--fit", "1");
  if (over(el) > 0) el.style.setProperty("--fit", String(scale(el.scrollWidth, over(el))));
  if (over(el) > 0) el.classList.add("is-wrap");
}

/** A span whose text is kept inside its box by fitLine, refitted on resize and font load. */
export function FitLine({
  children,
  className = "",
  watch,
  min,
}: {
  children: React.ReactNode;
  className?: string;
  /** Changes when the text changes (name, gift). */
  watch: string;
  min?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => fitLine(el, min);
    fit();
    fits.add(fit);
    if (fits.size === 1) window.addEventListener("resize", refitAll);
    // Web fonts can finish loading after the first paint and change every width.
    void document.fonts?.ready.then(() => {
      if (fits.has(fit)) fit();
    });
    return () => {
      fits.delete(fit);
      if (!fits.size) window.removeEventListener("resize", refitAll);
    };
  }, [watch, min]);
  return (
    <span ref={ref} className={`kt-fit-line ${className}`}>
      {children}
    </span>
  );
}
