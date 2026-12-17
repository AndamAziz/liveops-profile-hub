import { z } from "zod";

/**
 * Shared links (deploy/share/public-card.sql public_card): a link to a video, profile or LIVE
 * opens for people without an account on a public page, and link previews (WhatsApp, Telegram,
 * Facebook) get its own title, text and picture from the page head (src/server.ts).
 */
const id = z.string().uuid();
const person = z.object({
  id,
  display_name: z.string().default(""),
  username: z.string().nullable().default(null),
  avatar_url: z.string().nullable().default(null),
  verified: z.boolean().default(false),
});
const count = z.coerce.number().default(0);

export const videoCardSchema = z.object({
  kind: z.literal("video"),
  id,
  caption: z.string().default(""),
  video_path: z.string(),
  thumb_path: z.string().nullable().default(null),
  duration: z.coerce.number().nullable().default(null),
  width: z.coerce.number().nullable().default(null),
  height: z.coerce.number().nullable().default(null),
  likes: count,
  comments: count,
  views: count,
  author: person,
});
export const profileCardSchema = z.object({
  kind: z.literal("profile"),
  id,
  display_name: z.string().default(""),
  username: z.string().nullable().default(null),
  avatar_url: z.string().nullable().default(null),
  cover_url: z.string().nullable().default(null),
  bio: z.string().default(""),
  verified: z.boolean().default(false),
  private: z.boolean().default(false),
  followers: count,
  following: count,
  likes: count,
  live_room_id: z.string().nullable().default(null),
  videos: z
    .array(z.object({ id, thumb_path: z.string().nullable().default(null), views: count }))
    .default([]),
});
export const roomCardSchema = z.object({
  kind: z.literal("room"),
  id,
  title: z.string().default(""),
  live: z.boolean().default(false),
  viewers: count,
  likes: count,
  background_url: z.string().nullable().default(null),
  host: person,
});
export const publicCardSchema = z.discriminatedUnion("kind", [
  videoCardSchema,
  profileCardSchema,
  roomCardSchema,
]);
export type PublicCard = z.infer<typeof publicCardSchema>;
export type CardKind = PublicCard["kind"];

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const SHARE_PATH = new RegExp(`^/(video|profile|room|v|u|l)/(${UUID})/?$`, "i");
const KINDS: Record<string, CardKind> = {
  video: "video",
  v: "video",
  profile: "profile",
  u: "profile",
  room: "room",
  l: "room",
};

/** The video, profile or LIVE a path shows (app pages and their public pages alike). */
export function sharePath(pathname: string): { kind: CardKind; id: string } | null {
  const m = SHARE_PATH.exec(pathname);
  const kind = m && KINDS[m[1]!.toLowerCase()];
  return kind ? { kind, id: m[2]!.toLowerCase() } : null;
}

/** The app's own page for a card (what people share and what signed-in people open). */
export function appPath(kind: CardKind, cardId: string) {
  return kind === "video"
    ? `/video/${cardId}`
    : kind === "profile"
      ? `/profile/${cardId}`
      : `/room/${cardId}`;
}

/** The public page for someone without an account. */
export function publicPath(kind: CardKind, cardId: string) {
  return kind === "video" ? `/v/${cardId}` : kind === "profile" ? `/u/${cardId}` : `/l/${cardId}`;
}

/** Public file in the videos bucket (videos and their pictures). */
export function videoFileUrl(base: string, path: string | null) {
  if (!path) return null;
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/videos/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

export const SHARE_IMAGE = "/share/kurdtik-share.jpg";
const clip = (text: string, max: number) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
};
const short = (n: number) =>
  new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);
const who = (p: { display_name: string; username: string | null }) => {
  const name = p.display_name.trim() || p.username || "Kurd Tik";
  return p.username && p.display_name.trim() ? `${name} (@${p.username})` : name;
};

export type ShareMeta = {
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  url: string;
  type: string;
  large: boolean;
};

