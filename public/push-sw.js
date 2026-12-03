// NullZone push-only worker: shows notifications, caches nothing.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("NullZone", {
      body: "Masz nowe powiadomienie — otwórz aplikację.",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: "nullzone",
      renotify: true,
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) if ("focus" in c) return c.focus();
      return self.clients.openWindow("/");
    }),
  );
});
