import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Search, Trash2 } from "lucide-react";
import { z } from "zod";
import { adminCommunity } from "@/lib/admin-community.functions";
import {
  blockedWordSchema,
  defaultMode,
  mediaRefusalsSchema,
  wordModes,
  type WordMode,
} from "@/lib/word-filter";
import { AdminHeading } from "./admin-list";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

const MODE_NAMES: Record<WordMode, string> = {
  word: "Whole word",
  start: "Word starts with it",
  part: "Anywhere in a word",
};
const PLACE_NAMES: Record<string, string> = {
  video: "Video",
  photos: "Photo post",
  thumb: "Video cover",
  story: "Story",
  avatar: "Profile photo",
  cover: "Cover photo",
  live_bg: "LIVE background",
};

/**
 * Admin -> Words: the blocked words for every comment (LIVE and videos), a box to try a sentence,
 * and the picture check's week (checked / refused) with the last refused pictures. The refused
 * files themselves are deleted at once, so only who, where and when are shown.
 */
export function AdminWords() {
  const run = useServerFn(adminCommunity);
  const cache = useQueryClient();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [word, setWord] = useState("");
  const [mode, setMode] = useState<WordMode | "auto">("auto");
  const [trial, setTrial] = useState("");
  const [result, setResult] = useState<{ hit: string | null } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useQuery({
    queryKey: ["admin-words", q],
    queryFn: async () =>
      z
        .object({ words: z.array(blockedWordSchema), media: mediaRefusalsSchema })
        .parse(await run({ data: { op: "words", q } })),
  });

  async function add(e: FormEvent) {
    e.preventDefault();
    const w = word.trim();
    if (w.length < 2) return;
    setBusy(true);
    setError("");
    try {
      await run({
        data: { op: "word_add", word: w, mode: mode === "auto" ? defaultMode(w) : mode },
      });
      setWord("");
      await cache.invalidateQueries({ queryKey: ["admin-words"] });
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Unable to save");
    } finally {
      setBusy(false);
    }
  }

  async function remove(w: string) {
    if (!window.confirm(`Remove “${w}” from the list?`)) return;
    setError("");
    try {
      await run({ data: { op: "word_remove", word: w } });
      await cache.invalidateQueries({ queryKey: ["admin-words"] });
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Unable to save");
    }
  }

  async function test(e: FormEvent) {
    e.preventDefault();
    if (!trial.trim()) return;
    try {
      const r = z
        .object({ hit: z.string().nullable() })
        .parse(await run({ data: { op: "word_test", text: trial } }));
      setResult(r);
    } catch {
      setResult(null);
      setError("Unable to check");
    }
  }

  const words = list.data?.words ?? [];
  const media = list.data?.media;
  return (
    <main className="workspace operational-workspace admin-words">
      <AdminHeading
        title="Words & pictures"
        subtitle="Comments with a word from this list are not sent (LIVE chat and video comments). Pictures and videos are checked on our server before they are posted."
      />
      {media && (
        <section className="aw-media" aria-label="Picture check">
          <h2>Picture check · last 7 days</h2>
          <div className="aw-stats">
            <span>
              <b>{media.week.checked.toLocaleString()}</b> checked
            </span>
            <span className="is-bad">
              <b>{media.week.refused.toLocaleString()}</b> refused
            </span>
            {media.week.errors > 0 && (
              <span>
                <b>{media.week.errors.toLocaleString()}</b> could not be checked
              </span>
            )}
            {media.week.skipped > 0 && (
              <span className="is-bad">
                <b>{media.week.skipped.toLocaleString()}</b> not checked (the check is not installed
                on the server)
              </span>
            )}
          </div>
          {media.refused.length > 0 && (
            <div className="data-table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Person</th>
                    <th>Where</th>
                    <th>Score</th>
                    <th>When</th>
                  </tr>
                </thead>
                <tbody>
                  {media.refused.map((r, i) => (
                    <tr key={`${r.at}-${i}`}>
                      <td>
                        {r.user.name || "—"}
                        {r.user.username && <span className="muted-copy"> @{r.user.username}</span>}
                      </td>
                      <td>{PLACE_NAMES[r.place] ?? r.place}</td>
                      <td>{r.score === null ? "—" : `${Math.round(r.score * 100)}%`}</td>
                      <td>{new Date(r.at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
      <form className="aw-add" onSubmit={add}>
        <Input
          aria-label="New word"
          placeholder="Add a word or phrase…"
          value={word}
          maxLength={60}
          onChange={(e) => setWord(e.target.value)}
        />
        <select
          aria-label="How it matches"
          value={mode}
          onChange={(e) => setMode(e.target.value as WordMode | "auto")}
        >
          <option value="auto">Automatic</option>
          {wordModes.map((m) => (
            <option key={m} value={m}>
              {MODE_NAMES[m]}
            </option>
          ))}
        </select>
        <Button type="submit" disabled={busy || word.trim().length < 2}>
          <Plus size={16} /> Add
        </Button>
      </form>
      <form className="aw-add" onSubmit={test}>
        <Input
          aria-label="Try a comment"
          placeholder="Try a comment…"
          value={trial}
          maxLength={500}
          onChange={(e) => {
            setTrial(e.target.value);
            setResult(null);
          }}
        />
        <Button type="submit" variant="outline" disabled={!trial.trim()}>
          Check
        </Button>
        {result && (
          <span className={result.hit ? "aw-result is-bad" : "aw-result is-ok"} role="status">
            {result.hit ? `Not sent · “${result.hit}”` : "Sent"}
          </span>
        )}
      </form>
      <form
        className="list-search"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(text.trim());
        }}
      >
        <Search size={16} />
        <input
          aria-label="Search words"
          placeholder="Search the list…"
          value={text}
          maxLength={60}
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
      ) : words.length === 0 ? (
        <p className="muted-copy">No words here.</p>
      ) : (
        <div className="data-table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Word ({words.length})</th>
                <th>Matches</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {words.map((w) => (
                <tr key={w.word}>
                  <td>
                    <bdi>{w.word}</bdi>
                  </td>
                  <td>{MODE_NAMES[w.mode]}</td>
                  <td>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void remove(w.word)}
                    >
                      <Trash2 size={15} /> Remove
                    </Button>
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
