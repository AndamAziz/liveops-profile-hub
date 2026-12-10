/* Kurd Tik service worker: push notifications only (no page caching, so a deploy is never stale). */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch (e) {
    d = { body: event.data ? event.data.text() : "" };
  }
  const shown = self.registration.showNotification(d.title || "Kurd Tik", {
    body: d.body || "",
    icon: d.icon || "/icon-192.png?v=2",
    tag: d.tag || undefined,
    renotify: Boolean(d.tag),
    dir: "auto",
    data: { url: d.url || "/notifications" },
  });
  const badge =
    typeof d.unread === "number" && self.navigator && self.navigator.setAppBadge
      ? self.navigator.setAppBadge(d.unread).catch(() => {})
      : null;
  event.waitUntil(Promise.all([shown, badge]));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const win = wins.find((c) => new URL(c.url).origin === self.location.origin);
      if (win) {
        await win.focus();
        win.postMessage({ type: "kt-open", url: url.pathname + url.search });
        return;
      }
      await self.clients.openWindow(url.href);
    })(),
  );
});
