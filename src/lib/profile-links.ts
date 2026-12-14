import { z } from "zod";

/** The social networks a profile can link to, in the order they show. */
export const SOCIALS = [
  "instagram",
  "snapchat",
  "tiktok",
  "facebook",
  "youtube",
  "whatsapp",
  "telegram",
] as const;
export type Social = (typeof SOCIALS)[number];
export type ProfileLinks = { website: string | null } & Record<Social, string | null>;

export const EMPTY_LINKS: ProfileLinks = {
  website: null,
  instagram: null,
  snapchat: null,
  facebook: null,
  tiktok: null,
  youtube: null,
  whatsapp: null,
  telegram: null,
};

/** Handle rules, the same as the profile_links check constraints. */
const HANDLE: Record<Social, RegExp> = {
  instagram: /^[A-Za-z0-9._]{1,30}$/,
  snapchat: /^[A-Za-z0-9._-]{2,30}$/,
  facebook: /^[A-Za-z0-9.]{2,50}$/,
  tiktok: /^[A-Za-z0-9._]{2,24}$/,
  youtube: /^[A-Za-z0-9._-]{3,30}$/,
  whatsapp: /^[1-9][0-9]{6,14}$/,
  telegram: /^[A-Za-z][A-Za-z0-9_]{4,31}$/,
};
/** Hosts a pasted profile link may come from, per network. */
const HOSTS: Record<Social, RegExp> = {
  instagram: /(^|\.)instagram\.com$/i,
  snapchat: /(^|\.)snapchat\.com$/i,
  facebook: /(^|\.)(facebook\.com|fb\.com)$/i,
  tiktok: /(^|\.)tiktok\.com$/i,
  youtube: /(^|\.)youtube\.com$/i,
  whatsapp: /(^|\.)(wa\.me|whatsapp\.com)$/i,
  telegram: /(^|\.)(t\.me|telegram\.me|telegram\.dog)$/i,
};

/**
 * Turns what someone typed or pasted ("@name", "name", "instagram.com/name",
 * "https://www.snapchat.com/add/name", "tiktok.com/@name") into the bare handle,
 * or "" for empty, or null when it is not a valid handle for that network.
 */
export function socialHandle(social: Social, input: string): string | null {
  let v = input.trim();
  if (!v) return "";
  const host = v.replace(/^https?:\/\//i, "").split(/[/?#]/)[0] ?? "";
  if (
    /^https?:\/\//i.test(v) ||
    HOSTS[social].test(host) ||
    (/[/.]/.test(v) && /\.com\b/i.test(v))
  ) {
    try {
      const url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
      if (!HOSTS[social].test(url.hostname)) return null;
      const parts = url.pathname.split("/").filter(Boolean);
      let pick: string | undefined;
      if (social === "whatsapp") {
        // wa.me/<number>, api.whatsapp.com/send?phone=<number>
        pick = url.searchParams.get("phone") ?? parts[0];
      } else if (social === "youtube") {
        // youtube.com/@name, /channel/<id>, /c/<name>, /user/<name>
        pick = ["channel", "c", "user"].includes(parts[0] ?? "") ? parts[1] : parts[0];
      } else {
        // snapchat.com/add/<name>, snapchat.com/@<name>; facebook.com/<name>; others /@<name> or /<name>
        pick = social === "snapchat" && parts[0] === "add" ? parts[1] : parts[0];
      }
      v = decodeURIComponent(pick ?? "");
    } catch {
      return null;
    }
  }
  if (social === "whatsapp") {
    // An international number: "+964 750 123 4567", "00964…"; spaces, dashes and brackets are dropped.
    v = v
      .replace(/[\s().-]/g, "")
      .replace(/^\+/, "")
      .replace(/^00/, "");
  }
  v = v.replace(/^@+/, "");
  return HANDLE[social].test(v) ? v : null;
}

/** A website: http(s) only, "https://" added when missing; "" for empty, null when invalid. */
export function websiteUrl(input: string): string | null {
  const v = input.trim();
  if (!v) return "";
  if (/\s/.test(v) || v.length > 200) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".") || url.username || url.password) return null;
    const out = url.href;
    return out.length <= 200 ? out : null;
  } catch {
    return null;
  }
}

/** The profile page each handle opens. */
export function socialUrl(social: Social, handle: string): string {
  const h = encodeURIComponent(handle);
  switch (social) {
    case "instagram":
      return `https://www.instagram.com/${h}/`;
    case "snapchat":
      return `https://www.snapchat.com/add/${h}`;
    case "facebook":
      return `https://www.facebook.com/${h}`;
    case "tiktok":
      return `https://www.tiktok.com/@${h}`;
    case "youtube":
      return /^UC[A-Za-z0-9_-]{22}$/.test(handle)
        ? `https://www.youtube.com/channel/${h}`
        : `https://www.youtube.com/@${h}`;
    case "whatsapp":
      return `https://wa.me/${h}`;
    case "telegram":
      return `https://t.me/${h}`;
  }
}

/** A website as people read it: no scheme, no "www.", no trailing slash. */
export function websiteLabel(url: string): string {
  return url
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/$/, "");
}

export const profileLinksSchema = z.object({
  website: z.string().nullable().default(null),
  instagram: z.string().nullable().default(null),
  snapchat: z.string().nullable().default(null),
  facebook: z.string().nullable().default(null),
  tiktok: z.string().nullable().default(null),
  youtube: z.string().nullable().default(null),
  whatsapp: z.string().nullable().default(null),
  telegram: z.string().nullable().default(null),
});

/** Request body for saving: every field is cleaned again on the server. */
export const saveLinksSchema = z
  .object({
    website: z.string().max(240).default(""),
    instagram: z.string().max(240).default(""),
    snapchat: z.string().max(240).default(""),
    facebook: z.string().max(240).default(""),
    tiktok: z.string().max(240).default(""),
    youtube: z.string().max(240).default(""),
    whatsapp: z.string().max(240).default(""),
    telegram: z.string().max(240).default(""),
  })
  .strict();

/** Cleans every field; returns the bad field's name when one is not valid. */
export function cleanLinks(
  raw: z.input<typeof saveLinksSchema>,
):
  | { ok: true; links: Record<keyof ProfileLinks, string> }
  | { ok: false; field: keyof ProfileLinks } {
  const website = websiteUrl(raw.website ?? "");
  if (website === null) return { ok: false, field: "website" };
  const links: Record<keyof ProfileLinks, string> = {
    website,
    instagram: "",
    snapchat: "",
    facebook: "",
    tiktok: "",
    youtube: "",
    whatsapp: "",
    telegram: "",
  };
  for (const s of SOCIALS) {
    const h = socialHandle(s, raw[s] ?? "");
    if (h === null) return { ok: false, field: s };
    links[s] = h;
  }
  return { ok: true, links };
}
