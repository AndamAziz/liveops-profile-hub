import { useQuery, type QueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { authenticatedApi } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";

const presentationSchema = z.object({
  verified: z.array(z.string()),
  hiddenLevels: z.array(z.string()).default([]),
  founders: z.array(z.string()).default([]),
});
type Presentation = { verified: Set<string>; hiddenLevels: Set<string>; founders: Set<string> };
/**
 * Verified (blue tick) ids and ids that hide their level badge: short public lists. Read again
 * every 20s while the page is open, so someone turning "Show my level" off or on (or a new
 * blue tick) shows on everyone's screen within seconds, not minutes.
 */
function usePresentation(enabled = true) {
  return useQuery({
    queryKey: ["verified-accounts"],
    queryFn: async (): Promise<Presentation> => {
      const r = presentationSchema.parse(await authenticatedApi("community", { op: "verified" }));
      return {
        verified: new Set(r.verified),
        hiddenLevels: new Set(r.hiddenLevels),
        founders: new Set(r.founders),
      };
    },
    staleTime: 10_000,
    refetchInterval: 20_000,
    retry: 1,
    enabled,
  }).data;
}

/** Hide or show my own level badge on this device at once (Settings → Show my level). */
export function setOwnLevelHidden(cache: QueryClient, userId: string, hidden: boolean) {
  cache.setQueryData<Presentation>(["verified-accounts"], (old) => {
    if (!old) return old;
    const next = new Set(old.hiddenLevels);
    if (hidden) next.add(userId);
    else next.delete(userId);
    return { ...old, hiddenLevels: next };
  });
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
  const verified = useVerified();
  if (!id || !verified?.has(id)) return null;
  return <TickMark size={size} />;
}

/** The blue tick itself, for pages that already know (public shared-link pages). */
export function TickMark({ size = 14 }: { size?: number }) {
  const { t } = useI18n();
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

/**
 * The Founder badge: people who had an account during the free test period (it ended with the
 * coin reset on 23 Dec 2026). Set once by the server, never earned or bought later.
 */
export function FounderBadge({ id }: { id: string | null | undefined }) {
  const { t } = useI18n();
  const founders = usePresentation()?.founders;
  if (!id || !founders?.has(id)) return null;
  return (
    <span className="kt-founder" title={t("Founder: here since the test days of Kurd Tik")}>
      <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
        <path
          fill="currentColor"
          d="M12 2.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6.1L12 16.1 6.6 19.1l1.2-6.1L3.3 8.8l6.1-.7z"
        />
      </svg>
      {t("Founder")}
    </span>
  );
}
