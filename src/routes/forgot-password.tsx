import { createFileRoute } from "@tanstack/react-router";
import { PasswordRecovery } from "@/components/password-recovery";
import { pageHead } from "@/lib/validation";
export const Route = createFileRoute("/forgot-password")({
  head: () => pageHead("Password recovery", "Request a secure Kurd Tik password recovery email."),
  component: PasswordRecovery,
});
