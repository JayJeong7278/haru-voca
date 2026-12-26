// VERSION은 `npm run release`가 파일 내용으로 계산해 넣는다.
const VERSION = '84e945ce21';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'src/app.js', 'src/srs.js', 'src/stats.js', 'src/answer.js', 'src/level.js', 'src/words.js', 'src/dict.js', 'src/etym.js', 'src/stars.js', 'src/feel.js', 'src/game.js', 'src/buddy.js', 'src/csv.js', 'src/store.js', 'words/en.txt', 'words/en-review.txt', 'words/toeic.txt', 'words/toefl.txt', 'words/biz.txt', 'words/trip.txt', 'words/etym.txt', 'fonts/Pretendard-Medium.subset.woff2', 'fonts/Pretendard-Bold.subset.woff2', 'icons/dict-192.png', 'icons/dict-512.png'];
const CACHE = `haru-voca-r-${VERSION}`;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(async (ks) => {
    await Promise.all(ks.filter((k) => k.startsWith('haru-voca-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
    // 스스로 다시 여는 기능이 없던 옛 버전 화면은 여기서 새로 연다. 기다리면 서로 막히므로 await하지 않는다.
    if (ks.some((k) => /^haru-voca-[0-9a-f]{10}$/.test(k))) {
      self.clients.matchAll({ type: 'window' }).then((cs) => cs.forEach((c) => c.navigate(c.url).catch(() => {})));
    }
  }));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r ?? fetch(e.request)));
});
