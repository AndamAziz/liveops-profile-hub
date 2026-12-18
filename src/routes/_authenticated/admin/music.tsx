import { createFileRoute } from "@tanstack/react-router";
import { AdminMusic } from "@/components/admin-music";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/admin/music")({
  head: () => pageHead("Music", "Songs for posts and stories: add, hide and remove sounds."),
  component: AdminMusic,
});
