import { useSyncExternalStore } from "react";
import type { LocalVideoTrack } from "livekit-client";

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
  const labelled = cams.filter((d) => facingOfLabel(d.label) === want);
  // Phones list several back lenses; the first one is the main (wide) camera.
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

/** Flips a published LiveKit camera to the other side; resolves with the camera now in use. */
export async function flipLocalCamera(track: LocalVideoTrack): Promise<Facing> {
  const before = track.getSourceTrackSettings();
  const now = facingOf(before, "", getFacing());
  const want: Facing = now === "user" ? "environment" : "user";
  await track.restartTrack({ facingMode: want });
  let after = track.getSourceTrackSettings();
  const label = () =>
    (track as unknown as { _mediaStreamTrack?: MediaStreamTrack })._mediaStreamTrack?.label ?? "";
  const switched = () =>
    (after.deviceId && before.deviceId ? after.deviceId !== before.deviceId : true) &&
    facingOf(after, label(), want) === want;
  if (!switched()) {
    // The hint was ignored (the old deviceId won, or no facingMode support): pick the device.
    const id = pickCamera(await cameras(), want, after.deviceId);
    if (id) {
      await track.restartTrack({ deviceId: id });
      after = track.getSourceTrackSettings();
    }
  }
  const got = after.deviceId && after.deviceId === before.deviceId ? now : want;
  setFacing(got);
  return got;
}

/**
 * Opens a camera stream for a preview, facing `want` when the device has it: the facingMode
 * hint first, then the other camera's deviceId if the phone ignored it.
 */
export async function openCamera(want: Facing, currentId?: string): Promise<MediaStream> {
  const size = { width: { ideal: 720 }, height: { ideal: 1280 } };
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { ...size, facingMode: want },
    audio: false,
  });
  const track = stream.getVideoTracks()[0];
  const s = track?.getSettings() ?? {};
  const ok =
    facingOf(s, track?.label ?? "", want) === want && (!currentId || s.deviceId !== currentId);
  if (ok || !track) return stream;
  const id = pickCamera(await cameras(), want, s.deviceId);
  if (!id) return stream;
  stream.getTracks().forEach((t) => t.stop());
  return navigator.mediaDevices.getUserMedia({
    video: { ...size, deviceId: { exact: id } },
    audio: false,
  });
}

/** The side a camera stream really shows (for mirroring), falling back to what was asked. */
export function streamFacing(stream: MediaStream, asked: Facing): Facing {
  const t = stream.getVideoTracks()[0];
  return t ? facingOf(t.getSettings(), t.label, asked) : asked;
}
