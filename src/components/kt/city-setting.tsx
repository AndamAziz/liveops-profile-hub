import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { community } from "@/lib/community.functions";
import { CITIES, CITY_NAMES, isCity, type City } from "@/lib/cities";
import { useI18n } from "@/lib/i18n";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";

const myCityQueryKey = ["my-city"] as const;

/**
 * Settings → Privacy: "My city". Optional: nobody has a city until they choose one, only the
 * name is kept (never a location), and the LIVE page then lists their LIVEs under that city.
 */
export function CitySetting() {
  const { t } = useI18n();
  const cache = useQueryClient();
  const mine = useQuery({
    queryKey: myCityQueryKey,
    queryFn: async () => {
      const r = (await community({ data: { op: "city" } })) as { city?: unknown };
      return isCity(r.city) ? r.city : null;
    },
  });
  const [error, setError] = useState(false);
  async function save(value: string) {
    const next: City | null = isCity(value) ? value : null;
    const before = mine.data ?? null;
    setError(false);
    cache.setQueryData(myCityQueryKey, next);
    try {
      await community({ data: { op: "set_city", city: next } });
      void cache.invalidateQueries({ queryKey: ["live-rank"] });
    } catch {
      cache.setQueryData(myCityQueryKey, before);
      setError(true);
    }
  }
  return (
    <div className="kt-privacy-row">
      <span>
        <strong>{t("My city")}</strong>
        <small>
          {error
            ? t("Try again")
            : t(
                "Your LIVEs show under your city on the LIVE page. Only the city name, never your location.",
              )}
        </small>
      </span>
      <Select
        value={mine.data ?? "none"}
        disabled={mine.isPending}
        onValueChange={(v) => void save(v)}
      >
        <SelectTrigger className="w-36 h-10" aria-label={t("My city")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">{t("Not shown")}</SelectItem>
          {CITIES.map((c) => (
            <SelectItem key={c} value={c}>
              {t(CITY_NAMES[c])}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
