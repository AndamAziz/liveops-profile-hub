/** Trending hashtags on Discover are shown in pages of five rows, swiped sideways. */
export const TAGS_PER_PAGE = 5;

/** The top three are marked "Hot". */
export const HOT_TAGS = 3;

export function tagPages<T>(items: readonly T[], size = TAGS_PER_PAGE): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) pages.push(items.slice(i, i + size));
  return pages;
}

/** Which page is showing, from the row's scroll position (negative in RTL). */
export function pageAt(scrollLeft: number, pageWidth: number, pages: number): number {
  if (pageWidth <= 0 || pages <= 1) return 0;
  const i = Math.round(Math.abs(scrollLeft) / pageWidth);
  return Math.min(Math.max(i, 0), pages - 1);
}
