import { useEffect, useId, useState } from "react";
import { ImagePlus, LoaderCircle, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { backgroundErrorKey, uploadLiveBackground } from "@/lib/live-background";

/**
 * Choose or remove the picture shown behind the host while their camera is off.
 * The file input sits inside a <label>, so the tap itself opens the picker (reliable in
 * drawers and the Android WebView), and the chosen photo shows at once while it uploads.
 */
export function BackgroundPicker({
  userId,
  value,
  onChange,
}: {
  userId: string;
  value: string | null;
  onChange: (url: string | null) => Promise<void> | void;
}) {
  const { t } = useI18n();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  const shown = preview ?? value;
  async function pick(file: File) {
    setBusy(true);
    setError("");
    setPreview(URL.createObjectURL(file));
    try {
      await onChange(await uploadLiveBackground(userId, file));
    } catch (e) {
      setError(t(backgroundErrorKey(e)));
    } finally {
      setPreview(null);
      setBusy(false);
    }
  }
  return (
    <div className={`kt-bgpick${busy ? " is-busy" : ""}`} data-no-swipe>
      <label htmlFor={id} className="kt-bgpick-main" aria-disabled={busy}>
        <span
          className="kt-bgpick-thumb"
          style={shown ? { backgroundImage: `url(${JSON.stringify(shown)})` } : undefined}
        >
          {busy ? (
            <LoaderCircle className="spinner" size={20} />
          ) : (
            !shown && <ImagePlus size={22} />
          )}
        </span>
        <span className="kt-bgpick-text">
          <strong>{t("Background picture")}</strong>
          <small>
            {busy
              ? t("Uploading…")
              : t(
                  value
                    ? "Tap to change · shown while your camera is off"
                    : "Optional · shown while your camera is off",
                )}
          </small>
          {error && (
            <small className="kt-error" role="alert">
              {error}
            </small>
          )}
        </span>
      </label>
      {value && !busy ? (
        <button
          type="button"
          className="kt-bgpick-remove"
          aria-label={t("Remove background")}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              await onChange(null);
            } catch (e) {
              setError(t(backgroundErrorKey(e)));
            } finally {
              setBusy(false);
            }
          }}
        >
          <X size={16} />
        </button>
      ) : null}
      <input
        id={id}
        className="kt-bgpick-input"
        type="file"
        accept="image/*"
        disabled={busy}
        tabIndex={-1}
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = "";
          if (picked) void pick(picked);
        }}
      />
    </div>
  );
}

/**
 * The same picture as a round tool (Room controls / My seat): the circle shows the picture on
 * air (a tap changes it, the small × removes it), a spinner while it uploads. The file input
 * sits behind a <label> like BackgroundPicker's, so the tap opens the picker everywhere.
 */
export function BackgroundTool({
  userId,
  value,
  onChange,
  onError,
}: {
  userId: string;
  value: string | null;
  onChange: (url: string | null) => Promise<void> | void;
  /** Shows (or clears, with "") a failed upload's reason under the tools. */
  onError: (message: string) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  const shown = preview ?? value;
  async function save(next: () => Promise<string | null>) {
    setBusy(true);
    onError("");
    try {
      await onChange(await next());
    } catch (e) {
      onError(t(backgroundErrorKey(e)));
    } finally {
      setPreview(null);
      setBusy(false);
    }
  }
  return (
    <div className={`kt-tool-pic${busy ? " is-busy" : ""}`} data-no-swipe>
      <label htmlFor={id} className="kt-tool" aria-disabled={busy}>
        <i style={shown ? { backgroundImage: `url(${JSON.stringify(shown)})` } : undefined}>
          {busy ? (
            <LoaderCircle className="spinner" size={20} />
          ) : (
            !shown && <ImagePlus size={20} />
          )}
        </i>
        <span>{t("Background")}</span>
      </label>
      {value && !busy ? (
        <button
          type="button"
          className="kt-tool-x"
          aria-label={t("Remove background")}
          title={t("Remove background")}
          onClick={() => void save(async () => null)}
        >
          <X size={11} strokeWidth={3} />
        </button>
      ) : null}
      <input
        id={id}
        className="kt-bgpick-input"
        type="file"
        accept="image/*"
        disabled={busy}
        tabIndex={-1}
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = "";
          if (!picked) return;
          setPreview(URL.createObjectURL(picked));
          void save(() => uploadLiveBackground(userId, picked));
        }}
      />
    </div>
  );
}
