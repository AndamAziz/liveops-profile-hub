/**
 * Puts the "… more" of a folded text right after the end of its last visible line (Instagram
 * style), in either text direction, so a short last line (a bio written in short lines) never
 * leaves "more" far away at the edge. When that line is full it stays at the line's end, over a
 * fade. `more` is absolutely placed inside the text's box, which has the same `dir`; its
 * distance from the start edge goes in `--fold-at`.
 */
export function placeFoldMore(text: HTMLElement, more: HTMLElement, dir: "ltr" | "rtl") {
  more.classList.remove("is-inline");
  more.style.removeProperty("--fold-at");
  const range = typeof document.createRange === "function" ? document.createRange() : null;
  if (!range || typeof range.getClientRects !== "function") return;
  range.selectNodeContents(text);
  const box = text.getBoundingClientRect();
  const lines = Array.from(range.getClientRects()).filter(
    (r) => r.width > 0 && r.bottom <= box.bottom + 1,
  );
  if (lines.length === 0) return;
  const top = Math.max(...lines.map((r) => r.top));
  const last = lines.filter((r) => r.top > top - 4);
  const end =
    dir === "rtl"
      ? box.right - Math.min(...last.map((r) => r.left))
      : Math.max(...last.map((r) => r.right)) - box.left;
  const width = more.getBoundingClientRect().width;
  if (end + width > box.width - 1) return;
  more.classList.add("is-inline");
  more.style.setProperty("--fold-at", `${Math.max(0, Math.round(end))}px`);
}
