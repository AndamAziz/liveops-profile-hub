import { useI18n } from "@/lib/i18n";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
export function LanguagePicker() {
  const { locale, setLocale } = useI18n();
  return (
    <Select
      value={locale}
      onValueChange={(v) => {
        if (v === "ckb" || v === "en" || v === "ar") setLocale(v);
      }}
    >
      <SelectTrigger className="w-28 h-9" aria-label="Language">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="ckb">کوردی</SelectItem>
        <SelectItem value="en">English</SelectItem>
        <SelectItem value="ar">العربية</SelectItem>
      </SelectContent>
    </Select>
  );
}
