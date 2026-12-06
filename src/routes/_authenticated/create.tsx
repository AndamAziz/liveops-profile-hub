import { createFileRoute } from "@tanstack/react-router";
import { CreatePage } from "@/components/kt/create";
import { directoryQuery } from "@/lib/community-queries";
import { pageHead } from "@/lib/validation";

export const Route = createFileRoute("/_authenticated/create")({
  loader: ({ context }) => context.queryClient.ensureQueryData(directoryQuery()),
  head: () => pageHead("Upload", "Record or upload a short video to Kurd Tik."),
  component: CreatePage,
});
