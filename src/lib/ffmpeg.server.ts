/**
 * Media work for sounds, done with ffmpeg on the server (deploy.sh installs it). A post keeps its
 * sound inside its own video file, so it plays the same everywhere (Android app, iPhone, browsers):
 *
 * - mixVideo: an added sound (with its own start and volume) over a video's own sound;
 * - renderSlides: photo posts and photo stories become a video (photos one after another, a soft
 *   crossfade between them, the chosen sound under them);
 * - extractSound: a post's own sound as sounds/<id>.m4a (so others can use it, even after the post
 *   is deleted) and whether it is silent;
 * - convertAudio: a song someone adds from their phone, turned into the same small m4a;
 * - stripAudio: a post without its sound (a sound taken down on a rights owner's complaint).
 *
 * Every job runs at the lowest CPU priority (nice 19) on two threads, at most two at a time, so the
 * LIVEs on the same server keep their CPU. Node built-ins are imported inside the functions: this
 * module only runs in the node server.
 */

import { SLIDE_FADE, SLIDE_SECONDS, slidesLength } from "./sounds-schemas";

export { SLIDE_FADE, SLIDE_SECONDS, slidesLength };

export type MediaCaps = { ok: boolean; xfade: boolean; version: string };

const JOB_SLOTS = 2;
let busy = 0;
const waiting: (() => void)[] = [];

/** Runs `fn` when one of the two media slots is free. */
export async function withMediaSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (busy >= JOB_SLOTS) await new Promise<void>((resolve) => waiting.push(resolve));
  busy += 1;
  try {
    return await fn();
  } finally {
    busy -= 1;
    waiting.shift()?.();
  }
}

/** A free slot right now (the background sound job never queues behind people's posts). */
export function mediaSlotFree() {
  return busy < JOB_SLOTS && waiting.length === 0;
}

type RunResult = { code: number | null; stdout: string; stderr: string };

async function run(cmd: string, args: string[], timeoutMs: number): Promise<RunResult> {
  const { spawn } = await import("node:child_process");
  return new Promise((resolve, reject) => {
    // nice (coreutils) keeps LIVE media first.
    const child = spawn("nice", ["-n", "19", cmd, ...args], { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d: Buffer) => {
      if (stdout.length < 1_000_000) stdout += d.toString();
    });
    child.stderr.on("data", (d: Buffer) => {
      stderr = (stderr + d.toString()).slice(-24_000);
    });
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });
}

let caps: { at: number; value: Promise<MediaCaps> } | null = null;

/** Whether ffmpeg is installed (and has the crossfade filter); checked again every 10 minutes. */
export function mediaCaps(): Promise<MediaCaps> {
  if (caps && Date.now() - caps.at < 600_000) return caps.value;
  const value = (async (): Promise<MediaCaps> => {
    try {
      const [v, p, f] = await Promise.all([
        run("ffmpeg", ["-hide_banner", "-version"], 10_000),
        run("ffprobe", ["-hide_banner", "-version"], 10_000),
        run("ffmpeg", ["-hide_banner", "-filters"], 10_000),
      ]);
      const ok = v.code === 0 && p.code === 0 && /amerge/.test(f.stdout) && /apad/.test(f.stdout);
      return {
        ok,
        xfade: /\sxfade\s/.test(f.stdout),
        version: /ffmpeg version (\S+)/.exec(v.stdout)?.[1] ?? "",
      };
    } catch {
      return { ok: false, xfade: false, version: "" };
    }
  })();
  caps = { at: Date.now(), value };
  return value;
}

export class MediaError extends Error {}

/** A fresh temporary folder, removed when `fn` ends. */
export async function withTempDir<T>(fn: (dir: string) => Promise<T>): Promise<T> {
  const [{ mkdtemp, rm }, { tmpdir }, { join }] = await Promise.all([
    import("node:fs/promises"),
    import("node:os"),
    import("node:path"),
  ]);
  const dir = await mkdtemp(join(tmpdir(), "kt-media-"));
  try {
    return await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

/** Downloads a public file to `file` (streamed, never held in memory). */
export async function download(url: string, file: string, maxBytes = 120 * 1024 * 1024) {
  const [{ createWriteStream }, { pipeline }, { Readable, Transform }] = await Promise.all([
    import("node:fs"),
    import("node:stream/promises"),
    import("node:stream"),
  ]);
  const res = await fetch(url, { signal: AbortSignal.timeout(90_000) });
  if (!res.ok || !res.body) throw new MediaError("Could not read the file");
  let seen = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _enc, done) {
      seen += chunk.length;
      if (seen > maxBytes) done(new MediaError("File too large"));
      else done(null, chunk);
    },
  });
  await pipeline(
    Readable.fromWeb(res.body as unknown as import("node:stream/web").ReadableStream),
    limit,
    createWriteStream(file),
  );
}

export type Probe = {
  duration: number;
  audio: boolean;
  video: boolean;
  width: number;
  height: number;
  /** The picture's codec as ffprobe names it (h264, hevc, vp8, vp9, av1, …), "" without one. */
  vcodec: string;
};

