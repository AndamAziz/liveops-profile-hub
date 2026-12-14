/**
 * Keeping phones cool during a LIVE.
 *
 * Most of the heat on a phone comes from video: encoding the camera, running the filter canvas
 * over every camera frame, and decoding everyone else's video. Two things cut that without a
 * softer picture:
 *  - phones film and send 24 frames a second (TikTok LIVE's own rate) instead of 30, a fifth
 *    less work for the camera, the filter canvas and the encoder, at the same 720p;
 *  - the camera is sent as H.264 wherever the phone has a hardware H.264 encoder (every iPhone
 *    and most Android phones), instead of VP8, which many phones encode in software. Viewers
 *    then decode it in hardware too (iPhones decode VP8 only in software, the hottest case).
 */

export type PublishCodec = "h264" | "vp8";

/** A touch device (phone or tablet). Computers keep 30 fps. */
export function isPhone(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches
  );
}

/** Frames a second the camera is opened at, filtered at and sent at. */
export function cameraFps(): number {
  return isPhone() ? 24 : 30;
}

/** Bits a second for the 720p camera layer: the same bits per frame at 24 fps as 2.5 Mbps at 30. */
export function cameraBitrate(): number {
  return isPhone() ? 2_000_000 : 2_500_000;
}

function browserCan(codec: PublishCodec): boolean {
  try {
    const caps =
      typeof RTCRtpSender !== "undefined" && typeof RTCRtpSender.getCapabilities === "function"
        ? RTCRtpSender.getCapabilities("video")
        : null;
    return Boolean(caps?.codecs.some((c) => c.mimeType.toLowerCase() === `video/${codec}`));
  } catch {
    return false;
  }
}

/**
 * Whether the device can encode H.264 for WebRTC in hardware ("power efficient").
 * Without the answer (older browsers) only Apple devices count, which always have it.
 */
async function h264InHardware(): Promise<boolean> {
  const caps = typeof navigator !== "undefined" ? navigator.mediaCapabilities : undefined;
  if (caps && typeof caps.encodingInfo === "function") {
    try {
      const info = await caps.encodingInfo({
        type: "webrtc",
        video: {
          contentType: "video/H264",
          width: 720,
          height: 1280,
          bitrate: cameraBitrate(),
          framerate: cameraFps(),
        },
      } as MediaEncodingConfiguration);
      return Boolean(info.supported && info.powerEfficient);
    } catch {
      /* fall through to the Apple check */
    }
  }
  return isApple();
}

function isApple(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

let picked: Promise<PublishCodec> | null = null;

/** The codec this device sends its camera in (decided once per page). */
export function publishCodec(): Promise<PublishCodec> {
  picked ??= (async () => {
    if (!browserCan("h264")) return "vp8";
    return (await h264InHardware()) ? "h264" : "vp8";
  })();
  return picked;
}

/** Test hook. */
export function resetPublishCodec() {
  picked = null;
}
