import { createFileRoute } from "@tanstack/react-router";
import { TestUserPage } from "@/components/test-user-page";
import { pageHead } from "@/lib/validation";

export const Route = createFileRoute("/test-user")({
  head: () =>
    pageHead(
      "Test user",
      "Sign in to your Kurd Tik test account, view your wallet and level, and send a gift to the test room.",
    ),
  component: TestUserPage,
});
