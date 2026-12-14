import { afterEach, describe, expect, it, vi } from "vitest";
import { cameraBitrate, cameraFps, publishCodec, resetPublishCodec } from "@/lib/device-heat";

function setPointer(coarse: boolean) {
  window.matchMedia = ((q: string) => ({
    matches: coarse && q.includes("coarse"),
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
}
function setCodecs(list: string[]) {
  vi.stubGlobal("RTCRtpSender", {
    getCapabilities: () => ({ codecs: list.map((m) => ({ mimeType: m })) }),
  });
}
function setEncoding(powerEfficient: boolean | "throw") {
  Object.defineProperty(navigator, "mediaCapabilities", {
    configurable: true,
    value: {
      encodingInfo: async () => {
        if (powerEfficient === "throw") throw new Error("no");
        return { supported: true, smooth: true, powerEfficient };
      },
    },
  });
}

afterEach(() => {
  resetPublishCodec();
  vi.unstubAllGlobals();
});

describe("cool phones", () => {
  it("films phones at 24 fps with the same bits per frame, computers at 30", () => {
    setPointer(true);
    expect(cameraFps()).toBe(24);
    expect(cameraBitrate() / 24).toBeCloseTo(2_500_000 / 30, -3);
    setPointer(false);
    expect(cameraFps()).toBe(30);
    expect(cameraBitrate()).toBe(2_500_000);
  });
  it("sends H.264 only where it is encoded in hardware", async () => {
    setPointer(true);
    setCodecs(["video/VP8", "video/H264"]);
    setEncoding(true);
    expect(await publishCodec()).toBe("h264");
    resetPublishCodec();
    setEncoding(false);
    expect(await publishCodec()).toBe("vp8");
    resetPublishCodec();
    setCodecs(["video/VP8"]);
    setEncoding(true);
    expect(await publishCodec()).toBe("vp8");
  });
  it("falls back to VP8 when the answer is unknown on a non-Apple device", async () => {
    setCodecs(["video/VP8", "video/H264"]);
    setEncoding("throw");
    expect(await publishCodec()).toBe("vp8");
  });
});
