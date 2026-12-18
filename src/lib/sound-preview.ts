import { useEffect, useRef, type RefObject } from "react";

/**
 * Plays a chosen sound with the post (or story) being made, as it will sound once posted: from its
 * start point, kept in step with the video (pause, seek and loop included), or looping over the
 * photos' length. The video's own sound follows the "Original sound" volume. Browsers cannot play
 * louder than 100%, so the preview stops there while the server mixes up to 200%.
 */
export function useSoundPreview(o: {
  audioUrl: string | null;
  startMs: number;
  soundVolume: number;
  originalVolume: number;
  /** The video being posted; null for photos (the sound loops over `clipSeconds`). */
  video: RefObject<HTMLVideoElement | null> | null;
  clipSeconds: number;
  /** The person turned the preview's sound on (a tap): browsers refuse sound before one. */
  playing: boolean;
}) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const { audioUrl, startMs, soundVolume, originalVolume, video, clipSeconds, playing } = o;

  useEffect(() => {
    if (typeof Audio === "undefined") return;
    const a = (audio.current ??= new Audio());
    a.preload = "auto";
    return () => {
      a.pause();
      a.removeAttribute("src");
      a.load();
    };
  }, []);

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    if (!audioUrl) {
      a.pause();
      a.removeAttribute("src");
      return;
    }
    if (a.getAttribute("src") !== audioUrl) a.src = audioUrl;
  }, [audioUrl]);

  useEffect(() => {
    const a = audio.current;
    if (a) a.volume = Math.max(0, Math.min(1, soundVolume));
    const v = video?.current;
    if (v) {
      v.volume = Math.max(0, Math.min(1, originalVolume));
      v.muted = !playing || originalVolume <= 0;
    }
  }, [soundVolume, originalVolume, playing, video]);

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const start = startMs / 1000;
    const v = video?.current ?? null;
    if (!playing || !audioUrl) {
      a.pause();
      return;
    }
    const want = () => start + (v ? v.currentTime : 0);
    const sync = () => {
      if (!v) return;
      if (Math.abs(a.currentTime - want()) > 0.25) a.currentTime = want();
      if (v.paused) a.pause();
      else void a.play().catch(() => {});
    };
    if (!v) {
      // Photos: loop the part of the sound the post will have.
      a.currentTime = start;
      void a.play().catch(() => {});
      const loop = () => {
        if (a.currentTime >= start + clipSeconds || a.ended) {
          a.currentTime = start;
          void a.play().catch(() => {});
        }
      };
      a.addEventListener("timeupdate", loop);
      a.addEventListener("ended", loop);
      return () => {
        a.removeEventListener("timeupdate", loop);
        a.removeEventListener("ended", loop);
        a.pause();
      };
    }
    a.currentTime = want();
    if (!v.paused) void a.play().catch(() => {});
    const onPause = () => a.pause();
    v.addEventListener("play", sync);
    v.addEventListener("playing", sync);
    v.addEventListener("pause", onPause);
    v.addEventListener("seeked", sync);
    v.addEventListener("timeupdate", sync);
    return () => {
      v.removeEventListener("play", sync);
      v.removeEventListener("playing", sync);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("seeked", sync);
      v.removeEventListener("timeupdate", sync);
      a.pause();
    };
  }, [playing, audioUrl, startMs, video, clipSeconds]);
}
