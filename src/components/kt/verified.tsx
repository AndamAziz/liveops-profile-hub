import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { authenticatedApi } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";

/** Ids of verified (blue tick) accounts; a short public list, cached for a few minutes. */
export function useVerified() {
  const q = useQuery({
    queryKey: ["verified-accounts"],
    queryFn: async () =>
      new Set(
        z
          .object({ verified: z.array(z.string()) })
          .parse(await authenticatedApi("community", { op: "verified" })).verified,
      ),
    staleTime: 5 * 60_000,
    retry: 1,
  });
  return q.data;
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
