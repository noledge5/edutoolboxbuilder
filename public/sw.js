// Offline support: keeps the app (page, scripts, styles, fonts, icons) in a cache so it also opens without internet.
// Registered with ?v=<build id>, so every deployment installs a fresh copy and removes the old one.
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE = 'baukasten-' + VERSION;
/** So long a start waits for the network; then the kept copy opens (slow Wi-Fi at school). */
const GEDULD_MS = 1500;
const CORE = ['./', './modus.js', './manifest.webmanifest', './favicon.svg', './icons/icon-192.png', './icons/apple-touch-icon.png'];

/** The hashed build files the page needs: scripts and styles from index.html, fonts from the styles. */
async function buildFiles() {
  return filesOf(await (await fetch('./', { cache: 'no-store' })).text(), self.location.href);
}

/** What a page names in its head, and the fonts its styles name. */
async function filesOf(html, base) {
  const files = [...html.matchAll(/(?:src|href)="(\.{1,2}\/[^"]*assets\/[^"]+)"/g)].map((m) => new URL(m[1], base).href);
  for (const css of files.filter((f) => f.endsWith('.css'))) {
    const text = await (await fetch(css)).text();
    for (const m of text.matchAll(/url\(([^)'"]+\.woff2)\)/g)) files.push(new URL(m[1], css).href);
  }
  return [...new Set(files)];
}

/** Scripts and styles loaded only on demand (PDF import, PowerPoint, AI, …), from the build manifest. */
async function lazyFiles() {
  try {
    const manifest = await (await fetch('./assets/manifest.json', { cache: 'no-store' })).json();
    const files = Object.values(manifest).flatMap((c) => [c.file, ...(c.css || [])]);
    return [...new Set(files)].filter((f) => /^assets\/[^/]+\.(m?js|css)$/.test(f)).map((f) => './' + f);
  } catch {
    return [];
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // The page last: broken off halfway, it must not stand there without its files.
      await cache.addAll(await buildFiles());
      await cache.addAll(CORE);
      // Best effort: one missing on-demand file must not cost the whole offline copy.
      await Promise.allSettled((await lazyFiles()).map((f) => cache.add(f)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      // Only our own old copies: Lernquest keeps one of its own (lernquest/sw.js).
      for (const key of await caches.keys()) if (key.startsWith('baukasten-') && key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.includes('/assets/')) {
    // Hashed file names never change: cache first.
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
            return res;
          }),
      ),
    );
    return;
  }
  // Small files that belong to this version (modus.js holds up the first paint): kept with it, so no need to ask.
  if (CORE.some((f) => f !== './' && new URL(f, self.location.href).href === url.href)) {
    e.respondWith(caches.open(CACHE).then((c) => c.match(req)).then((hit) => hit || fetch(req)));
    return;
  }
  // Page and other files: the network when online (so updates arrive), the cache when offline or when it takes too long.
  // Each page is kept under its own address, so the student view (a/) or Lernquest never replaces the Baukasten.
  // A page is asked from the server each time (GitHub Pages lets the browser keep it 10 minutes otherwise, so an update
  // only showed after a while); files without a hash in their name too.
  e.respondWith(req.mode === 'navigate' ? seite(e, url) : fetch(req, { cache: 'no-cache' }).catch(async () => (await caches.match(req, { ignoreSearch: true })) || Response.error()));
});

async function seite(e, url) {
  const key = url.origin + url.pathname;
  const isRoot = url.pathname === new URL('./', self.location.href).pathname;
  const kopie = (await caches.match(key)) || (isRoot && (await caches.match('./')));
  const netz = fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' });
  if (!kopie) return netz.then((res) => (merken(key, res), res));
  const res = await Promise.race([netz.catch(() => null), new Promise((ok) => setTimeout(ok, GEDULD_MS, null))]);
  if (res && res.ok) {
    merken(key, res);
    return res;
  }
  e.waitUntil(netz.then((spaet) => spaet.ok && nachholen(key, spaet)).catch(() => {}));
  return kopie;
}

/** A page that came after the copy was shown: for the next start, once the files it needs are on the device too. */
async function nachholen(key, res) {
  const cache = await caches.open(CACHE);
  const files = await filesOf(await res.clone().text(), key);
  const da = await Promise.all(files.map((f) => caches.match(f)));
  await cache.addAll(files.filter((_, i) => !da[i]));
  await cache.put(key, res);
}

function merken(key, res) {
  if (!res.ok) return;
  const copy = res.clone();
  void caches.open(CACHE).then((c) => c.put(key, copy));
}
