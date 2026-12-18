import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import {
  IMAGE_LIMIT,
  MAX_FRAMES,
  REFUSED_MESSAGE,
  VIDEO_LIMIT,
  frameCount,
  refused,
} from "@/lib/media-check";
import { adminWordOps, defaultMode, mediaRefusalsSchema } from "@/lib/word-filter";
import { adminCommunitySchema } from "@/lib/community-schemas";

describe("picture check rules", () => {
  it("looks at one frame every 1.5 seconds, 4 to 16", () => {
    expect(frameCount(1)).toBe(4);
    expect(frameCount(9)).toBe(6);
    expect(frameCount(60)).toBe(MAX_FRAMES);
    expect(frameCount(0)).toBe(MAX_FRAMES);
    expect(frameCount(Number.NaN)).toBe(MAX_FRAMES);
  });

  it("refuses a picture from the limit", () => {
    expect(refused("image", [IMAGE_LIMIT - 0.01])).toBe(false);
    expect(refused("image", [IMAGE_LIMIT])).toBe(true);
    expect(refused("image", [])).toBe(false);
  });

  it("needs one very sure frame or two likely frames to refuse a video", () => {
    expect(refused("video", [0.1, 0.9, 0.2])).toBe(false);
    expect(refused("video", [0.1, 0.98])).toBe(true);
    expect(refused("video", [VIDEO_LIMIT, 0.2, VIDEO_LIMIT])).toBe(true);
  });

  it("has a message people can read", () => {
    expect(REFUSED_MESSAGE).toMatch(/can't be posted/);
  });
});

describe("blocked words admin", () => {
  it("chooses whole words for short ones", () => {
    expect(defaultMode("کس")).toBe("word");
    expect(defaultMode("زۆڵ")).toBe("word");
    expect(defaultMode("قەحپە")).toBe("start");
  });

  it("accepts the Words ops in the admin schema", () => {
    expect(adminWordOps).toHaveLength(4);
    expect(adminCommunitySchema.safeParse({ op: "words" }).success).toBe(true);
    expect(adminCommunitySchema.safeParse({ op: "word_add", word: "قەحپە" }).success).toBe(true);
    expect(
      adminCommunitySchema.safeParse({ op: "word_add", word: "x", mode: "word" }).success,
    ).toBe(false);
    expect(
      adminCommunitySchema.safeParse({ op: "word_add", word: "fuck", mode: "any" }).success,
    ).toBe(false);
    expect(adminCommunitySchema.safeParse({ op: "word_test", text: "سڵاو" }).success).toBe(true);
  });

  it("reads the picture check numbers", () => {
    const r = mediaRefusalsSchema.parse({
      refused: [
        {
          at: "2026-12-18T05:00:00Z",
          place: "story",
          score: 0.97,
          user: { id: "u", name: "A", username: null },
        },
      ],
      week: { checked: 10, refused: 1, errors: 0, skipped: 0 },
    });
    expect(r.refused[0]?.place).toBe("story");
  });
});

// The real check (model + ONNX runtime + ffmpeg), where it is installed: KT_NSFW_DIR.
const dir = process.env["KT_NSFW_DIR"];
let ffmpeg = false;
try {
  execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
  ffmpeg = true;
} catch {
  ffmpeg = false;
}
const ready = Boolean(dir && existsSync(`${dir}/model.onnx`) && ffmpeg);

describe.skipIf(!ready)("picture check on this machine", () => {
  it("passes an ordinary picture and video, and logs both", async () => {
    const { mkdtempSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { createServer } = await import("node:http");
    const { readFile } = await import("node:fs/promises");
    const work = mkdtempSync(`${tmpdir()}/kt-check-`);
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc=s=640x480",
      "-frames:v",
      "1",
      `${work}/a.jpg`,
    ]);
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc=s=360x640:d=5",
      "-pix_fmt",
      "yuv420p",
      `${work}/b.mp4`,
    ]);
    const server = createServer((req, res) => {
      void readFile(`${work}${req.url ?? ""}`).then(
        (b) => res.end(b),
        () => {
          res.statusCode = 404;
          res.end();
        },
      );
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
    const port = (server.address() as { port: number }).port;
    const logged: { verdict: string; frames: number }[] = [];
    const db = {
      from: () => ({
        insert: async (row: { verdict: string; frames: number }) => {
          logged.push(row);
          return { error: null };
        },
      }),
    };
    const { checkMedia } = await import("@/lib/media-check.server");
    try {
      await checkMedia(db as never, "user", [
        { url: `http://127.0.0.1:${port}/a.jpg`, kind: "image", place: "avatar" },
        { url: `http://127.0.0.1:${port}/b.mp4`, kind: "video", place: "video" },
      ]);
    } finally {
      server.close();
    }
    expect(logged.map((l) => l.verdict)).toEqual(["ok", "ok"]);
    expect(logged[1]?.frames).toBeGreaterThanOrEqual(4);
  }, 60_000);
});
