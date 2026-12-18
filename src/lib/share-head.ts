import {
  PREVIEW_BOT,
  injectShareHead,
  shareHeadHtml,
  shareMeta,
  sharePath,
  type CardKind,
  type PublicCard,
} from "./public-card";

/** The site's own address as the visitor reached it (behind nginx: Host + X-Forwarded-Proto). */
export function siteOrigin(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  const proto = (request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", ""))
    .split(",")[0]!
    .trim();
  if (!/^[a-z0-9.-]+(:\d{1,5})?$/i.test(host) || !/^https?$/.test(proto)) {
    return "https://tik.andam.uk";
  }
  return `${proto}://${host}`;
}

/**
 * A shared video, profile or LIVE link (/video, /profile, /room and their public pages /v, /u,
 * /l) gets its own title, text and picture in the head, so WhatsApp, Telegram and Facebook show
 * a real preview. A card that is not public, a failed read or any other problem leaves the page
 * exactly as it was.
 */
export async function addShareHead(
  request: Request,
  response: Response,
  load: (kind: CardKind, id: string) => Promise<PublicCard | null>,
  storage: () => string,
): Promise<Response> {
  if (request.method !== "GET" || response.status !== 200) return response;
  if (!(response.headers.get("content-type") ?? "").includes("text/html")) return response;
  const target = sharePath(new URL(request.url).pathname);
  if (!target) return response;
  let head: string;
  let bot: boolean;
  try {
    const card = await load(target.kind, target.id);
    if (!card) return response;
    bot = PREVIEW_BOT.test(request.headers.get("user-agent") ?? "");
    head = shareHeadHtml(shareMeta(card, siteOrigin(request), storage()), bot);
  } catch {
    return response;
  }
  const html = injectShareHead(await response.text(), head, bot);
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.append("vary", "user-agent");
  return new Response(html, { status: response.status, statusText: response.statusText, headers });
}
