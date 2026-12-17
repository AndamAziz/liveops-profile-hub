import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { CreatePage } from "@/components/kt/create";
import { directoryQuery } from "@/lib/community-queries";
import { pageHead } from "@/lib/validation";

/** `?sound=<id>`: "Use sound" from a sound page opens the camera with that sound. */
const search = z.object({ sound: z.uuid().optional().catch(undefined) });

export const Route = createFileRoute("/_authenticated/create")({
  validateSearch: search,
  loader: ({ context }) => context.queryClient.ensureQueryData(directoryQuery()),
  head: () => pageHead("Upload", "Record or upload a short video to Kurd Tik."),
  component: Page,
});

function Page() {
  const { sound } = Route.useSearch();
  return <CreatePage key={sound ?? "new"} soundId={sound} />;
}
