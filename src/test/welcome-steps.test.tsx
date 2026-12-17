import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/community.functions", () => ({ community: vi.fn() }));
vi.mock("@/lib/avatar-upload", () => ({
  uploadAvatar: vi.fn(async () => "https://example.test/me/photo.webp"),
  avatarErrorKey: () => "Try again",
}));
vi.mock("@/components/kt/verified", () => ({ VerifiedTick: () => null }));
import { community } from "@/lib/community.functions";
import { I18nProvider } from "@/lib/i18n";
import { WelcomeSteps } from "@/components/kt/welcome-steps";
import { welcomeSteps, type WelcomeInfo } from "@/lib/welcome";

const mocked = vi.mocked(community) as unknown as ReturnType<typeof vi.fn>;
const ME = {
  id: "00000000-0000-4000-8000-000000000001",
  display_name: "Saman",
  bio: "",
  username: "saman",
  avatar_url: null,
};
const people = [
  {
    id: "00000000-0000-4000-8000-000000000101",
    display_name: "Host on air",
    username: "host1",
    avatar_url: null,
    followers: 1250,
    live_room_id: "00000000-0000-4000-8000-000000000901",
  },
  {
    id: "00000000-0000-4000-8000-000000000102",
    display_name: "Video maker",
    username: "maker",
    avatar_url: "/a.png",
    followers: 12,
    live_room_id: null,
  },
];
const info: WelcomeInfo = { show: true, has_photo: false, people };

function answer(over: Partial<WelcomeInfo> = {}) {
  mocked.mockImplementation(async ({ data }: { data: { op: string } }) => {
    if (data.op === "welcome") return { welcome: { ...info, ...over } };
    return { ok: true };
  });
}
const ops = () => mocked.mock.calls.map((c) => (c[0] as { data: { op: string } }).data);
const wrap = (pathname = "/home") =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nProvider>
        <WelcomeSteps self={ME} pathname={pathname} />
      </I18nProvider>
    </QueryClientProvider>,
  );

beforeEach(() => {
  mocked.mockReset();
  localStorage.clear();
});

describe("welcome steps for a new account", () => {
  it("skips the photo without a username or with a photo, and people when there are none", () => {
    expect(welcomeSteps(info, true)).toEqual(["language", "photo", "people"]);
    expect(welcomeSteps({ ...info, has_photo: true }, true)).toEqual(["language", "people"]);
    expect(welcomeSteps(info, false)).toEqual(["language", "people"]);
    expect(welcomeSteps({ ...info, people: [] }, true)).toEqual(["language", "photo"]);
  });

  it("goes through language, photo and people, then never shows again", async () => {
    answer();
    wrap();
    expect(await screen.findByRole("heading", { name: "Welcome to Kurd Tik" })).toBeTruthy();
    // The language changes at once, in the steps themselves.
    fireEvent.click(screen.getByRole("radio", { name: "کوردی" }));
    expect(await screen.findByRole("heading", { name: "بەخێربێیت بۆ کورد تیک" })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "English" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByRole("heading", { name: "Add a profile photo" })).toBeTruthy();
    const file = new File(["x"], "me.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Tap the picture to choose a photo"), {
      target: { files: [file] },
    });
    expect(await screen.findByText("Photo saved")).toBeTruthy();
    expect(ops()).toContainEqual({
      op: "save_profile",
      profile: {
        display_name: "Saman",
        bio: "",
        username: "saman",
        avatar_url: "https://example.test/me/photo.webp",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByRole("heading", { name: "Follow people you like" })).toBeTruthy();
    expect(screen.getByText("LIVE")).toBeTruthy();
    expect(screen.getByText(/1\.3K followers/)).toBeTruthy();
    const host = document.querySelector(`[data-person="${people[0]!.id}"] button`)!;
    fireEvent.click(host);
    await waitFor(() => expect(host.textContent).toBe("Following"));
    expect(ops()).toContainEqual({ op: "social", action: "follow", target: people[0]!.id });

    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(document.querySelector(".kt-welcome")).toBeNull());
    expect(ops()).toContainEqual({ op: "welcome_done" });
    expect(localStorage.getItem(`kt-welcome-done:${ME.id}`)).toBe("1");
  });

  it("Skip ends the steps at once", async () => {
    answer();
    wrap();
    fireEvent.click(await screen.findByRole("button", { name: "Skip" }));
    await waitFor(() => expect(document.querySelector(".kt-welcome")).toBeNull());
    expect(ops()).toContainEqual({ op: "welcome_done" });
  });

  it("never opens over a LIVE room, after it was done on this device, or for older accounts", async () => {
    answer();
    wrap("/room/00000000-0000-4000-8000-000000000901");
    await new Promise((r) => setTimeout(r, 20));
    expect(mocked).not.toHaveBeenCalled();

    localStorage.setItem(`kt-welcome-done:${ME.id}`, "1");
    wrap("/home");
    await new Promise((r) => setTimeout(r, 20));
    expect(mocked).not.toHaveBeenCalled();

    localStorage.clear();
    answer({ show: false });
    wrap("/live");
    await waitFor(() => expect(mocked).toHaveBeenCalled());
    expect(document.querySelector(".kt-welcome")).toBeNull();
  });
});
