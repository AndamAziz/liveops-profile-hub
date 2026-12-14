import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { copyText } from "@/lib/share";
import { useI18n } from "@/lib/i18n";

/** "@username" that copies the bare username with one tap (shows a check for 1.5s). */
export function CopyUsername({
  username,
  className = "",
  compact = false,
}: {
  username: string | null | undefined;
  className?: string;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(id);
  }, [copied]);
  if (!username) return null;
  return (
    <button
      type="button"
      dir="ltr"
      className={`kt-copy-user ${copied ? "is-copied" : ""} ${className}`}
      aria-label={`${t("Copy username")} @${username}`}
      onClick={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          await copyText(username);
          setCopied(true);
        } catch {
          /* nothing to copy into */
        }
      }}
    >
      <span>@{username}</span>
      {copied ? <Check size={compact ? 12 : 14} /> : <Copy size={compact ? 12 : 14} />}
      {copied && !compact && <em>{t("Copied")}</em>}
    </button>
  );
}
