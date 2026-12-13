/* SSS call sheets: keeps the crew page working with no signal. */
const CACHE = "sss-cs-v3";
/* the crew page plus every file it links to, read from the page itself so versions never drift */
const precache = async () => {
  const c = await caches.open(CACHE), res = await fetch("/s/", {cache: "no-cache"});
  if (!res.ok) return;
  const html = await res.clone().text();
  const deps = [...html.matchAll(/(?:href|src)="(\.\.\/assets\/[^"]+|https:\/\/fonts\.googleapis\.com\/[^"]+)"/g)]
    .map(m => new URL(m[1].replace(/&amp;/g, "&"), location.origin + "/s/").href).filter(u => !u.endsWith("manifest.json"));
  await c.put("/s/", res);
  await Promise.all(deps.map(u => fetch(u, {mode: u.startsWith(location.origin) ? "same-origin" : "cors"}).then(r => r.ok && c.put(u, r)).catch(() => {})));
};
self.addEventListener("install", e => { e.waitUntil(precache().catch(() => {})); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const put = (req, res) => {
  if (res && !res.redirected && (res.ok || res.type === "opaque")) {
    const c = res.clone();
    caches.open(CACHE).then(async x => {
      /* keep one copy of each versioned asset (sheet.js?v=…), drop the older ones */
      const u = new URL(req.url);
      if (u.origin === location.origin && u.search && u.pathname.startsWith("/assets/"))
        (await x.keys()).forEach(k => { const o = new URL(k.url); if (o.pathname === u.pathname && o.search !== u.search) x.delete(k); });
      x.put(req, c);
    });
  }
  return res;
};
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  const own = u.origin === location.origin, font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!own && !font) return;               // Firestore and weather are cached by the page itself
  if (own && u.pathname.startsWith("/admin")) return;
  if (r.mode === "navigate") {             // page: network first, saved copy when offline
    /* Safari refuses a page the helper got through a redirect (e.g. /test to /test/), so hand redirects back to the browser */
    e.respondWith(Promise.race([fetch(r).then(res => res.redirected ? Response.redirect(res.url, 301) : put(r, res)), new Promise((_, no) => setTimeout(no, 6000))])
      .catch(() => caches.match(r, {ignoreSearch: true}).then(m => m || caches.match("/s/")).then(m => m || fetch(r))));
    return;
  }
  /* files: saved copy at once, refreshed in the background for next time */
  e.respondWith(caches.match(r).then(m => { const net = fetch(r).then(res => put(r, res)).catch(() => m || Response.error()); if (m) e.waitUntil(net); return m || net; }));
});
