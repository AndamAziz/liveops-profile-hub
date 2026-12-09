import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { authenticatedApi } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";

const presentationSchema = z.object({
  verified: z.array(z.string()),
  hiddenLevels: z.array(z.string()).default([]),
});
/** Verified (blue tick) ids and ids that hide their level badge: short public lists, cached a few minutes. */
function usePresentation(enabled = true) {
  return useQuery({
    queryKey: ["verified-accounts"],
    queryFn: async () => {
      const r = presentationSchema.parse(await authenticatedApi("community", { op: "verified" }));
      return { verified: new Set(r.verified), hiddenLevels: new Set(r.hiddenLevels) };
    },
    staleTime: 5 * 60_000,
    retry: 1,
    enabled,
  }).data;
}

/** Ids of verified (blue tick) accounts. */
export function useVerified() {
  return usePresentation()?.verified;
}

/** Ids of accounts that turned their level badge off in Settings (pass false to skip loading). */
export function useHiddenLevels(enabled = true) {
  return usePresentation(enabled)?.hiddenLevels;
}

/** The blue tick, shown only when the account is verified. */
export function VerifiedTick({ id, size = 14 }: { id: string | null | undefined; size?: number }) {
  const { t } = useI18n();
  const verified = useVerified();
  if (!id || !verified?.has(id)) return null;
  return (
    <svg
      className="kt-verified"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      role="img"
      aria-label={t("Verified")}
    >
      <title>{t("Verified")}</title>
      <path
        fill="#1d9bf0"
        d="M12 1.6 14.6 3.5 17.8 3.4 18.8 6.5 21.4 8.4 20.4 11.5 21.4 14.6 18.8 16.5 17.8 19.6 14.6 19.5 12 21.4 9.4 19.5 6.2 19.6 5.2 16.5 2.6 14.6 3.6 11.5 2.6 8.4 5.2 6.5 6.2 3.4 9.4 3.5Z"
      />
      <path
        d="m7.8 11.6 2.9 2.9 5.6-5.8"
        fill="none"
        stroke="#fff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
