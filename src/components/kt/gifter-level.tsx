import { useEffect, useRef, useState } from "react";
import { CoinsPolicyLink } from "../coins-policy-page";
import {
  ChevronRight,
  Coins,
  Crown,
  EyeOff,
  Heart,
  Info,
  Layers,
  Lock,
  Palette,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import {
  LEVEL_BANDS,
  MAX_LEVEL,
  bandIndex,
  coinsFor,
  levelColors,
  levelProgress,
  stepCost,
} from "@/lib/levels";
import { LevelBadge } from "../level-badge";
import { Avatar } from "./avatar";
import { Sheet } from "./sheet";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

export type GifterMe = {
  level: number | null;
  total: number;
  name: string;
  avatar: string | null;
};

/**
 * TikTok's line at the top of the gift drawer: your picture with your level, how many coins
 * are left to the next level and a progress bar. The row opens the level programme; the small
 * ⓘ by the level opens the rules alone.
 */
export function GiftLevelStrip({
  me,
  onOpen,
  onRules,
}: {
  me: GifterMe;
  onOpen: () => void;
  onRules?: (() => void) | undefined;
}) {
  const { t, locale } = useI18n();
  const fmt = (n: number) => n.toLocaleString(locale === "ckb" ? "en" : locale);
  const p = levelProgress(me.level, me.total);
  const owner = (me.level ?? 1) > MAX_LEVEL;
  return (
    <div
      role="button"
      tabIndex={0}
      className="kt-glv"
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      data-no-swipe
    >
      <span className="kt-glv-face">
        <Avatar src={me.avatar} size={34} />
        <LevelBadge level={me.level ?? 1} />
      </span>
      <span className="kt-glv-body">
        <span className="kt-glv-text">
          {owner || p.next === null ? (
            <>
              <Sparkles size={13} /> <span className="kt-glv-to">{t("Highest level reached")}</span>
            </>
          ) : (
            <>
              <b dir="ltr">{fmt(p.need)}</b>
              <span className="kt-glv-to">
                {t("coins to level")} {p.next}
              </span>
            </>
          )}
          {onRules && (
            <button
              type="button"
              className="kt-glv-info"
              aria-label={t("Level rules")}
              onClick={(e) => {
                e.stopPropagation();
                onRules();
              }}
              onKeyDown={(e) => e.stopPropagation()}
            >
              <Info size={14} aria-hidden="true" />
            </button>
          )}
        </span>
        <LevelBar pct={owner || p.next === null ? 100 : p.overall} level={p.next ?? MAX_LEVEL} />
        {!owner && p.next !== null && (
          <small className="kt-glv-nums" dir="ltr">
            {fmt(p.sent)} / {fmt(p.to)}
          </small>
        )}
      </span>
      <ChevronRight size={20} className="kt-glv-go" />
    </div>
  );
}

/** A thin bar that fills in the badge colours of the level it leads to. */
function LevelBar({ pct, level }: { pct: number; level: number }) {
  const [c1, c2] = levelColors(level);
  return (
    <span
      className="kt-glv-bar"
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      style={{ "--bar1": c1, "--bar2": c2 } as React.CSSProperties}
    >
      <i style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </span>
  );
}

const RULES: { icon: typeof Coins; title: string; text: string }[] = [
  {
    icon: Coins,
    title: "1 coin = 1 point",
    text: "Every coin you send as a gift in a LIVE adds one point to your gifter level.",
  },
  {
    icon: TrendingUp,
    title: "Your level only goes up",
    text: "Your level rises by itself from all the coins you have ever sent, and it never drops.",
  },
  {
    icon: Layers,
    title: "Each level costs more",
    text: "Every level needs more coins than the one before. After level 50 each level costs from 480 million up to about 2.7 billion coins.",
  },
  {
    icon: Palette,
    title: "New colours and perks",
    text: "Your badge changes colour every 5 levels; its shape and your LIVE perks change every 10 levels.",
  },
  {
    icon: Crown,
    title: "Level 69 is the top",
    text: "Levels 51–69 each have their own colour. At level 69 you can ask for the blue tick, and the Kurd Tik owner approves it. Levels above 69 are honorary, owner only.",
  },
  {
    icon: Heart,
    title: "Only gifts count",
    text: "Likes, comments and PK boost points do not raise your level.",
  },
  {
    icon: EyeOff,
    title: "Hide your level",
    text: 'Turn off "Show my level" in Settings → Privacy. Your level keeps counting, only the badge is hidden from others.',
  },
];

/** The gifter level rules on their own, opened by the ⓘ in the gift drawer. */
export function GifterRulesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("Level rules")}
      className="kt-glr-sheet"
    >
      <ol className="kt-glr">
        {RULES.map((r, i) => (
          <li key={r.title}>
            <span className="kt-glr-ico" aria-hidden="true">
              <r.icon size={17} />
            </span>
            <div>
              <strong>
                <small dir="ltr">{i + 1}</small> {t(r.title)}
              </strong>
              <p>{t(r.text)}</p>
            </div>
          </li>
        ))}
      </ol>
      <CoinsPolicyLink className="is-sheet" />
    </Sheet>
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
    // Scroll the track itself (scrollIntoView could also move the sheet and ran before the
    // drawer had its size); again once the drawer has slid in.
    const place = () => {
      const el = track.current;
      const card = el?.children[mine] as HTMLElement | undefined;
      if (!el || !card) return;
      const left = card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2;
      const rtl = getComputedStyle(el).direction === "rtl";
      el.scrollLeft = rtl ? left - (el.scrollWidth - el.clientWidth) : left;
    };
    const id = requestAnimationFrame(place);
    const late = window.setTimeout(place, 420);
    return () => {
      cancelAnimationFrame(id);
      window.clearTimeout(late);
    };
  }, [open, mine]);

  // Read the scroll once per frame and re-render only when the centred card changes,
  // so swiping never re-renders the sheet on every scroll event.
  const frame = useRef(0);
  const shown = useRef(mine);
  shown.current = active;
  function onScroll() {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const el = track.current;
      const card = el?.children[0] as HTMLElement | undefined;
      if (!el || !card) return;
      const step = card.offsetWidth + 12;
      const i = Math.min(
        LEVEL_BANDS.length - 1,
        Math.max(0, Math.round(Math.abs(el.scrollLeft) / step)),
      );
      if (i !== shown.current) setActive(i);
    });
  }
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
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
                <div className="kt-glp-gems" aria-hidden="true">
                  <LevelBadge level={b.from} />
                  <LevelBadge level={b.to} />
                </div>
              </div>
              {here && p.next !== null ? (
                <div className="kt-glp-progress">
                  <span className="kt-glp-nums" dir="ltr">
                    <b>{fmt(p.sent)}</b>/{fmt(p.to)}
                  </span>
                  <LevelBar pct={p.overall} level={p.next} />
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
                    <span className="kt-glp-progress is-locked">
                      <span className="kt-glp-nums" dir="ltr">
                        <b>{fmt(me.total)}</b>/{fmt(coinsFor(b.from))}
                      </span>
                      <LevelBar pct={(me.total / coinsFor(b.from)) * 100} level={b.from} />
                      <span className="kt-glp-lock">
                        <Lock size={12} />{" "}
                        <b dir="ltr">{fmt(Math.max(0, coinsFor(b.from) - me.total))}</b>{" "}
                        {t("coins to level")} {b.from}
                      </span>
                    </span>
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
            <span>Lv.{band.from}</span>
            <em>{t("Gifter badge")}</em>
            <LevelBadge level={band.from} />
          </li>
          <li>
            <span>Lv.{band.from}</span>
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
    </Sheet>
  );
}
