// @vitest-environment node
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  extractSound,
  mixVideo,
  probe,
  renderSlides,
  stripAudio,
  videoOut,
} from "@/lib/ffmpeg.server";
import { slidesLength } from "@/lib/sounds-schemas";

/**
 * The server's sound work with the real ffmpeg (skipped where it is not installed). The inputs are
 * made on the spot: test pictures and tones, never anyone's photos or voice.
 */
const hasFfmpeg = (() => {
  try {
    execFileSync("ffmpeg", ["-hide_banner", "-version"], { stdio: "ignore" });
    execFileSync("ffprobe", ["-hide_banner", "-version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

let dir = "";
const f = (name: string) => join(dir, name);
const make = (args: string[]) =>
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], {
    stdio: "ignore",
  });

/** Loudest moment in dB (-91 for digital silence). */
const maxVolume = (file: string) => {
  const r = spawnSync(
    "ffmpeg",
    [
      "-hide_banner",
      "-nostdin",
      "-i",
      file,
      "-map",
      "0:a:0",
      "-af",
      "volumedetect",
      "-f",
      "null",
      "-",
    ],
    { encoding: "utf8" },
  );
  return Number(/max_volume:\s*(-?[\d.]+) dB/.exec(r.stderr)?.[1] ?? "NaN");
};

describe.runIf(hasFfmpeg)("sound media on the server", () => {
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "kt-sound-test-"));
    // A phone browser's recording: VP8 WebM written as a live stream (no length in its header).
    make([
      ...["-f", "lavfi", "-i", "testsrc2=size=360x640:rate=30"],
      ...["-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000"],
      ...["-t", "4", "-c:v", "libvpx", "-deadline", "realtime", "-cpu-used", "8"],
      ...["-c:a", "libopus", "-f", "webm", "-live", "1", f("rec.webm")],
    ]);
    // An ordinary H.264 post with its own sound.
    make([
      ...["-f", "lavfi", "-i", "testsrc2=size=360x640:rate=30"],
      ...["-f", "lavfi", "-i", "sine=frequency=660:sample_rate=44100"],
      ...["-t", "5", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p"],
      ...["-c:a", "aac", f("post.mp4")],
    ]);
    // A silent H.264 post (no sound track) and a song.
    make([
      ...["-f", "lavfi", "-i", "testsrc2=size=360x640:rate=30", "-t", "3"],
      ...["-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", f("silent.mp4")],
    ]);
    make([
      ...["-f", "lavfi", "-i", "sine=frequency=330:sample_rate=44100", "-t", "20"],
      ...["-c:a", "libmp3lame", f("song.mp3")],
    ]);
    for (const [i, c] of ["red", "green", "blue"].entries())
      make(["-f", "lavfi", "-i", `color=c=${c}:s=720x1280`, "-frames:v", "1", f(`p${i}.jpg`)]);
  });
  afterAll(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it("reads the length of a recording whose header has none", async () => {
    const info = await probe(f("rec.webm"));
    expect(info.vcodec).toBe("vp8");
    expect(info.duration).toBeGreaterThan(3.8);
    expect(info.duration).toBeLessThan(4.2);
  });

  it("copies H.264 and HEVC pictures and turns anything else into H.264", () => {
    expect(videoOut("h264")).toEqual(["-c:v", "copy"]);
    expect(videoOut("hevc")).toEqual(["-c:v", "copy", "-tag:v", "hvc1"]);
    expect(videoOut("vp8")).toContain("libx264");
    expect(videoOut("vp9")).toContain("libx264");
  });

  it("adds a sound to a phone recording: an H.264 MP4 exactly as long as the clip", async () => {
    const info = await probe(f("rec.webm"));
    await mixVideo({
      video: f("rec.webm"),
      sound: f("song.mp3"),
      out: f("rec-out.mp4"),
      startSeconds: 2,
      originalVolume: 0,
      soundVolume: 1,
      duration: info.duration,
      videoHasAudio: info.audio,
      vcodec: info.vcodec,
    });
    const out = await probe(f("rec-out.mp4"));
    expect(out.vcodec).toBe("h264");
    expect(out.audio).toBe(true);
    expect(Math.abs(out.duration - info.duration)).toBeLessThan(0.25);
    // The test tone peaks at -18 dB; silence would read -91.
    expect(maxVolume(f("rec-out.mp4"))).toBeGreaterThan(-30);
  }, 60_000);

  it("mixes an added sound over a post's own sound without re-encoding the picture", async () => {
    const info = await probe(f("post.mp4"));
    await mixVideo({
      video: f("post.mp4"),
      sound: f("song.mp3"),
      out: f("post-out.mp4"),
      startSeconds: 0,
      originalVolume: 0.5,
      soundVolume: 1.5,
      duration: info.duration,
      videoHasAudio: info.audio,
      vcodec: info.vcodec,
    });
    const out = await probe(f("post-out.mp4"));
    expect(out.vcodec).toBe("h264");
    expect(out.audio).toBe(true);
    expect(Math.abs(out.duration - 5)).toBeLessThan(0.25);
    // The limiter keeps a loud mix from clipping.
    expect(maxVolume(f("post-out.mp4"))).toBeLessThanOrEqual(0);
  }, 60_000);

  it("adds a sound to a video that has none", async () => {
    const info = await probe(f("silent.mp4"));
    expect(info.audio).toBe(false);
    await mixVideo({
      video: f("silent.mp4"),
      sound: f("song.mp3"),
      out: f("silent-out.mp4"),
      startSeconds: 1,
      originalVolume: 1,
      soundVolume: 1,
      duration: info.duration,
      videoHasAudio: info.audio,
      vcodec: info.vcodec,
    });
    const out = await probe(f("silent-out.mp4"));
    expect(out.audio).toBe(true);
    expect(Math.abs(out.duration - 3)).toBeLessThan(0.25);
  }, 60_000);

  it("makes photos one video with the sound, as long as the app says", async () => {
    const total = await renderSlides({
      frames: [f("p0.jpg"), f("p1.jpg"), f("p2.jpg")],
      out: f("slides.mp4"),
      sound: { file: f("song.mp3"), startSeconds: 0, volume: 1 },
      xfade: true,
    });
    expect(total).toBe(slidesLength(3));
    const out = await probe(f("slides.mp4"));
    expect(out.width).toBe(720);
    expect(out.height).toBe(1280);
    expect(out.audio).toBe(true);
    expect(Math.abs(out.duration - total)).toBeLessThan(0.2);
  }, 90_000);

  it("fades photos through black where ffmpeg has no crossfade", async () => {
    const total = await renderSlides({
      frames: [f("p0.jpg"), f("p1.jpg")],
      out: f("slides-old.mp4"),
      sound: null,
      xfade: false,
    });
    const out = await probe(f("slides-old.mp4"));
    expect(out.audio).toBe(false);
    // Without crossfades the photos follow each other whole.
    expect(out.duration).toBeGreaterThan(total - 0.2);
  }, 90_000);

  it("keeps a post's own sound and tells silence apart", async () => {
    const sound = await extractSound(f("post.mp4"), f("post.m4a"));
    expect(sound.audio).toBe(true);
    expect(Math.abs(sound.duration - 5)).toBeLessThan(0.25);
    const none = await extractSound(f("silent.mp4"), f("silent.m4a"));
    expect(none.audio).toBe(false);
  }, 60_000);

  it("takes the sound out of a post, also a WebM one", async () => {
    await stripAudio(f("rec.webm"), f("rec-nosound.mp4"));
    const out = await probe(f("rec-nosound.mp4"));
    expect(out.audio).toBe(false);
    expect(out.vcodec).toBe("h264");
    await stripAudio(f("post.mp4"), f("post-nosound.mp4"));
    expect((await probe(f("post-nosound.mp4"))).audio).toBe(false);
  }, 60_000);
});
