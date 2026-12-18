import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/push.functions", () => ({
  pushConfig: vi.fn(),
  pushSubscribe: vi.fn(),
  pushUnsubscribe: vi.fn(),
  pushAppSubscribe: vi.fn(async () => ({ ok: true })),
  pushAppUnsubscribe: vi.fn(async () => ({ ok: true })),
}));
import { pushAppSubscribe, pushAppUnsubscribe, pushConfig } from "@/lib/push.functions";
import { forgetPushDevice, refreshAppPush } from "@/lib/push";

const TOKEN = "fGh123:APA91bTestTokenForThePhone_0001";
const APP = {
  appId: "1:123456789012:android:1234abcd5678ef90",
  apiKey: "AIzaSyDummyDummyDummyDummyDummyDummy1",
  projectId: "kurdtik-test",
  senderId: "123456789012",
};
type Native = { pushRegister?: (c: string) => void; pushToken?: () => string };
type W = Window & { KurdTikNative?: Native };

/** Like the Android app: Firebase answers a moment after pushRegister with a kt-push-token event. */
function installApp() {
  let token = "";
  const native = {
    pushRegister: vi.fn(() => {
      setTimeout(() => {
        token = TOKEN;
        window.dispatchEvent(new CustomEvent("kt-push-token", { detail: TOKEN }));
      }, 5);
    }),
    pushToken: vi.fn(() => token),
  };
  (window as W).KurdTikNative = native;
  document.documentElement.classList.add("kt-native");
  return native;
}

describe("Notifications in the Android app", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(pushConfig).mockReset();
    vi.mocked(pushAppSubscribe).mockClear();
    vi.mocked(pushAppUnsubscribe).mockClear();
  });
  afterEach(async () => {
    // Let a test's pending token event fire before the next test starts.
    await new Promise((r) => setTimeout(r, 20));
    delete (window as W).KurdTikNative;
    document.documentElement.classList.remove("kt-native");
  });

  it("starts Firebase in the app and keeps its token once a day", async () => {
    const native = installApp();
    vi.mocked(pushConfig).mockResolvedValue({ key: null, app: APP } as never);
    await refreshAppPush("ckb");
    expect(native.pushRegister).toHaveBeenCalledWith(JSON.stringify(APP));
    expect(pushAppSubscribe).toHaveBeenCalledWith({ data: { token: TOKEN, lang: "ckb" } });
    await refreshAppPush("ckb");
    expect(pushAppSubscribe).toHaveBeenCalledTimes(1);
    // A new language is saved at once.
    await refreshAppPush("ar");
    expect(pushAppSubscribe).toHaveBeenLastCalledWith({ data: { token: TOKEN, lang: "ar" } });
  });

  it("does nothing until the owner has set up Firebase", async () => {
    const native = installApp();
    vi.mocked(pushConfig).mockResolvedValue({ key: "BKey", app: null } as never);
    await refreshAppPush("en");
    expect(native.pushRegister).not.toHaveBeenCalled();
    expect(pushAppSubscribe).not.toHaveBeenCalled();
  });

  it("leaves older apps and browsers alone", async () => {
    (window as W).KurdTikNative = {};
    await refreshAppPush("en");
    expect(pushConfig).not.toHaveBeenCalled();
  });

  it("stops this phone's notifications for the account on sign-out", async () => {
    installApp();
    vi.mocked(pushConfig).mockResolvedValue({ key: null, app: APP } as never);
    await refreshAppPush("en");
    await forgetPushDevice();
    expect(pushAppUnsubscribe).toHaveBeenCalledWith({ data: { token: TOKEN } });
  });
});
