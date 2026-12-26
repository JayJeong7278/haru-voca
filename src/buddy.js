// 이 앱의 캐릭터들. 얼굴 자리가 모두 같아서 옷을 겹쳐 그리면 누구에게나 맞는다.
const PAINT = { blue: ['#2b6df6', '#4fa8ff', '#a5dcff'], violet: ['#7a3ff2', '#b06bff', '#e2c2ff'] };
const star = (x, y, r) => `M${Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, k = i % 2 ? r * 0.5 : r; return `${(x + Math.cos(a) * k).toFixed(2)} ${(y + Math.sin(a) * k).toFixed(2)}`; }).join('L')}z`;
// [모양, 칠, 선, 선 굵기]
const WEAR = {
  cape: { back: [['M7 19C1 26-2 32-3 37.5c12 2.5 26 2.5 38 0C34 32 31 26 25 19z', '#6a3fd0'], ['M7 19C3 26 1 32 .5 37.8l5 .6C6 32 8 26 10 21z', '#8b62ea']], front: [['M5.5 28.3c6 3 15 3 21 0', 'none', '#ffd54a', 1.6]] },
  scarf: { front: [['M20.5 30.5l4.8 7.2 3.4-2.3-4.4-6.6z', '#c81e35'], ['M4.7 26.3c6.5 3.9 16 3.9 22.6 0 1 1.4.9 3.2-.3 4.2-6.5 3.8-15.5 3.8-22 0-1.2-1-1.3-2.8-.3-4.2z', '#ef3b52']] },
  bow: { front: [['M16 31.5l-6.2-3.6c-.9 2.3-.9 5 0 7.2zM16 31.5l6.2-3.6c.9 2.3.9 5 0 7.2z', '#2f6df0'], ['M14.3 29.8h3.4v3.4h-3.4z', '#1a4cc0']] },
  star: { front: [['M6 27.5c3 3.5 17 3.5 20 0', 'none', '#f0b400', 1], [star(16, 32, 3.8), '#ffd43b', '#e8a200', 0.7]] },
  glasses: { front: [['M12 18.7a3.9 3.9 0 1 1 0 7.8 3.9 3.9 0 0 1 0-7.8zM20.4 18.7a3.9 3.9 0 1 1 0 7.8 3.9 3.9 0 0 1 0-7.8z', 'rgba(255,255,255,.22)', '#3b2a20', 1.1], ['M15.7 22h1', 'none', '#3b2a20', 1.1]] },
  shades: { front: [['M7.2 19.8h8.3c.3 4.4-1.1 6.6-4 6.6-2.9 0-4.5-2.2-4.3-6.6zM16.9 19.8h8.3c.2 4.4-1.4 6.6-4.3 6.6-2.9 0-4.3-2.2-4-6.6z', '#1d2230'], ['M6 20h20.4', 'none', '#1d2230', 1.3], ['M9.4 21.5l1.8-.1M19 21.5l1.8-.1', 'none', '#8fa2c8', 0.9]] },
  starry: { front: [[`${star(11.8, 22.6, 5)}${star(20.6, 22.6, 5)}`, '#ff5fa2', '#fff', 0.7]], eyes: true },
  cap: { front: [['M7.7 14.5c0-5.5 3.8-8.5 8.5-8.5s8.5 3 8.5 8.5c-5 1.5-12 1.5-17 0z', '#2f7df6'], ['M16.5 13.2c6 .2 12 .7 14.5 3.2-4 1.4-10 .8-15-.9z', '#1b56c4'], ['M16.2 5.2a1 1 0 1 1 0 2 1 1 0 0 1 0-2z', '#1b56c4']] },
  phones: { front: [['M4 21C4 2 28 2 28 21', 'none', '#3a4256', 1.9], ['M1.8 18.5h3.4a1.4 1.4 0 0 1 1.4 1.4v5.2a1.4 1.4 0 0 1-1.4 1.4H1.8zM30.2 18.5h-3.4a1.4 1.4 0 0 0-1.4 1.4v5.2a1.4 1.4 0 0 0 1.4 1.4h3.4z', '#12b886']] },
  grad: { front: [['M9.5 10.5h13.5v4.3c-4 1.7-9.5 1.7-13.5 0z', '#2a3147'], ['M16.2 4.2l13.8 5-13.8 5-13.8-5z', '#3d4766'], ['M16.2 9.2l9.3 1.8v4.5', 'none', '#ffc83d', 0.9], ['M24.4 15h2.2l.4 3.5h-3z', '#ffc83d']] },
  crown: { front: [['M8.2 14.3L6.5 5.5l5.2 3.7L16.4 2.5l4.7 6.7 5.2-3.7-1.7 8.8c-5 1.3-11.4 1.3-16.4 0z', '#ffcf33', '#e9a400', 0.6], ['M16.4 9.7a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6z', '#f0476b']] },
};
const ROUND = 'M16.2 11.5c7 0 11.8 4.7 11.8 11.3S23 34.2 16.2 34.2 4.4 29.5 4.4 22.8 9.2 11.5 16.2 11.5z', BELLY = 'M16.2 22.5c5 0 8 2.5 8 5.5s-3.5 5-8 5-8-2-8-5 3-5.5 8-5.5z';
// colors: 위, 아래, 배. body: 몸, belly: 배, back과 deco: 몸 뒤와 앞에 붙는 것
const BODY = {
  flame: { colors: ['#ff5a1f', '#ff9a2e', '#ffc94d'], body: 'M17 2c1 6 11 10 11 20a12 12 0 0 1-24 0c0-5 3-8 5-11 1 2 2 3 3 4 3-4 5-8 5-13z', belly: 'M16.6 13.5c.6 3.5 8 6 8 12.2a8.5 7.8 0 0 1-17 0c0-3.3 1.8-5.2 3.2-7 .7 1.2 1.4 1.8 2.1 2.3 1.9-2.2 3.5-4.3 3.7-7.5z' },
  bean: { colors: ['#8ed15a', '#5fb53c', '#d6f2a8'], body: ROUND, belly: BELLY, back: [['M16.2 13V7', 'none', '#4c8f2f', 1.8], ['M16 7.5C10 8.5 6.5 5.5 5.5 1c6-.8 10 1.5 10.5 6.5zM16.5 7.5c.5-5 4-7.8 10-7.5-.5 5-4 8-10 7.5z', '#6cc24a', '#4c9a33', 0.8]] },
  drop: { colors: ['#35d0c4', '#17a8b4', '#b5f3ea'], body: 'M16.2 2.5C18.5 9.5 28 14 28 23a11.8 11.3 0 0 1-23.6 0C4.4 14 13.9 9.5 16.2 2.5z', belly: BELLY, deco: [['M8 18.5c.7-2.3 2-4 3.7-5.7', 'none', '#eafffb', 1.6]] },
  cloud: { colors: ['#ffc1d9', '#ff94bd', '#fff0f6'], body: 'M8.5 34a6.3 6.3 0 0 1-5-10.2 6 6 0 0 1 3.3-9.3 9.7 9.7 0 0 1 18.8 0 6 6 0 0 1 3.3 9.3 6.3 6.3 0 0 1-5 10.2z', belly: BELLY },
  spark: { colors: ['#ffe45c', '#ffbf1f', '#fff6c2'], body: 'M13.6 5.5c1-2.7 4.2-2.7 5.2 0l2.3 6.2 6.6.4c2.9.2 3.9 3.7 1.7 5.5l-3.9 3.3 2.6 9c.8 2.9-2 4.9-4.5 3.3L16.2 29.8l-7.4 3.4c-2.5 1.6-5.3-.4-4.5-3.3l2.6-9L3 17.6c-2.2-1.8-1.2-5.3 1.7-5.5l6.6-.4z', belly: 'M16.2 23.5c4 0 6 1 6 2.7s-2.5 2.8-6 2.8-6-1.1-6-2.8 2-2.7 6-2.7z' },
  rock: { colors: ['#a9b4c2', '#76849a', '#d9e0ea'], body: 'M10.5 12.5l8-2.5 6.5 3 4 8-1 9-4.5 4H8l-4.5-4.5-.5-9z', belly: 'M10 24l13-.5 2.5 5-2.5 4H9l-2-4z', back: [['M10.5 14L7 5.5l6 3.5 1.5-7 4.5 7 5.5-3-2.5 8z', '#5fd0c0', '#38a897', 0.8]], deco: [['M23.5 14.5l1.8 3.2M6 17l1.8-1.6', 'none', '#e8edf4', 1.1]] },
  ghost: { colors: ['#e9fff7', '#b4ebd6', '#ffffff'], body: 'M16.2 6C23.5 6 27.5 11.5 27.5 19v14.5c0 1.5-1.7 1.8-2.7.8l-1.9-2-2.3 2.2c-.7.7-1.6.7-2.3 0l-2.1-2.1-2.1 2.1c-.7.7-1.6.7-2.3 0l-2.3-2.2-1.9 2c-1 1-2.7.7-2.7-.8V19C4.9 11.5 8.9 6 16.2 6z', belly: 'M16.2 24c4 0 6.5 1.3 6.5 3.2s-2.5 3-6.5 3-6.5-1.1-6.5-3 2.5-3.2 6.5-3.2z', edge: '#62bd9d' },
  dragon: { colors: ['#ff7f8f', '#e2405f', '#ffe3b0'], body: ROUND, belly: BELLY, back: [['M6 21C1 14-2 14-4 15.5c1.5 1 1.5 2.5 1 4 2 0 2.5 1.2 2.5 3 2-.5 3.5.5 4.5 2.5zM26.4 21c5-7 8-7 10-5.5-1.5 1-1.5 2.5-1 4-2 0-2.5 1.2-2.5 3-2-.5-3.5.5-4.5 2.5z', '#8a2f6b'], ['M9.5 14C6.5 11 6 7 7.5 3.5c1.5 3.5 4 5 6 8zM22.9 14c3-3 3.5-7 2-10.5-1.5 3.5-4 5-6 8z', '#ffd98a', '#e0a94a', 0.7]], deco: [['M14.2 12l2-3.5 2 3.5z', '#8a2f6b']] },
};
// ── 공룡 ── 모양을 한 번 그려 두고, 단계마다 크기를 키우고 장식을 더한다. 넷째 다음 값은 변형(transform)이다.
const at = (k, x = 16.2, y = 16) => `translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})`;
const flip = 'translate(32.4 0) scale(-1 1)';
const both = ([d, fill, stroke, w, t = '']) => [[d, fill, stroke, w, t], [d, fill, stroke, w, `${flip} ${t}`]];
const grow = (k, list, x, y) => list.map(([d, fill, stroke, w, t = '']) => [d, fill, stroke, w, `${at(k, x, y)} ${t}`]);
const turn = (deg, list) => list.map(([d, fill, stroke, w]) => [d, fill, stroke, w, `rotate(${deg} 16.2 21)`]);
const SHELL = [['M3.6 28.4l3.6 2.8 3-2.4 3 2.4 3-2.4 3 2.4 3-2.4 3 2.4 3.6-2.8c.6 5.4-4.6 9-12.6 9s-13.2-3.6-12.6-9z', '#fff7e6', '#e3cfa6', 0.8], ['M9 33.6v.1M15 35v.1M22 33.2v.1', 'none', '#e9cf97', 1.8]];
const feet = (c, big) => [...both([big ? 'M5 36.5c0-3 2.5-5 5.5-5s4.5 2 4.5 5z' : 'M7 36c0-2.5 1.8-4 4-4s3.5 1.5 3.5 4z', c]), ...(big ? both(['M7.5 36v-1M10 36v-1.2M12.5 36v-1', 'none', '#fff', 1]) : [])];
const arms = (c) => both(['M5.5 25.5c-3 .5-4.5 2.5-4 4.8 2 .8 4.5 0 5.8-1.8z', c]);
const tail = (c) => ['M22 32c6 .8 10.5-1.2 13-6.5 1.8 6-1.5 11-9 11-3 0-5-1.5-6-3z', c];
const LEAF = [['M16.2 12C10.5 7.5 11.5 1 16.2-4.5c4.7 5.5 5.7 12 0 16.5z', '#57b944', '#3a8f33', 0.8], ['M16.2 10V1', 'none', '#a8e08a', 0.9]];
const SAIL = [['M2 21C-2 13 3 8 2.5 0c3.5 1.5 5 3.5 6 6 0-4 1.5-7.5 4-10 2 2.5 3.2 4.8 3.9 7.5C17.5.5 19.5-2 22-3.5c1.5 3 2 6 2 8.5 1.5-2 3.5-3.5 6-4.5-.5 8 4.5 12.5.4 20.5z', '#ff6a1f', '#d9430b', 0.7], ['M7 19c-2-5 0-8 .5-11 2 1.5 3 3 3.5 5 .5-3.5 1.5-6 3-8 1.5 2.5 2.4 4.5 2.8 7 1-2.5 2.2-4.5 4-6 1 2.5 1.2 4.5 1.2 6.5 1-1 2-1.8 3.5-2.5 0 3.5 2 6 0 9z', '#ffc23d']];
const CREST = [['M10.5 15C10 4 19-5 33.5-4c-3.5 1.8-4.5 4-3.8 6.5-5-.8-8 4-8.2 12.5z', '#1f8fd6', '#146aa8', 0.7], ['M14 13.5C14.5 6 20-.5 27.5-1.8', 'none', '#a6e4ff', 1.5]];
const FIN = both(['M6 19.5C1.5 18-2 17-4.5 13c-1 7 2.5 13 9.5 13.5z', '#2fa8e0', '#146aa8', 0.7]);
const FRILL = [['M-.5 25L-3.5 15 .5 6 8-1l8.2-2 8.2 2 7.5 7 4 9-3 10z', '#a98a68', '#7d6247', 0.9], ['M3 23L1.5 15.5 4.5 8.5 10 3.5l6.2-1.5 6.2 1.5 5.5 5 3 7-1.5 7.5z', '#d3b58f']];
const HORNS = [...both(['M6.8 16L4.5 3.5 12.3 12.5z', '#fff3da', '#c9ae82', 0.7]), ['M14.3 22.3l1.9-4.5 1.9 4.5z', '#fff3da', '#c9ae82', 0.6]];
const GEM = [['M12.5 2L10.5-3l3 .5L16.2-7l2.7 4.5 3-.5-2 5z', '#7be0d2', '#3aa796', 0.7]];
const SPIKES = [...both(['M6 17L-2.5 12.5 4 23zM5 24L-4 24.5 6 29.5z', '#6b4a52', '#40272f', 0.7]), ['M7.5 14L6.5 5l6 5.5L16.2 2l3.7 8.5 6-5.5-1 9z', '#6b4a52', '#40272f', 0.7]];
const CRACK = [['M9 13.5l2.5 1.5-.5 2M23.5 13l-2 2 1.2 1.8M16 12l.6 2.5', 'none', '#ff8a1f', 1.3], ['M6 28.5l2.5 1.5M26.5 28l-2.5 2', 'none', '#ff8a1f', 1.3]];
const CLUB = [['M30 24.5a4 4 0 1 1 8 0 4 4 0 0 1-8 0z', '#6b4a52', '#40272f', 0.7], ['M32.5 24l1.5 1.5 1.8-1.8', 'none', '#ff8a1f', 1.2]];
const WING = both(['M7 25C2 17-1 9-5.5 3.5-7 13-6.5 23-3 32.5c1.5-2.5 3.5-3 5-1.5 1-2.5 3-3.3 5.5-2z', '#8fc7ea', '#5b97c4', 0.8]).concat(both(['M3.5 24.5C.5 18.5-1.5 13-4 9.5M3 27C0 24.5-2 22.5-4 20', 'none', '#d8f0ff', 0.9]));
const PLUME = [['M10.5 15C9.5 8 5.5 1.5-1-3c11-1.5 20.5 3.5 22.5 16z', '#f2a65a', '#c9782f', 0.7]];
const GUST = [['M-5 34c4 2.5 9 2.5 12 .5M37 33c-3 3-8 3.5-12 2M29 3c3-2 6-1 6 1.5s-3 2.5-3.5.8', 'none', '#9fd4f2', 1.3]];
const PLATE = [['M5.2 18.5C6.5 9 25.9 9 27.2 18.5c-3-1.5-6-2-7.5-1.8l-3.5 3-3.5-3c-1.5-.2-4.5.3-7.5 1.8z', '#6d7f96', '#4b5a6e', 0.7], ['M9 14.8v.1M23.4 14.8v.1M16.2 13.2v.1', 'none', '#e6edf5', 1.6]];
const FANGS = [['M12.5 28.3l1 1.9 1-1.9zM17.9 28.3l1 1.9 1-1.9z', '#fff', '#b9c3d0', 0.3]];
const BLADES = [['M12.5 13L16.2-4 19.9 13zM6 16L6.5 3l6.5 9.5zM26.4 16L25.9 3l-6.5 9.5z', '#8c9db3', '#4b5a6e', 0.8]];
const GUARD = [...both(['M6.5 24C1 21.5-3.5 23.5-5 28.5c4.5 2.5 9 2 12-.5z', '#ffcf5a', '#c48a16', 0.8]), ...both(['M-1 26.5v.1', 'none', '#fff6d6', 1.5])];
const FLOWER = (x, y) => [0, 72, 144, 216, 288].map((a) => ['M0 0C-2.5-1.5-2-4.5 0-4.5S2.5-1.5 0 0z', '#ff9ec4', '#e0709c', 0.3, `translate(${x} ${y}) rotate(${a})`]).concat([['M0 0v.1', 'none', '#ffd84d', 2.2, `translate(${x} ${y})`]]);
const DROPS = [['M-1 6c1.5 2 2.2 3 2.2 4.2a2.2 2.2 0 0 1-4.4 0C-3.2 9-2.5 8-1 6zM5 .5c1 1.5 1.5 2.2 1.5 3a1.5 1.5 0 0 1-3 0c0-.8.5-1.5 1.5-3z', '#6fd0ff']];
const K = [0.5, 0.78, 1];
// 단계(0, 1, 2)를 받아 몸 뒤(back)와 앞(deco)에 붙일 것을 돌려준다
const DINO = {
  fire: { colors: ['#f0655a', '#cf3b4a', '#ffd9a8'], back: (n) => [...(n ? [tail('#cf3b4a')] : []), ...grow(K[n], SAIL)], deco: (n) => (n === 2 ? both(['M7 17.5l2.5-1.5M6.2 20l2-.8', 'none', '#ffc23d', 1.3]) : []) },
  leaf: { colors: ['#a5d68a', '#6fb368', '#f1f7cf'], back: (n) => [...(n ? [tail('#6fb368')] : []), ...grow([0.62, 0.82, 1][n], (n ? [-72, 72, -36, 36, 0] : [-36, 36, 0]).flatMap((a) => turn(a, LEAF)), 16.2, 20)], deco: (n) => (n === 2 ? [...FLOWER(6.5, 14.5), ...FLOWER(26.5, 15.5)] : []) },
  water: { colors: ['#7fd0f5', '#3d9fe0', '#e8f8ff'], back: (n) => [...(n ? [tail('#3d9fe0')] : []), ...grow(K[n], CREST), ...(n ? grow([0, 0.75, 1][n], FIN, 16.2, 22) : []), ...(n === 2 ? DROPS : [])], deco: () => [] },
  stone: { colors: ['#c9a98a', '#9b7a5c', '#f0dfc6'], back: (n) => [...(n === 2 ? GEM : []), ...(n ? [tail('#9b7a5c')] : []), ...grow([0.78, 0.9, 1][n], FRILL, 16.2, 20)], deco: (n) => grow([0.5, 0.75, 1][n], HORNS.slice(0, 2), 16.2, 17).concat(HORNS.slice(2)) },
  lava: { colors: ['#8d5a5c', '#5d3640', '#ffb56b'], mask: true, back: (n) => [...(n ? [tail('#5d3640'), ...grow([0, 0.7, 1][n], CLUB, 34, 26)] : []), ...grow([0.8, 0.9, 1][n], SPIKES, 16.2, 20)], deco: (n) => (n === 0 ? CRACK.slice(0, 1) : CRACK) },
  wind: { colors: ['#d9f0fb', '#a3d3ee', '#ffe9b8'], edge: '#76b1d6', back: (n) => [...(n === 2 ? GUST : []), ...grow([0.62, 0.85, 1][n], WING, 16.2, 25), ...grow(K[n], PLUME)], deco: () => [] },
  steel: { colors: ['#b9c6d6', '#8493a8', '#eef3f9'], back: (n) => [...(n ? [tail('#8493a8')] : []), ...(n ? grow([0, 0.72, 1][n], BLADES, 16.2, 14) : [])], deco: (n) => [...PLATE, ...(n ? FANGS : []), ...(n === 2 ? GUARD : [])] },
};
const dinoBody = (kind, n) => {
  const m = DINO[kind], low = m.colors[1];
  return { colors: m.colors, edge: m.edge, body: ROUND, belly: m.mask ? 'M16.2 17c5.5 0 10 2.8 10 7s-4.5 7-10 7-10-2.8-10-7 4.5-7 10-7z' : 'M16.2 23c4 0 6.8 1.6 6.8 4s-2.8 4-6.8 4-6.8-1.6-6.8-4 2.8-4 6.8-4z', solid: 0.92,
    back: [...m.back(n), ...(n ? feet(low, n === 2) : [])], deco: [['M14.7 24.2v.1M17.7 24.2v.1', 'none', '#3b1d0e', 0.8], ...m.deco(n), ...(n ? arms(low) : SHELL)] };
};
let made = 0;
/** svg는 요소를 만드는 함수. mood: calm(기본), happy(활짝), wow(놀람). kind: 캐릭터 */
export function buddy(svg, wear = {}, mood = 'calm', kind = 'flame', stage = 0) {
  const me = DINO[kind] ? dinoBody(kind, stage) : BODY[kind] ?? BODY.flame, id = `bd${(made += 1)}`, [a, b, c] = PAINT[wear.color] ?? me.colors, on = ['body', 'face', 'head'].map((s) => WEAR[wear[s]]).filter(Boolean);
  const draw = (list = []) => list.map(([d, fill, stroke, w, transform]) => svg('path', { d, fill, ...(stroke && { stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), ...(transform && { transform }) }));
  const eye = (x) => (mood === 'happy' ? [svg('path', { d: `M${x - 2} 23.4q2-3 4 0`, fill: 'none', stroke: '#3b1d0e', 'stroke-width': 1.3, 'stroke-linecap': 'round' })]
    : [svg('ellipse', { cx: x, cy: 22.5, rx: 1.55, ry: mood === 'wow' ? 2.3 : 1.95, fill: '#3b1d0e' }), svg('circle', { cx: x + 0.55, cy: 21.7, r: 0.6, fill: '#fff' })]);
  const parts = [
    svg('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, 'stop-color': a }), svg('stop', { offset: 1, 'stop-color': b })),
    ...on.flatMap((x) => draw(x.back)), ...draw(me.back), svg('path', { d: me.body, fill: `url(#${id})`, ...(me.edge && { stroke: me.edge, 'stroke-width': 0.8 }) }),
    svg('path', { d: me.belly, fill: c, opacity: me.solid ?? 0.55 }), ...draw(me.deco),
    svg('ellipse', { cx: 8.6, cy: 26, rx: 1.7, ry: 1.1, fill: '#ff4f5e', opacity: 0.5 }), svg('ellipse', { cx: 23.8, cy: 26, rx: 1.7, ry: 1.1, fill: '#ff4f5e', opacity: 0.5 }),
    ...eye(12), ...eye(20.4),
    mood === 'calm' ? svg('path', { d: 'M14.2 25.6q2 2 4 0', fill: 'none', stroke: '#3b1d0e', 'stroke-width': 1.1, 'stroke-linecap': 'round' })
      : svg('path', { d: mood === 'happy' ? 'M13.6 25.2h5.2a2.6 2.9 0 0 1-5.2 0z' : 'M16.2 25a1.3 1.6 0 1 1 0 3.2 1.3 1.6 0 0 1 0-3.2z', fill: '#8c1f1f' }),
    ...on.flatMap((x) => draw(x.front))];
  const big = DINO[kind] && svg('g', { transform: at([0.98, 1.05, 1.12][stage], 16.2, 37) }, ...parts); // 공룡은 자랄수록 커진다
  return svg('svg', { viewBox: big ? '-10 -11 52.5 50' : '-5 -3 42 44', 'aria-hidden': 'true', class: `buddy ${mood}` }, ...(big ? [big] : parts));
}
export function itemPic(svg, id, kind, stage) { return buddy(svg, id === 'blue' || id === 'violet' ? { color: id } : { [['scarf', 'bow', 'star', 'cape'].includes(id) ? 'body' : ['glasses', 'shades', 'starry'].includes(id) ? 'face' : 'head']: id }, 'calm', kind, stage); }