/** Title, text and picture of a link preview, with absolute URLs. */
export function shareMeta(card: PublicCard, origin: string, storageBase: string): ShareMeta {
  const abs = (u: string | null) =>
    !u ? `${origin}${SHARE_IMAGE}` : u.startsWith("http") ? u : `${origin}${u}`;
  const url = `${origin}${appPath(card.kind, card.id)}`;
  if (card.kind === "video") {
    const stats = `${short(card.likes)} likes · ${short(card.comments)} comments`;
    return {
      title: `${who(card.author)} · Kurd Tik`,
      description: clip(card.caption ? `${card.caption} · ${stats}` : stats, 200),
      image: abs(videoFileUrl(storageBase, card.thumb_path)),
      imageAlt: clip(card.caption || who(card.author), 120),
      url,
      type: "video.other",
      large: true,
    };
  }
  if (card.kind === "profile") {
    const stats = `${short(card.followers)} followers · ${short(card.likes)} likes`;
    return {
      title: `${who(card)} · Kurd Tik`,
      description: clip(card.bio ? `${card.bio} · ${stats}` : stats, 200),
      image: abs(card.avatar_url ?? card.cover_url),
      imageAlt: who(card),
      url,
      type: "profile",
      large: !card.avatar_url,
    };
  }
  return {
    title: card.live ? `🔴 LIVE · ${who(card.host)} · Kurd Tik` : `${who(card.host)} · Kurd Tik`,
    description: clip(
      card.live
        ? `${card.title ? `${card.title} · ` : ""}${short(card.viewers)} watching · ${short(card.likes)} likes`
        : card.title || "Kurd Tik LIVE",
      200,
    ),
    image: abs(card.host.avatar_url ?? card.background_url),
    imageAlt: who(card.host),
    url,
    type: "website",
    large: !card.host.avatar_url,
  };
}

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/**
 * The head tags of a shared link, as HTML. The title tag goes only to preview robots: in a
 * browser React takes over the first title in the page, which must stay the app's own.
 */
export function shareHeadHtml(m: ShareMeta, withTitle = true) {
  const tag = (attr: "name" | "property", key: string, value: string) =>
    `<meta ${attr}="${key}" content="${esc(value)}">`;
  return [
    withTitle ? `<title>${esc(m.title)}</title>` : "",
    withTitle ? tag("name", "description", m.description) : "",
    tag("property", "og:site_name", "Kurd Tik"),
    tag("property", "og:type", m.type),
    tag("property", "og:title", m.title),
    tag("property", "og:description", m.description),
    tag("property", "og:url", m.url),
    tag("property", "og:image", m.image),
    tag("property", "og:image:alt", m.imageAlt),
    tag("name", "twitter:card", m.large ? "summary_large_image" : "summary"),
    tag("name", "twitter:title", m.title),
    tag("name", "twitter:description", m.description),
    tag("name", "twitter:image", m.image),
    `<link rel="canonical" href="${esc(m.url)}">`,
  ].join("");
}

/** Link-preview robots read the head only; for them the page's own general tags are removed. */
export const PREVIEW_BOT =
  /facebookexternalhit|facebot|whatsapp|telegrambot|twitterbot|slackbot|discordbot|linkedinbot|skypeuripreview|vkshare|pinterest|redditbot|viber|snapchat|applebot|googlebot|bingbot|yandex|embedly|quora link preview|outbrain|w3c_validator|line\//i;

/**
 * Puts the shared link's tags first in the head (link previews take the first ones); for a
 * preview robot it also removes the page's general title, description and preview tags.
 */
export function injectShareHead(html: string, headHtml: string, bot: boolean) {
  const open = /<head[^>]*>/i.exec(html);
  if (!open) return html;
  const at = open.index + open[0].length;
  let rest = html.slice(at);
  if (bot) {
    const close = rest.search(/<\/head>/i);
    if (close >= 0) {
      const head = rest
        .slice(0, close)
        .replace(/<title>[\s\S]*?<\/title>/gi, "")
        .replace(/<meta\s+(?:name|property)="(?:description|og:[^"]*|twitter:[^"]*)"[^>]*>/gi, "");
      rest = head + rest.slice(close);
    }
  }
  return html.slice(0, at) + headHtml + rest;
}

const AFTER_AUTH = "kt-after-auth";

/** Opens the shared thing after signing up or in (the public pages' button). */
export function rememberAfterAuth(path: string) {
  try {
    sessionStorage.setItem(AFTER_AUTH, path);
  } catch {
    // Private browsing: the app opens its home page instead.
  }
}

/** The page to open after signing in: a remembered shared link, once. */
export function takeAfterAuth(): string | null {
  try {
    const path = sessionStorage.getItem(AFTER_AUTH);
    sessionStorage.removeItem(AFTER_AUTH);
    const target = path ? sharePath(path) : null;
    return target ? appPath(target.kind, target.id) : null;
  } catch {
    return null;
  }
}
