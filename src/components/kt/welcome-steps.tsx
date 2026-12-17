import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Check, LoaderCircle } from "lucide-react";
import { community } from "@/lib/community.functions";
import { useI18n, type Locale } from "@/lib/i18n";
import { avatarErrorKey, uploadAvatar } from "@/lib/avatar-upload";
import {
  markWelcomeSeen,
  welcomeSchema,
  welcomeSeen,
  welcomeSteps,
  type WelcomeInfo,
} from "@/lib/welcome";
import { BrandMark } from "../brand";
import { Avatar } from "./avatar";
import { VerifiedTick } from "./verified";

/** The welcome steps wait for a main page, never over a LIVE room or a form. */
const PAGES = /^\/(home|live|discover)(\/|$)/;
const LANGS: { id: Locale; label: string }[] = [
  { id: "ckb", label: "کوردی" },
  { id: "ar", label: "العربية" },
  { id: "en", label: "English" },
];

export type WelcomeSelf = {
  id: string;
  display_name: string;
  bio: string;
  username: string | null;
  avatar_url: string | null;
};

const compact = (n: number) =>
  new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/**
 * One-time welcome for a new account (made in the last 3 days): language, a profile photo and a
 * few active people to follow. Finishing or skipping is remembered on the server and the device.
 */
