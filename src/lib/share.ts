/**
 * Share and copy that also work inside the Kurd Tik Android app: its WebView exposes
 * `window.KurdTikNative` (Android share sheet and clipboard); browsers use the Web APIs,
 * and copying falls back to a hidden textarea where the Clipboard API is refused.
 */
type NativeBridge = {
  copy: (text: string) => void;
  share: (title: string, text: string, url: string) => void;
};

function native(): NativeBridge | undefined {
  if (typeof window === "undefined") return undefined;
  const bridge = (window as unknown as { KurdTikNative?: NativeBridge }).KurdTikNative;
  return bridge && typeof bridge.share === "function" ? bridge : undefined;
}

export function canShareNatively(): boolean {
  return Boolean(native()) || (typeof navigator !== "undefined" && "share" in navigator);
}

/** Opens the phone's share sheet. Rejects when sharing is unavailable or dismissed. */
export async function shareLink(d: { title?: string; text?: string; url: string }) {
  const bridge = native();
  if (bridge) return bridge.share(d.title ?? "Kurd Tik", d.text ?? "", d.url);
  if (typeof navigator === "undefined" || !navigator.share) throw new Error("Share unavailable");
  await navigator.share(d);
}

export async function copyText(text: string): Promise<void> {
  const bridge = native();
  if (bridge) return bridge.copy(text);
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    // Some WebViews refuse the Clipboard API: use a selected textarea instead.
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
  document.body.appendChild(area);
  area.select();
  area.setSelectionRange(0, text.length);
  const ok = document.execCommand("copy");
  area.remove();
  if (!ok) throw new Error("Copy failed");
}
