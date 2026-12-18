import { createFileRoute, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { SoundBody } from "@/components/kt/sound-page";
import { UserShell } from "@/components/user-shell";
import { directoryQuery } from "@/lib/community-queries";
import { useI18n } from "@/lib/i18n";
import { pageHead } from "@/lib/validation";

export const Route = createFileRoute("/_authenticated/sound/$soundId")({
  loader: ({ context }) => context.queryClient.ensureQueryData(directoryQuery()),
  head: () => pageHead("Sound", "Videos with this sound on Kurd Tik."),
  component: Page,
});

function Page() {
  const { soundId } = Route.useParams();
  const router = useRouter();
  const { t } = useI18n();
  return (
    <UserShell>
      <div className="kt-page kt-sound-shell">
        <header className="kt-sound-top">
          <button
            type="button"
            className="kt-icon-btn"
            aria-label={t("Back")}
            onClick={() =>
              window.history.length > 1
                ? router.history.back()
                : void router.navigate({ to: "/home" })
            }
          >
            <ArrowLeft size={22} className="rtl:rotate-180" />
          </button>
        </header>
        <SoundBody key={soundId} id={soundId} />
      </div>
    </UserShell>
  );
}
