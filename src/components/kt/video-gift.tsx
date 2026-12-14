import { useEffect, useRef, useState } from "react";
import { giftSoundEnabled } from "@/lib/gift-sound";
import { type VideoGift, videoGiftSource } from "@/lib/video-gifts";

/**
 * A big video gift over the whole LIVE: the clip plays once with its own sound (muted when
 * gift sounds are off or the browser refuses sound), the stage shakes as the roar lands,
 * and the sender's name shows above the chat like an entrance (VideoGiftSender in the room).
 * `onDone` lets the next queued gift start.
 */
export function VideoGiftScene({ video, onDone }: { video: VideoGift; onDone: () => void }) {
  const el = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"in" | "out">("in");
  // The clip shows only once it really plays: a still picture (the old poster) never covers the LIVE.
  const [playing, setPlaying] = useState(false);
  // The clip could not play at all (e.g. iPhone in Low Power Mode refuses video): show its
  // picture for a moment instead, so the gift is never silently lost.
  const [still, setStill] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const v = el.current;
    if (!v) return;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      setPhase("out");
      window.setTimeout(() => done.current(), 450);
    };
    // A clip that cannot start (slow network, no free video decoder) gives up after a few
    // seconds instead of holding the queue; once it plays, it gets its own length plus a margin.
    const fallback = () => {
      if (finished || v.currentTime > 0) return finish();
      window.clearTimeout(safety);
      setStill(true);
      safety = window.setTimeout(finish, STILL_MS);
    };
    let safety = window.setTimeout(fallback, START_MS);
    const started = () => {
      setPlaying(true);
      window.clearTimeout(safety);
      safety = window.setTimeout(finish, (video.duration - v.currentTime) * 1000 + 3000);
    };
    v.addEventListener("playing", started, { once: true });
    // Each roar shakes the stage and flashes, timed to the clip itself (not the wall clock).
    let next = 0;
    let raf = 0;
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const watch = () => {
      const at = video.impacts[next];
      if (at !== undefined && v.currentTime * 1000 >= at) {
        next++;
        flash.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 700,
          easing: "ease-out",
        });
        if (!calm) stage.current?.animate(SHAKE, { duration: 600, easing: "ease-out" });
      }
      raf = requestAnimationFrame(watch);
    };
    raf = requestAnimationFrame(watch);
    v.muted = !giftSoundEnabled();
    v.src = videoGiftSource(video);
    v.addEventListener("ended", finish);
    v.addEventListener("error", fallback);
    // The browser refused sound (no touch on this page yet): play silently, and turn the sound
    // on with the next touch while the clip is still playing, instead of staying mute.
    const unmute = () => {
      if (!finished && giftSoundEnabled()) v.muted = false;
    };
    const listen = (on: boolean) => {
      for (const type of ["pointerdown", "touchend", "keydown"])
        (on ? window.addEventListener : window.removeEventListener)(type, unmute, true);
    };
    v.play().catch(() => {
      v.muted = true;
      listen(true);
      v.play().catch(fallback);
    });
    return () => {
      listen(false);
      window.clearTimeout(safety);
      cancelAnimationFrame(raf);
      v.removeEventListener("playing", started);
      v.removeEventListener("ended", finish);
      v.removeEventListener("error", fallback);
      v.pause();
      v.removeAttribute("src");
      v.load();
    };
  }, [video]);

  // Alpha-packed clips (colour | mask) are drawn through WebGL so only the animal shows.
  useEffect(() => {
    if (!video.alpha || !canvas.current || !el.current) return;
    return drawAlphaVideo(canvas.current, el.current);
  }, [video]);

  return (
    <div
      className={`kt-vgift is-${phase}${playing ? " is-playing" : ""}${video.alpha ? " is-alpha" : ""}${still ? " is-still" : ""}`}
      data-gift={video.key}
      role="status"
      aria-live="polite"
    >
      <div className="kt-vgift-dim" />
      <div ref={stage} className="kt-vgift-stage">
        <video ref={el} className="kt-vgift-video" playsInline preload="auto" aria-hidden="true" />
        {video.alpha && <canvas ref={canvas} className="kt-vgift-canvas" aria-hidden="true" />}
        {still && <img className="kt-vgift-still" src={video.poster} alt="" aria-hidden="true" />}
      </div>
      <div className="kt-vgift-shine" aria-hidden="true" />
      <div ref={flash} className="kt-vgift-flash" aria-hidden="true" />
    </div>
  );
}

/** How long a clip may take to start playing before the gift moves on without it. */
const START_MS = 6000;
/** How long the clip's picture stands in when the clip itself cannot play. */
const STILL_MS = 3500;

const SHAKE: Keyframe[] = [
  { translate: "0 0" },
  { translate: "-8px 5px", offset: 0.15 },
  { translate: "7px -5px", offset: 0.3 },
  { translate: "-5px -3px", offset: 0.45 },
  { translate: "4px 4px", offset: 0.6 },
  { translate: "-2px 1px", offset: 0.8 },
  { translate: "0 0" },
];

const VERT = `attribute vec2 p;varying vec2 uv;void main(){uv=vec2((p.x+1.)/2.,(1.-p.y)/2.);gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision mediump float;varying vec2 uv;uniform sampler2D t;void main(){vec3 c=texture2D(t,vec2(uv.x*.5,uv.y)).rgb;float a=texture2D(t,vec2(.5+uv.x*.5,uv.y)).r;gl_FragColor=vec4(c*a,a);}`;

/** Draws each frame of a side-by-side colour|alpha video with transparency; returns cleanup. */
function drawAlphaVideo(cv: HTMLCanvasElement, v: HTMLVideoElement) {
  const gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true });
  if (!gl) {
    cv.closest(".kt-vgift")?.classList.remove("is-alpha");
    return;
  }
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  let raf = 0;
  const frame = () => {
    if (v.readyState >= 2 && v.videoWidth) {
      const w = v.videoWidth / 2;
      if (cv.width !== w || cv.height !== v.videoHeight) {
        cv.width = w;
        cv.height = v.videoHeight;
        gl.viewport(0, 0, w, v.videoHeight);
      }
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
      } catch {
        // A frame WebGL cannot read: show the clip as it is rather than nothing.
        cv.closest(".kt-vgift")?.classList.remove("is-alpha");
        return;
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
