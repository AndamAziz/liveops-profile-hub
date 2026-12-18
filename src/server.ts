import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { abortedResponse, isAbort } from "./lib/aborted";
import { withSecurityHeaders } from "./lib/security-headers";
import { sharePath } from "./lib/public-card";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

// Push notifications: the node server sends queued pushes in the background (needs the VAPID keys).
// The copy deploy.sh starts to check a new build (KT_SMOKE=1) never runs background work.
if (
  typeof process !== "undefined" &&
  process.env?.["VAPID_PRIVATE_KEY"] &&
  process.env?.["KT_SMOKE"] !== "1"
) {
  void import("./lib/push.server").then((m) => m.startPushSender()).catch(() => {});
}

// Sounds: the node server takes each post's own sound out of it in the background (ffmpeg), so
// others can use it; it does nothing until ffmpeg is installed (deploy.sh installs it).
if (typeof process !== "undefined" && process.env?.["KT_SMOKE"] !== "1") {
  void import("./lib/sounds.server").then((m) => m.startSoundJobs()).catch(() => {});
}

// A restart must never wait on open connections or timers: the server's own graceful
// shutdown gets 5s, then the process exits (systemd would otherwise wait 90s with the site down).
if (typeof process !== "undefined" && typeof process.once === "function") {
  process.once("SIGTERM", () => {
    setTimeout(() => process.exit(0), 6000).unref?.();
  });
}

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  const captured = consumeLastCapturedError();
  if (isAbort(captured)) return abortedResponse();
  console.error(captured ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

/** Shared video / profile / LIVE links get their own link-preview tags (src/lib/share-head.ts). */
async function withShareHead(request: Request, response: Response): Promise<Response> {
  if (!sharePath(new URL(request.url).pathname)) return response;
  try {
    const [{ addShareHead }, { loadPublicCard, storageBase }] = await Promise.all([
      import("./lib/share-head"),
      import("./lib/public-card.server"),
    ]);
    return await addShareHead(request, response, loadPublicCard, storageBase);
  } catch {
    if (!response.bodyUsed) return response;
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return withSecurityHeaders(
        request,
        await withShareHead(request, await normalizeCatastrophicSsrResponse(response)),
      );
    } catch (error) {
      if (isAbort(error) || request.signal.aborted) return abortedResponse();
      console.error(error);
      return withSecurityHeaders(
        request,
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
    }
  },
};
