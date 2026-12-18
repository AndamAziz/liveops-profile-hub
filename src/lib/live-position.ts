/**
 * The host's rough position when they go LIVE, for the LIVE's country / Kurdish city.
 * The phone asks once (its own permission prompt); refused, missing or slow means no place.
 * Rounded to two decimals (about a kilometre) before it leaves the phone; the server keeps
 * only the country / city name.
 */
export function askPosition(timeoutMs = 12000): Promise<{ lat: number; lon: number } | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    let done = false;
    const finish = (v: { lat: number; lon: number } | null) => {
      if (done) return;
      done = true;
      resolve(v);
    };
    const timer = setTimeout(() => finish(null), timeoutMs + 1000);
    try {
      navigator.geolocation.getCurrentPosition(
        (p) => {
          clearTimeout(timer);
          const round = (n: number) => Math.round(n * 100) / 100;
          finish({ lat: round(p.coords.latitude), lon: round(p.coords.longitude) });
        },
        () => {
          clearTimeout(timer);
          finish(null);
        },
        { enableHighAccuracy: false, maximumAge: 30 * 60_000, timeout: timeoutMs },
      );
    } catch {
      clearTimeout(timer);
      finish(null);
    }
  });
}
