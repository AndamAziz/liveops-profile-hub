/**
 * Byte ranges for media files. Safari (iPhone, iPad, Mac) only plays a <video> from a server
 * that answers `Range: bytes=…` with 206 Partial Content; the built-in static file handler
 * always sent the whole file with 200, so video gifts never started on iPhone.
 */
export type ByteRange = { start: number; end: number };

/**
 * Reads a Range header against a file of `size` bytes: null means "send the whole file",
 * "invalid" means 416 Range Not Satisfiable. Only one range is served (all browsers ask for one).
 */
export function parseRange(header: string | null, size: number): ByteRange | null | "invalid" {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim().split(",")[0]!.trim());
  if (!m || (m[1] === "" && m[2] === "")) return size > 0 ? null : "invalid";
  if (m[1] === "") {
    // "bytes=-N": the last N bytes.
    const n = Number(m[2]);
    if (!n) return "invalid";
    return { start: Math.max(0, size - n), end: size - 1 };
  }
  const start = Number(m[1]);
  const end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  if (start >= size || end < start) return "invalid";
  return { start, end };
}

/** Gift clip and poster names: lower-case words joined by dashes, nothing that can leave the folder. */
export function safeMediaName(name: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*\.(mp4|jpg)$/.test(name) ? name : null;
}