/**
 * The length of a file whose header has none (a phone browser's WebM recording is written as a
 * live stream: no duration at all), read from the end of its last video packet.
 */
async function scanDuration(input: string) {
  const r = await run(
    "ffprobe",
    [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "packet=pts_time,duration_time",
      "-of",
      "csv=p=0",
      input,
    ],
    60_000,
  );
  let end = 0;
  for (const line of r.stdout.split("\n")) {
    const [pts, dur] = line.split(",").map(Number);
    if (pts !== undefined && Number.isFinite(pts))
      end = Math.max(end, pts + (dur !== undefined && Number.isFinite(dur) ? dur : 0));
  }
  return end;
}

export async function probe(input: string): Promise<Probe> {
  const r = await run(
    "ffprobe",
    ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", input],
    60_000,
  );
  if (r.code !== 0) throw new MediaError("This file can't be read");
  const j = JSON.parse(r.stdout || "{}") as {
    format?: { duration?: string };
    streams?: {
      codec_type?: string;
      codec_name?: string;
      duration?: string;
      width?: number;
      height?: number;
    }[];
  };
  const streams = j.streams ?? [];
  const v = streams.find((s) => s.codec_type === "video");
  let duration = Number(j.format?.duration ?? v?.duration ?? 0);
  if (!Number.isFinite(duration) || duration <= 0) duration = v ? await scanDuration(input) : 0;
  return {
    duration: Number.isFinite(duration) ? duration : 0,
    audio: streams.some((s) => s.codec_type === "audio"),
    video: Boolean(v),
    width: v?.width ?? 0,
    height: v?.height ?? 0,
    vcodec: v?.codec_name ?? "",
  };
}

/**
 * How a post's picture goes into the MP4: H.264 and HEVC are copied as they are (HEVC tagged hvc1,
 * which iPhones need to play it); anything else (VP8/VP9 WebM from phone browsers, AV1, …) is
 * turned into H.264, at most 1280 pixels on its long side, so every phone can play the post.
 */
export function videoOut(vcodec: string) {
  if (vcodec === "h264") return ["-c:v", "copy"];
  if (vcodec === "hevc") return ["-c:v", "copy", "-tag:v", "hvc1"];
  return [
    "-vf",
    "scale='trunc(min(1,1280/max(iw,ih))*iw/2)*2':'trunc(min(1,1280/max(iw,ih))*ih/2)*2',format=yuv420p",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "26",
    "-pix_fmt",
    "yuv420p",
  ];
}

/** Ends the output with the video: its known length, else when the picture runs out. */
const lengthArgs = (duration: number) =>
  duration > 0 ? ["-t", duration.toFixed(3)] : ["-shortest"];

async function ffmpeg(args: string[], timeoutMs: number, loglevel = "error") {
  const r = await run(
    "ffmpeg",
    ["-hide_banner", "-nostdin", "-loglevel", loglevel, "-y", ...args],
    timeoutMs,
  );
  if (r.code !== 0) {
    console.error("[media] ffmpeg failed", r.code, r.stderr.slice(-1500));
    throw new MediaError("The sound could not be added. Please try again.");
  }
  return r;
}

const AUDIO_OUT = ["-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-ac", "2"];
const norm = (vol: number) =>
  `aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${vol.toFixed(3)}`;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Sound chain for an added sound: from its start, at its volume, padded with silence. */
function soundChain(input: number, volume: number) {
  return `[${input}:a:0]${norm(clamp(volume, 0, 2))},apad`;
}

/**
 * A video with an added sound. An H.264/HEVC picture is copied as it is (no re-encode, so it is
 * fast; see videoOut), the original sound and the added sound are summed at their volumes, a
 * limiter keeps the sum from clipping, and the result is exactly as long as the video.
 */
export async function mixVideo(o: {
  video: string;
  sound: string;
  out: string;
  startSeconds: number;
  originalVolume: number;
  soundVolume: number;
  duration: number;
  videoHasAudio: boolean;
  vcodec: string;
}) {
  const keepOriginal = o.videoHasAudio && o.originalVolume > 0.001;
  const graph = keepOriginal
    ? `[0:a:0]${norm(clamp(o.originalVolume, 0, 2))},apad[a0];${soundChain(1, o.soundVolume)}[a1];` +
      `[a0][a1]amerge=inputs=2,pan=stereo|c0=c0+c2|c1=c1+c3,alimiter=limit=0.95[a]`
    : `${soundChain(1, o.soundVolume)},alimiter=limit=0.95[a]`;
  await ffmpeg(
    [
      "-i",
      o.video,
      "-ss",
      clamp(o.startSeconds, 0, 3600).toFixed(3),
      "-i",
      o.sound,
      "-filter_complex",
      graph,
      "-map",
      "0:v:0",
      "-map",
      "[a]",
      ...lengthArgs(o.duration),
      ...videoOut(o.vcodec),
      ...AUDIO_OUT,
      "-movflags",
      "+faststart",
      "-threads",
      "2",
      o.out,
    ],
    // A copied picture takes seconds; a re-encoded 3-minute WebM about a minute at nice 19.
    o.vcodec === "h264" || o.vcodec === "hevc" ? 150_000 : 240_000,
  );
}

