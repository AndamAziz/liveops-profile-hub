import type { Face } from "./face-gifts";

/**
 * Fun masks for the camera you publish: original cartoon faces drawn over your own face, so
 * people can go LIVE with the camera on without showing their face. They follow the head (tilt),
 * blink and open their mouth with you. `blur` is a plain privacy mosaic.
 */
export const CAMERA_MASKS = ["none", "sun", "panda", "cat", "cool", "blur"] as const;
export type CameraMask = (typeof CAMERA_MASKS)[number];

type Ctx = CanvasRenderingContext2D;
type Pose = { x: number; y: number; r: number; roll: number; blink: number; jaw: number };

/** Where a mask sits for a face: a circle covering forehead to chin and both cheeks. */
export function maskPose(f: Face): Pose {
  const size = Math.max(f.w * 1.05, f.h);
  return {
    x: f.cx,
    y: f.cy - f.h * 0.04,
    r: size * 0.66,
    roll: f.roll,
    blink: f.blink,
    jaw: f.jaw,
  };
}

function eye(
  ctx: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  blink: number,
  iris = "#1b1b22",
) {
  const open = Math.max(0.12, 1 - blink * 0.9);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, open);
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  if (open > 0.4) {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(-rx * 0.3, -ry * 0.35, rx * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function mouth(ctx: Ctx, r: number, jaw: number, y: number, color = "#7a1f2b", line = "#4a1a12") {
  if (jaw > 0.22) {
    const h = r * (0.08 + jaw * 0.22);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, y + h * 0.4, r * 0.2, h, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff8fa3";
    ctx.beginPath();
    ctx.ellipse(0, y + h * 0.95, r * 0.11, h * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = line;
    ctx.lineWidth = r * 0.05;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, y - r * 0.12, r * 0.24, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
  }
}

function cheeks(ctx: Ctx, r: number, color = "rgba(255, 110, 140, 0.45)") {
  ctx.fillStyle = color;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * r * 0.5, r * 0.18, r * 0.13, r * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The golden Kurdish sun (21 rays) with a happy face. */
function sun(ctx: Ctx, p: Pose) {
  const { r } = p;
  ctx.fillStyle = "#f7b500";
  for (let i = 0; i < 21; i++) {
    const a = (i / 21) * Math.PI * 2;
    const w = (Math.PI / 21) * 0.62;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - w) * r * 0.9, Math.sin(a - w) * r * 0.9);
    ctx.lineTo(Math.cos(a) * r * 1.32, Math.sin(a) * r * 1.32);
    ctx.lineTo(Math.cos(a + w) * r * 0.9, Math.sin(a + w) * r * 0.9);
    ctx.fill();
  }
  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r);
  g.addColorStop(0, "#fff1a6");
  g.addColorStop(0.55, "#ffd23f");
  g.addColorStop(1, "#f0a500");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#d98a00";
  ctx.lineWidth = r * 0.04;
  ctx.stroke();
  eye(ctx, -r * 0.33, -r * 0.14, r * 0.1, r * 0.14, p.blink, "#5a2d0c");
  eye(ctx, r * 0.33, -r * 0.14, r * 0.1, r * 0.14, p.blink, "#5a2d0c");
  cheeks(ctx, r);
  mouth(ctx, r, p.jaw, r * 0.38);
}

function panda(ctx: Ctx, p: Pose) {
  const { r } = p;
  ctx.fillStyle = "#16161a";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(s * r * 0.72, -r * 0.74, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  const g = ctx.createRadialGradient(-r * 0.2, -r * 0.3, r * 0.1, 0, 0, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(1, "#e4e4ea");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#16161a";
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * r * 0.36, -r * 0.08);
    ctx.rotate(s * -0.5);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.2, r * 0.27, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * r * 0.36, -r * 0.1);
    const open = Math.max(0.15, 1 - p.blink * 0.9);
    ctx.scale(1, open);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#16161a";
    ctx.beginPath();
    ctx.arc(r * 0.015, r * 0.01, r * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#16161a";
  ctx.beginPath();
  ctx.ellipse(0, r * 0.2, r * 0.12, r * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  cheeks(ctx, r, "rgba(255, 140, 160, 0.4)");
  mouth(ctx, r, p.jaw, r * 0.46, "#5a1622", "#16161a");
}

function cat(ctx: Ctx, p: Pose) {
  const { r } = p;
  for (const s of [-1, 1]) {
    ctx.fillStyle = "#f28c28";
    ctx.beginPath();
    ctx.moveTo(s * r * 0.92, -r * 0.2);
    ctx.lineTo(s * r * 0.78, -r * 1.12);
    ctx.lineTo(s * r * 0.22, -r * 0.82);
    ctx.fill();
    ctx.fillStyle = "#ffb3c1";
    ctx.beginPath();
    ctx.moveTo(s * r * 0.76, -r * 0.36);
    ctx.lineTo(s * r * 0.72, -r * 0.94);
    ctx.lineTo(s * r * 0.36, -r * 0.76);
    ctx.fill();
  }
  const g = ctx.createRadialGradient(-r * 0.2, -r * 0.3, r * 0.1, 0, 0, r);
  g.addColorStop(0, "#ffc27a");
  g.addColorStop(1, "#ee8420");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#c9650f";
  for (const dx of [-0.18, 0, 0.18]) {
    ctx.beginPath();
    ctx.ellipse(dx * r, -r * 0.7, r * 0.045, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#fff5e6";
  ctx.beginPath();
  ctx.ellipse(0, r * 0.36, r * 0.42, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * r * 0.36, -r * 0.12);
    ctx.scale(1, Math.max(0.1, 1 - p.blink * 0.92));
    ctx.fillStyle = "#7ed957";
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.15, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#14140f";
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.035, r * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#ff7c9c";
  ctx.beginPath();
  ctx.moveTo(-r * 0.08, r * 0.16);
  ctx.lineTo(r * 0.08, r * 0.16);
  ctx.lineTo(0, r * 0.26);
  ctx.fill();
  ctx.strokeStyle = "rgba(60, 30, 10, 0.75)";
  ctx.lineWidth = r * 0.018;
  for (const s of [-1, 1])
    for (const dy of [-0.05, 0.05, 0.15]) {
      ctx.beginPath();
      ctx.moveTo(s * r * 0.3, r * (0.28 + dy * 0.5));
      ctx.lineTo(s * r * 0.95, r * (0.2 + dy * 1.4));
      ctx.stroke();
    }
  mouth(ctx, r, p.jaw, r * 0.46, "#6b1a26", "#5a2a10");
}

function cool(ctx: Ctx, p: Pose) {
  const { r } = p;
  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r);
  g.addColorStop(0, "#fff27a");
  g.addColorStop(1, "#f6c419");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#d9a300";
  ctx.lineWidth = r * 0.035;
  ctx.stroke();
  ctx.fillStyle = "#121216";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(s > 0 ? r * 0.06 : -r * 0.68, -r * 0.34, r * 0.62, r * 0.36, r * 0.14);
    ctx.fill();
  }
  ctx.fillRect(-r * 0.1, -r * 0.3, r * 0.2, r * 0.07);
  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * r * 0.48, -r * 0.24, r * 0.1, r * 0.04, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  mouth(ctx, r, p.jaw, r * 0.42, "#6b1a26", "#5a3a00");
}

const ART: Record<Exclude<CameraMask, "none" | "blur">, (ctx: Ctx, p: Pose) => void> = {
  sun,
  panda,
  cat,
  cool,
};

/** Draws one mask (not `blur`, which needs the picture) centred on the pose. */
export function drawMask(ctx: Ctx, kind: CameraMask, p: Pose) {
  if (kind === "none" || kind === "blur") return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.roll);
  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = p.r * 0.08;
  ART[kind](ctx, p);
  ctx.restore();
}

/** A privacy mosaic over the face: big square blocks that hide who it is. */
export function drawMosaic(
  ctx: Ctx,
  tiny: CanvasRenderingContext2D,
  source: CanvasImageSource,
  p: Pose,
) {
  const side = p.r * 2.3;
  const x = p.x - side / 2;
  const y = p.y - side / 2;
  tiny.canvas.width = 9;
  tiny.canvas.height = 9;
  tiny.imageSmoothingEnabled = true;
  tiny.drawImage(source, x, y, side, side, 0, 0, 9, 9);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.r * 1.05, p.r * 1.15, p.roll, 0, Math.PI * 2);
  ctx.clip();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tiny.canvas, x, y, side, side);
  ctx.restore();
  ctx.imageSmoothingEnabled = true;
}

/** No face found (yet): the whole picture is blurred so a mask never lets a face slip through. */
export function drawHidden(
  ctx: Ctx,
  tiny: CanvasRenderingContext2D,
  source: CanvasImageSource,
  w: number,
  h: number,
) {
  const tw = Math.max(4, Math.round(w / 40));
  const th = Math.max(4, Math.round(h / 40));
  tiny.canvas.width = tw;
  tiny.canvas.height = th;
  tiny.imageSmoothingEnabled = true;
  tiny.drawImage(source, 0, 0, tw, th);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(tiny.canvas, 0, 0, w, h);
  ctx.fillStyle = "rgba(10, 10, 16, 0.25)";
  ctx.fillRect(0, 0, w, h);
}
