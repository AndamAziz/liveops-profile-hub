import { useEffect, useRef, useState } from "react";
import { Avatar } from "./avatar";
import { giftSoundEnabled } from "@/lib/gift-sound";
import { useI18n } from "@/lib/i18n";
import { type VideoGift, videoGiftSource } from "@/lib/video-gifts";
import type { SceneGift } from "./gift-scene";

/**
 * A big video gift over the whole LIVE: the clip plays once with its own sound (muted when
 * gift sounds are off or the browser refuses sound), the stage shakes as the roar lands,
 * and the sender's name rides on top. `onDone` lets the next queued gift start.
 */
export function VideoGiftScene({
  gift,
  video,
  onDone,
}: {
  gift: SceneGift;
  video: VideoGift;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const el = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"in" | "impact" | "out">("in");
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
    const safety = window.setTimeout(finish, video.duration * 1000 + 3000);
    const impact = window.setTimeout(() => setPhase("impact"), video.impactAt);
    v.muted = !giftSoundEnabled();
    v.src = videoGiftSource(video);
    v.addEventListener("ended", finish);
    v.addEventListener("error", finish);
    v.play().catch(() => {
      // No sound before the viewer has touched the page: play silently instead.
      v.muted = true;
      v.play().catch(finish);
    });
    return () => {
      window.clearTimeout(safety);
      window.clearTimeout(impact);
      v.removeEventListener("ended", finish);
      v.removeEventListener("error", finish);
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
      className={`kt-vgift is-${phase}${video.alpha ? " is-alpha" : ""}`}
      data-gift={video.key}
      role="status"
      aria-live="polite"
    >
      <div className="kt-vgift-dim" />
      <div className="kt-vgift-stage">
        <video
          ref={el}
          className="kt-vgift-video"
          playsInline
          preload="auto"
          poster={video.poster}
          aria-hidden="true"
        />
        {video.alpha && <canvas ref={canvas} className="kt-vgift-canvas" aria-hidden="true" />}
      </div>
      <div className="kt-vgift-shine" aria-hidden="true" />
      <div className="kt-vgift-caption">
        <Avatar src={gift.avatar ?? null} name={gift.sender} size={38} />
        <span>
          <strong>{gift.sender}</strong>
          <small>
            {t("sent")} {gift.name}
          </small>
        </span>
        {gift.quantity > 1 && <b>×{gift.quantity}</b>}
      </div>
    </div>
  );
}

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
