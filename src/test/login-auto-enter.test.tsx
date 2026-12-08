import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const navigate = vi.fn(() => Promise.resolve());
const getSession = vi.fn();
const getUser = vi.fn();
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigate,
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
vi.mock("@tanstack/react-start", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-start")>()),
  useServerFn: () => vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getSession: () => getSession(), getUser: () => getUser() } },
}));

import { Login } from "@/components/login";

const session = { user: { email: "someone@example.com" } };
function show(autoEnter: boolean) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Login autoEnter={autoEnter} />
    </QueryClientProvider>,
  );
}

describe("Start page keeps people signed in", () => {
  beforeEach(() => {
    navigate.mockClear();
    getSession.mockReset();
    getUser.mockReset();
  });

  it("opens the app from a stored session without asking to sign in again", async () => {
    getSession.mockResolvedValue({ data: { session } });
    getUser.mockReturnValue(new Promise(() => {})); // no network
    show(true);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/home", replace: true }));
    expect(screen.queryByRole("button", { name: /sign in/i })).toBeNull();
  });

  it("shows the sign-in form when this device holds no session", async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    getUser.mockResolvedValue({ data: { user: null }, error: { status: 401 } });
    show(true);
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
    expect(navigate).not.toHaveBeenCalled();
    expect(document.querySelector("form")).not.toBeNull();
  });

  it("keeps the stored account when the server cannot be reached", async () => {
    getSession.mockResolvedValue({ data: { session } });
    getUser.mockResolvedValue({ data: { user: null }, error: { status: 0 } });
    show(false);
    expect(await screen.findByText(/someone@example.com/)).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByText(/someone@example.com/)).toBeInTheDocument();
    expect(navigate).not.toHaveBeenCalled();
  });
});
