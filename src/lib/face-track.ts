import type { FaceDetector } from "@mediapipe/tasks-vision";

/**
 * MediaPipe's BlazeFace (short range) face detector, loaded on first use only, from this
 * site's own copy (public/mediapipe: the wasm runtime and a 230 KB model, Apache-2.0), so no
 * viewer's picture or address goes to anyone else. Runs on the viewer's own phone; null where
 * it cannot start (old browser, low memory), and face gifts then sit on the picture or the
 * usual selfie spot instead.
 */
let loading: Promise<FaceDetector | null> | null = null;

export function loadFaceDetector(): Promise<FaceDetector | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  loading ??= (async () => {
    try {
      const { FaceDetector, FilesetResolver } = await import("@mediapipe/tasks-vision");
      const files = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      return await FaceDetector.createFromOptions(files, {
        baseOptions: {
          modelAssetPath: "/mediapipe/blaze_face_short_range.tflite",
          delegate: "CPU",
        },
        runningMode: "VIDEO",
        minDetectionConfidence: 0.5,
      });
    } catch {
      return null;
    }
  })();
  return loading;
}

/** MediaPipe wants strictly increasing timestamps for one detector across every video. */
let lastStamp = 0;
export function nextStamp(now: number) {
  lastStamp = Math.max(now, lastStamp + 1);
  return lastStamp;
}
