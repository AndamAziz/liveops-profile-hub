import { useSyncExternalStore } from "react";

/**
 * Lets UI outside the LIVE stage (the room's Settings sheet) read and switch the local camera
 * and microphone. The stage that is publishing for a room registers itself here; only the
 * stage owns the LiveKit connection.
 */
export type StageState = { ready: boolean; mic: boolean; camera: boolean; micLocked: boolean };
type Handlers = {
  mic: (on: boolean) => Promise<void>;
  camera: (on: boolean) => Promise<void>;
  /** Switches between the front and back camera. */
  flip: () => Promise<void>;
};

const OFF: StageState = { ready: false, mic: false, camera: false, micLocked: false };
const states = new Map<string, StageState>();
const handlers = new Map<string, Handlers>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function registerStage(roomId: string, h: Handlers) {
  handlers.set(roomId, h);
  return () => {
    if (handlers.get(roomId) === h) {
      handlers.delete(roomId);
      states.delete(roomId);
      emit();
    }
  };
}

export function publishStage(roomId: string, next: StageState) {
  const prev = states.get(roomId);
  if (
    prev &&
    prev.ready === next.ready &&
    prev.mic === next.mic &&
    prev.camera === next.camera &&
    prev.micLocked === next.micLocked
  )
    return;
  states.set(roomId, next);
  emit();
}

export function useStageState(roomId: string): StageState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => states.get(roomId) ?? OFF,
    () => OFF,
  );
}

export function setStageMic(roomId: string, on: boolean) {
  return handlers.get(roomId)?.mic(on) ?? Promise.resolve();
}

export function setStageCamera(roomId: string, on: boolean) {
  return handlers.get(roomId)?.camera(on) ?? Promise.resolve();
}

export function flipStageCamera(roomId: string) {
  return handlers.get(roomId)?.flip() ?? Promise.resolve();
}
