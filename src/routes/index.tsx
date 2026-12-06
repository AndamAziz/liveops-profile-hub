import { createFileRoute } from "@tanstack/react-router";
import { Login } from "@/components/login";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/")({
  head: () => pageHead("Kurd Tik admin console", "Secure administration for the Kurd Tik live streaming and PK battle platform."),
  component: Login,
});
