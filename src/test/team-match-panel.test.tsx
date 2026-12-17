import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.fn();
vi.mock("@/lib/community-queries", async (orig) => ({
  ...(await orig<typeof import("@/lib/community-queries")>()),
  authenticatedApi: (...args: unknown[]) => api(...args),
}));

import { TeamMatchPanel } from "@/components/kt/team-match";

// Owner's phone screenshot (Dec 2026): one long decorated name made the whole Team match sheet
// wider than the phone, so "Out", "10 min" and "Start team match" ran off its right edge. The
// sheet's columns can no longer grow past it; the name gives way and ends in "…".
const css = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8").replace(/\s+/g, " ");

const names = [
  "▁▃▅▇🦂 November Night Erbil 🦂▇▅▃▁",
  "Kawa Hawler",
  'ڕێـِّـ؛ ئاسمان "(🔐👥💜',
  "Jack",
];
const people = names.map((name, i) => ({
  id: `00000000-0000-4000-8000-00000000000${i}`,
  name,
  avatar: null,
}));
const [host, kawa, aseman, jack] = people as [
  (typeof people)[0],
  (typeof people)[0],
  (typeof people)[0],
  (typeof people)[0],
];

function renderPanel(onDone = () => {}) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <TeamMatchPanel
        roomId="r1"
        host={host}
        guests={people.slice(1)}
        team={null}
        onDone={onDone}
      />
    </QueryClientProvider>,
  );
}

describe("Team match sheet on phones", () => {
  beforeEach(() => api.mockReset());

  it("never lets a long name widen the sheet", () => {
    expect(css).toContain(
      ".kt-team-panel { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }",
    );
    expect(css).toContain(
      ".kt-team-list { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; }",
    );
    expect(css).toMatch(/\.kt-team-list strong \{ flex: 1; min-width: 0;[^}]*overflow: hidden;/);
    expect(css).toMatch(/\.kt-team-pick \{ flex-shrink: 0;/);
  });

  it("shows every name whole in an isolated, cut-with-… name, with Red / Blue / Out beside it", () => {
    const { container } = renderPanel();
    const rows = container.querySelectorAll(".kt-team-list li");
    expect(rows).toHaveLength(4);
    rows.forEach((row, i) => {
      const name = row.querySelector("strong > bdi.kt-name");
      expect(name?.textContent).toBe(names[i]);
      expect(name?.getAttribute("title")).toBe(names[i]);
      expect(within(row as HTMLElement).getAllByRole("radio")).toHaveLength(3);
    });
    expect(screen.getAllByRole("radio", { name: /min/ })).toHaveLength(3);
  });

  it("splits the people, picks a length and starts the match", async () => {
    api.mockResolvedValue({ ok: true });
    const onDone = vi.fn();
    renderPanel(onDone);
    const start = screen.getByRole("button", { name: "Start team match" });
    expect(start).not.toBeDisabled();
    // Everyone out of the blue team: a match needs both teams.
    const jackPick = screen.getByRole("radiogroup", { name: jack.name });
    const kawaPick = screen.getByRole("radiogroup", { name: kawa.name });
    fireEvent.click(within(kawaPick).getByRole("radio", { name: "Out" }));
    fireEvent.click(within(jackPick).getByRole("radio", { name: "Red" }));
    expect(start).toBeDisabled();
    fireEvent.click(within(jackPick).getByRole("radio", { name: "Blue" }));
    expect(within(jackPick).getByRole("radio", { name: "Blue" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    fireEvent.click(screen.getByRole("radio", { name: "10 min" }));
    fireEvent.click(start);
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api).toHaveBeenCalledWith("live/interactions", {
      op: "team",
      roomId: "r1",
      action: "start",
      seconds: 600,
      teams: [
        { userId: host.id, team: 1 },
        { userId: aseman.id, team: 1 },
        { userId: jack.id, team: 2 },
      ],
    });
  });
});
