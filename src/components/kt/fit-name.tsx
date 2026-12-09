import { useLayoutEffect, useRef } from "react";
import { DisplayName } from "./display-name";

/** One window listener for every fitted name (a LIVE chat can hold dozens). */
const fits = new Set<() => void>();
let frame = 0;
function refitAll() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => fits.forEach((f) => f()));
}

/**
 * Shrinks a name only when its row really runs out of room: the row (the closest
 * `[data-fit-row]`, else the parent) is measured with the name on one line, and the
 * font goes down just enough for the level, name, tick and pills to sit side by side
 * (never below `min` px). A name too long even then wraps inside itself instead of
 * being cut, so the whole name is always readable.
 */
function fitToRow(el: HTMLElement, min: number) {
  el.style.fontSize = "";
  el.classList.remove("is-wrap");
  const row = (el.closest("[data-fit-row]") as HTMLElement | null) ?? el.parentElement;
  if (!row) return;
  const over = row.scrollWidth - row.clientWidth;
  if (over <= 0) return;
  const width = el.getBoundingClientRect().width;
  if (width <= 0) return;
  const base = parseFloat(getComputedStyle(el).fontSize) || 13;
  const size = Math.max(min, Math.floor(((base * (width - over - 2)) / width) * 4) / 4);
  el.style.fontSize = `${size}px`;
  if (row.scrollWidth > row.clientWidth) el.classList.add("is-wrap");
}

export function FitName({
  name,
  className = "",
  min = 9.5,
}: {
  name: string;
  className?: string;
  min?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => fitToRow(el, min);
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
  }, [name, min]);
  return (
    <span ref={ref} className={`kt-fit ${className}`}>
      <DisplayName name={name} />
    </span>
  );
}
