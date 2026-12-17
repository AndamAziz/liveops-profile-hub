const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;
const STRONG =
  /[A-Za-z\u00c0-\u02af\u0370-\u03ff\u0400-\u04ff\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;

/**
 * The direction of a text from its first strong letter, as `dir="auto"` decides it ("ltr" when
 * it has none), for layouts that need to know it in CSS, such as a "more" laid over the end of
 * a folded bio's last line.
 */
export function textDirection(text: string): "ltr" | "rtl" {
  const m = STRONG.exec(text);
  return m && RTL.test(m[0]) ? "rtl" : "ltr";
}
