import { useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Eye, EyeOff, Music2, Pause, Play, Plus, Search } from "lucide-react";
import { z } from "zod";
import { adminCommunity } from "@/lib/admin-community.functions";
import {
  adminSoundRowSchema,
  musicFilters,
  type AdminSoundRow,
  type MusicFilter,
} from "@/lib/admin-music";
import {
  audioContentType,
  audioExtension,
  SONG_UPLOAD_BYTES,
  soundTime,
  titleFromFile,
} from "@/lib/sounds-schemas";
import { uploadToVideos } from "@/lib/video-queries";
import { fitRect } from "@/lib/photo-frame";
import { AdminHeading } from "./admin-list";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

const FILTER_NAMES: Record<MusicFilter, string> = {
  all: "All",
  song: "App songs",
  original: "People's sounds",
  upload: "Phone songs",
  hidden: "Hidden",
};
const KIND_NAMES: Record<AdminSoundRow["kind"], string> = {
  song: "App song",
  original: "Post sound",
  upload: "Phone song",
};

/** A song's cover as a 600x600 JPEG (the middle of the picture). */
async function squareCover(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 600;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This picture can't be used");
    const r = fitRect(bitmap.width, bitmap.height, "cover", 600, 600);
    ctx.drawImage(bitmap, r.x, r.y, r.w, r.h);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.88),
    );
    if (!blob) throw new Error("This picture can't be used");
    return blob;
  } finally {
    bitmap.close();
  }
}

async function myId() {
  const { supabase } = await import("@/integrations/supabase/client");
  const id = (await supabase.auth.getSession()).data.session?.user.id;
  if (!id) throw new Error("Sign in required");
  return id;
}

/**
 * Admin -> Music: the songs everyone can add to posts and stories (only songs Kurd Tik may use,
 * with a note of the permission), and every sound in the app; hiding one (and taking it out of
 * the posts that use it) is the answer to a rights owner's complaint.
 */
export function AdminMusic() {
  const run = useServerFn(adminCommunity);
  const cache = useQueryClient();
  const [filter, setFilter] = useState<MusicFilter>("all");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const list = useQuery({
    queryKey: ["admin-sounds", filter, q],
    queryFn: async () =>
      z
        .object({ sounds: z.array(adminSoundRowSchema) })
        .parse(await run({ data: { op: "sounds_admin", kind: filter, q } })).sounds,
  });

  function play(s: AdminSoundRow) {
    if (!s.audio_url) return;
    audio.current ??= new Audio();
    const a = audio.current;
    if (playing === s.id) {
      a.pause();
      setPlaying(null);
      return;
    }
    a.src = s.audio_url;
    a.onended = () => setPlaying(null);
    setPlaying(s.id);
    void a.play().catch(() => setPlaying(null));
  }

  async function setStatus(s: AdminSoundRow, hide: boolean) {
    setError("");
    let reason = "";
    let strip = false;
    if (hide) {
      const r = window.prompt(
        "Why is this sound hidden? (for example: the rights owner complained)",
        "Rights owner complaint",
      );
      if (r === null) return;
      reason = r.trim().slice(0, 200);
      strip =
        s.uses > 0 &&
        window.confirm(
          `Also remove this sound from the ${s.uses} post(s) that use it? The pictures stay, without sound.`,
        );
    }
    try {
      await run({
        data: {
          op: "sound_status",
          sound: s.id,
          status: hide ? "hidden" : "active",
          reason,
          strip,
        },
      });
      await cache.invalidateQueries({ queryKey: ["admin-sounds"] });
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Unable to save");
    }
  }

  const rows = list.data ?? [];
  return (
    <main className="workspace operational-workspace admin-music">
      <AdminHeading
        title="Music"
        subtitle="Songs people can add to their posts and stories. Add only songs Kurd Tik has permission to use; hide a sound when its owner complains."
      />
      <AddSong
        onAdded={() => {
          setFilter("song");
          void cache.invalidateQueries({ queryKey: ["admin-sounds"] });
        }}
      />
      <div className="co-tabs" role="tablist">
        {musicFilters.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={filter === k}
            className={filter === k ? "is-on" : ""}
            onClick={() => setFilter(k)}
          >
            {FILTER_NAMES[k]}
          </button>
        ))}
      </div>
      <form
        className="list-search admin-music-search"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(text.trim());
        }}
      >
        <Search size={16} />
        <input
          aria-label="Search sounds"
          placeholder="Search by title, artist or person…"
          value={text}
          maxLength={80}
          onChange={(e) => setText(e.target.value)}
        />
      </form>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {list.isPending ? (
        <p className="muted-copy">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="muted-copy">No sounds here.</p>
      ) : (
        <div className="data-table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Sound</th>
                <th>Kind</th>
                <th>Posts</th>
                <th>Length</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} className={s.status === "hidden" ? "muted-copy" : ""}>
                  <td>
                    <span className="admin-sound">
                      <span className="admin-sound-cover">
                        {s.cover_url ? <img src={s.cover_url} alt="" /> : <Music2 size={18} />}
                      </span>
                      <span>
                        <strong dir="auto">{s.title || "Original sound"}</strong>
                        <small dir="auto">
                          {s.kind === "song" ? s.artist : s.owner?.name || "—"}
                          {s.licence ? ` · ${s.licence}` : ""}
                        </small>
                      </span>
                    </span>
                  </td>
                  <td>{KIND_NAMES[s.kind]}</td>
                  <td>{s.uses.toLocaleString("en")}</td>
                  <td>{soundTime(s.duration) || "—"}</td>
                  <td>
                    {s.status === "hidden"
                      ? `Hidden${s.hidden_reason ? ` · ${s.hidden_reason}` : ""}`
                      : "Active"}
                  </td>
                  <td>
                    <span className="admin-sound-actions">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={!s.audio_url}
                        onClick={() => play(s)}
                      >
                        {playing === s.id ? <Pause size={15} /> : <Play size={15} />}
                        {playing === s.id ? "Stop" : "Listen"}
                      </Button>
                      {s.status === "hidden" ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => void setStatus(s, false)}
                        >
                          <Eye size={15} /> Show
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => void setStatus(s, true)}
                        >
                          <EyeOff size={15} /> Hide
                        </Button>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

