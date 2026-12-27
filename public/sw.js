// Showdown offline support. The app's pages and their code are kept on this device,
// so the host, display and keyboard buzzers still open at a venue with no internet.
const VERSION = 'showdown-v2';
const PAGES = ['/', '/host', '/display', '/buzz', '/podium', '/presenter'];
const EXTRA = ['/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];

async function precache() {
  const cache = await caches.open(VERSION);
  const assets = new Set(EXTRA);
  for (const page of PAGES) {
    try {
      const res = await fetch(page, { cache: 'no-store' });
      if (!res.ok) continue;
      const html = await res.clone().text();
      await cache.put(page, res);
      for (const m of html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)) assets.add(m[0]);
    } catch {}
  }
  // Fonts and images referenced from the stylesheets.
  for (const url of [...assets]) {
    if (!url.endsWith('.css')) continue;
    try {
      const css = await (await fetch(url)).text();
      for (const m of css.matchAll(/url\((?:'|")?(\/_next\/static\/[^)'"]+)/g)) assets.add(m[1]);
    } catch {}
  }
  await Promise.all(
    [...assets].map(async (url) => {
      try {
        if (await cache.match(url)) return;
        const res = await fetch(url);
        if (res.ok) await cache.put(url, res);
      } catch {}
    }),
  );
}

self.addEventListener('install', (e) => {
  e.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase etc. go straight to the network
  if (req.headers.get('RSC') || url.searchParams.has('_rsc')) return; // router data, never cached
  if (url.searchParams.has('ping')) return; // connection checks must really hit the network

  // Hashed build files never change: cache first.
  if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) caches.open(VERSION).then((c) => c.put(req, res.clone()));
            return res;
          }),
      ),
    );
    return;
  }

  // Pages: try the network (so updates arrive), fall back to the saved copy.
  if (req.mode === 'navigate') {
    const key = url.pathname;
    e.respondWith(
      Promise.race([fetch(req), timeout(4000)])
        .then((res) => {
          if (res.ok && PAGES.includes(key)) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(key, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(key)) || (await caches.match('/host')) || Response.error()),
    );
    return;
  }

  // Everything else (icons, manifest): saved copy first, refreshed in the background.
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res.ok) caches.open(VERSION).then((c) => c.put(req, res.clone()));
          return res;
        })
        .catch(() => hit || Response.error());
      return hit || net;
    }),
  );
});
