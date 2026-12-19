/**
 * Standard browser protections added to every answer of the site:
 * - no other site may show Kurd Tik inside a frame (clickjacking),
 * - browsers never guess a file's type from its contents,
 * - other sites only learn our origin, never the page address,
 * - over HTTPS, browsers keep using HTTPS for a year,
 * - the page may use only the device features the app really uses (PERMISSIONS_POLICY).
 * No Content-Security-Policy for scripts: it could block the media, push and model files.
 */

/**
 * Every feature the app uses stays allowed for our own pages: camera, microphone, screen
 * sharing (gaming LIVE), location (LIVE place), full screen, keeping the screen on, the
 * floating LIVE, autoplay, copy and paste (reseller), choosing the speaker (LiveKit
 * setSinkId) and media playback. Features the app never uses are switched off.
 * Web Share and Bluetooth are left out: Chrome reports them as unknown names in the console
 * (sharing is allowed for our own pages by default). Adding a new device feature to the app
 * means adding it here first.
 */
export const PERMISSIONS_POLICY = [
  "camera=(self)",
  "microphone=(self)",
  "display-capture=(self)",
  "geolocation=(self)",
  "fullscreen=(self)",
  "screen-wake-lock=(self)",
  "picture-in-picture=(self)",
  "autoplay=(self)",
  "clipboard-read=(self)",
  "clipboard-write=(self)",
  "speaker-selection=(self)",
  "encrypted-media=(self)",
  "accelerometer=()",
  "gyroscope=()",
  "magnetometer=()",
  "usb=()",
  "serial=()",
  "hid=()",
  "midi=()",
  "payment=()",
  "xr-spatial-tracking=()",
  "browsing-topics=()",
].join(", ");
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "x-frame-options": "SAMEORIGIN",
  "content-security-policy": "frame-ancestors 'self'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": PERMISSIONS_POLICY,
};

export const HSTS = "max-age=31536000";

function isHttps(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwarded) return forwarded === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

/** Adds the headers a response does not set itself; never replaces one it set. */
export function withSecurityHeaders(request: Request, response: Response): Response {
  const extra: [string, string][] = Object.entries(SECURITY_HEADERS);
  if (isHttps(request)) extra.push(["strict-transport-security", HSTS]);
  const missing = extra.filter(([name]) => !response.headers.has(name));
  if (!missing.length) return response;
  try {
    for (const [name, value] of missing) response.headers.set(name, value);
    return response;
  } catch {
    // Immutable headers (a fetched or cached answer): copy it once.
    const copy = new Response(response.body, response);
    for (const [name, value] of missing) copy.headers.set(name, value);
    return copy;
  }
}
