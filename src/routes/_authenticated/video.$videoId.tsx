import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { FeedView } from "@/components/kt/feed";
import { UserShell } from "@/components/user-shell";
import { directoryQuery } from "@/lib/community-queries";
import { listArgs, videoListSearch } from "@/lib/video-list";
import { pageHead } from "@/lib/validation";

export const Route = createFileRoute("/_authenticated/video/$videoId")({
  // Opened from a grid (a profile, a hashtag, a sound…): swipe through the rest of that list.
  validateSearch: videoListSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(directoryQuery()),
  head: () => pageHead("Video", "Watch this video on Kurd Tik."),
  component: Page,
});

function Page() {
  const { videoId } = Route.useParams();
  const search = Route.useSearch();
  const router = useRouter();
  const list = listArgs(search);
  return (
    <UserShell immersive>
      <div className="kt-feed-top">
        <button
          type="button"
          className="kt-feed-search"
          aria-label="Back"
          onClick={() => (window.history.length > 1 ? router.history.back() : void 0)}
        >
          <ArrowLeft size={22} className="rtl:rotate-180" />
        </button>
        <Link to="/home" className="kt-feed-tabs">
          <span className="is-active">Kurd Tik</span>
        </Link>
        <span />
      </div>
      {list ? (
        <FeedView key={`${videoId}:${JSON.stringify(list)}`} args={list} start={videoId} />
      ) : (
        <FeedView key={videoId} args={{ mode: "single", video: videoId }} />
      )}
    </UserShell>
  );
}
