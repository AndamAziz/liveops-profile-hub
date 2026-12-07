import { createFileRoute } from "@tanstack/react-router";
import { LiveReportPage } from "@/components/kt/live-report";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/_authenticated/live-report/$roomId")({
  head: () => pageHead("LIVE report", "Coins, likes and viewers from your Kurd Tik LIVE."),
  component: Report,
});
function Report() {
  const { roomId } = Route.useParams();
  return <LiveReportPage roomId={roomId} />;
}
