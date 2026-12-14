import { createFileRoute } from "@tanstack/react-router";
import { parseRange, safeMediaName } from "@/lib/ranged-file";

/**
 * Video gift clips with byte ranges (206), which Safari needs before it plays a <video> at all.
 * The files are the same ones in public/gifts/video; only the way they are sent differs.
 */
async function serve(request: Request, file: string, head: boolean) {
  const name = safeMediaName(file);
  if (!name) return new Response("Not found", { status: 404 });
  const { stat, open } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const roots = [
    join(process.cwd(), ".output", "public", "gifts", "video"),
    join(process.cwd(), "public", "gifts", "video"),
  ];
  let path = "";
  let size = 0;
  let mtime = new Date(0);
  for (const root of roots) {
    try {
      const st = await stat(join(root, name));
      if (st.isFile()) {
        path = join(root, name);
        size = st.size;
        mtime = st.mtime;
        break;
      }
    } catch {
      /* try the next folder */
    }
  }
  if (!path) return new Response("Not found", { status: 404 });
  const etag = `"${size.toString(16)}-${Math.floor(mtime.getTime() / 1000).toString(16)}"`;
  const headers = new Headers({
    "Content-Type": name.endsWith(".mp4") ? "video/mp4" : "image/jpeg",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=86400",
    ETag: etag,
    "Last-Modified": mtime.toUTCString(),
  });
  if (request.headers.get("if-none-match") === etag && !request.headers.get("range"))
    return new Response(null, { status: 304, headers });
  // A Range sent with If-Range for an older copy gets the whole new file instead.
  const ifRange = request.headers.get("if-range");
  const range = ifRange && ifRange !== etag ? null : parseRange(request.headers.get("range"), size);
  if (range === "invalid") {
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  const start = range ? range.start : 0;
  const end = range ? range.end : size - 1;
  const length = Math.max(0, end - start + 1);
  headers.set("Content-Length", String(length));
  if (range) headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  const status = range ? 206 : 200;
  if (head || length === 0) return new Response(null, { status, headers });
  const fh = await open(path, "r");
  let at = start;
  const stream = new ReadableStream<Uint8Array>({
    async pull(ctrl) {
      try {
        const want = Math.min(64 * 1024, end + 1 - at);
        if (want <= 0) {
          await fh.close();
          ctrl.close();
          return;
        }
        const buf = new Uint8Array(want);
        const { bytesRead } = await fh.read(buf, 0, want, at);
        if (bytesRead <= 0) {
          await fh.close();
          ctrl.close();
          return;
        }
        at += bytesRead;
        ctrl.enqueue(buf.subarray(0, bytesRead));
      } catch (e) {
        await fh.close().catch(() => {});
        ctrl.error(e);
      }
    },
    async cancel() {
      await fh.close().catch(() => {});
    },
  });
  return new Response(stream, { status, headers });
}

export const Route = createFileRoute("/api/public/gift-video/$file")({
  server: {
    handlers: {
      GET: ({ request, params }) => serve(request, params.file, false),
      HEAD: ({ request, params }) => serve(request, params.file, true),
    },
  },
});
