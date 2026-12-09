import { useEffect, useId, useRef } from "react";
import type { FaceDetector } from "@mediapipe/tasks-vision";
import {
  FACE_GIFT_MS,
  blendFace,
  faceAnchors,
  faceFromDetection,
  guessFace,
  mapVideoPoint,
  type Face,
} from "@/lib/face-gifts";
import { loadFaceDetector, nextStamp } from "@/lib/face-track";
import { playGiftSound } from "@/lib/gift-sound";
import { FACE_ART, FACE_ART_BOX } from "./face-gift-art";
import type { SceneGift } from "./gift-scene";

function Art({ name, className }: { name: string; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const draw = FACE_ART[name];
  if (!draw) return null;
  return (
    <svg className={className} viewBox={FACE_ART_BOX[name]} aria-hidden="true">
      {draw((n) => `${uid}-fx-${n}`)}
    </svg>
  );
}

/** The stage tile of the person the gift is for (the host when unknown or not on this stage). */
function findTile(root: HTMLElement, target: string | null | undefined): HTMLElement | null {
  const scope: ParentNode = root.closest(".kt-room") ?? document;
  const esc = (v: string) => (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(v) : v);
  return (
    (target ? scope.querySelector<HTMLElement>(`.kt-tile[data-member="${esc(target)}"]`) : null) ??
    scope.querySelector<HTMLElement>(".kt-tile[data-host]") ??
    scope.querySelector<HTMLElement>(".kt-tile")
  );
}

const BURST = [0, 50, 100, 150, 200, 250, 300];
const SPARKS = [0, 1, 2, 3, 4, 5];
const PETALS = [0, 1, 2, 3, 4, 5, 6, 7];

/**
 * A face gift on the LIVE: it finds the receiving person's face in their video on this phone
 * (BlazeFace, about ten times a second, smoothed) and keeps the hat, crown, glasses or kiss on
 * it while they move; without a visible face it uses their picture circle or the usual selfie
 * spot. Everything is drawn here, nothing is sent anywhere.
 */
export function FaceGiftScene({
  gift,
  target,
  onDone,
}: {
  gift: SceneGift;
  target?: string | null;
  onDone: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    playGiftSound(gift.art, "epic");
    const timer = setTimeout(() => done.current(), FACE_GIFT_MS);
    return () => clearTimeout(timer);
  }, [gift.id, gift.art]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let alive = true;
    let raf = 0;
    let detector: FaceDetector | null = null;
    let lastDetect = 0;
    let seen: Face | null = null;
    let seenAt = 0;
    let cur: Face | null = null;
    const tile = findTile(el, target);
    const videoOf = () =>
      tile?.querySelector<HTMLVideoElement>(":scope > video:not(.kt-tile-pip)") ?? null;
    if (videoOf()) void loadFaceDetector().then((d) => (detector = d));

    const frame = (now: number) => {
      if (!alive) return;
      const box = el.getBoundingClientRect();
      const video = videoOf();
      if (detector && video && video.readyState >= 2 && video.videoWidth && now - lastDetect > 95) {
        lastDetect = now;
        try {
          const found = detector.detectForVideo(video, nextStamp(now)).detections[0];
          if (found?.boundingBox) {
            const vb = video.getBoundingClientRect();
            const frameSize = { width: video.videoWidth, height: video.videoHeight };
            const fit = getComputedStyle(video).objectFit;
            const mirror = video.classList.contains("is-mirror");
            seen = faceFromDetection(found.boundingBox, found.keypoints ?? [], frameSize, (p) =>
              mapVideoPoint(p, frameSize, vb, fit, mirror),
            );
            seenAt = now;
          }
        } catch {
          detector = null;
        }
      }
      const avatar = video ? null : tile?.querySelector<HTMLElement>(".kt-tile-avatar .kt-avatar");
      const tileBox = tile?.getBoundingClientRect() ?? box;
      const goal =
        seen && now - seenAt < 800
          ? seen
          : guessFace(tileBox, avatar ? avatar.getBoundingClientRect() : null);
      cur = cur ? blendFace(cur, goal, 0.3) : goal;
      const a = faceAnchors(cur);
      const set = (k: string, v: number) => el.style.setProperty(k, `${v.toFixed(1)}px`);
      set("--fw", cur.w);
      set("--ed", cur.ed);
      set("--hx", a.head.x - box.left);
      set("--hy", a.head.y - box.top);
      set("--ex", a.eyes.x - box.left);
      set("--ey", a.eyes.y - box.top);
      set("--kx", a.cheek.x - box.left);
      set("--ky", a.cheek.y - box.top);
      set("--rise", box.height - (a.cheek.y - box.top) + cur.w);
      set("--drop", a.head.y - box.top + cur.w * 1.6);
      el.style.setProperty("--rot", `${a.deg.toFixed(1)}deg`);
      el.dataset["ready"] = "";
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [gift.id, target]);

  const art = gift.art;
  return (
    <div ref={root} className="kt-face-fx" data-art={art} role="status" aria-live="polite">
      <span className="sr-only">
        {gift.sender} · {gift.name}
      </span>
      {art === "kiss_heart" ? (
        <div className="kt-fx kt-fx-kiss">
          <Art name="kiss_mark" className="kt-fx-lipmark" />
          <span className="kt-fx-burst" aria-hidden="true">
            {BURST.map((a) => (
              <i key={a} style={{ ["--a" as string]: `${a}deg` }} />
            ))}
          </span>
          <Art name="kiss_heart" className="kt-fx-heart" />
        </div>
      ) : art === "cool_glasses" ? (
        <div className="kt-fx kt-fx-glasses">
          <div className="kt-fx-in">
            <Art name="cool_glasses" />
          </div>
        </div>
      ) : art === "flower_crown" ? (
        <div className="kt-fx kt-fx-flowers">
          <div className="kt-fx-in">
            <Art name="flower_crown" />
            <span className="kt-fx-petals" aria-hidden="true">
              {PETALS.map((i) => (
                <i key={i} style={{ ["--i" as string]: i }} />
              ))}
            </span>
          </div>
        </div>
      ) : (
        <div className={`kt-fx ${art === "royal_crown" ? "kt-fx-crown" : "kt-fx-hat"}`}>
          <div className="kt-fx-in">
            {art === "royal_crown" && <span className="kt-fx-rays" aria-hidden="true" />}
            <Art name={art === "royal_crown" ? "royal_crown" : "top_hat"} />
            <span className="kt-fx-sparks" aria-hidden="true">
              {SPARKS.map((i) => (
                <i key={i} style={{ ["--i" as string]: i }} />
              ))}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
