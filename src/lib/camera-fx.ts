/**
 * Moving camera effects (TikTok's Effects panel), drawn on the publisher's own frame after the
 * filter and any mask, so viewers see exactly what the host sees and a mirror never copies an
 * unmasked face. Everything is original canvas drawing: particles (sparkles, hearts, snow,
 * bokeh, petals, stars), a mirror, a glitch, a moving light leak and a VHS look.
 */
export const CAMERA_FX = [
  "none",
  "sparkle",
  "hearts",
  "snow",
  "bokeh",
  "petals",
  "stars",
  "mirror",
  "glitch",
  "leak",
  "vhs",
] as const;
export type CameraFx = (typeof CAMERA_FX)[number];

type Ctx = CanvasRenderingContext2D;
type P = { x: number; y: number; vx: number; vy: number; s: number; ph: number; hue: number };

const COUNT: Partial<Record<CameraFx, number>> = {
  sparkle: 26,
  hearts: 14,
  snow: 60,
  bokeh: 14,
  petals: 22,
  stars: 30,
};

function spawn(kind: CameraFx, top: boolean): P {
  const r = Math.random;
  const p: P = {
    x: r(),
    y: top ? -0.05 - r() * 0.1 : r(),
    vx: 0,
    vy: 0,
    s: 0,
    ph: r() * 6.28,
    hue: r(),
  };
  switch (kind) {
    case "hearts":
      // Rising from below.
      p.y = top ? 1.05 + r() * 0.1 : r();
      p.vy = -(0.06 + r() * 0.06);
      p.s = 0.03 + r() * 0.03;
      break;
    case "snow":
      p.vy = 0.05 + r() * 0.07;
      p.vx = (r() - 0.5) * 0.02;
      p.s = 0.003 + r() * 0.007;
      break;
    case "petals":
      p.vy = 0.05 + r() * 0.05;
      p.vx = 0.01 + r() * 0.03;
      p.s = 0.012 + r() * 0.012;
      break;
    case "bokeh":
      p.vy = -(0.005 + r() * 0.015);
      p.vx = (r() - 0.5) * 0.015;
      p.s = 0.05 + r() * 0.08;
      break;
    default:
      // sparkle / stars: twinkle in place.
      p.s = 0.008 + r() * 0.018;
  }
  return p;
}

function heart(ctx: Ctx, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x, y, x - s * 0.5, y - s * 0.1, x - s * 0.5, y + s * 0.25);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.55, x - s * 0.1, y + s * 0.7, x, y + s * 0.9);
  ctx.bezierCurveTo(x + s * 0.1, y + s * 0.7, x + s * 0.5, y + s * 0.55, x + s * 0.5, y + s * 0.25);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 0.1, x, y, x, y + s * 0.3);
  ctx.fill();
}

function glint(ctx: Ctx, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x, y, x + s, y);
  ctx.quadraticCurveTo(x, y, x, y + s);
  ctx.quadraticCurveTo(x, y, x - s, y);
  ctx.quadraticCurveTo(x, y, x, y - s);
  ctx.fill();
}

