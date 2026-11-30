// offline.js — play without internet.
//  * The game itself is kept on the device by sw.js. A new version downloads whole in the background;
//    TT.Offline.onUpdate fires when it is ready and TT.Offline.apply() switches to it.
//  * Every voice and music file is downloaded once into a store that updates never erase (tt-media).
//    media.json (written by tools/deploy.sh) lists each file with a stamp of its contents, so later
//    updates fetch only the files that are new or were recorded again.
(function () {
  const TT = window.TT;
  const O = TT.Offline = { sw: false, saved: false, newVer: false, state: 'off', total: 0, done: 0, got: 0, err: 0, keep: null };
  const q = new URLSearchParams(location.search);
  const can = 'serviceWorker' in navigator && !!window.caches && !!(window.crypto && crypto.subtle) &&
    (location.protocol === 'https:' || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !!q.get('sw')));
  O.can = can;
  if (!can) return;
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // ---------- the game's own files: new versions ----------
  let reg = null, asked = false;
  const ready = () => setTimeout(() => { if (!reg || !reg.waiting || O.newVer) return; O.newVer = true; if (O.onUpdate) O.onUpdate(); }, 1200);      // (a first install takes over by itself: nothing is left waiting)
  const watch = w => { if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ready(); }); };
  navigator.serviceWorker.register('sw.js').then(r => {
    reg = r; O.sw = true; O.saved = !!navigator.serviceWorker.controller;
    if (r.waiting && navigator.serviceWorker.controller) ready();
    watch(r.installing); r.addEventListener('updatefound', () => watch(r.installing));
  }).catch(() => { });
  navigator.serviceWorker.addEventListener('controllerchange', () => { O.saved = true; if (asked) location.reload(); });
  O.check = () => { if (reg) reg.update().catch(() => { }); };                         // look for a newer version now
  O.apply = () => { if (!reg || !reg.waiting) return false; asked = true; reg.waiting.postMessage('go'); setTimeout(() => location.reload(), 4000); return true; };

  // ---------- voices and music ----------
  const MEDIA = 'tt-media', BASE = new URL('./', location.href).href.split(/[?#]/)[0], HAVE = BASE + '__have.json';
  const stamp = async b => { const h = new Uint8Array(await crypto.subtle.digest('SHA-1', b)); let s = ''; for (let i = 0; i < 4; i++) s += (h[i] < 16 ? '0' : '') + h[i].toString(16); return s; };
  let busy = false, again = null;
  // wifi === true: the player asked for it, so download even on a phone's mobile data
  async function sync(wifi) {
    if (busy) return; clearTimeout(again);
    const cn = navigator.connection;
    if (!wifi && cn && (cn.saveData || cn.type === 'cellular') && O.state !== 'ready') { O.state = 'ask'; return; }
    busy = true; let stop = false;
    try {
      const want = await (await fetch('media.json')).json();
      const c = await caches.open(MEDIA);
      let have = {}; try { const r = await c.match(HAVE); if (r) have = await r.json(); } catch (e) { }
      const list = []; for (const dir of ['music', 'voice']) for (const f in want[dir] || {}) list.push([dir + '/' + f, want[dir][f]]);
      const names = new Set(list.map(x => BASE + x[0]));
      for (const rq of await c.keys()) if (rq.url !== HAVE && !names.has(rq.url)) { c.delete(rq); delete have[rq.url.slice(BASE.length)]; }      // recordings the game no longer uses
      const todo = list.filter(x => have[x[0]] !== x[1]);
      O.total = list.length; O.done = list.length - todo.length; O.state = todo.length ? 'sync' : 'ready';
      const saveHave = () => c.put(HAVE, new Response(JSON.stringify(have), { headers: { 'Content-Type': 'application/json' } })).catch(() => { });
      let i = 0, n = 0, bad = 0;
      const one = async x => {
        const f = x[0], s = x[1];
        try {
          const old = await c.match(BASE + f);          // heard earlier and kept? Use it if it is the current recording.
          if (!(old && await stamp(await old.arrayBuffer()) === s)) {
            const r = await fetch(f + '?s=' + s, { cache: 'no-store' }); if (!r.ok) throw 0;
            const b = await r.arrayBuffer(); if (await stamp(b) !== s) throw 0;
            await c.put(BASE + f, new Response(b, { headers: { 'Content-Type': 'audio/mp4', 'Content-Length': String(b.byteLength) } }));
            O.got += b.byteLength;
          }
          have[f] = s; O.done++; bad = 0;
        } catch (e) { O.err++; if (++bad > 8) stop = true; }
        if (++n % 50 === 0) await saveHave();
      };
      // small tablets fetch two at a time with a short breath in between, so the game stays smooth while it downloads
      const small = navigator.deviceMemory && navigator.deviceMemory <= 4;
      const worker = async () => { while (i < todo.length && !stop) { if (document.hidden || navigator.onLine === false) { await sleep(3000); continue; } await one(todo[i++]); if (small) await sleep(40); } };
      await Promise.all(small ? [worker(), worker()] : [worker(), worker(), worker()]);
      if (n) await saveHave();
      O.state = O.done >= O.total ? 'ready' : 'part';
    } catch (e) { if (O.state !== 'ready') O.state = 'part'; }
    busy = false;
    if (O.state === 'part') again = setTimeout(() => sync(wifi), 60000);          // weak or no connection: try again in a minute
  }
  O.sync = sync;
  addEventListener('online', () => { if (O.state === 'part') setTimeout(sync, 2000); });
  // ask the device not to clear the saved game when storage runs low (it may say no; then it is simply downloaded again)
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(p => { O.keep = p; }).catch(() => { }); } catch (e) { }
  addEventListener('load', () => setTimeout(sync, +q.get('syncin') || 9000));          // after the game has loaded, so the two do not compete
})();
