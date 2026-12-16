import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/community.functions", () => ({ community: vi.fn() }));
vi.mock("@/lib/avatar-upload", () => ({
  uploadCover: vi.fn(async () => URL_NEW),
  cleanupCovers: vi.fn(async () => undefined),
  avatarErrorKey: () => "Try again",
}));
import { community } from "@/lib/community.functions";
import { ProfileCover } from "@/components/kt/profile-cover";

const USER = "00000000-0000-4000-8000-000000000001";
const URL_OLD = `https://x.supabase.co/storage/v1/object/public/profile-avatars/${USER}/cover-1.webp`;
const URL_NEW = `https://x.supabase.co/storage/v1/object/public/profile-avatars/${USER}/cover-2.webp`;
const mocked = vi.mocked(community) as unknown as ReturnType<typeof vi.fn>;

function show(self: boolean, cover: string | null) {
  mocked.mockReset();
  mocked.mockImplementation(async ({ data }: { data: Record<string, unknown> }) =>
    data["op"] === "cover" ? { cover } : { cover: (data["url"] as string | null) ?? null },
  );
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ProfileCover userId={USER} self={self} />
    </QueryClientProvider>,
  );
}

describe("profile cover photo", () => {
  it("shows nothing on someone else's profile without a cover", async () => {
    const { container } = show(false, null);
    await waitFor(() => expect(mocked).toHaveBeenCalled());
    expect(container.querySelector(".kt-cover, .kt-cover-add")).toBeNull();
  });

  it("shows someone's cover whole when tapped, without the owner's camera", async () => {
    const { container } = show(false, URL_OLD);
    const pic = await screen.findByRole("button", { name: "See cover photo" });
    expect(container.querySelector(".kt-cover img")?.getAttribute("src")).toBe(URL_OLD);
    expect(screen.queryByRole("button", { name: "Cover photo" })).toBeNull();
    fireEvent.click(pic);
    expect(document.querySelector(".kt-cover-view img")?.getAttribute("src")).toBe(URL_OLD);
  });

  it("lets the owner add a cover from the empty strip", async () => {
    const { container } = show(true, null);
    await screen.findByText("Add cover photo");
    const input = container.querySelector<HTMLInputElement>(".kt-cover-add input[type=file]")!;
    fireEvent.change(input, {
      target: { files: [new File(["x"], "a.jpg", { type: "image/jpeg" })] },
    });
    await waitFor(() =>
      expect(mocked).toHaveBeenCalledWith({ data: { op: "save_cover", url: URL_NEW } }),
    );
    await waitFor(() =>
      expect(container.querySelector(".kt-cover img")?.getAttribute("src")).toBe(URL_NEW),
    );
  });

  it("lets the owner remove the cover from the camera menu", async () => {
    const { container } = show(true, URL_OLD);
    fireEvent.click(await screen.findByRole("button", { name: "Cover photo" }));
    fireEvent.click(await screen.findByRole("button", { name: "Remove cover photo" }));
    await waitFor(() =>
      expect(mocked).toHaveBeenCalledWith({ data: { op: "save_cover", url: null } }),
    );
    await waitFor(() => expect(container.querySelector(".kt-cover-add")).not.toBeNull());
  });
});
