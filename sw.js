// Offline cache for the app shell. Bump VERSION when files change. Requests revalidate with the server so updates show up on the next load.
const VERSION = 'eggstillion-v56';
const FILES = ['./', 'index.html', 'css/style.css', 'css/fonts/Jersey10.ttf', 'manifest.webmanifest', 'icons/icon.svg',
  'js/main.js', 'js/ui.js', 'js/state.js', 'js/data.js', 'js/sprites.js', 'js/util.js', 'js/audio.js', 'js/leaderboard.js', 'js/pixelfont.js', 'js/title.js', 'js/shop.js', 'js/native.js', 'js/fx.js', 'js/daynight.js', 'js/tutorial.js', 'js/cloud.js', 'js/notify.js', 'js/i18n.js', 'js/lang.js', 'js/names.js', 'js/collective.js', 'js/coui.js', 'js/showui.js', 'js/petui.js', 'js/foxgame.js', 'js/eggdrop.js', 'js/chorus.js', 'js/minidraw.js', 'js/namecheck.js', ...['es', 'pt', 'de', 'id', 'ru', 'hi', 'ja', 'ko', 'zh'].map((c) => `js/lang_${c}.js`)];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => {
    const copy = r.clone();
    caches.open(VERSION).then((c) => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request)));
});
