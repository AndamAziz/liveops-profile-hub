import type { ReactNode } from "react";
import { Globe } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import {
  SOCIALS,
  socialUrl,
  websiteLabel,
  type ProfileLinks as Links,
  type Social,
} from "@/lib/profile-links";

export const SOCIAL_NAMES: Record<Social, string> = {
  instagram: "Instagram",
  snapchat: "Snapchat",
  facebook: "Facebook",
  tiktok: "TikTok",
  youtube: "YouTube",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
};

/** Simple monochrome marks of our own for each network (they follow currentColor). */
export function SocialMark({ social, size = 18 }: { social: Social; size?: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    "aria-hidden": true,
    focusable: false,
  } as const;
  switch (social) {
    case "instagram":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="5.5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "snapchat":
      return (
        <svg {...common} fill="currentColor">
          <path d="M12 2.6c3.1 0 5.3 2.4 5.3 5.5v2.4c.5.2 1.1.1 1.6-.2.6-.3 1.3.4.9 1-.5.7-1.4 1.1-2.2 1.4.6 2 2 3.2 3.9 3.7.5.1.6.8.1 1-1 .5-2 .6-2.6.8-.2.5-.2 1.2-.8 1.2-.8 0-1.6-.3-2.6.1-1 .4-1.9 1.6-3.6 1.6s-2.6-1.2-3.6-1.6c-1-.4-1.8-.1-2.6-.1-.6 0-.6-.7-.8-1.2-.6-.2-1.6-.3-2.6-.8-.5-.2-.4-.9.1-1 1.9-.5 3.3-1.7 3.9-3.7-.8-.3-1.7-.7-2.2-1.4-.4-.6.3-1.3.9-1 .5.3 1.1.4 1.6.2V8.1c0-3.1 2.2-5.5 5.3-5.5Z" />
        </svg>
      );
    case "facebook":
      return (
        <svg {...common} fill="currentColor">
          <path d="M13.6 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H8v3h2.5V21h3.1Z" />
        </svg>
      );
    case "tiktok":
      return (
        <svg {...common} fill="currentColor">
          <path d="M16.2 3c.3 2.2 1.6 3.6 3.8 3.8v3.1c-1.4 0-2.7-.4-3.8-1.1v6.1c0 3.2-2.4 5.6-5.6 5.6S5 18.1 5 15s2.6-5.6 5.9-5.5v3.2c-1.5-.3-2.8.8-2.8 2.3 0 1.3 1 2.4 2.4 2.4s2.5-1 2.5-2.6V3h3.2Z" />
        </svg>
      );
    case "youtube":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.9">
          <rect x="2.6" y="5.4" width="18.8" height="13.2" rx="4" />
          <path d="M10 9.2v5.6l4.8-2.8L10 9.2Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "whatsapp":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M4.3 19.7l1.1-3.9A8.3 8.3 0 1 1 8.6 19l-4.3.7Z" strokeLinejoin="round" />
          <path
            d="M9 8.3c.2-.5.6-.5.9-.5.4 0 .5.2.7.7l.5 1.2c.1.3 0 .5-.2.8l-.4.5c.6 1.1 1.5 2 2.6 2.6l.5-.4c.3-.2.5-.3.8-.2l1.2.5c.5.2.7.3.7.7 0 .3 0 .7-.5.9-.6.4-1.4.6-2.4.3a8 8 0 0 1-4.9-4.9c-.3-1 0-1.8.5-2.2Z"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      );
    case "telegram":
      return (
        <svg {...common} fill="currentColor">
          <path d="M20.6 4.3 3.7 10.8c-.9.4-.9 1.2 0 1.5l4.3 1.3 1.6 5c.2.6.5.7 1 .3l2.4-2 4.6 3.4c.6.4 1.1.2 1.3-.6l2.9-13.9c.3-1.2-.5-1.8-1.2-1.5ZM9.4 13.2l8.4-5.3c.4-.3.8-.1.5.2l-6.9 6.3-.3 3-1.7-4.2Z" />
        </svg>
      );
  }
}

/** Website and social links under a bio, TikTok style: the site as text, the networks as icons. */
export function ProfileLinksRow({
  links,
  lead,
}: {
  links: Links | undefined;
  /** A round button shown first in the icon row (the Konkan level); it may render nothing. */
  lead?: ReactNode;
}) {
  const { t } = useI18n();
  const socials = links ? SOCIALS.filter((s) => links[s]) : [];
  if (!lead && !links?.website && socials.length === 0) return null;
  const site = links?.website ? websiteLabel(links.website) : "";
  // One row of round icons (owner's choice): Konkan first, then the website, then the networks.
  return (
    <div className="kt-profile-links">
      <div className="kt-profile-socials">
        {lead}
        {links?.website && (
          <a
            className="kt-social is-website"
            href={links.website}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            title={site}
            aria-label={`${t("Open")} ${site}`}
          >
            <Globe size={17} strokeWidth={2.2} aria-hidden="true" />
          </a>
        )}
        {links &&
          socials.map((s) => (
            <a
              key={s}
              className={`kt-social is-${s}`}
              href={socialUrl(s, links[s] ?? "")}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              title={`${SOCIAL_NAMES[s]} · @${links[s]}`}
              aria-label={`${t("Open")} ${SOCIAL_NAMES[s]} @${links[s]}`}
            >
              <SocialMark social={s} size={17} />
            </a>
          ))}
      </div>
    </div>
  );
}
