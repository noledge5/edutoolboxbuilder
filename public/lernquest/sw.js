// Lernquest opens at once and also without internet: this keeps the children's page, its scripts, styles and fonts on the
// device (22.12.2026). Registered with ?v=<build id> by src/lernquest/app/main.tsx, only for …/lernquest/; the Baukasten has
// its own (public/sw.js). A new version is fetched beside the old one and takes over once Lernquest is closed, so nothing
// changes under a child in the middle of a round. Nothing about the child is kept here: calls to the server are not touched.
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE = 'lernquest-' + VERSION;
/** So long the page may take from the network before the stored one shows (a slow school Wi-Fi). */
const GEDULD_MS = 1500;

const neu = (url) => fetch(url, { cache: 'no-cache' });

/** Everything the page may load, from the build's list: what it needs at once and what comes later (boss fight, confetti). */
async function dateien() {
  const liste = await (await neu('../assets/manifest.json')).json();
  const weg = new Set();
  const holen = new Set();
  const gehe = (k) => {
    const c = liste[k];
    if (!c || weg.has(k)) return;
    weg.add(k);
    for (const f of [c.file, ...(c.css || [])]) holen.add(f);
    for (const i of c.imports || []) gehe(i);
    for (const i of c.dynamicImports || []) gehe(i);
  };
  gehe('lernquest/index.html');
  const urls = [...holen].filter((f) => /\.(m?js|css)$/.test(f)).map((f) => '../' + f);
  for (const css of urls.filter((f) => f.endsWith('.css'))) {
    const text = await (await fetch(css)).text();
    for (const m of text.matchAll(/url\(["']?([^)"']+\.woff2)["']?\)/g)) urls.push('../assets/' + m[1].split('/').pop());
  }
  return [...new Set(urls)];
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.put('./', await neu('./'));
      // Best effort: one missing file must not cost the whole copy; it is then fetched when it is needed.
      await Promise.allSettled((await dateien()).map((f) => cache.add(f)));
    })(),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      // Only our own old copies: other apps on this address keep theirs.
      for (const key of await caches.keys()) if (key.startsWith('lernquest-') && key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

const merken = (key, res) => {
  if (res.ok && res.type === 'basic') {
    const copy = res.clone();
    void caches.open(CACHE).then((c) => c.put(key, copy));
  }
  return res;
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // Names with a hash never change: from the device, else from the network.
  if (url.pathname.includes('/assets/') && !url.pathname.endsWith('.json')) {
    e.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => hit || fetch(req).then((res) => merken(req, res))));
    return;
  }
  if (req.mode !== 'navigate') return;
  // The page itself: from the network, so an update shows; the stored one when that takes too long or fails.
  const seite = url.origin + url.pathname;
  e.respondWith(
    (async () => {
      const lager = await caches.match(seite, { ignoreVary: true });
      const netz = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => merken(seite, res));
      if (!lager) return netz;
      const warten = new Promise((ok) => setTimeout(ok, GEDULD_MS, lager));
      return Promise.race([netz.then((r) => (r.ok ? r : lager)), warten]).catch(() => lager);
    })(),
  );
});
