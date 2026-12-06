import { createFileRoute } from "@tanstack/react-router";
import { Login } from "@/components/login";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/auth")({
  head: () =>
    pageHead("Sign in", "Sign up or sign in to your Kurd Tik account with email or Google."),
  component: Login,
});
