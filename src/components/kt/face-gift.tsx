import { useEffect, useId, useRef } from "react";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import {
  FACE_GIFT_MS,
  MAGIC_KISS,
  blendFace,
  faceFromLandmarks,
  guessFace,
  headAnchor,
  magicKissStep,
  mapVideoPoint,
  swingStep,
  type Face,
} from "@/lib/face-gifts";
import { useI18n } from "@/lib/i18n";
import { loadFaceLandmarker, nextStamp } from "@/lib/face-track";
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
const RING = [0, 36, 72, 108, 144, 180, 216, 252, 288, 324];
const TRAIL = [0, 1, 2, 3, 4];

/** Writes the face as CSS variables (px relative to the scene) for the gift's own CSS to use. */
function writeFace(el: HTMLElement, f: Face, box: DOMRect, swing: number) {
  const px = (k: string, v: number) => el.style.setProperty(k, `${v.toFixed(1)}px`);
  const num = (k: string, v: number) => el.style.setProperty(k, v.toFixed(3));
  const x = (v: number) => v - box.left;
  const y = (v: number) => v - box.top;
  const head = headAnchor(f, 0.12);
  px("--fw", f.w);
  px("--fh", f.h);
  px("--ed", f.ed);
  px("--mw", f.mw);
  px("--hx", x(head.x));
  px("--hy", y(head.y));
  px("--ex", x((f.lx + f.rx) / 2));
  px("--ey", y((f.ly + f.ry) / 2));
  px("--lx", x(f.lx));
  px("--ly", y(f.ly));
  px("--rx", x(f.rx));
  px("--ry", y(f.ry));
  px("--nx", x(f.nx));
  px("--ny", y(f.ny));
  px("--mx", x(f.mx));
  px("--my", y(f.my));
  px("--ux", x(f.ux));
  px("--uy", y(f.uy));
  px("--chx", x(f.chx));
  px("--chy", y(f.chy));
  px("--kx", x(f.kx));
  px("--ky", y(f.ky));
  px("--tlx", x(f.tlx));
  px("--tly", y(f.tly));
  px("--trx", x(f.trx));
  px("--try", y(f.try));
  px("--rise", box.height - y(f.ky) + f.w);
  px("--drop", y(head.y) + f.w * 1.6);
  px("--yawx", f.yaw * f.w * 0.18);
  num("--yaw", f.yaw);
  num("--yawk", 1 - Math.abs(f.yaw) * 0.32);
  num("--jaw", f.jaw);
  num("--smile", f.smile);
  num("--blink", f.blink);
  num("--pucker", f.pucker);
  el.style.setProperty("--rot", `${((f.roll * 180) / Math.PI).toFixed(1)}deg`);
  el.style.setProperty("--swing", `${swing.toFixed(1)}deg`);
}

