/**
 * Standard browser protections added to every answer of the site:
 * - no other site may show Kurd Tik inside a frame (clickjacking),
 * - browsers never guess a file's type from its contents,
 * - other sites only learn our origin, never the page address,
 * - over HTTPS, browsers keep using HTTPS for a year.
 * No Content-Security-Policy for scripts and no Permissions-Policy: those could switch off
 * the camera, microphone, screen sharing or location the LIVE needs.
 */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "x-frame-options": "SAMEORIGIN",
  "content-security-policy": "frame-ancestors 'self'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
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
