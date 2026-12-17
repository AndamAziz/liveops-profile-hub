import { createContext, useContext } from "react";
import type { VideoItem } from "./videos-schemas";

/**
 * Inside a LIVE, profiles, their following lists and their videos open in a layer over the room
 * instead of new pages, so the LIVE keeps playing (sound, video, a mic seat) underneath,
 * TikTok style. Components that would navigate check useRoomLayer() first.
 */
export type LayerView =
  | { kind: "profile"; id: string }
  | { kind: "follows"; id: string; tab: "followed" | "followers" | "friends" }
  | { kind: "video"; video: VideoItem; list?: VideoItem[] | undefined }
  | { kind: "sound"; id: string };

export type RoomLayerApi = {
  /** The LIVE being watched. */
  roomId: string;
  /** Shows a view on top of the layer (the same profile twice in a row is ignored). */
  open: (view: LayerView) => void;
  /** Back to the LIVE. */
  close: () => void;
};

export const RoomLayerContext = createContext<RoomLayerApi | null>(null);

export function useRoomLayer() {
  return useContext(RoomLayerContext);
}

/** Adds a view unless it repeats the view already on top. */
export function pushView(stack: LayerView[], view: LayerView): LayerView[] {
  const top = stack[stack.length - 1];
  if (top && top.kind === view.kind) {
    if (view.kind === "profile" && top.kind === "profile" && top.id === view.id) return stack;
    if (view.kind === "video" && top.kind === "video" && top.video.id === view.video.id)
      return stack;
    if (view.kind === "sound" && top.kind === "sound" && top.id === view.id) return stack;
    if (view.kind === "follows" && top.kind === "follows" && top.id === view.id)
      return [...stack.slice(0, -1), view];
  }
  // A long trail of profiles keeps only the last 12 steps.
  return [...stack, view].slice(-12);
}
