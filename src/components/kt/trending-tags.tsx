import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Hash, TrendingUp } from "lucide-react";
import { compactNumber } from "@/lib/video-queries";
import { useI18n } from "@/lib/i18n";
import { HOT_TAGS, TAGS_PER_PAGE, pageAt, tagPages } from "@/lib/trending-tags";

type Tag = { tag: string; videos?: number; views?: number };

const FALLBACK: Tag[] = [
  "kurdistan",
  "hawler",
  "slemani",
  "kurdishmusic",
  "newroz",
  "dabke",
  "comedy",
  "food",
].map((tag) => ({ tag }));

/** Discover's trending hashtags: ranked rows, five per page, swiped sideways. */
export function TrendingTags({ tags }: { tags: Tag[] | undefined }) {
  const { t, locale } = useI18n();
  const list = tags?.length ? tags : FALLBACK;
  const real = !!tags?.length;
  const pages = tagPages(list);
  const track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [scrolls, setScrolls] = useState(false);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const first = el.firstElementChild as HTMLElement | null;
      const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
      setPage(pageAt(el.scrollLeft, (first?.offsetWidth ?? 0) + gap, pages.length));
      const room = el.scrollWidth - el.clientWidth;
      setScrolls(room > 4);
      setMore(room - Math.abs(el.scrollLeft) > 4);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [pages.length]);

  const go = (i: number) => {
    const el = track.current;
    const target = el?.children[i] as HTMLElement | undefined;
    if (!el || !target) return;
    const start = el.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    const rtl = getComputedStyle(el).direction === "rtl";
    el.scrollBy({
      left: rtl ? box.right - start.right : box.left - start.left,
      behavior: "smooth",
    });
  };

  return (
    <section className="kt-section kt-trend">
      <h2 className="kt-h2">
        <TrendingUp size={16} /> {t("Trending hashtags")}
        {real && <span className="kt-trend-count">{list.length}</span>}
      </h2>
      <div
        className={more ? "kt-trend-track is-more" : "kt-trend-track"}
        ref={track}
        data-turned-native
      >
        {pages.map((rows, p) => (
          <ol key={p} className="kt-trend-page">
            {rows.map((h, j) => {
              const rank = p * TAGS_PER_PAGE + j + 1;
              const hot = real && rank <= HOT_TAGS;
              return (
                <li key={h.tag}>
                  <Link
                    to="/discover"
                    search={{ tag: h.tag }}
                    className={hot ? "kt-trend-row is-hot" : "kt-trend-row"}
                  >
                    <span className="kt-trend-rank">{rank}</span>
                    <span className="kt-trend-icon" aria-hidden>
                      <Hash size={20} strokeWidth={2.4} />
                    </span>
                    <span className="kt-trend-text">
                      <strong>
                        <bdi>{h.tag}</bdi>
                      </strong>
                      {h.videos !== undefined && h.views !== undefined && (
                        <small>
                          {compactNumber(h.videos, locale)} {t("Videos")} ·{" "}
                          {compactNumber(h.views, locale)} {t("views")}
                        </small>
                      )}
                    </span>
                    {hot && <span className="kt-trend-hot">{t("Hot")}</span>}
                  </Link>
                </li>
              );
            })}
          </ol>
        ))}
      </div>
      {scrolls && pages.length > 1 && (
        <div className="kt-trend-dots">
          {pages.map((_, i) => (
            <button
              key={i}
              type="button"
              className={i === page ? "is-on" : undefined}
              aria-label={`${i + 1} / ${pages.length}`}
              aria-current={i === page ? "true" : undefined}
              onClick={() => go(i)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
