import { Coins, Crown, TrendingUp } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { badgeForLevel } from "@/lib/phase2-schemas";
import { LEVEL_BANDS, MAX_LEVEL, coinsFor, stepCost } from "@/lib/levels";
import { LevelBadge } from "../level-badge";
import { Sheet } from "./sheet";

/** Level guide sheet: bands, rates and the coins needed for every level. */
export default function LevelInfoSheet({
  level,
  onClose,
}: {
  level: number | null;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const fmt = (n: number) => n.toLocaleString(locale === "ckb" ? "en" : locale);
  const value = level ?? 1;
  const owner = value > MAX_LEVEL;
  return (
    <Sheet
      open={level !== null}
      onOpenChange={(open) => !open && onClose()}
      title={t("How levels work")}
      className="kt-sheet-tall kt-level-info"
    >
      <header className={`kt-li-head is-${badgeForLevel(value)}`}>
        <LevelBadge level={value} />
        <div>
          <strong>
            {t("Level")} {value}
          </strong>
          <small>
            {owner
              ? t("Golden owner badge — only the Kurd Tik owner can have it.")
              : `${t("Reached at")} ${fmt(coinsFor(value))} ${t("coins sent in gifts")}`}
          </small>
        </div>
      </header>
      <p className="kt-li-lead">
        <TrendingUp size={15} />
        {t(
          "Send gifts to level up. Every level costs more than the one before. Levels 51–69 need hundreds of millions to billions of coins each and have their own colours; at level 69 you can ask for the blue tick.",
        )}
      </p>
      <ol className="kt-li-bands">
        {LEVEL_BANDS.map((band, i) => (
          <li
            key={band.group}
            className={`is-${band.group} ${value >= band.from && value <= band.to ? "is-here" : ""}`}
          >
            <span className="kt-li-gem">
              {/* Each band has two colours: one for its first five levels, one for the rest. */}
              <LevelBadge level={band.from} />
              <LevelBadge level={band.to} />
            </span>
            <span className="kt-li-text">
              <strong>
                {t("Level")} {band.from}–{band.to}
                <em>×{band.rate / 600}</em>
              </strong>
              <small>
                {t("Each level")}: {fmt(stepCost(band.from))} –{" "}
                {fmt(stepCost(Math.min(band.to, MAX_LEVEL - 1)))} {t("Coins")}
              </small>
              <small className="kt-li-perk">{t(band.perk)}</small>
            </span>
            <span className="kt-li-start">
              <Coins size={12} />
              {fmt(coinsFor(band.from))}
            </span>
          </li>
        ))}
        <li className={`is-legend ${owner ? "is-here" : ""}`}>
          <span className="kt-li-gem">
            <LevelBadge level={99} />
          </span>
          <span className="kt-li-text">
            <strong>
              {t("Golden crown")}
              <em>
                <Crown size={11} />
              </em>
            </strong>
            <small>{t("Owner only — cannot be earned with gifts.")}</small>
          </span>
        </li>
      </ol>
      <details className="kt-li-all">
        <summary>{t("Coins needed for every level")}</summary>
        <ul>
          {Array.from({ length: MAX_LEVEL }, (_, i) => i + 1).map((l) => (
            <li key={l} className={l === value ? "is-here" : ""}>
              <LevelBadge level={l} />
              <span>{fmt(coinsFor(l))}</span>
            </li>
          ))}
        </ul>
      </details>
    </Sheet>
  );
}
