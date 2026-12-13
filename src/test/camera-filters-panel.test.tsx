import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { CameraFilters } from "@/components/kt/camera-filters";
import { CameraSidePick } from "@/components/kt/camera-side";
import { getCameraLook } from "@/lib/beauty";

describe("camera filters panel", () => {
  beforeEach(() => localStorage.clear());

  it("shows TikTok's filter groups, picks a filter and offers its intensity slider", () => {
    render(<CameraFilters disabled={false} only="color" />);
    expect(screen.getAllByRole("tab").map((b) => b.textContent)).toEqual([
      "Portrait",
      "Landscape",
      "Food",
      "Vibe",
    ]);
    fireEvent.click(screen.getByRole("tab", { name: "Vibe" }));
    fireEvent.click(screen.getByRole("radio", { name: "Cinema" }));
    expect(getCameraLook().filter).toBe("cinema");
    const slider = screen.getByRole("slider");
    fireEvent.change(slider, { target: { value: "35" } });
    expect(getCameraLook().intensity).toBe(35);
  });

  it("lists moving effects next to the masks", () => {
    render(<CameraFilters disabled={false} only="masks" />);
    fireEvent.click(screen.getByRole("radio", { name: "Hearts" }));
    expect(getCameraLook().fx).toBe("hearts");
  });

  it("offers beauty sliders while beauty is on", () => {
    render(<CameraFilters disabled={false} only="beauty" />);
    expect(screen.getAllByRole("slider")).toHaveLength(2);
  });
});

describe("front / back camera choice", () => {
  it("marks the chosen side and reports a pick", () => {
    const picks: string[] = [];
    render(<CameraSidePick value="user" onPick={(f) => picks.push(f)} />);
    expect(screen.getByRole("radio", { name: "Front camera" }).getAttribute("aria-checked")).toBe(
      "true",
    );
    fireEvent.click(screen.getByRole("radio", { name: "Back camera" }));
    expect(picks).toEqual(["environment"]);
  });
});
