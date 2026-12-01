// Réseau d'abord : les mises à jour arrivent tout de suite ; le cache sert hors ligne.
// Tout nouveau fichier du jeu doit être ajouté à FILES (un test le vérifie).
const CACHE = 'bjt-2.2.0';
const FILES = ['./', 'index.html', 'css/style.css', 'manifest.webmanifest', 'icons/icon-192.png',
  ...['app', 'engine', 'table-engine', 'levels', 'store', 'ui', 'chart', 'quiz', 'version', 'themes', 'config', 'sync', 'sync-merge', 'sidebets', 'update', 'scene',
    'poker-hand', 'poker-engine', 'poker-strategy', 'poker-bots', 'poker-quiz'].map((f) => `js/${f}.js`),
  ...['home', 'strategy', 'counting', 'table', 'profile', 'rules', 'poker', 'poker-table'].map((f) => `js/screens/${f}.js`)];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('bjt-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(async () => (await caches.match(e.request)) || caches.match(e.request, { ignoreSearch: true })));
});
