// VERSION은 `npm run release`가 파일 내용으로 계산해 넣는다.
const VERSION = 'c350515239';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'src/app.js', 'src/srs.js', 'src/stats.js', 'src/answer.js', 'src/level.js', 'src/words.js', 'src/dict.js', 'src/etym.js', 'src/stars.js', 'src/feel.js', 'src/game.js', 'src/buddy.js', 'src/pal.js', 'src/focus.js', 'src/listen.js', 'src/leaf.js', 'src/start.js', 'src/native.js', 'src/friends.js', 'src/fire.js', 'src/count.js', 'src/daily.js', 'src/village.js', 'src/village-map.js', 'village/1/bud.webp', 'village/1/e-warm.webp', 'village/1/e-cool.webp', 'village/1/e-earth.webp', 'src/walk.js', 'src/roam.js', 'src/acts.js', 'village/1/p-red.webp', 'village/1/p-yellow.webp', 'village/1/p-log.webp', 'village/1/p-can.webp', 'village/1/g-tree6.webp', 'village/1/g-tree3.webp', 'village/1/g-mill.webp', 'village/1/g-house1.webp', 'village/1/g-tree2.webp', 'village/1/g-tree0.webp', 'village/1/g-tree4.webp', 'village/1/g-house2.webp', 'village/1/g-tree1.webp', 'village/1/g-tree5.webp', 'village/1/fire.webp', 'village/1/house0.webp', 'village/1/house1.webp', 'village/1/house2.webp', 'village/1/land.webp', 'village/1/mill.webp', 'village/1/sail.webp', 'village/1/tree0.webp', 'village/1/tree1.webp', 'village/1/tree2.webp', 'village/1/tree3.webp', 'village/1/tree4.webp', 'village/1/tree5.webp', 'village/1/tree6.webp', 'village/1/w-big0.webp', 'village/1/w-big1.webp', 'village/1/w-bud.webp', 'village/1/w-dry.webp', 'village/1/w-drybud.webp', 'village/1/w-young.webp', 'src/csv.js', 'src/store.js', 'words/en.txt', 'words/en-review.txt', 'words/toeic.txt', 'words/toefl.txt', 'words/biz.txt', 'words/trip.txt', 'words/etym.txt', 'words/pairs.txt', 'fonts/Pretendard-Medium.subset.woff2', 'fonts/Pretendard-Bold.subset.woff2', 'icons/forest-192.png', 'icons/forest-512.png'];
const CACHE = `haru-voca-r-${VERSION}`, MON = 'haru-mon-1'; // 캐릭터 그림은 처음 볼 때 받아 따로 보관한다
/** 파일 하나를 받아 둔다. 신호가 약해 놓치면 잠시 뒤 다시 받고, 끝내 안 되면 설치를 미뤄 옛 버전을 그대로 쓴다. */
async function keep(cache, file, left = 3) {
  try { return await cache.add(new Request(file, { cache: 'reload' })); }
  catch (e) { if (!left) throw e; await new Promise((r) => setTimeout(r, 400 * (4 - left))); return keep(cache, file, left - 1); }
}
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => keep(c, f)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(async (ks) => {
    await Promise.all(ks.filter((k) => k.startsWith('haru-voca-') && k !== CACHE || (k.startsWith('haru-mon-') && k !== MON)).map((k) => caches.delete(k)));
    await self.clients.claim();
    // 스스로 다시 여는 기능이 없던 옛 버전 화면은 여기서 새로 연다. 기다리면 서로 막히므로 await하지 않는다.
    if (ks.some((k) => /^haru-voca-[0-9a-f]{10}$/.test(k))) {
      self.clients.matchAll({ type: 'window' }).then((cs) => cs.forEach((c) => c.navigate(c.url).catch(() => {})));
    }
  }));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (new URL(e.request.url).pathname.includes('/mon/')) {
    return e.respondWith(caches.open(MON).then(async (c) => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(c.put(e.request, r.clone()));
      return r;
    }));
  }
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r ?? fetch(e.request)));
});
