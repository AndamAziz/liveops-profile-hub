import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/kt/verified", () => ({ useHiddenLevels: () => new Set(["hidden-user"]) }));

import { LevelBadge } from "@/components/level-badge";

describe("LevelBadge and the Show my level setting", () => {
  it("leaves the badge out for someone who turned their level off", () => {
    const { container } = render(<LevelBadge level={42} userId="hidden-user" />);
    expect(container.querySelector(".level-badge")).toBeNull();
  });
  it("shows everyone else's badge", () => {
    const { container } = render(<LevelBadge level={42} userId="someone" />);
    expect(container.querySelector(".level-badge")?.textContent).toBe("42");
  });
  it("shows a badge without a person (own settings, admin pages)", () => {
    const { container } = render(<LevelBadge level={7} />);
    expect(container.querySelector(".level-badge")).not.toBeNull();
  });
});
