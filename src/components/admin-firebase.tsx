import { useState, type ChangeEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BellRing, Check, FileJson } from "lucide-react";
import { z } from "zod";
import { adminCommunity } from "@/lib/admin-community.functions";
import { firebaseFileKind } from "@/lib/fcm";
import { useI18n } from "@/lib/i18n";
import { Button } from "./ui/button";

const statusSchema = z.object({
  configured: z.boolean(),
  source: z.enum(["server", "admin"]).nullable(),
  projectId: z.string().nullable(),
  updatedAt: z.string().nullable(),
  devices: z.number(),
});

/** The server's own refusals, shown as they are (translated); anything else is "try again". */
const KNOWN = new Set([
  "The service account key file is not right.",
  "google-services.json is not for the Kurd Tik app (uk.andam.kurdtik).",
  "The two files are from different Firebase projects.",
  "Google did not accept this key. Download a new key and try again.",
  "Unable to save the Firebase settings",
]);

type Picked = { name: string; text: string };

/** A small chosen file as text (FileReader: older Safari has no Blob.text()). */
function readText(file: File) {
  return new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => resolve("");
    reader.readAsText(file);
  });
}

/**
 * Admin → Integrations: Android app notifications. The owner makes a free Firebase project and
 * chooses its two files here (one picker; each file is recognised by what is inside it). The
 * server checks them with Google before saving and sends the owner's phone a test.
 */
export function FirebasePanel() {
  const { t } = useI18n();
  const run = useServerFn(adminCommunity);
  const cache = useQueryClient();
  const status = useQuery({
    queryKey: ["admin-firebase"],
    queryFn: async () => statusSchema.parse(await run({ data: { op: "firebase" } })),
  });
  const [key, setKey] = useState<Picked | null>(null);
  const [app, setApp] = useState<Picked | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<number | null>(null);

  async function choose(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    setError("");
    setDone(null);
    for (const file of files) {
      const text = file.size <= 60000 ? await readText(file) : "";
      const kind = firebaseFileKind(text);
      if (kind === "key") setKey({ name: file.name, text });
      else if (kind === "app") setApp({ name: file.name, text });
      else setError(t("This file is not one of the two Firebase files."));
    }
  }

  async function save() {
    if (!key || !app) return;
    setBusy(true);
    setError("");
    setDone(null);
    try {
      const r = (await run({
        data: { op: "firebase_save", serviceAccount: key.text, googleServices: app.text },
      })) as { tested?: number };
      setDone(Number(r.tested) || 0);
      setKey(null);
      setApp(null);
      void cache.invalidateQueries({ queryKey: ["admin-firebase"] });
      void cache.invalidateQueries({ queryKey: ["admin-operations"] });
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(t(KNOWN.has(message) ? message : "Try again"));
    } finally {
      setBusy(false);
    }
  }

  const s = status.data;
  return (
    <section className="admin-coin-grant admin-firebase">
      <h2>
        <BellRing size={18} /> {t("Android app notifications")}
      </h2>
      {s?.configured ? (
        <p className="admin-firebase-on">
          <Check size={16} /> {t("Notifications are on")}
          <span>
            {t("Firebase project")}: <b dir="ltr">{s.projectId}</b> · {t("Phones with the app")}:{" "}
            <b>{s.devices.toLocaleString("en")}</b>
          </span>
        </p>
      ) : (
        <ol className="admin-firebase-steps">
          <li>{t("Open console.firebase.google.com and create a project (it is free).")}</li>
          <li>
            {t(
              "Add an Android app with the name uk.andam.kurdtik and download google-services.json.",
            )}
          </li>
          <li>
            {t("In Project settings open Service accounts and tap Generate new private key.")}
          </li>
          <li>{t("Choose both files here and tap Save.")}</li>
        </ol>
      )}
      <div className="admin-firebase-files">
        <label className="admin-firebase-pick">
          <FileJson size={16} />
          {t("Choose the two files")}
          <input
            type="file"
            accept=".json,application/json"
            multiple
            onChange={(e) => void choose(e)}
          />
        </label>
        <span className={key ? "is-ok" : ""}>
          {key ? <Check size={14} /> : null} {t("Key file")}
          {key && <small dir="ltr">{key.name}</small>}
        </span>
        <span className={app ? "is-ok" : ""}>
          {app ? <Check size={14} /> : null} google-services.json
          {app && <small dir="ltr">{app.name}</small>}
        </span>
        <Button disabled={!key || !app || busy} onClick={() => void save()}>
          {t("Save")}
        </Button>
      </div>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {done !== null && (
        <p className="admin-coin-grant-ok">
          {t("Saved. Notifications are on.")}{" "}
          {done > 0
            ? t("A test notification went to your phone.")
            : t("Phones get them after updating to the new app.")}
        </p>
      )}
    </section>
  );
}
