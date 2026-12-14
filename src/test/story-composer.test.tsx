import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/stories.functions", () => ({ stories: vi.fn() }));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  useNavigate: () => () => Promise.resolve(),
}));

import { StoryComposer } from "@/components/kt/stories";

function setup() {
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <StoryComposer selfId="u1" open onOpenChange={() => {}} />
    </QueryClientProvider>,
  );
  return document.querySelector<HTMLInputElement>('input[type="file"]')!;
}

describe("Story composer", () => {
  it("offers Photo and Video, each opening the picker for that kind only", () => {
    const input = setup();
    const click = vi.spyOn(input, "click").mockImplementation(() => {});
    fireEvent.click(screen.getByRole("button", { name: /Video/ }));
    expect(click).toHaveBeenCalled();
    expect(input.accept.split(",").every((m) => m.startsWith("video/"))).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Photo/ }));
    expect(input.accept.split(",").every((m) => m.startsWith("image/"))).toBe(true);
    expect(screen.getByRole("button", { name: /Post story/ })).toHaveProperty("disabled", true);
  });

  it("shows the chosen picture with its caption and a character count", () => {
    const input = setup();
    const file = new File(["x"], "a.jpg", { type: "image/jpeg" });
    fireEvent.change(input, { target: { files: [file] } });
    expect(screen.getByRole("button", { name: /Change/ })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Caption"), { target: { value: "Hello" } });
    expect(screen.getByText("5/150")).toBeTruthy();
    expect(document.querySelector(".kt-sc-cap")?.textContent).toBe("Hello");
    expect(screen.getByRole("button", { name: /Post story/ })).toHaveProperty("disabled", false);
  });
});
