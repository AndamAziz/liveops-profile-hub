import { useEffect, useState } from "react";

/**
 * Floating LIVE window (picture-in-picture), TikTok style: in the Kurd Tik Android app
 * (1.0.11+) a LIVE room asks `KurdTikNative.pip(true)`, so going Home or opening another app
 * shrinks the app into a small window that keeps playing the LIVE instead of leaving it.
 * The app tells the page with a `kt-pip` window event (detail: true/false); while it is in
 * the window `html.kt-pip` shows only the stage. Browsers and older apps do nothing here.
 */
type PipBridge = { pip?: (on: boolean) => void };

function bridge(): PipBridge | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { KurdTikNative?: PipBridge }).KurdTikNative;
}

export function setPipAllowed(on: boolean) {
  const b = bridge();
  try {
    if (b && typeof b.pip === "function") b.pip(on);
  } catch {
    /* older app without the method */
  }
}

/** True while the app shows this page in its floating window. */
export function usePip(allowed: boolean) {
  const [pip, setPip] = useState(false);
  useEffect(() => {
    const onPip = (event: Event) => {
      const on = Boolean((event as CustomEvent<boolean>).detail);
      document.documentElement.classList.toggle("kt-pip", on);
      setPip(on);
    };
    window.addEventListener("kt-pip", onPip);
    return () => {
      window.removeEventListener("kt-pip", onPip);
      document.documentElement.classList.remove("kt-pip");
    };
  }, []);
  useEffect(() => {
    if (!allowed) return;
    setPipAllowed(true);
    return () => setPipAllowed(false);
  }, [allowed]);
  return pip;
}
