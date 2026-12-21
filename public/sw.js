const key = "manent-shell-11";
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(key)
      .then((cache) =>
        cache.addAll([
          "/",
          "/mark.svg",
          "/ridges.webp",
          "/app.webmanifest",
          "/sample.mp3",
        ]),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const old of await caches.keys())
        if (old.startsWith("manent-shell-") && old !== key)
          await caches.delete(old);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const r = event.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.search !== "" ||
    u.origin !== location.origin ||
    !(
      u.pathname === "/" ||
      u.pathname.startsWith("/assets/") ||
      u.pathname === "/mark.svg" ||
      u.pathname === "/ridges.webp"
    )
  )
    return;
  event.respondWith(
    fetch(r)
      .then((response) => {
        if (response.ok && response.status === 200) {
          const copy = response.clone();
          caches
            .open(key)
            .then((cache) => cache.put(r, copy))
            .catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(r)),
  );
});
