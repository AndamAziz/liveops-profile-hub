import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { videos } from "./videos.functions";
import {
  commentsResponseSchema,
  creatorStatsSchema,
  feedResponseSchema,
  trendingSchema,
  type FeedMode,
} from "./videos-schemas";

export type FeedArgs = {
  mode: FeedMode;
  target?: string;
  tag?: string;
  q?: string;
  video?: string;
};

export const videoFeedQuery = (args: FeedArgs) =>
  infiniteQueryOptions({
    queryKey: [
      "video-feed",
      args.mode,
      args.target ?? "",
      args.tag ?? "",
      args.q ?? "",
      args.video ?? "",
    ],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) =>
      feedResponseSchema.parse(
        await videos({
          data: {
            op: "feed",
            mode: args.mode,
            page: pageParam,
            ...(args.target ? { target: args.target } : {}),
            ...(args.tag ? { tag: args.tag } : {}),
            ...(args.q ? { q: args.q } : {}),
            ...(args.video ? { video: args.video } : {}),
          },
        }),
      ),
    getNextPageParam: (last, pages) => (last.hasMore ? pages.length : undefined),
    staleTime: 60_000,
  });

export const commentsQuery = (video: string) =>
  infiniteQueryOptions({
    queryKey: ["video-comments", video],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) =>
      commentsResponseSchema.parse(
        await videos({ data: { op: "comments", video, page: pageParam } }),
      ),
    getNextPageParam: (last, pages) => (last.hasMore ? pages.length : undefined),
  });

export const trendingQuery = () =>
  queryOptions({
    queryKey: ["video-trending"],
    queryFn: async () => trendingSchema.parse(await videos({ data: { op: "trending" } })),
    staleTime: 120_000,
  });

export const creatorStatsQuery = (target: string) =>
  queryOptions({
    queryKey: ["video-creator-stats", target],
    queryFn: async () =>
      creatorStatsSchema.parse(await videos({ data: { op: "creator_stats", target } })),
    staleTime: 30_000,
  });

/**
 * Uploads a file to the public `videos` bucket inside the caller's own folder, reporting
 * progress. Storage policies only accept objects under `<auth.uid()>/`.
 */
export async function uploadToVideos(
  file: Blob,
  path: string,
  contentType: string,
  onProgress?: (fraction: number) => void,
) {
  const { supabase } = await import("@/integrations/supabase/client");
  const session = (await supabase.auth.getSession()).data.session;
  if (!session) throw new Error("Sign in required");
  const base = String(import.meta.env["VITE_SUPABASE_URL"]).replace(/\/$/, "");
  const key = String(import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"]);
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${base}/storage/v1/object/videos/${path}`);
    xhr.setRequestHeader("Authorization", `Bearer ${session.access_token}`);
    xhr.setRequestHeader("apikey", key);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("cache-control", "max-age=31536000");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(
            new Error(
              xhr.status === 413
                ? "File is too large"
                : xhr.status === 404 || xhr.status === 400
                  ? "Short videos are not set up yet"
                  : "Upload failed",
            ),
          );
    xhr.onerror = () => reject(new Error("Upload failed"));
    xhr.send(file);
  });
}

export function compactNumber(value: number, locale = "en") {
  try {
    return new Intl.NumberFormat(locale === "ckb" ? "en" : locale, {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);
  } catch {
    return String(value);
  }
}

const SORANI_UNITS: Record<string, string> = {
  year: "ساڵ",
  month: "مانگ",
  week: "هەفتە",
  day: "ڕۆژ",
  hour: "کاتژمێر",
  minute: "خولەک",
};

export function timeAgo(iso: string, locale: string) {
  const seconds = Math.round((Date.parse(iso) - Date.now()) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["week", 604_800],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  if (locale === "ckb") {
    for (const [unit, size] of units)
      if (Math.abs(seconds) >= size)
        return `${Math.round(Math.abs(seconds) / size)} ${SORANI_UNITS[unit]} لەمەوبەر`;
    return "ئێستا";
  }
  try {
    const f = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" });
    for (const [unit, size] of units)
      if (Math.abs(seconds) >= size) return f.format(Math.round(seconds / size), unit);
    return f.format(0, "minute");
  } catch {
    return new Date(iso).toLocaleDateString();
  }
}
