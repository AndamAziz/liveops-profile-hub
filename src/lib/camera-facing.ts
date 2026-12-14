import { useEffect, useState, useSyncExternalStore } from "react";
import type { LocalVideoTrack } from "livekit-client";
import { cameraFps } from "./device-heat";

/**
 * Which camera (front `user` or back `environment`) this device uses, remembered so the LIVE
 * starts with the camera chosen on the Go LIVE preview, and so only the front camera is shown
 * mirrored (like TikTok: the back camera is never mirrored).
 *
 * Flipping never trusts the published track's settings: with a filter on, LiveKit's
 * `mediaStreamTrack` is the filter's canvas track, which has no facingMode (that made the flip
 * button always ask for the same camera). The source camera's settings are read instead, and a
 * phone that ignores the facingMode hint is switched by picking the other camera's deviceId.
 */
export type Facing = "user" | "environment";
const KEY = "kt-facing";
const listeners = new Set<() => void>();
let current: Facing | undefined;

export function getFacing(): Facing {
  if (current) return current;
  if (typeof window === "undefined") return "user";
  try {
    current = localStorage.getItem(KEY) === "environment" ? "environment" : "user";
  } catch {
    current = "user";
  }
  return current;
}

export function setFacing(f: Facing) {
  current = f;
  try {
    localStorage.setItem(KEY, f);
  } catch {
    /* kept for this visit */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

export function useFacing(): Facing {
  return useSyncExternalStore(subscribe, getFacing, () => "user" as Facing);
}

/**
 * The size every camera is opened at, in the camera's own (landscape) terms: phones turn it
 * into 720x1280 in portrait. Without it a restarted camera falls back to the browser default
 * (often 640x480, 4:3), which the 9:16 stage then crops and stretches: the "zoomed in, blurry"
 * back camera after a flip.
 */
export const CAMERA_RESOLUTION = { width: 1280, height: 720, frameRate: 30 } as const;

/** The LIVE camera size with this device's frame rate (24 on phones, which keeps them cool). */
export function cameraResolution() {
  return {
    width: CAMERA_RESOLUTION.width,
    height: CAMERA_RESOLUTION.height,
    frameRate: cameraFps(),
  };
}
function cameraSize() {
  return {
    width: { ideal: CAMERA_RESOLUTION.width },
    height: { ideal: CAMERA_RESOLUTION.height },
    frameRate: { ideal: cameraFps() },
  };
}

/**
 * Lenses that are not the main camera: telephoto (looks zoomed in), ultra-wide, macro, depth,
 * and iPhone's virtual multi-lens cameras. Android names lenses "camera2 N, facing back",
 * where the lowest N is the main one.
 */
const SIDE_LENS = /tele|ultra|macro|depth|dual|triple|infrared|\bir\b|wide angle|zoom/i;

export function isSideLens(label: string): boolean {
  return SIDE_LENS.test(label);
}

/** Sorts cameras so the main lens comes first (no side-lens word, then the lowest number). */
function mainFirst<T extends { label: string }>(list: T[]): T[] {
  const num = (l: string) => {
    // The last number: "camera2 0, facing back" is lens 0 (not the "2" of camera2).
    const m = /(\d+)\D*$/.exec(l);
    return m ? Number(m[1]) : 0;
  };
  return [...list].sort(
    (a, b) =>
      Number(isSideLens(a.label)) - Number(isSideLens(b.label)) || num(a.label) - num(b.label),
  );
}

const BACK = /back|rear|environment|world|trás|arrière|後|后/i;
const FRONT = /front|user|face|selfie|avant|前/i;

/** Reads a camera label as front or back; null when the label says neither (or is empty). */
export function facingOfLabel(label: string): Facing | null {
  if (BACK.test(label)) return "environment";
  if (FRONT.test(label)) return "user";
  return null;
}

/**
 * The deviceId of a camera facing `want`, chosen from the device list: by label first, else
 * (two cameras with unknown labels) the camera that is not the current one.
 */
export function pickCamera(
  devices: Pick<MediaDeviceInfo, "deviceId" | "label" | "kind">[],
  want: Facing,
  currentId?: string,
): string | undefined {
  const cams = devices.filter((d) => d.kind === "videoinput" && d.deviceId);
  if (cams.length < 2) return undefined;
  // Phones list several back lenses: the main (wide) camera, never telephoto or ultra-wide.
  const labelled = mainFirst(cams.filter((d) => facingOfLabel(d.label) === want));
  const byLabel = labelled.find((d) => d.deviceId !== currentId) ?? labelled[0];
  if (byLabel && byLabel.deviceId !== currentId) return byLabel.deviceId;
  return cams.find((d) => d.deviceId !== currentId)?.deviceId;
}

async function cameras() {
  try {
    return await navigator.mediaDevices.enumerateDevices();
  } catch {
    return [];
  }
}

/** True when this device has more than one camera (the flip button is pointless otherwise). */
export async function hasTwoCameras(): Promise<boolean> {
  const list = await cameras();
  return list.filter((d) => d.kind === "videoinput").length > 1;
}

function facingOf(settings: MediaTrackSettings, label: string, fallback: Facing): Facing {
  const f = settings.facingMode;
  if (f === "user" || f === "environment") return f;
  return facingOfLabel(label) ?? fallback;
}

/**
 * The camera or microphone itself behind a published track (with a filter or the noise filter
 * on, mediaStreamTrack is the processor's output).
 */
export function sourceTrack(
  track: { mediaStreamTrack: MediaStreamTrack } | undefined,
): MediaStreamTrack | undefined {
  if (!track) return undefined;
  return (
    (track as unknown as { _mediaStreamTrack?: MediaStreamTrack })._mediaStreamTrack ??
    track.mediaStreamTrack
  );
}

type SmartCaps = MediaTrackCapabilities & {
  focusMode?: string[];
  exposureMode?: string[];
  whiteBalanceMode?: string[];
  zoom?: { min: number; max: number };
};

/**
 * Makes a camera as sharp as the phone allows: continuous autofocus, exposure and white
 * balance where the camera offers them, and no leftover zoom (some phones open the back camera
 * zoomed in). Every step is optional: a camera without the setting is left as it is.
 */
export async function tuneCamera(track: MediaStreamTrack | undefined): Promise<void> {
  if (!track || track.readyState !== "live" || typeof track.getCapabilities !== "function") return;
  let caps: SmartCaps;
  try {
    caps = track.getCapabilities() as SmartCaps;
  } catch {
    return;
  }
  const advanced: Record<string, unknown>[] = [];
  if (caps.focusMode?.includes("continuous")) advanced.push({ focusMode: "continuous" });
  if (caps.exposureMode?.includes("continuous")) advanced.push({ exposureMode: "continuous" });
  if (caps.whiteBalanceMode?.includes("continuous"))
    advanced.push({ whiteBalanceMode: "continuous" });
  const zoom = caps.zoom;
  const now = (track.getSettings() as { zoom?: number }).zoom;
  if (zoom && typeof now === "number") {
    const plain = Math.min(zoom.max, Math.max(zoom.min, 1));
    if (Math.abs(now - plain) > 0.01) advanced.push({ zoom: plain });
  }
  for (const step of advanced) {
    // One at a time: a camera that refuses one setting still gets the others.
    await track.applyConstraints({ advanced: [step as MediaTrackConstraintSet] }).catch(() => {});
  }
}

/** Opens `want` on a published camera at the full LIVE size (never the browser default). */
function restartAt(track: LocalVideoTrack, pick: { facingMode: Facing } | { deviceId: string }) {
  return track.restartTrack({ ...pick, resolution: cameraResolution() });
}

/** Flips a published LiveKit camera to the other side; resolves with the camera now in use. */
export async function flipLocalCamera(track: LocalVideoTrack): Promise<Facing> {
  const before = track.getSourceTrackSettings();
  const now = facingOf(before, "", getFacing());
  const want: Facing = now === "user" ? "environment" : "user";
  await restartAt(track, { facingMode: want });
  let after = track.getSourceTrackSettings();
  const label = () => sourceTrack(track)?.label ?? "";
  const switched = () =>
    (after.deviceId && before.deviceId ? after.deviceId !== before.deviceId : true) &&
    facingOf(after, label(), want) === want;
  const list = await cameras();
  if (!switched()) {
    // The hint was ignored (the old deviceId won, or no facingMode support): pick the device.
    const id = pickCamera(list, want, after.deviceId);
    if (id) {
      await restartAt(track, { deviceId: id });
      after = track.getSourceTrackSettings();
    }
  } else if (isSideLens(label())) {
    // The phone chose a telephoto or ultra-wide lens for "back": use the main camera instead.
    const main = mainFirst(
      list.filter((d) => d.kind === "videoinput" && facingOfLabel(d.label) === want),
    )[0];
    if (main && main.deviceId !== after.deviceId && !isSideLens(main.label)) {
      await restartAt(track, { deviceId: main.deviceId });
      after = track.getSourceTrackSettings();
    }
  }
  await tuneCamera(sourceTrack(track));
  const got = after.deviceId && after.deviceId === before.deviceId ? now : want;
  setFacing(got);
  return got;
}

/**
 * Opens a camera stream for a preview, facing `want` when the device has it: the facingMode
 * hint first, then the other camera's deviceId if the phone ignored it.
 */
export async function openCamera(want: Facing, currentId?: string): Promise<MediaStream> {
  const size = cameraSize();
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { ...size, facingMode: want },
    audio: false,
  });
  const track = stream.getVideoTracks()[0];
  const s = track?.getSettings() ?? {};
  const ok =
    facingOf(s, track?.label ?? "", want) === want &&
    (!currentId || s.deviceId !== currentId) &&
    !isSideLens(track?.label ?? "");
  if (ok || !track) {
    await tuneCamera(track);
    return stream;
  }
  const id = pickCamera(await cameras(), want, isSideLens(track.label) ? undefined : s.deviceId);
  if (!id || id === s.deviceId) {
    await tuneCamera(track);
    return stream;
  }
  stream.getTracks().forEach((t) => t.stop());
  const next = await navigator.mediaDevices.getUserMedia({
    video: { ...size, deviceId: { exact: id } },
    audio: false,
  });
  await tuneCamera(next.getVideoTracks()[0]);
  return next;
}

/** The side a camera stream really shows (for mirroring), falling back to what was asked. */
export function streamFacing(stream: MediaStream, asked: Facing): Facing {
  const t = stream.getVideoTracks()[0];
  return t ? facingOf(t.getSettings(), t.label, asked) : asked;
}

/**
 * Whether to offer the front/back choice before a camera opens: phones always have both
 * (their camera list is often hidden until permission is given), computers only when they
 * really have a second camera.
 */
export function useCameraChoice(): boolean {
  const [two, setTwo] = useState(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(pointer: coarse)").matches,
  );
  useEffect(() => {
    if (two) return;
    let live = true;
    void hasTwoCameras().then((v) => live && v && setTwo(true));
    return () => {
      live = false;
    };
  }, [two]);
  return two;
}
