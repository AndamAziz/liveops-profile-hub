import { createFileRoute } from "@tanstack/react-router";
import { PasswordRecovery } from "@/components/password-recovery";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/reset-password")({
  head: () => ({
    ...pageHead("Reset your password", "Set a new Kurd Tik password after email recovery."),
    meta: [
      ...pageHead("Reset your password", "Set a new Kurd Tik password after email recovery.").meta,
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => <PasswordRecovery reset />,
});
