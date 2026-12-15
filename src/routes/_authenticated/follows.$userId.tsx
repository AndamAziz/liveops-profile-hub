import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { FollowListPage } from "@/components/kt/follow-list";
import { UserShell } from "@/components/user-shell";
import { directoryQuery, profileQuery } from "@/lib/community-queries";
import { creatorStatsQuery } from "@/lib/video-queries";
import { pageHead } from "@/lib/validation";

const search = z.object({
  tab: z.enum(["followed", "followers", "friends"]).optional().catch(undefined),
});

export const Route = createFileRoute("/_authenticated/follows/$userId")({
  validateSearch: search,
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(directoryQuery()),
      context.queryClient.ensureQueryData(profileQuery(params.userId)),
    ]);
  },
  head: () => pageHead("Followers", "Following, followers and friends on Kurd Tik."),
  component: Page,
});

function Page() {
  const { userId } = Route.useParams();
  const { tab } = Route.useSearch();
  const router = useRouter();
  const navigate = Route.useNavigate();
  const me = useSuspenseQuery(directoryQuery());
  const profile = useSuspenseQuery(profileQuery(userId));
  const stats = useQuery(creatorStatsQuery(userId));
  const p = profile.data.profiles.find((x) => x.id === userId);
  return (
    <UserShell>
      <FollowListPage
        userId={userId}
        selfId={me.data.self.id}
        tab={tab ?? "followers"}
        onTab={(next) => void navigate({ search: { tab: next }, replace: true })}
        onBack={() =>
          window.history.length > 1
            ? router.history.back()
            : void router.navigate({ to: "/profile/$userId", params: { userId } })
        }
        title={p?.username || p?.display_name || ""}
        counts={{
          following: stats.data?.following ?? 0,
          followers: stats.data?.followers ?? p?.followers_count ?? 0,
        }}
      />
    </UserShell>
  );
}
