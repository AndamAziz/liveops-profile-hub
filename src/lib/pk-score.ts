/**
 * PK score bar numbers: full numbers below a million, then millions (and billions) with one
 * decimal, always with Latin "M"/"B" in every language: 360,701,726 → "360.7M". Rounded down,
 * so a score never reads higher than it is.
 */
export function pkScore(value: number) {
  const n = Math.max(0, Math.floor(value));
  const short = (unit: number, mark: string) => {
    const v = Math.floor((n / unit) * 10) / 10;
    return `${v.toLocaleString("en", { maximumFractionDigits: 1 })}${mark}`;
  };
  if (n >= 1e9) return short(1e9, "B");
  if (n >= 1e6) return short(1e6, "M");
  return n.toLocaleString("en");
}