/**
 * A face gift on the LIVE. On this phone it finds the receiving person's face in their video
 * (MediaPipe Face Landmarker: eyes, nose, mouth, chin, temples, plus smile, blink, mouth open
 * and head turn), smooths it, and keeps the gift on the right spot while they move: hats on
 * the head, glasses and heart eyes on the eyes, a cat nose on the nose, a beard on the chin
 * that swings when the head moves, a rose in the mouth that falls if they open it wide, ears
 * that perk up when they smile, a "Meow!" when they open their mouth. Without a visible face it
 * uses their picture circle or the usual selfie spot. Nothing is sent anywhere.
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
  const { t } = useI18n();
  const root = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const magic = gift.art === "magic_kiss";

  useEffect(() => {
    playGiftSound(gift.art, "epic");
    // Magic Kiss ends itself (sooner after a kiss back); this is only its safety net.
    const timer = setTimeout(() => done.current(), magic ? MAGIC_KISS.maxMs : FACE_GIFT_MS);
    return () => clearTimeout(timer);
  }, [gift.id, gift.art, magic]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let alive = true;
    let raf = 0;
    let model: FaceLandmarker | null = null;
    let lastDetect = 0;
    let every = 90;
    let seen: Face | null = null;
    let seenAt = 0;
    let cur: Face | null = null;
    let prevT = 0;
    let prevX = 0;
    let swing = { angle: 0, speed: 0 };
    let openSince = 0;
    const kiss = { puckerSince: 0, backAt: 0 };
    let ended = false;
    const started = performance.now();
    const tile = findTile(el, target);
    const videoOf = () =>
      tile?.querySelector<HTMLVideoElement>(":scope > video:not(.kt-tile-pip)") ?? null;
    if (videoOf()) void loadFaceLandmarker().then((m) => (model = m));

    const frame = (now: number) => {
      if (!alive) return;
      const box = el.getBoundingClientRect();
      const video = videoOf();
      if (model && video && video.readyState >= 2 && video.videoWidth && now - lastDetect > every) {
        lastDetect = now;
        try {
          const t0 = performance.now();
          const r = model.detectForVideo(video, nextStamp(now));
          // Slow phones look less often instead of dropping frames.
          every = Math.min(220, Math.max(70, (performance.now() - t0) * 3));
          const lm = r.faceLandmarks[0];
          if (lm) {
            const shapes: Record<string, number> = {};
            for (const c of r.faceBlendshapes[0]?.categories ?? [])
              shapes[c.categoryName] = c.score;
            const vb = video.getBoundingClientRect();
            const size = { width: video.videoWidth, height: video.videoHeight };
            const fit = getComputedStyle(video).objectFit;
            const mirror = video.classList.contains("is-mirror");
            seen =
              faceFromLandmarks(lm, shapes, size, (p) => mapVideoPoint(p, size, vb, fit, mirror)) ??
              seen;
            seenAt = now;
          }
        } catch {
          model = null;
        }
      }
      const avatar = video ? null : tile?.querySelector<HTMLElement>(".kt-tile-avatar .kt-avatar");
      const tileBox = tile?.getBoundingClientRect() ?? box;
      // A face that turned away for a moment keeps its last place before falling back.
      const goal =
        seen && now - seenAt < 1500
          ? seen
          : guessFace(tileBox, avatar ? avatar.getBoundingClientRect() : null);
      cur = cur ? blendFace(cur, goal, 0.34) : goal;
      const dt = prevT ? Math.min(0.05, (now - prevT) / 1000) : 0.016;
      const vx = prevT ? (cur.cx - prevX) / Math.max(dt, 0.001) : 0;
      swing = swingStep(swing.angle, swing.speed, vx, dt);
      prevT = now;
      prevX = cur.cx;
      writeFace(el, cur, box, swing.angle);
      // Mouth open: "Meow!" for the cat; held open a moment, the rose falls.
      const open = cur.jaw > 0.38;
      if (open && !openSince) openSince = now;
      if (!open) openSince = 0;
      el.toggleAttribute("data-mouth-open", open);
      if (open && now - openSince > 220 && now - started > 1600) el.setAttribute("data-drop", "");
      el.toggleAttribute("data-smile", cur.smile > 0.45);
      if (magic) {
        // Kiss back: only a face really seen right now counts, never the picture fallback.
        const live = !!seen && now - seenAt < 600;
        const k = magicKissStep(kiss, now - started, live ? (seen?.pucker ?? 0) : 0, live);
        el.dataset["phase"] = k.phase;
        el.toggleAttribute("data-live", live);
        el.toggleAttribute("data-fade", k.fading);
        if (k.kissedBack) playGiftSound("magic_kiss_back", "legendary");
        if (k.done && !ended) {
          ended = true;
          done.current();
        }
      }
      el.dataset["ready"] = "";
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [gift.id, target, magic]);

  const art = gift.art;
  return (
    <div ref={root} className="kt-face-fx" data-art={art} role="status" aria-live="polite">
      <span className="sr-only">
        {gift.sender} · {gift.name}
      </span>
      {art === "magic_kiss" ? (
        <>
          {(["is-l", "is-r"] as const).map((side) => (
            <div key={side} className={`kt-fx kt-fx-blush ${side}`} aria-hidden="true">
              <i />
            </div>
          ))}
          <div className="kt-fx kt-fx-mkiss">
            <Art name="kiss_mark" className="kt-fx-mk-mark" />
            <span className="kt-fx-mk-glints" aria-hidden="true">
              {SPARKS.slice(0, 3).map((i) => (
                <i key={i} style={{ ["--i" as string]: i }} />
              ))}
            </span>
            <span className="kt-fx-mk-burst" aria-hidden="true">
              {BURST.map((a) => (
                <i key={a} style={{ ["--a" as string]: `${a}deg` }} />
              ))}
            </span>
            <div className="kt-fx-mk-lips">
              <span className="kt-fx-mk-trail" aria-hidden="true">
                {TRAIL.map((i) => (
                  <i key={i} style={{ ["--i" as string]: i }} />
                ))}
              </span>
              <div className="kt-fx-mk-bob">
                <Art name="magic_lips" />
              </div>
            </div>
          </div>
          <div className="kt-fx kt-fx-mk-mouth">
            <span className="kt-fx-mk-ring" aria-hidden="true">
              {RING.map((a) => (
                <i key={a} style={{ ["--a" as string]: `${a}deg` }} />
              ))}
            </span>
            <div className="kt-fx-mk-big">
              <Art name="magic_heart" />
            </div>
          </div>
          <div className="kt-fx kt-fx-mk-chin">
            <span className="kt-fx-mk-hint">
              <Art name="magic_lips" />
              {t("Kiss back!")}
            </span>
            <span className="kt-fx-mk-done">{t("Kissed back!")}</span>
          </div>
        </>
      ) : art === "kiss_heart" ? (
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
      ) : art === "heart_eyes" ? (
        <>
          {(["is-l", "is-r"] as const).map((side) => (
            <div key={side} className={`kt-fx kt-fx-heye ${side}`}>
              <div className="kt-fx-in">
                <Art name="heart_eye" />
              </div>
            </div>
          ))}
          <div className="kt-fx kt-fx-floaters" aria-hidden="true">
            {SPARKS.map((i) => (
              <i key={i} style={{ ["--i" as string]: i }} />
            ))}
          </div>
        </>
      ) : art === "cat_face" ? (
        <>
          <div className="kt-fx kt-fx-catears">
            <div className="kt-fx-in">
              <Art name="cat_ears" />
            </div>
          </div>
          <div className="kt-fx kt-fx-catnose">
            <div className="kt-fx-in">
              <Art name="cat_nose" />
            </div>
          </div>
          <div className="kt-fx kt-fx-meow" aria-hidden="true">
            <span>Meow!</span>
          </div>
        </>
      ) : art === "mouth_rose" ? (
        <div className="kt-fx kt-fx-rose">
          <div className="kt-fx-in">
            <div className="kt-fx-drop">
              <Art name="mouth_rose" />
            </div>
          </div>
        </div>
      ) : art === "big_beard" ? (
        <>
          <div className="kt-fx kt-fx-beard">
            <div className="kt-fx-in">
              <Art name="beard" />
            </div>
          </div>
          <div className="kt-fx kt-fx-must">
            <div className="kt-fx-in">
              <Art name="mustache" />
            </div>
          </div>
        </>
      ) : art === "angel_halo" ? (
        <>
          <div className="kt-fx kt-fx-wing is-l">
            <div className="kt-fx-in">
              <Art name="wing" />
            </div>
          </div>
          <div className="kt-fx kt-fx-wing is-r">
            <div className="kt-fx-in">
              <Art name="wing" />
            </div>
          </div>
          <div className="kt-fx kt-fx-halo">
            <div className="kt-fx-in">
              <Art name="halo" />
            </div>
          </div>
        </>
      ) : (
        <div
          className={`kt-fx ${
            art === "royal_crown" ? "kt-fx-crown" : art === "jamana" ? "kt-fx-jamana" : "kt-fx-hat"
          }`}
        >
          <div className="kt-fx-in">
            {art === "royal_crown" && <span className="kt-fx-rays" aria-hidden="true" />}
            <Art
              name={art === "royal_crown" ? "royal_crown" : art === "jamana" ? "jamana" : "top_hat"}
            />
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
