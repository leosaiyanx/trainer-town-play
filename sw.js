// Service worker: the game runs from the copy kept on this device, so it opens at once and plays with no internet.
//  * A new version is downloaded whole, in the background, and only then swapped in: never a mix of old and new files.
//  * Voices and music live in their own store (tt-media) that updates do not erase. js/offline.js fills it.
const VER = '2a20085';          // tools/deploy.sh writes the real version here
const APP = 'tt-app-' + VER, MEDIA = 'tt-media';
const FILES = ["css/style.css", "icons/apple-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "index.html", "js/battle.js", "js/config.js", "js/core.js", "js/dex.js", "js/game.js", "js/net.js", "js/offline.js", "js/peerjs.min.js", "js/soccer.js", "js/three.min.js", "js/world.js", "js/world2.js", "js/world3.js", "js/world4.js", "js/world5.js", "js/world6.js", "js/world7.js", "js/world8.js", "manifest.json", "media.json", "music/index.json", "version.json", "voice/index.json"];
const isMedia = p => /\/(voice|music)\/[^/]+\.m4a$/.test(p);

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(APP);
  // Every file is fetched fresh (the ?v= avoids a stale copy on the way). All of them, or the install fails and is tried again later.
  await Promise.all(FILES.map(async f => { const r = await fetch(f + '?v=' + VER, { cache: 'no-store' }); if (!r.ok) throw new Error(f + ' ' + r.status); await c.put(f, r); }));
  const ks = await caches.keys();
  if (!ks.some(k => k.startsWith('tt-app-') && k !== APP)) self.skipWaiting();      // first install, or moving over from the old scheme: take over right away
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  const ks = await caches.keys();
  // clips saved by the old scheme are still good: move them into the lasting store before the old caches go
  for (const k of ks) if (k.startsWith('trainer-town-')) try {
    const old = await caches.open(k), m = await caches.open(MEDIA);
    for (const rq of await old.keys()) { const u = new URL(rq.url); if (isMedia(u.pathname)) { const r = await old.match(rq); if (r) await m.put(u.origin + u.pathname, r); } }
  } catch (x) { }
  await Promise.all(ks.filter(k => k !== APP && (k.startsWith('tt-app-') || k.startsWith('trainer-town-'))).map(k => caches.delete(k)));
  await self.clients.claim();
})()));

// the page says "go" when the player taps "New version": the waiting copy takes over and the page reloads into it
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });

async function media(rq, u) {
  const c = await caches.open(MEDIA), key = u.origin + u.pathname, hit = await c.match(key);
  if (hit) return hit;
  const r = await fetch(rq); if (r.status === 200) c.put(key, r.clone()).catch(() => { }); return r;
}
async function app(rq, u) {
  const c = await caches.open(APP), nav = rq.mode === 'navigate';
  const hit = await c.match(nav ? 'index.html' : u.origin + u.pathname);
  if (hit) return hit;
  try { const r = await fetch(rq); if (r.status === 200 && r.type === 'basic' && !nav) c.put(u.origin + u.pathname, r.clone()).catch(() => { }); return r; }
  catch (x) { const i = nav && await c.match('index.html'); if (i) return i; throw x; }
}
self.addEventListener('fetch', e => {
  const rq = e.request, u = new URL(rq.url);
  if (rq.method !== 'GET' || u.origin !== location.origin) return;
  // "is there a newer version?" (version.json?t=…) and the offline downloader (voice/x.m4a?s=…) always ask the internet
  if (u.search && (/\/version\.json$/.test(u.pathname) || isMedia(u.pathname))) return;
  e.respondWith(isMedia(u.pathname) ? media(rq, u) : app(rq, u));
});
