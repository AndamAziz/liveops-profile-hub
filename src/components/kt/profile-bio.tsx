import { useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { textDirection } from "@/lib/text-dir";
import { placeFoldMore } from "@/lib/fold-more";

/**
 * The profile bio. A short bio shows as it is; a long one folds to three lines with "… more"
 * right after the last line, which (like a tap on the bio) opens the whole bio, and a tap on an
 * opened bio folds it again (never while text is being selected, so an ID can still be copied).
 */
export function ProfileBio({ text }: { text: string }) {
  const { t } = useI18n();
  const ref = useRef<HTMLParagraphElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const dir = textDirection(text);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || open) return undefined;
    const check = () => {
      const folded = el.scrollHeight > el.clientHeight + 1;
      setLong(folded);
      if (folded && moreRef.current) placeFoldMore(el, moreRef.current, dir);
    };
    check();
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(check);
    watch?.observe(el);
    // Web fonts can finish loading after the first paint and change the line count.
    void document.fonts?.ready.then(check);
    return () => watch?.disconnect();
  }, [text, open, long, dir]);
  const toggle = () => {
    if (window.getSelection()?.toString()) return;
    setOpen((v) => !v);
  };
  return (
    <div
      className={`kt-profile-bio-box${long ? " is-long" : ""}${open ? " is-open" : ""}`}
      dir={dir}
    >
      <p ref={ref} className="kt-profile-bio" onClick={long ? toggle : undefined}>
        {text}
      </p>
      {long && !open && (
        <button
          ref={moreRef}
          type="button"
          className="kt-profile-bio-more"
          aria-expanded={false}
          onClick={() => setOpen(true)}
        >
          <span aria-hidden="true">… </span>
          {t("more")}
        </button>
      )}
    </div>
  );
}