/**
 * Photos (already laid out by the phone as 720x1280 pictures) one after another with a soft
 * crossfade, as an H.264 video with the chosen sound (or silent).
 */
export async function renderSlides(o: {
  frames: string[];
  out: string;
  sound?: { file: string; startSeconds: number; volume: number } | null;
  /** Length of a one-photo video (stories: 15s). */
  single?: number;
  xfade: boolean;
}) {
  const n = o.frames.length;
  if (n < 1) throw new MediaError("Choose at least one photo");
  const per = n === 1 ? (o.single ?? 10) : SLIDE_SECONDS;
  const total = slidesLength(n, o.single ?? 10);
  const args: string[] = [];
  for (const f of o.frames) args.push("-loop", "1", "-framerate", "30", "-t", String(per), "-i", f);
  const fit =
    "scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,format=yuv420p";
  const parts: string[] = [];
  let last = "v0";
  if (n === 1 || o.xfade) {
    o.frames.forEach((_, i) => parts.push(`[${i}:v]${fit}[v${i}]`));
    for (let i = 1; i < n; i++) {
      const offset = (i * (per - SLIDE_FADE)).toFixed(3);
      parts.push(
        `[${last}][v${i}]xfade=transition=fade:duration=${SLIDE_FADE}:offset=${offset}[x${i}]`,
      );
      last = `x${i}`;
    }
  } else {
    // Older ffmpeg without xfade: each photo fades through black into the next.
    const out = (per - 0.25).toFixed(3);
    o.frames.forEach((_, i) =>
      parts.push(`[${i}:v]${fit},fade=t=in:st=0:d=0.25,fade=t=out:st=${out}:d=0.25[v${i}]`),
    );
    parts.push(`${o.frames.map((_, i) => `[v${i}]`).join("")}concat=n=${n}:v=1:a=0[cat]`);
    last = "cat";
  }
  if (o.sound) {
    args.push("-ss", clamp(o.sound.startSeconds, 0, 3600).toFixed(3), "-i", o.sound.file);
    parts.push(`${soundChain(n, o.sound.volume)},alimiter=limit=0.95[a]`);
  }
  await ffmpeg(
    [
      ...args,
      "-filter_complex",
      parts.join(";"),
      "-map",
      `[${last}]`,
      ...(o.sound ? ["-map", "[a]", ...AUDIO_OUT] : ["-an"]),
      "-t",
      total.toFixed(3),
      "-r",
      "30",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-tune",
      "stillimage",
      "-crf",
      "26",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      "-threads",
      "2",
      o.out,
    ],
    150_000,
  );
  return total;
}

/**
 * A post's own sound as a small m4a (at most 5 minutes), plus whether it is really silent (a
 * video without a sound track, or one whose loudest moment stays under -50 dB).
 */
export async function extractSound(input: string, out: string) {
  const info = await probe(input);
  if (!info.audio) return { audio: false, duration: info.duration };
  const r = await ffmpeg(
    [
      "-i",
      input,
      "-map",
      "0:a:0",
      "-vn",
      "-t",
      "300",
      ...AUDIO_OUT,
      "-movflags",
      "+faststart",
      out,
      "-map",
      "0:a:0",
      "-t",
      "300",
      "-af",
      "volumedetect",
      "-f",
      "null",
      "-",
    ],
    180_000,
    // volumedetect reports at the info level.
    "info",
  );
  const max = Number(/max_volume:\s*(-?[\d.]+) dB/.exec(r.stderr)?.[1] ?? "0");
  return { audio: !(Number.isFinite(max) && max < -50), duration: Math.min(info.duration, 300) };
}

/** A song from someone's phone: the first 5 minutes as a 128k m4a. */
export async function convertAudio(input: string, out: string) {
  const info = await probe(input);
  if (!info.audio) throw new MediaError("This file has no sound");
  await ffmpeg(
    [
      "-i",
      input,
      "-map",
      "0:a:0",
      "-vn",
      "-t",
      "300",
      ...AUDIO_OUT,
      "-movflags",
      "+faststart",
      out,
    ],
    120_000,
  );
  return { duration: Math.min(info.duration, 300) };
}

/** The same video without any sound (an H.264/HEVC picture is copied as it is). */
export async function stripAudio(input: string, out: string) {
  const info = await probe(input);
  await ffmpeg(
    [
      "-i",
      input,
      "-map",
      "0:v:0",
      ...videoOut(info.vcodec),
      "-an",
      "-movflags",
      "+faststart",
      "-threads",
      "2",
      out,
    ],
    240_000,
  );
}

/** Reads a finished file to upload it. */
export async function readFile(file: string) {
  const { readFile: read } = await import("node:fs/promises");
  return read(file);
}

export async function joinPath(...parts: string[]) {
  const { join } = await import("node:path");
  return join(...parts);
}