function star(ctx: Ctx, x: number, y: number, s: number, rot: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? s * 0.45 : s;
    const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

const HEART_COLORS = ["#fe2c55", "#ff5c8a", "#ff8fb1", "#ff3d7f", "#ffd1dc"];
const STAR_COLORS = ["#ffd76a", "#fff3b0", "#ffffff", "#ffb703"];
const BOKEH_COLORS = ["255,190,120", "255,120,170", "140,200,255", "255,230,150", "190,150,255"];

function pick(list: string[], v: number): string {
  return list[Math.min(list.length - 1, Math.floor(v * list.length))] ?? "#fff";
}

/** One painter per camera: keeps its own particles between frames. */
export function createFxPainter() {
  let kind: CameraFx = "none";
  let parts: P[] = [];
  let last = 0;
  let scan: CanvasPattern | null = null;

  function reset(k: CameraFx) {
    kind = k;
    parts = Array.from({ length: COUNT[k] ?? 0 }, () => spawn(k, false));
  }

  function particles(ctx: Ctx, w: number, h: number, t: number, dt: number) {
    const m = Math.min(w, h);
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]!;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.ph += dt * 2.4;
      if (p.y > 1.12 || p.y < -0.15 || p.x < -0.1 || p.x > 1.1) parts[i] = spawn(kind, true);
      const sway = Math.sin(p.ph) * 0.015;
      const x = (p.x + (kind === "hearts" || kind === "snow" ? sway : 0)) * w;
      const y = p.y * h;
      const s = p.s * m * 2;
      switch (kind) {
        case "hearts":
          ctx.globalAlpha = Math.min(1, Math.max(0, p.y * 1.4)) * 0.9;
          ctx.fillStyle = pick(HEART_COLORS, p.hue);
          heart(ctx, x, y, s);
          break;
        case "snow":
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = "#fff";
          ctx.beginPath();
          ctx.arc(x, y, s, 0, Math.PI * 2);
          ctx.fill();
          break;
        case "petals":
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = p.hue > 0.5 ? "#ffb3c7" : "#ff8fab";
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(p.ph);
          ctx.scale(1, 0.55 + Math.sin(p.ph * 1.3) * 0.35);
          ctx.beginPath();
          ctx.ellipse(0, 0, s, s * 0.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        case "bokeh": {
          const c = pick(BOKEH_COLORS, p.hue);
          const g = ctx.createRadialGradient(x, y, 0, x, y, s);
          g.addColorStop(0, `rgba(${c},0.35)`);
          g.addColorStop(0.7, `rgba(${c},0.22)`);
          g.addColorStop(1, `rgba(${c},0)`);
          ctx.globalAlpha = 0.6 + Math.sin(p.ph * 0.5) * 0.3;
          ctx.globalCompositeOperation = "screen";
          ctx.fillStyle = g;
          ctx.fillRect(x - s, y - s, s * 2, s * 2);
          ctx.globalCompositeOperation = "source-over";
          break;
        }
        case "sparkle": {
          const tw = Math.max(0, Math.sin(p.ph));
          if (tw < 0.05) {
            if (Math.sin(p.ph - dt * 2.4) > 0 && Math.random() < 0.5) parts[i] = spawn(kind, false);
            break;
          }
          ctx.globalAlpha = tw;
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = "#fff8e1";
          glint(ctx, x, y, s * (0.6 + tw * 0.6));
          ctx.globalCompositeOperation = "source-over";
          break;
        }
        case "stars": {
          const tw = 0.5 + Math.sin(p.ph) * 0.5;
          ctx.globalAlpha = 0.35 + tw * 0.65;
          ctx.fillStyle = pick(STAR_COLORS, p.hue);
          star(ctx, x, y, s * (0.7 + tw * 0.4), t / 1500 + p.hue * 6);
          break;
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function scanlines(ctx: Ctx): CanvasPattern | null {
    if (scan || typeof document === "undefined") return scan;
    const c = document.createElement("canvas");
    c.width = 4;
    c.height = 4;
    const g = c.getContext("2d");
    if (!g) return null;
    g.fillStyle = "rgba(0,0,0,0.55)";
    g.fillRect(0, 0, 4, 1);
    scan = ctx.createPattern(c, "repeat");
    return scan;
  }

  /** Draws the effect over the finished frame on `ctx`. */
  function paint(ctx: Ctx, k: CameraFx, w: number, h: number, now = performance.now()) {
    if (k !== kind) reset(k);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (k === "none") return;
    const c = ctx.canvas;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    switch (k) {
      case "mirror":
        // The left half reflected onto the right, like a kaleidoscope mirror.
        ctx.save();
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(c, 0, 0, w / 2, h, 0, 0, w / 2, h);
        ctx.restore();
        break;
      case "glitch": {
        // Mostly calm, then a short burst of shifted slices and colour fringes.
        const phase = (now % 1800) / 1800;
        if (phase > 0.82) {
          const n = 4 + Math.floor(Math.random() * 4);
          for (let i = 0; i < n; i++) {
            const y = Math.random() * h;
            const sh = h * (0.02 + Math.random() * 0.06);
            const dx = (Math.random() - 0.5) * w * 0.12;
            ctx.drawImage(c, 0, y, w, sh, dx, y, w, sh);
          }
          ctx.globalAlpha = 0.35;
          ctx.globalCompositeOperation = "screen";
          ctx.fillStyle = Math.random() > 0.5 ? "rgb(255,0,90)" : "rgb(0,230,255)";
          ctx.fillRect(0, Math.random() * h, w, h * 0.04);
        }
        ctx.globalAlpha = 0.18;
        ctx.globalCompositeOperation = "screen";
        ctx.drawImage(c, w * 0.006, 0, w, h);
        break;
      }
      case "leak": {
        const a = now / 2600;
        const x = w * (0.5 + Math.cos(a) * 0.6);
        const y = h * (0.3 + Math.sin(a * 0.7) * 0.4);
        const r = Math.max(w, h) * 0.6;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, "rgba(255,150,60,0.55)");
        g.addColorStop(0.5, "rgba(255,60,90,0.2)");
        g.addColorStop(1, "rgba(255,60,90,0)");
        ctx.globalCompositeOperation = "screen";
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        break;
      }
      case "vhs": {
        ctx.globalAlpha = 0.22;
        ctx.globalCompositeOperation = "screen";
        ctx.drawImage(c, w * 0.008, 0, w, h);
        const p = scanlines(ctx);
        if (p) {
          ctx.globalAlpha = 0.35;
          ctx.globalCompositeOperation = "multiply";
          ctx.fillStyle = p;
          ctx.fillRect(0, 0, w, h);
        }
        // A rolling bright band.
        const by = ((now / 4000) % 1) * h * 1.2 - h * 0.1;
        ctx.globalAlpha = 0.08;
        ctx.globalCompositeOperation = "screen";
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, by, w, h * 0.06);
        break;
      }
      default:
        particles(ctx, w, h, now, dt);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  return { paint };
}
