/* EduVerse service worker: offline support and "install app".
   Strategy: ALWAYS try the network first, so students see updates at once; the saved copy is only
   used when they are offline. Pictures and fonts are served from the saved copy and refreshed in the
   background. PDFs and anything on another website (Supabase, fonts, Knovo) are never touched. */
const CACHE = "eduverse-v252";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/favicon-32.png",
               "assets/eduverse-logo.png", "assets/knovo-logo-sm.png"];

/* The scripts and styles index.html asks for are saved too, so the site opens offline after one visit
   (on a first visit they load before this worker is in charge, so it would not see them otherwise).
   The list is read from the page itself: there is nothing to keep up to date here. */
async function saveApp() {
  const c = await caches.open(CACHE);
  await c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })));
  const html = await (await c.match("index.html")).text();
  const files = Array.from(html.matchAll(/<(?:script src|link rel="stylesheet" href)="(?!https?:)([^"]+)"/g), (m) => m[1]);
  await Promise.all(files.map((u) => c.add(new Request(u, { cache: "no-cache" })).catch(() => {})));
}
self.addEventListener("install", (e) => {
  e.waitUntil(saveApp().catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function save(request, response) {
  if (response && response.ok && response.type === "basic") {
    const copy = response.clone();
    caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
  }
  return response;
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (/\.pdf$/i.test(url.pathname)) return;                       // PDFs: always straight from the network
  if (/\.mp4$/i.test(url.pathname)) return;                       // boss films: streamed, the browser keeps them itself
  if (/\.(png|jpe?g|webp|svg|gif|ico|woff2?)$/i.test(url.pathname)) {
    /* pictures and fonts: saved copy first, refreshed in the background */
    e.respondWith(caches.match(e.request).then((hit) => {
      const fresh = fetch(e.request).then((res) => save(e.request, res)).catch(() => hit);
      return hit || fresh;
    }));
    return;
  }
  /* pages, scripts, styles and data: network first, saved copy when offline. "no-cache" asks the site each time
     whether the file changed (a tiny "not changed" answer when it did not), so a new version is never mixed with
     files the browser kept from before. A page is asked for by its address: a navigation cannot take options. */
  const page = e.request.mode === "navigate";
  e.respondWith(
    fetch(page ? e.request.url : e.request, { cache: "no-cache" })
      .then((res) => (page && res.redirected ? Response.redirect(res.url) : save(e.request, res)))
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || (e.request.mode === "navigate" ? caches.match("index.html") : Response.error())))
  );
});
