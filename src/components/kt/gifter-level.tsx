import { useEffect, useRef, useState } from "react";
import { ChevronRight, Coins, Crown, Info, Lock, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import {
  LEVEL_BANDS,
  MAX_LEVEL,
  bandIndex,
  coinsFor,
  levelProgress,
  stepCost,
} from "@/lib/levels";
import { LevelBadge } from "../level-badge";
import { Avatar } from "./avatar";
import { Sheet } from "./sheet";

const ROMAN = ["I", "II", "III", "IV", "V"];

export type GifterMe = {
  level: number | null;
  total: number;
  name: string;
  avatar: string | null;
};

/**
 * TikTok's line at the top of the gift drawer: your picture with your level, how many coins
 * are left to the next level and a progress bar; tapping it opens the level programme.
 */
export function GiftLevelStrip({ me, onOpen }: { me: GifterMe; onOpen: () => void }) {
  const { t, locale } = useI18n();
  const fmt = (n: number) => n.toLocaleString(locale === "ckb" ? "en" : locale);
  const p = levelProgress(me.level, me.total);
  const owner = (me.level ?? 1) > MAX_LEVEL;
  return (
    <button type="button" className="kt-glv" onClick={onOpen} data-no-swipe>
      <span className="kt-glv-face">
        <Avatar src={me.avatar} size={34} />
        <LevelBadge level={me.level ?? 1} />
      </span>
      <span className="kt-glv-body">
        <span className="kt-glv-text">
          {owner || p.next === null ? (
            <>
              <Sparkles size={13} /> {t("Highest level reached")}
            </>
          ) : (
            <>
              <b dir="ltr">{fmt(p.need)}</b>
              <span className="kt-glv-to">
                {t("coins to level")} {p.next}
              </span>
              <Info size={13} className="kt-glv-info" aria-hidden="true" />
            </>
          )}
        </span>
        <span
          className="kt-glv-bar"
          role="progressbar"
          aria-valuenow={Math.round(p.pct)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <i style={{ width: `${owner ? 100 : p.pct}%` }} />
        </span>
      </span>
      <ChevronRight size={20} className="kt-glv-go" />
    </button>
  );
}

/** The gifter level programme: swipe through the five bands, their rewards and the Q&A. */
export function GifterLevelSheet({
  open,
  onClose,
  me,
}: {
  open: boolean;
  onClose: () => void;
  me: GifterMe;
}) {
  const { t, locale } = useI18n();
  const fmt = (n: number) => n.toLocaleString(locale === "ckb" ? "en" : locale);
  const level = Math.max(1, me.level ?? 1);
  const owner = level > MAX_LEVEL;
  const mine = owner ? LEVEL_BANDS.length - 1 : bandIndex(level);
  const [active, setActive] = useState(mine);
  const track = useRef<HTMLDivElement>(null);
  const p = levelProgress(me.level, me.total);

  // Open on your own band.
  useEffect(() => {
    if (!open) return;
    setActive(mine);
    const id = requestAnimationFrame(() => {
      const el = track.current?.children[mine] as HTMLElement | undefined;
      el?.scrollIntoView?.({ block: "nearest", inline: "center", behavior: "instant" as ScrollBehavior });
    });
    return () => cancelAnimationFrame(id);
  }, [open, mine]);

  function onScroll() {
    const el = track.current;
    if (!el) return;
    const card = el.children[0] as HTMLElement | undefined;
    if (!card) return;
    const step = card.offsetWidth + 12;
    const i = Math.round(Math.abs(el.scrollLeft) / step);
    setActive(Math.min(LEVEL_BANDS.length - 1, Math.max(0, i)));
  }
  function go(i: number) {
    setActive(i);
    const el = track.current?.children[i] as HTMLElement | undefined;
    el?.scrollIntoView?.({ block: "nearest", inline: "center", behavior: "smooth" });
  }

  const band = LEVEL_BANDS[active] ?? LEVEL_BANDS[0];
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("Gifter level programme")}
      className="kt-sheet-tall kt-glp-sheet"
    >
      <header className="kt-glp-me">
        <Avatar src={me.avatar} size={64} />
        <div>
          <strong dir="auto">{me.name}</strong>
          <LevelBadge level={level} />
        </div>
      </header>

      <div className="kt-glp-steps" role="tablist" aria-label={t("Gifter level")}>
        {LEVEL_BANDS.map((b, i) => (
          <button
            key={b.group}
            type="button"
            role="tab"
            aria-selected={i === active}
            className={`${i === active ? "is-active" : ""} ${i <= mine ? "is-reached" : ""}`}
            onClick={() => go(i)}
          >
            <LevelBadge level={b.from} />
            {i === mine && <i className="kt-glp-you" aria-hidden="true" />}
          </button>
        ))}
      </div>

      <div className="kt-glp-track" ref={track} onScroll={onScroll} data-no-swipe>
        {LEVEL_BANDS.map((b, i) => {
          const here = i === mine && !owner;
          const reached = i < mine || owner || here;
          return (
            <article key={b.group} className={`kt-glp-card is-${b.group} ${here ? "is-here" : ""}`}>
              <span className="kt-glp-state">
                {here ? t("You're here") : reached ? t("Reached") : t("Locked")}
              </span>
              <div className="kt-glp-title">
                <b>{ROMAN[i]}</b>
                <span dir="ltr">
                  Lv.{b.from} – Lv.{b.to}
                </span>
              </div>
              <div className="kt-glp-gems" aria-hidden="true">
                <LevelBadge level={b.from} />
                <LevelBadge level={b.to === MAX_LEVEL ? MAX_LEVEL : b.from + 5} />
              </div>
              {here && p.next !== null ? (
                <div className="kt-glp-progress">
                  <span className="kt-glv-bar">
                    <i style={{ width: `${p.pct}%` }} />
                  </span>
                  <small>
                    <b dir="ltr">{fmt(p.need)}</b> {t("coins to level")} {p.next}
                  </small>
                </div>
              ) : (
                <small className="kt-glp-need">
                  {reached ? (
                    <>
                      <Sparkles size={13} /> {t("Unlocked")}
                    </>
                  ) : (
                    <>
                      <Lock size={12} /> <span dir="ltr">{fmt(coinsFor(b.from))}</span>{" "}
                      {t("coins sent in gifts")}
                    </>
                  )}
                </small>
              )}
            </article>
          );
        })}
      </div>

      <section className="kt-glp-rewards">
        <h3>{t("Rewards")}</h3>
        <ul>
          <li>
            <span>
              Lv.{band.from}
            </span>
            <em>{t("Gifter badge")}</em>
            <LevelBadge level={band.from} />
          </li>
          <li>
            <span>
              Lv.{band.from}
            </span>
            <em>{t(band.perk)}</em>
            <Sparkles size={16} />
          </li>
          <li>
            <span>{t("Each level")}</span>
            <em dir="ltr">
              {fmt(stepCost(band.from))} – {fmt(stepCost(Math.min(band.to, MAX_LEVEL - 1)))}
            </em>
            <Coins size={16} />
          </li>
        </ul>
        {owner && (
          <p className="kt-glp-owner">
            <Crown size={14} /> {t("Golden owner badge — only the Kurd Tik owner can have it.")}
          </p>
        )}
      </section>

      <section className="kt-glp-faq">
        <h3>{t("What is the gifter level programme?")}</h3>
        <p>
          {t(
            "Every coin you spend on gifts in a LIVE counts. The more coins you send, the higher your gifter level, and higher levels unlock a brighter badge and bigger entrances in LIVE rooms.",
          )}
        </p>
        <h3>{t("How do I level up?")}</h3>
        <p>
          {t(
            "Each coin you send as a gift is one point. Open the gift drawer in any LIVE to see how many coins you need for the next level; every level costs more than the one before, and the cost doubles every 10 levels.",
          )}
        </p>
        <h3>{t("Can I hide my level?")}</h3>
        <p>
          {t(
            'Yes. Turn off "Show my level" in Settings → Privacy. Your level keeps counting, only the badge is hidden from others.',
          )}
        </p>
      </section>
    </Sheet>
  );
}
