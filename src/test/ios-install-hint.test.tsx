import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { IosInstallHint } from "@/components/kt/ios-install-hint";
import { I18nProvider } from "@/lib/i18n";

const html = document.documentElement.classList;

function show(path: string) {
  vi.useFakeTimers();
  const r = render(
    <I18nProvider>
      <IosInstallHint pathname={path} />
    </I18nProvider>,
  );
  act(() => vi.advanceTimersByTime(6500));
  return r;
}

describe("iPhone install hint", () => {
  afterEach(() => {
    vi.useRealTimers();
    html.remove("kt-ios", "kt-standalone", "kt-native");
    localStorage.clear();
  });

  it("shows the Add to Home Screen steps in iPhone Safari on the main pages", () => {
    html.add("kt-ios");
    show("/home");
    expect(screen.getByText("Add to Home Screen")).toBeTruthy();
  });

  it("stays away in the home-screen app, on other browsers, inside a LIVE and after closing", () => {
    html.add("kt-ios", "kt-standalone");
    const a = show("/home");
    expect(a.container.textContent).toBe("");
    a.unmount();
    html.remove("kt-standalone");
    const b = show("/room/1");
    expect(b.container.textContent).toBe("");
    b.unmount();
    localStorage.setItem("kt-ios-install-hint", String(Date.now()));
    const c = show("/home");
    expect(c.container.textContent).toBe("");
    c.unmount();
    html.remove("kt-ios");
    localStorage.clear();
    const d = show("/home");
    expect(d.container.textContent).toBe("");
  });
});
