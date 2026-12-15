import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { pushMessage } from "@/lib/push-text";

vi.mock("@/lib/community.functions", () => ({ community: vi.fn() }));
import { community } from "@/lib/community.functions";
import { FollowAlertsButton } from "@/components/kt/follow-alerts";

const mocked = vi.mocked(community) as unknown as ReturnType<typeof vi.fn>;

describe("follow alerts bell", () => {
  it("opens the settings and saves a choice", async () => {
    mocked.mockImplementation(async ({ data }: { data: Record<string, unknown> }) =>
      data["op"] === "follow_alerts"
        ? { alerts: { following: true, posts: "personalised", lives: "personalised" } }
        : { alerts: { following: true, posts: "all", lives: "personalised" } },
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <FollowAlertsButton userId="00000000-0000-4000-8000-000000000001" name="Saman" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Notification settings" }));
    const groups = await screen.findAllByRole("radiogroup");
    expect(groups).toHaveLength(2);
    expect(groups[0]!.getAttribute("aria-label")).toBe("Saman's posts");
    const radios = groups[0]!.querySelectorAll('[role="radio"]');
    await waitFor(() => expect(radios[1]!.getAttribute("aria-checked")).toBe("true"));
    fireEvent.click(radios[0]!);
    await waitFor(() =>
      expect(mocked).toHaveBeenCalledWith({
        data: {
          op: "set_follow_alerts",
          target: "00000000-0000-4000-8000-000000000001",
          posts: "all",
        },
      }),
    );
    await waitFor(() => expect(radios[0]!.getAttribute("aria-checked")).toBe("true"));
    if (process.env["FA_SHOT"])
      (await import("node:fs")).writeFileSync(process.env["FA_SHOT"], document.body.innerHTML);
  });

  it("pushes a new post with a link to the video", () => {
    const m = pushMessage(
      {
        id: "n1",
        kind: "video_posted",
        title: "Posted a new video",
        body: "00000000-0000-4000-8000-000000000009",
        actor_id: "a1",
        actor_name: "Saman",
      } as Parameters<typeof pushMessage>[0],
      "en",
    );
    expect(m?.body).toBe("Saman posted a new video");
    expect(m?.url).toBe("/video/00000000-0000-4000-8000-000000000009");
  });
});