export function WelcomeSteps({ self, pathname }: { self: WelcomeSelf; pathname: string }) {
  const eligible = PAGES.test(pathname);
  const [seen, setSeen] = useState(() =>
    typeof window === "undefined" ? true : welcomeSeen(self.id),
  );
  const info = useQuery({
    queryKey: ["welcome", self.id],
    queryFn: async () => {
      const r = await community({ data: { op: "welcome" } });
      return welcomeSchema.parse("welcome" in r ? r.welcome : {});
    },
    enabled: eligible && !seen,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  if (!eligible || seen || !info.data?.show) return null;
  return (
    <WelcomeDialog
      self={self}
      info={info.data}
      onDone={() => {
        markWelcomeSeen(self.id);
        setSeen(true);
        void community({ data: { op: "welcome_done" } }).catch(() => {});
      }}
    />
  );
}

export function WelcomeDialog({
  self,
  info,
  onDone,
}: {
  self: WelcomeSelf;
  info: WelcomeInfo;
  onDone: () => void;
}) {
  const { t, locale, setLocale } = useI18n();
  const cache = useQueryClient();
  const [steps] = useState(() => welcomeSteps(info, Boolean(self.username)));
  const [index, setIndex] = useState(0);
  const step = steps[index] ?? "language";
  const last = index >= steps.length - 1;
  const [photo, setPhoto] = useState(self.avatar_url);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoNote, setPhotoNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [followed, setFollowed] = useState<ReadonlySet<string>>(new Set());
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());

  function finish() {
    if (followed.size) {
      void cache.invalidateQueries({ queryKey: ["community-directory"] });
      void cache.invalidateQueries({ queryKey: ["video-feed"] });
    }
    onDone();
  }
  function next() {
    if (last) finish();
    else setIndex((i) => i + 1);
  }
  async function pickPhoto(file: File) {
    if (!self.username) return;
    setPhotoBusy(true);
    setPhotoNote(null);
    try {
      const url = await uploadAvatar(self.id, file);
      await community({
        data: {
          op: "save_profile",
          profile: {
            display_name: self.display_name,
            bio: self.bio,
            username: self.username,
            avatar_url: url,
          },
        },
      });
      setPhoto(url);
      setPhotoNote({ ok: true, text: "Photo saved" });
      void cache.invalidateQueries({ queryKey: ["community-directory"] });
      void cache.invalidateQueries({ queryKey: ["community-profile"] });
    } catch (e) {
      setPhotoNote({ ok: false, text: avatarErrorKey(e) });
    } finally {
      setPhotoBusy(false);
    }
  }
  const flip = (set: ReadonlySet<string>, id: string, on: boolean) => {
    const out = new Set(set);
    if (on) out.add(id);
    else out.delete(id);
    return out;
  };
  async function toggleFollow(id: string) {
    if (pending.has(id)) return;
    const on = !followed.has(id);
    setFollowed((s) => flip(s, id, on));
    setPending((s) => flip(s, id, true));
    try {
      await community({ data: { op: "social", action: on ? "follow" : "unfollow", target: id } });
    } catch {
      setFollowed((s) => flip(s, id, !on));
    } finally {
      setPending((s) => flip(s, id, false));
    }
  }

  return (
    <div className="kt-welcome" role="dialog" aria-modal="true" aria-labelledby="kt-welcome-title">
      <div className="kt-welcome-card">
        <div className="kt-welcome-top">
          <div className="kt-welcome-dots" aria-hidden="true">
            {steps.map((s, i) => (
              <span key={s} className={i <= index ? "is-on" : ""} />
            ))}
          </div>
          <button type="button" className="kt-welcome-skip" onClick={finish}>
            {t("Skip")}
          </button>
        </div>

        {step === "language" && (
          <section className="kt-welcome-step">
            <BrandMark size={56} />
            <h2 id="kt-welcome-title">{t("Welcome to Kurd Tik")}</h2>
            <p>{t("Choose your language")}</p>
            <div className="kt-welcome-langs" role="radiogroup" aria-label={t("Language")}>
              {LANGS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={locale === l.id}
                  className={locale === l.id ? "is-on" : ""}
                  lang={l.id}
                  onClick={() => setLocale(l.id)}
                >
                  <span>{l.label}</span>
                  {locale === l.id && <Check size={20} aria-hidden="true" />}
                </button>
              ))}
            </div>
          </section>
        )}

        {step === "photo" && (
          <section className="kt-welcome-step">
            <h2 id="kt-welcome-title">{t("Add a profile photo")}</h2>
            <p>{t("People recognise you by your photo.")}</p>
            <label className={`kt-welcome-photo ${photoBusy ? "is-busy" : ""}`}>
              <Avatar src={photo} name={self.display_name || self.username} size={124} />
              <span className="kt-welcome-cam" aria-hidden="true">
                {photoBusy ? <LoaderCircle className="spinner" size={20} /> : <Camera size={20} />}
              </span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={photoBusy}
                aria-label={t("Tap the picture to choose a photo")}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void pickPhoto(file);
                }}
              />
            </label>
            <small>{t("Tap the picture to choose a photo")}</small>
            {photoNote && (
              <span
                className={`kt-welcome-note ${photoNote.ok ? "is-ok" : "is-bad"}`}
                role="status"
              >
                {t(photoNote.text)}
              </span>
            )}
          </section>
        )}

        {step === "people" && (
          <section className="kt-welcome-step">
            <h2 id="kt-welcome-title">{t("Follow people you like")}</h2>
            <p>{t("Their LIVEs and videos will fill your feed.")}</p>
            <ul className="kt-welcome-people">
              {info.people.map((p) => {
                const on = followed.has(p.id);
                const name = p.display_name || p.username || "";
                return (
                  <li key={p.id} data-person={p.id}>
                    <Avatar
                      src={p.avatar_url}
                      name={name}
                      size={48}
                      live={Boolean(p.live_room_id)}
                    />
                    <div className="kt-welcome-who">
                      <b>
                        <span dir="auto">{name}</span>
                        <VerifiedTick id={p.id} />
                        {p.live_room_id && <i className="kt-welcome-live">LIVE</i>}
                      </b>
                      <small>
                        {p.username ? `${p.username} · ` : ""}
                        {t("{n} followers").replace("{n}", compact(p.followers))}
                      </small>
                    </div>
                    <button
                      type="button"
                      className={on ? "is-on" : ""}
                      aria-pressed={on}
                      disabled={pending.has(p.id)}
                      onClick={() => void toggleFollow(p.id)}
                    >
                      {t(on ? "Following" : "Follow")}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <button type="button" className="kt-welcome-next" disabled={photoBusy} onClick={next}>
          {t(last ? "Done" : "Next")}
        </button>
      </div>
    </div>
  );
}
