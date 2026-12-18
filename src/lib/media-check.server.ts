/**
 * The picture check on our own server (see src/lib/media-check.ts for the rules). ffmpeg turns a
 * picture, or frames spread over a video, into small square RGB frames; a long-lived worker
 * process (deploy/moderation/nsfw-worker.mjs, installed by deploy/moderation/install-nsfw.sh into
 * /var/lib/kurdtik/nsfw with the model and the ONNX runtime) scores them. Nothing leaves this
 * server. The worker starts on the first check and stops after 3 quiet minutes (about 300 MB).
 *
 * A refused file is deleted from storage by the caller and never shown. When the check itself is
 * not installed or breaks (not people's fault) the post goes out and the log says why, so a broken
 * check never stops everyone from posting. Every check is written to the service-only
 * `media_checks` log.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CHECK_SIZE,
  MAX_FRAMES,
  REFUSED_MESSAGE,
  frameCount,
  refused,
  type CheckKind,
  type CheckPlace,
} from "./media-check";

export class MediaRefused extends Error {
  constructor() {
    super(REFUSED_MESSAGE);
  }
}

const DIR = process.env["KT_NSFW_DIR"] || "/var/lib/kurdtik/nsfw";
const IDLE_MS = 180_000;
const CHECK_TIMEOUT_MS = 60_000;

type Answer = { id?: number; ready?: boolean; scores?: number[]; error?: string };
type Worker = {
  send: (msg: object) => void;
  ready: Promise<void>;
  waiting: Map<number, (a: Answer) => void>;
  stop: () => void;
};

let worker: Worker | null = null;
let idle: ReturnType<typeof setTimeout> | null = null;
let nextId = 1;
let missingNoted = false;

async function installed() {
  const [{ access }, { join }] = await Promise.all([
    import("node:fs/promises"),
    import("node:path"),
  ]);
  try {
    await Promise.all([
      access(join(DIR, "nsfw-worker.mjs")),
      access(join(DIR, "model.onnx")),
      access(join(DIR, "node_modules", "onnxruntime-node", "package.json")),
    ]);
    return true;
  } catch {
    return false;
  }
}

async function startWorker(): Promise<Worker> {
  const [{ spawn }, { join }] = await Promise.all([
    import("node:child_process"),
    import("node:path"),
  ]);
  // Lowest CPU priority, two threads: the LIVEs on this server keep their CPU.
  const child = spawn(
    "nice",
    ["-n", "19", process.execPath, join(DIR, "nsfw-worker.mjs"), join(DIR, "model.onnx")],
    { cwd: DIR, stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, KT_NSFW_THREADS: "2" } },
  );
  const waiting = new Map<number, (a: Answer) => void>();
  let readyOk!: () => void;
  let readyFail!: (e: Error) => void;
  const ready = new Promise<void>((ok, fail) => {
    readyOk = ok;
    readyFail = fail;
  });
  let buf = "";
  child.stdout.on("data", (d: Buffer) => {
    buf += d.toString();
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      let msg: Answer;
      try {
        msg = JSON.parse(line) as Answer;
      } catch {
        continue;
      }
      if (msg.ready) readyOk();
      else if (typeof msg.id === "number") {
        waiting.get(msg.id)?.(msg);
        waiting.delete(msg.id);
      }
    }
  });
  let errText = "";
  child.stderr.on("data", (d: Buffer) => {
    errText = (errText + d.toString()).slice(-2000);
  });
  const gone = (why: string) => {
    if (worker?.waiting === waiting) worker = null;
    readyFail(new Error(why));
    for (const done of waiting.values()) done({ error: why });
    waiting.clear();
  };
  child.on("error", (e) => gone(String(e.message)));
  child.on("exit", (code) => {
    if (code) console.error("[media-check] worker stopped", code, errText.slice(-600));
    gone(`worker exited ${code}`);
  });
  return {
    send: (msg) => child.stdin.write(`${JSON.stringify(msg)}\n`),
    ready,
    waiting,
    stop: () => {
      child.stdin.end();
      setTimeout(() => child.kill("SIGKILL"), 5000).unref();
    },
  };
}

async function score(file: string, n: number): Promise<number[]> {
  if (idle) clearTimeout(idle);
  if (!worker) worker = await startWorker();
  const w = worker;
  await w.ready;
  const id = nextId++;
  try {
    const answer = await new Promise<Answer>((resolve) => {
      const timer = setTimeout(() => resolve({ error: "timeout" }), CHECK_TIMEOUT_MS);
      w.waiting.set(id, (a) => {
        clearTimeout(timer);
        resolve(a);
      });
      w.send({ id, file, size: CHECK_SIZE, n });
    });
    if (answer.error === "timeout") {
      // A stuck worker is replaced on the next check.
      w.stop();
      if (worker === w) worker = null;
    }
    if (!answer.scores) throw new Error(answer.error ?? "no answer");
    return answer.scores;
  } finally {
    if (idle) clearTimeout(idle);
    idle = setTimeout(() => {
      if (worker === w && !w.waiting.size) {
        worker = null;
        w.stop();
      }
    }, IDLE_MS);
    idle.unref();
  }
}

async function ffmpegFrames(args: string[]) {
  const { spawn } = await import("node:child_process");
  return new Promise<void>((resolve, reject) => {
    const child = spawn(
      "nice",
      // Only web addresses may be read (a file pretending to be a playlist cannot reach local files).
      [
        "-n",
        "19",
        "ffmpeg",
        "-hide_banner",
        "-nostdin",
        "-loglevel",
        "error",
        "-y",
        "-protocol_whitelist",
        "https,tls,tcp,http",
        ...args,
      ],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
    let err = "";
    child.stderr.on("data", (d: Buffer) => {
      err = (err + d.toString()).slice(-1500);
    });
    const timer = setTimeout(() => child.kill("SIGKILL"), 120_000);
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg ${code}: ${err}`));
    });
  });
}

const SQUARE = `scale=${CHECK_SIZE}:${CHECK_SIZE}:flags=bicubic,format=rgb24`;

/** The frames of a picture or video as one raw RGB file; returns how many frames it holds. */
async function makeFrames(input: string, kind: CheckKind, out: string) {
  if (kind === "image") {
    await ffmpegFrames(["-i", input, "-frames:v", "1", "-vf", SQUARE, "-f", "rawvideo", out]);
  } else {
    const { probe } = await import("./ffmpeg.server");
    const info = await probe(input).catch(() => null);
    const duration = info?.duration ?? 0;
    const n = frameCount(duration);
    // Frames spread evenly over the whole video (the first one a moment in).
    const rate = duration > 0 ? `fps=${(n / duration).toFixed(4)}` : "fps=1";
    await ffmpegFrames([
      "-i",
      input,
      "-frames:v",
      String(n),
      "-vf",
      `${rate},${SQUARE}`,
      "-f",
      "rawvideo",
      out,
    ]);
  }
  const { stat } = await import("node:fs/promises");
  const size = (await stat(out)).size;
  return Math.min(MAX_FRAMES, Math.floor(size / (CHECK_SIZE * CHECK_SIZE * 3)));
}

