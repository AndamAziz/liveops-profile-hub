import { afterEach, describe, expect, it } from "vitest";
import { APK_URL } from "@/components/kt/app-badges";
import { PLAY_STORE_URL, appUpdateUrl, isPlayApp } from "@/lib/store-build";

describe("app update link", () => {
  afterEach(() => {
    document.documentElement.classList.remove("kt-play");
  });

  it("keeps a Google Play install on Google Play", () => {
    expect(appUpdateUrl(true, APK_URL)).toBe(PLAY_STORE_URL);
    expect(PLAY_STORE_URL).toBe("https://play.google.com/store/apps/details?id=uk.andam.kurdtik");
  });

  it("gives our site's app the signed APK from the site", () => {
    expect(appUpdateUrl(false, APK_URL)).toBe(APK_URL);
    expect(APK_URL).toMatch(/^\/app\/kurdtik\.apk\?v=\d+\.\d+\.\d+$/);
  });

  it("knows the Google Play build from the page mark", () => {
    expect(isPlayApp()).toBe(false);
    document.documentElement.classList.add("kt-play");
    expect(isPlayApp()).toBe(true);
    expect(appUpdateUrl(isPlayApp(), APK_URL)).toBe(PLAY_STORE_URL);
  });
});
