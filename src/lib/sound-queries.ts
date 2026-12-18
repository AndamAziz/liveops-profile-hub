import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { videos } from "./videos.functions";
import {
  audioContentType,
  audioExtension,
  SOUND_UPLOAD_BYTES,
  soundItemSchema,
  soundListSchema,
  titleFromFile,
  type SoundItem,
  type SoundTab,
} from "./sounds-schemas";
import { uploadToVideos } from "./video-queries";

/** One sound: its page, "Use sound" and the post composer (null when it can't be used). */
export const soundQuery = (id: string) =>
  queryOptions({
    queryKey: ["sound", id],
    queryFn: async () =>
      z
        .object({ sound: soundItemSchema.nullable() })
        .parse(await videos({ data: { op: "sound", sound: id } })).sound,
    staleTime: 60_000,
  });

/** The sound picker's lists (search is the "search" tab with a query). */
export const soundListQuery = (tab: SoundTab, q = "") =>
  infiniteQueryOptions({
    queryKey: ["sounds", tab, q],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) =>
      soundListSchema.parse(
        await videos({ data: { op: "sounds", tab, page: pageParam, ...(q ? { q } : {}) } }),
      ),
    getNextPageParam: (last, pages) => (last.hasMore ? pages.length : undefined),
    staleTime: 60_000,
  });

/** Whether posting works, and whether this server can add sounds (ffmpeg); tools hide otherwise. */
export const mediaStatusQuery = () =>
  queryOptions({
    queryKey: ["video-status"],
    queryFn: async () =>
      z
        .object({ ready: z.boolean(), media: z.boolean().optional() })
        .parse(await videos({ data: { op: "status" } })),
    staleTime: 5 * 60_000,
  });

export async function saveSound(sound: string, save: boolean) {
  return z
    .object({ saved: z.boolean() })
    .parse(await videos({ data: { op: "sound_save", sound, save } })).saved;
}

/**
 * A song from the person's phone: uploaded to their own folder, then the server turns it into a
 * sound (its first 5 minutes) and removes the upload.
 */
export async function uploadPhoneSound(
  self: string,
  file: File,
  onProgress?: (fraction: number) => void,
): Promise<SoundItem> {
  if (file.size > SOUND_UPLOAD_BYTES) throw new Error("Songs must be 25 MB or smaller");
  if (file.type && !file.type.startsWith("audio/") && !file.type.startsWith("video/"))
    throw new Error("Choose a song (an audio file)");
  const path = `${self}/sound-src-${crypto.randomUUID()}.${audioExtension(file.name, file.type)}`;
  await uploadToVideos(file, path, audioContentType(file.name, file.type), onProgress);
  return z
    .object({ sound: soundItemSchema })
    .parse(await videos({ data: { op: "sound_upload", path, title: titleFromFile(file.name) } }))
    .sound;
}