async function log(
  db: SupabaseClient,
  row: {
    user_id: string;
    place: CheckPlace;
    verdict: "ok" | "refused" | "error" | "skipped";
    score: number | null;
    frames: number;
    ms: number;
    note?: string | null;
  },
) {
  try {
    await db.from("media_checks").insert({ ...row, note: row.note ?? null });
  } catch {
    /* the log is only a record */
  }
}

export type CheckItem = { url: string; kind: CheckKind; place: CheckPlace };

/**
 * Checks files people uploaded (public storage URLs of this project) before they are used.
 * Throws MediaRefused when one of them is not suitable for everyone; returns otherwise.
 */
export async function checkMedia(db: SupabaseClient, actor: string, items: CheckItem[]) {
  if (!items.length) return;
  if (!(await installed())) {
    if (!missingNoted) console.warn("[media-check] not installed: posts are not checked");
    missingNoted = true;
    for (const it of items)
      await log(db, {
        user_id: actor,
        place: it.place,
        verdict: "skipped",
        score: null,
        frames: 0,
        ms: 0,
      });
    return;
  }
  const { withTempDir } = await import("./ffmpeg.server");
  for (const [i, it] of items.entries()) {
    const t0 = Date.now();
    let frames = 0;
    try {
      const scores = await withTempDir(async (dir) => {
        const out = `${dir}/frames-${i}.rgb`;
        frames = await makeFrames(it.url, it.kind, out);
        if (!frames) throw new Error("no frames");
        return score(out, frames);
      });
      const top = scores.length ? Math.max(...scores) : 0;
      const bad = refused(it.kind, scores);
      await log(db, {
        user_id: actor,
        place: it.place,
        verdict: bad ? "refused" : "ok",
        score: top,
        frames,
        ms: Date.now() - t0,
      });
      if (bad) throw new MediaRefused();
    } catch (e) {
      if (e instanceof MediaRefused) throw e;
      console.error(
        "[media-check] check failed",
        it.place,
        String((e as Error)?.message ?? e).slice(0, 300),
      );
      await log(db, {
        user_id: actor,
        place: it.place,
        verdict: "error",
        score: null,
        frames,
        ms: Date.now() - t0,
        note: String((e as Error)?.message ?? e).slice(0, 300),
      });
    }
  }
}

/** The public URL of a file in one of this project's storage buckets. */
export function storageUrl(bucket: "videos" | "profile-avatars", path: string) {
  const base = String(
    process.env["SUPABASE_URL"] ?? import.meta.env["VITE_SUPABASE_URL"] ?? "",
  ).replace(/\/$/, "");
  const clean = path.split("/").map(encodeURIComponent).join("/");
  return `${base}/storage/v1/object/public/${bucket}/${clean}`;
}

/** The storage path inside profile-avatars of one of its public URLs (null for anything else). */
export function avatarPath(url: string) {
  const marker = "/storage/v1/object/public/profile-avatars/";
  const at = url.indexOf(marker);
  return at < 0 ? null : decodeURIComponent(url.slice(at + marker.length));
}

/**
 * checkMedia, and when it refuses, the uploaded files are deleted (they were never shown) before
 * the refusal goes back to the person.
 */
export async function checkOrRemove(
  db: SupabaseClient,
  actor: string,
  items: CheckItem[],
  remove: { bucket: "videos" | "profile-avatars"; paths: string[] },
) {
  try {
    await checkMedia(db, actor, items);
  } catch (e) {
    if (e instanceof MediaRefused && remove.paths.length)
      await db.storage
        .from(remove.bucket)
        .remove(remove.paths)
        .catch(() => {});
    throw e;
  }
}