/** Adds a song: the audio (and a cover) go to the admin's own folder, the server does the rest. */
function AddSong({ onAdded }: { onAdded: () => void }) {
  const run = useServerFn(adminCommunity);
  const [song, setSong] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [licence, setLicence] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const form = useRef<HTMLFormElement>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setDone("");
    if (!song) return setError("Choose the song file.");
    if (song.size > SONG_UPLOAD_BYTES) return setError("The song must be 80 MB or smaller.");
    if (!title.trim()) return setError("Add a title.");
    if (!licence.trim()) return setError("Note the permission (who allowed Kurd Tik to use it).");
    try {
      const me = await myId();
      setBusy("Uploading the song… 0%");
      const audioPath = `${me}/song-${crypto.randomUUID()}.${audioExtension(song.name, song.type)}`;
      await uploadToVideos(song, audioPath, audioContentType(song.name, song.type), (p) =>
        setBusy(`Uploading the song… ${Math.round(p * 100)}%`),
      );
      let coverPath: string | undefined;
      if (cover) {
        setBusy("Uploading the cover…");
        coverPath = `${me}/song-cover-${crypto.randomUUID()}.jpg`;
        await uploadToVideos(await squareCover(cover), coverPath, "image/jpeg");
      }
      setBusy("Preparing the song…");
      await run({
        data: {
          op: "sound_add",
          audioPath,
          ...(coverPath ? { coverPath } : {}),
          title: title.trim(),
          artist: artist.trim(),
          licence: licence.trim(),
        },
      });
      setDone(`“${title.trim()}” was added. Everyone can use it now.`);
      setSong(null);
      setCover(null);
      setTitle("");
      setArtist("");
      setLicence("");
      form.current?.reset();
      onAdded();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Unable to add the song");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="admin-coin-grant">
      <h2>
        <Plus size={18} /> Add a song
      </h2>
      <p className="muted-copy">
        Only songs Kurd Tik may use: your own music, or songs whose artist or label gave permission.
        Famous songs need the label's licence; without it, don't add them.
      </p>
      <form ref={form} onSubmit={submit} className="admin-music-form">
        <label>
          <span>Song file (MP3, M4A, WAV…)</span>
          <input
            type="file"
            accept="audio/*"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setSong(f);
              if (f && !title.trim()) setTitle(titleFromFile(f.name));
            }}
          />
        </label>
        <label>
          <span>Cover picture (optional)</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setCover(e.target.files?.[0] ?? null)}
          />
        </label>
        <label>
          <span>Title</span>
          <Input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          <span>Artist</span>
          <Input value={artist} maxLength={120} onChange={(e) => setArtist(e.target.value)} />
        </label>
        <label className="is-wide">
          <span>Permission (who allowed it, and when)</span>
          <Input
            value={licence}
            maxLength={300}
            placeholder="e.g. Written permission from the artist, 17 Dec 2026"
            onChange={(e) => setLicence(e.target.value)}
          />
        </label>
        <Button type="submit" disabled={busy !== null}>
          <Music2 /> {busy ?? "Add song"}
        </Button>
      </form>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {done && <p className="muted-copy">{done}</p>}
    </section>
  );
}
