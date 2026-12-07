import { Coins, Lock, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { LevelBadge } from "../level-badge";

const MAX_LEVEL = 50;
/** Mirrors PostgreSQL level_for_coins: level L starts at 100 · (L − 1)² lifetime coins sent. */
const coinsFor = (level: number) => 100 * (level - 1) ** 2;

const TIERS = [
  { group: "bronze", from: 1, to: 10, perk: "Level badge in chat and profile" },
  { group: "silver", from: 11, to: 20, perk: "Your entrance is announced in LIVE rooms" },
  { group: "gold", from: 21, to: 30, perk: "Entrance chime for everyone in the room" },
  { group: "diamond", from: 31, to: 40, perk: "Grand royal entrance with fanfare" },
  { group: "royal", from: 41, to: 50, perk: "Shining royal badge everywhere" },
] as const;

/** Gifter level programme: the level grows with every coin spent on gifts, up to level 50. */
export function LevelProgram({ level, coins }: { level: number | null; coins: number }) {
  const { t, locale } = useI18n();
  const current = Math.min(MAX_LEVEL, Math.max(1, level ?? 1));
  const max = current >= MAX_LEVEL;
  const floor = coinsFor(current);
  const next = coinsFor(current + 1);
  const pct = max ? 100 : Math.min(100, Math.max(0, ((coins - floor) / (next - floor)) * 100));
  const fmt = (n: number) => n.toLocaleString(locale === "ckb" ? "en" : locale);
  return (
    <section className="kt-levels" aria-label={t("Gifter level")}>
      <header className="kt-levels-head">
        <LevelBadge level={current} />
        <div>
          <strong>{t("Gifter level")}</strong>
          <small>{t("Your level rises with every coin you spend on gifts.")}</small>
        </div>
      </header>
      <div className="kt-levels-progress">
        <div
          className="kt-levels-bar"
          role="progressbar"
          aria-valuenow={Math.round(pct)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <i style={{ width: `${pct}%` }} />
        </div>
        <p>
          <span>
            <Coins size={13} /> {fmt(coins)}
            {!max && ` / ${fmt(next)}`}
          </span>
          <span>
            {max ? (
              <>
                <Sparkles size={13} /> {t("Highest level reached")}
              </>
            ) : (
              `${fmt(next - coins)} ${t("coins to level")} ${current + 1}`
            )}
          </span>
        </p>
      </div>
      <ol className="kt-levels-tiers">
        {TIERS.map((tier, i) => {
          const reached = current >= tier.from;
          const here = current >= tier.from && current <= tier.to;
          return (
            <li
              key={tier.group}
              className={`is-${tier.group} ${reached ? "is-reached" : ""} ${here ? "is-current" : ""}`}
            >
              <span className="kt-levels-gem">
                <LevelBadge level={tier.from} />
              </span>
              <span className="kt-levels-text">
                <strong>
                  {["I", "II", "III", "IV", "V"][i]} · {t("Level")} {tier.from}–{tier.to}
                </strong>
                <small>{t(tier.perk)}</small>
              </span>
              <span className="kt-levels-need">
                {reached ? (
                  <Sparkles size={14} />
                ) : (
                  <>
                    <Lock size={12} /> {fmt(coinsFor(tier.from))}
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
