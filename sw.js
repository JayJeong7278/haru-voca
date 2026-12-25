// VERSION은 `npm run release`가 파일 내용으로 계산해 넣는다.
const VERSION = '1941307fa5';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'src/app.js', 'src/srs.js', 'src/stats.js', 'src/answer.js', 'src/words.js', 'src/csv.js', 'src/store.js', 'words/en.txt', 'words/en-review.txt', 'icons/icon-192.png', 'icons/icon-512.png'];
const CACHE = `haru-voca-${VERSION}`;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('haru-voca-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r ?? fetch(e.request)));
});
