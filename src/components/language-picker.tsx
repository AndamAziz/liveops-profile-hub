import { useI18n } from "@/lib/i18n";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

const LANGUAGES = [
  { value: "en", label: "English", note: "English" },
  { value: "ckb", label: "کوردی", note: "Kurdish (Sorani)" },
  { value: "ar", label: "العربية", note: "Arabic" },
] as const;

/** Language drop-down. `wide` renders the full-width settings version. */
export function LanguagePicker({ wide = false }: { wide?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <Select
      value={locale}
      onValueChange={(v) => {
        if (v === "ckb" || v === "en" || v === "ar") setLocale(v);
      }}
    >
      <SelectTrigger className={wide ? "w-full h-11" : "w-28 h-9"} aria-label={t("Language")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {LANGUAGES.map((l) => (
          <SelectItem key={l.value} value={l.value}>
            {wide && l.value !== "en" ? `${l.label} · ${l.note}` : l.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
