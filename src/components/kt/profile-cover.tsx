import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Image as ImageIcon, ImagePlus, Loader2, Trash2, Upload, X } from "lucide-react";
import { Sheet } from "./sheet";
import { community } from "@/lib/community.functions";
import { profileCoverQuery } from "@/lib/community-queries";
import { avatarErrorKey, cleanupCovers, uploadCover } from "@/lib/avatar-upload";
import { loadCoverSource, renderCover, type CoverSource, type CoverView } from "@/lib/cover-crop";
import { CoverCropper } from "./cover-cropper";
import { useI18n } from "@/lib/i18n";

/**
 * Facebook-style cover photo across the top of a profile. Everyone who opens the profile sees
 * it (tap to see it whole); on your own profile a camera button offers See / Upload / Remove,
 * and without a cover a slim "Add cover photo" strip. Others without a cover show nothing.
 * A chosen photo opens the cropper first: every cover is the standard 3:1 shape (1500x500).
 */
export function ProfileCover({ userId, self }: { userId: string; self: boolean }) {
  const { t } = useI18n();
  const cache = useQueryClient();
  const cover = useQuery(profileCoverQuery(userId));
  const url = cover.data ?? null;
  const [menu, setMenu] = useState(false);
  const [view, setView] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [crop, setCrop] = useState<CoverSource | null>(null);
  const [cropError, setCropError] = useState<string | null>(null);

  useEffect(() => {
    if (!crop) return;
    return () => URL.revokeObjectURL(crop.url);
  }, [crop]);

  useEffect(() => {
    if (!view) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setView(false);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [view]);

  async function save(next: string | null) {
    const r = await community({ data: { op: "save_cover", url: next } });
    const saved = "cover" in r && typeof r.cover === "string" ? r.cover : null;
    cache.setQueryData(profileCoverQuery(userId).queryKey, saved);
    void cleanupCovers(userId, saved);
  }

  function failText(e: unknown) {
    const key = avatarErrorKey(e);
    return t(key === "Try again" ? "Could not save the cover photo. Try again." : key);
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    setMenu(false);
    setError(null);
    setCropError(null);
    setBusy(true);
    try {
      setCrop(await loadCoverSource(file));
    } catch (e) {
      setError(failText(e));
    } finally {
      setBusy(false);
    }
  }

  async function saveCrop(v: CoverView) {
    if (!crop) return;
    setCropError(null);
    setBusy(true);
    try {
      const blob = await renderCover(crop, v);
      const next = await uploadCover(userId, blob);
      await save(next);
      setCrop(null);
    } catch (e) {
      setCropError(failText(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setMenu(false);
    setError(null);
    setBusy(true);
    try {
      await save(null);
    } catch {
      setError(t("Could not save the cover photo. Try again."));
    } finally {
      setBusy(false);
    }
  }

  // The picker sits inside a <label> so the phone opens it straight from the tap.
  const picker = (
    <input
      type="file"
      accept="image/*"
      hidden
      onChange={(e) => {
        void pick(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );

  const cropper =
    crop && typeof document !== "undefined" ? (
      <CoverCropper
        source={crop}
        busy={busy}
        error={cropError}
        onCancel={() => setCrop(null)}
        onSave={(v) => void saveCrop(v)}
      />
    ) : null;

  if (!self && !url) return null;
  if (!url)
    return (
      <div className="kt-cover-slot">
        {cropper}
        <label className={`kt-cover-add${busy ? " is-busy" : ""}`}>
          {busy && !crop ? (
            <Loader2 size={17} className="kt-cover-spin" />
          ) : (
            <ImagePlus size={17} />
          )}
          <span>{t("Add cover photo")}</span>
          {!busy && picker}
        </label>
        {error && <p className="kt-error kt-cover-error">{error}</p>}
      </div>
    );

  return (
    <>
      {cropper}
      <div className="kt-cover">
        <button
          type="button"
          className="kt-cover-pic"
          aria-label={t("See cover photo")}
          onClick={() => setView(true)}
        >
          <img src={url} alt="" draggable={false} />
        </button>
        {self && (
          <button
            type="button"
            className="kt-cover-cam"
            aria-label={t("Cover photo")}
            title={t("Cover photo")}
            disabled={busy}
            onClick={() => setMenu(true)}
          >
            {busy ? <Loader2 size={17} className="kt-cover-spin" /> : <Camera size={17} />}
          </button>
        )}
      </div>
      {error && <p className="kt-error kt-cover-error">{error}</p>}
      {self && (
        <Sheet
          open={menu}
          onOpenChange={setMenu}
          title={t("Cover photo")}
          className="kt-cover-sheet"
        >
          <div className="kt-cover-menu">
            <button
              type="button"
              onClick={() => {
                setMenu(false);
                setView(true);
              }}
            >
              <i>
                <ImageIcon size={20} />
              </i>
              {t("See cover photo")}
            </button>
            <label>
              <i>
                <Upload size={20} />
              </i>
              {t("Upload photo")}
              {picker}
            </label>
            <button type="button" className="is-danger" onClick={() => void remove()}>
              <i>
                <Trash2 size={20} />
              </i>
              {t("Remove cover photo")}
            </button>
          </div>
        </Sheet>
      )}
      {view &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="kt-cover-view"
            role="dialog"
            aria-label={t("Cover photo")}
            onClick={() => setView(false)}
          >
            <img src={url} alt="" draggable={false} onClick={(e) => e.stopPropagation()} />
            <button
              type="button"
              className="kt-cover-view-close"
              aria-label={t("Close")}
              onClick={() => setView(false)}
            >
              <X size={22} />
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
