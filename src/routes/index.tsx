import { createFileRoute } from "@tanstack/react-router";
import { Login } from "@/components/login";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/")({
  head: () =>
    pageHead("Join Kurd Tik", "Create your Kurd Tik account or sign in with email or Google."),
  component: () => <Login autoEnter />,
});
