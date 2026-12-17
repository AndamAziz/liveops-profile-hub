import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const run = vi.fn();
vi.mock("@tanstack/react-start", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-start")>()),
  useServerFn: () => run,
}));
vi.mock("@/lib/admin-community.functions", () => ({ adminCommunity: vi.fn() }));
import { FirebasePanel } from "@/components/admin-firebase";

const KEY = JSON.stringify({
  type: "service_account",
  project_id: "kurdtik-test",
  private_key: "-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----\n",
  client_email: "firebase-adminsdk-x@kurdtik-test.iam.gserviceaccount.com",
});
const APP = JSON.stringify({ project_info: { project_id: "kurdtik-test" }, client: [] });
const off = {
  configured: false,
  source: null,
  projectId: null,
  updatedAt: null,
  devices: 0,
};

function show() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <FirebasePanel />
    </QueryClientProvider>,
  );
}
const pick = (...files: File[]) => {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
  fireEvent.change(input, { target: { files } });
};

describe("Admin → Integrations: Android app notifications", () => {
  beforeEach(() => {
    run.mockReset();
  });

  it("shows the steps, takes both files from one picker and saves them", async () => {
    run.mockImplementation(async ({ data }: { data: { op: string } }) =>
      data.op === "firebase" ? off : { ok: true, projectId: "kurdtik-test", tested: 1 },
    );
    show();
    expect(await screen.findByText(/console\.firebase\.google\.com/)).toBeTruthy();
    const save = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    pick(
      new File([KEY], "kurdtik-test-firebase-adminsdk.json", { type: "application/json" }),
      new File([APP], "google-services.json", { type: "application/json" }),
    );
    await waitFor(() => expect(save.disabled).toBe(false));
    fireEvent.click(save);
    await screen.findByText(/A test notification went to your phone/);
    expect(run).toHaveBeenCalledWith({
      data: { op: "firebase_save", serviceAccount: KEY, googleServices: APP },
    });
  });

  it("says when a file is not one of the two, and shows the server's reason", async () => {
    run.mockImplementation(async ({ data }: { data: { op: string } }) => {
      if (data.op === "firebase") return off;
      throw new Error("The two files are from different Firebase projects.");
    });
    show();
    await screen.findByText(/console\.firebase\.google\.com/);
    pick(new File(['{"hello":1}'], "notes.json"));
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "This file is not one of the two Firebase files.",
    );
    pick(new File([KEY], "key.json"), new File([APP], "google-services.json"));
    const save = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
    await waitFor(() => expect(save.disabled).toBe(false));
    fireEvent.click(save);
    await screen.findByText("The two files are from different Firebase projects.");
  });

  it("shows that notifications are on with the project and the phones", async () => {
    run.mockResolvedValue({ ...off, configured: true, projectId: "kurdtik-test", devices: 1234 });
    show();
    expect(await screen.findByText("Notifications are on")).toBeTruthy();
    expect(screen.getByText("kurdtik-test")).toBeTruthy();
    expect(screen.getByText("1,234")).toBeTruthy();
  });
});
