import { createFileRoute } from "@tanstack/react-router";
import { Login } from "@/components/login";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/")({
  head: () => pageHead("LiveOps admin console", "Secure administration for the LiveOps live streaming and PK battle platform."),
  component: Login,
});
