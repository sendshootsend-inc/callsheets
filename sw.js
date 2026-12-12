/* SSS call sheets: keeps the crew page working with no signal. */
const CACHE = "sss-cs-v2";
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(["/s/", "/assets/apple-touch-icon.png"]).catch(() => {}))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const put = (req, res) => { if (res && !res.redirected && (res.ok || res.type === "opaque")) { const c = res.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return res; };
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
  e.respondWith(caches.match(r).then(m => { const net = fetch(r).then(res => put(r, res)).catch(() => m); return m || net; }));
});
