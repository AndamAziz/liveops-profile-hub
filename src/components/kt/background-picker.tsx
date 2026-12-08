import { useRef, useState } from "react";
import { ImagePlus, LoaderCircle, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { uploadLiveBackground } from "@/lib/live-background";

/** Choose or remove the picture shown behind the host while their camera is off. */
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
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="kt-bgpick">
      <button
        type="button"
        className="kt-bgpick-thumb"
        style={value ? { backgroundImage: `url(${JSON.stringify(value)})` } : undefined}
        disabled={busy}
        aria-label={t("Choose a background picture")}
        onClick={() => file.current?.click()}
      >
        {busy ? <LoaderCircle className="spinner" size={20} /> : !value && <ImagePlus size={22} />}
      </button>
      <span className="kt-bgpick-text">
        <strong>{t("Background picture")}</strong>
        <small>{t("Viewers see it behind you while your camera is off.")}</small>
        {error && <small className="kt-error">{error}</small>}
      </span>
      {value ? (
        <button
          type="button"
          className="kt-bgpick-remove"
          disabled={busy}
          aria-label={t("Remove background")}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              await onChange(null);
            } catch {
              setError(t("Try again"));
            } finally {
              setBusy(false);
            }
          }}
        >
          <X size={16} />
        </button>
      ) : null}
      <input
        ref={file}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={async (e) => {
          const picked = e.target.files?.[0];
          e.target.value = "";
          if (!picked) return;
          setBusy(true);
          setError("");
          try {
            await onChange(await uploadLiveBackground(userId, picked));
          } catch {
            setError(t("Try again"));
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
