import type { FaceLandmarker } from "@mediapipe/tasks-vision";

/**
 * MediaPipe's Face Landmarker (478 face points plus expression scores: smile, blink, mouth
 * open), loaded on first use only, from this site's own copy (public/mediapipe: the wasm runtime
 * and the model, Apache-2.0), so no viewer's picture or address goes to anyone else. Runs on the
 * viewer's own phone; null where it cannot start (old browser, no wasm SIMD, low memory), and
 * face gifts then sit on the picture or the usual selfie spot instead.
 */
let loading: Promise<FaceLandmarker | null> | null = null;

export function loadFaceLandmarker(): Promise<FaceLandmarker | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  loading ??= (async () => {
    try {
      const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
      const files = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      return await FaceLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: "/mediapipe/face_landmarker.task", delegate: "CPU" },
        runningMode: "VIDEO",
        numFaces: 1,
        outputFaceBlendshapes: true,
        minFaceDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
    } catch {
      return null;
    }
  })();
  return loading;
}

/** MediaPipe wants strictly increasing timestamps for one model across every video. */
let lastStamp = 0;
export function nextStamp(now: number) {
  lastStamp = Math.max(now, lastStamp + 1);
  return lastStamp;
}
