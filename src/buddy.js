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
// ── 공룡 ── 머리는 다른 캐릭터와 같은 자리에 두어 옷이 맞고, 그 아래에 몸통과 팔다리, 꼬리를 그린다.
// 단계(0, 1, 2)가 오를수록 몸이 커지고 머리 비율은 작아지며 눈매가 또렷해진다. 다섯째 값은 변형(transform)이다.
const at = (k, x = 16.2, y = 16) => `translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})`;
const r1 = (n) => Math.round(n * 10) / 10;
const oval = (x, y, rx, ry) => `M${r1(x - rx)} ${r1(y)}a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(rx * 2)} 0a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(-rx * 2)} 0z`;
const both = ([d, fill, stroke, w, t = '']) => [[d, fill, stroke, w, t], [d, fill, stroke, w, `translate(32.4 0) scale(-1 1) ${t}`]];
const grow = (k, list, x, y) => list.map(([d, fill, stroke, w, t = '']) => [d, fill, stroke, w, `${at(k, x, y)} ${t}`]);
const put = (x, y, deg, k, list) => list.map(([d, fill, stroke, w]) => [d, fill, stroke, w / k, `translate(${r1(x)} ${r1(y)}) rotate(${r1(deg)}) scale(${k})`]);
const HEAD = 'M16.2 10.5c7.4 0 11.4 5 11.4 10.5 0 1.6.6 2.8.6 4.6 0 5.6-5.4 8.4-12 8.4s-12-2.8-12-8.4c0-1.8.6-3 .6-4.6 0-5.5 4-10.5 11.4-10.5z';
const claws = (x, y, k) => [[`M${r1(x - 3 * k)} ${y}l${k}-2.2 ${k} 2.2zM${r1(x - k)} ${y}l${k}-2.4 ${k} 2.4zM${r1(x + k)} ${y}l${k}-2.2 ${k} 2.2z`, '#fffaf0']];
/** 두 발로 선 몸. slim은 날씬한 정도, arms가 거짓이면 팔이 없다(날개). */
function stand(n, c, slim = 1, arms = true) {
  const g = [43, 50, 57][n], w = [7.5, 9.5, 12][n] * slim, L = 16.2 - w, R = 16.2 + w, x = w - 0.5, tall = [4, 5.5, 7.5][n];
  const shape = (k, top, up) => `M${r1(16.2 - 6 * k)} ${top}C${r1(16.2 - w * k)} ${top + 4} ${r1(16.2 - w * k - 1)} ${g - 7} ${r1(16.2 - w * k + 2)} ${g - 2 - up}Q16.2 ${g + 1 - up} ${r1(16.2 + w * k - 2)} ${g - 2 - up}C${r1(16.2 + w * k + 1)} ${g - 7} ${r1(16.2 + w * k)} ${top + 4} ${r1(16.2 + 6 * k)} ${top}z`;
  const tail = [`M${r1(R - 4)} ${g - 4 - tall}C${r1(R + 3)} ${g - 5} ${r1(R + 5 + n)} ${g - 8} ${r1(R + 6 + 2 * n)} ${g - 13 - 3 * n}C${r1(R + 11 + 2.5 * n)} ${g - 6 - n} ${r1(R + 6 + n)} ${g} ${r1(R - 4)} ${g - 1}z`, c.lo, c.line, 0.9];
  const legs = [-1, 1].flatMap((s) => [[oval(16.2 + s * x, g - tall * 0.8, 3.4 + n * 0.8, tall * 0.9), c.lo, c.line, 0.8], [`M${r1(16.2 + s * (x + 0.8) - 4.2 - n * 0.6)} ${g}c0-2.8 1.6-4 ${r1(4.2 + n * 0.6)}-4s${r1(4.2 + n * 0.6)} 1.2 ${r1(4.2 + n * 0.6)} 4z`, c.lo, c.line, 0.8], ...claws(16.2 + s * (x + 0.8), g, 0.7 + n * 0.2)]);
  const lines = n ? [[Array.from({ length: n + 1 }, (_, i) => `M${r1(16.2 - w * 0.4)} ${37 + i * 5}q${r1(w * 0.4)} 1.5 ${r1(w * 0.8)} 0`).join(''), 'none', c.line, 0.5]] : [];
  const arm = (s) => put(16.2 + s * (w * 0.72), 34.5, s * -28, [0.75, 1, 1.3][n], [['M-2.3-1.5C-2.8 2-2.5 5-1.5 6.8c1 1 2.5 1 3.3 0C2.8 5 2.8 2 2.3-1.5z', c.hi, c.line, 0.8], ['M-1.5 6.5l.3 2 1-1.6zM.4 6.8l.6 1.9.8-2.1z', '#fffaf0']]);
  return { g, w, L, R, tail, back: [tail], body: [[shape(1, 29, 0), c.skin, c.line, 0.9], [shape(0.6, 30, 1.5), c.belly], ...lines, ...legs, ...(arms ? [...arm(-1), ...arm(1)] : [])] };
}
/** 네 발로 선 몸. 머리 뒤에서 오른쪽으로 길게 뻗는다. */
function walk(n, c) {
  const g = [42, 47, 52][n], rx = [10, 13, 16][n], ry = [7, 9, 11.5][n], cx = [21, 24, 27][n], cy = g - 4 - ry, lw = [2.6, 3.4, 4.3][n];
  const leg = (x, far) => [[`M${r1(x - lw - 0.3)} ${g - 1.5}V${r1(cy + ry * 0.55)}a${r1(lw + 0.3)} ${r1(lw + 1)} 0 0 1 ${r1(lw * 2 + 0.6)} 0V${g - 1.5}q0 1.5-1.5 1.5h${r1(-lw * 2 + 2.4)}q-1.5 0-1.5-1.5z`, far ? c.lo : c.hi, c.line, 0.8], ...claws(x + 0.2, g, 0.5 + n * 0.2)];
  const e = cx + rx;
  return { g, cx, cy, rx, ry, e, tail: [e + 5 + n * 1.5, cy - 4 - n * 2],
    back: [[`M${r1(e - 4)} ${r1(cy - 4)}C${r1(e + 1)} ${r1(cy - 1)} ${r1(e + 3)} ${r1(cy - 3)} ${r1(e + 5 + n * 1.5)} ${r1(cy - 7 - n * 2)}C${r1(e + 8 + n * 1.5)} ${r1(cy)} ${r1(e + 3)} ${r1(cy + 6)} ${r1(e - 5)} ${r1(cy + 5)}z`, c.lo, c.line, 0.9], ...leg(cx - rx + lw + 7 + n, true), ...leg(cx + rx - lw - 6 - n, true)],
    body: [[oval(cx, cy, rx, ry), c.skin, c.line, 0.9], [`M${r1(cx - rx * 0.85)} ${r1(cy + ry * 0.52)}Q${cx} ${r1(cy + ry * 0.75)} ${r1(cx + rx * 0.85)} ${r1(cy + ry * 0.52)}Q${r1(cx + rx * 0.5)} ${r1(cy + ry * 0.97)} ${cx} ${r1(cy + ry * 0.95)}Q${r1(cx - rx * 0.5)} ${r1(cy + ry * 0.97)} ${r1(cx - rx * 0.85)} ${r1(cy + ry * 0.52)}z`, c.belly], ...leg(cx - rx + lw + 1), ...leg(cx + rx - lw - 0.5)] };
}
/** 등을 따라 deg 각도에 물건을 세운다. 0이 꼭대기다. */
const along = (b, deg, k, list, sink = 1) => { const t = (deg * Math.PI) / 180; return put(b.cx + Math.sin(t) * (b.rx - sink), b.cy - Math.cos(t) * (b.ry - sink), deg * 0.8, k, list); };
const LEAF = [['M0 1C-5-2.5-5-9 0-15 5-9 5-2.5 0 1z', '#4fb04a', '#25692f', 0.9], ['M0 0V-10M0-3l2.2-2.5M0-5l-2.2-2.5', 'none', '#b4e48c', 0.8]];
const ROCK = [['M-4 1L-5-6-1-12 3-9 4.5 1z', '#5cc9c0', '#23726f', 0.9], ['M-1-12L-.5 1M-5-6l4.5 1.5L3-9', 'none', '#c5f5ee', 0.7]];
const THORN = [['M-3.5 1L0-9 3.5 1z', '#4a3a46', '#251a26', 0.9]];
const SAIL = [['M2 24C-2 15 1.5 9 1 1c3.8 1.5 5.7 4 6.7 7C8 3.5 9.7 0 12.5-3c2 2.8 3.2 5.5 3.8 8.5C17.2 1.5 19.5-1.5 22.5-3.5c1.2 3.5 1.5 6.5 1.3 9.5C25.5 3.5 28 2 31 1.5c-1 8 3.5 13.5.4 22.5z', '#ff7a1f', '#8f1d1d', 0.9], ['M6.5 22c-2-5-.3-8.5.2-12 2.3 1.7 3.3 3.5 3.8 5.7.5-4 1.3-6.7 2.8-9.2 1.5 2.7 2.3 5.2 2.7 8 1-3 2.3-5.2 4.2-7 .9 3 1 5.3.9 7.7 1.2-1.5 2.5-2.5 4.4-3.2-.5 4 1.5 6.5 0 10z', '#ffd04a']];
const CREST = [['M9.5 15.5C9.5 4 19-6 34.5-5c-3.5 2-4.5 4.3-3.6 7-5.2-.8-8.4 4.3-8.6 13.5z', '#8f86f0', '#3a2f86', 0.9], ['M13.5 13C14 5.5 20-1 28-2.3M18.5 13C19 7.5 22.5 3 28 2', 'none', '#d9d5ff', 1.2]];
const EARS = both(['M6 19.5C1.5 18.5-2 17-4.5 12.5c-1 7.5 2.5 13 9.5 14z', '#8f86f0', '#3a2f86', 0.8]);
const FRILL = [['M-.5 27L-5 21l1.5-6L-2 8.5 3 5 6-.5 12 .5 16.2-3.5l4.2 4 6-1L29.4 5l5 3.5 1.5 6.5 1.5 6-4.5 6z', '#c98f52', '#5b3d25', 0.9], ['M3 25L1 16.5 5 9l5.5-4 5.7-1 5.7 1 5.5 4 4 7.5-2 8.5z', '#f0c98a'], ['M4.5 14l2 1.2M27.9 14l-2 1.2M10 7.5l1.2 2M22.4 7.5l-1.2 2', 'none', '#c1603a', 1.6]];
const HORNS = both(['M7 16.5C4.5 12 3.5 7 4.5 1.5 8 5 11 8.5 12.3 12.5z', '#fff6df', '#5b3d25', 0.8]);
const NOSE = ['M14 22.8l2.2-5.3 2.2 5.3z', '#fff6df', '#5b3d25', 0.7];
const WING = both(['M8 33C1 27-1 18-9 9c-3.5 9-4.5 20-1.5 32 2.2-3.2 4.7-4 7-2.7 1-3 3.5-4 5.7-2.5C3.5 33.5 5.5 33 8 34.5z', '#f6f1ff', '#4a5a9c', 0.9]).concat(both(['M-8 14c-1 7-1.3 14-1 21M-6.5 14c1.5 7 3 13 5 20M-5 14.5c2.5 6 5 11 8.5 16', 'none', '#9fb0e6', 0.8]));
const PLUME = [['M10 16C9 8.5 4.5 1.5-3-4 9-3 21 2.5 23 16z', '#ffc845', '#4a5a9c', 0.9], ['M13.5 13.5C12 8 8 3 3-.5', 'none', '#fff0b8', 1.2]];
const HELM = [['M4.8 19.5C4.8 6.5 27.6 6.5 27.6 19.5c-3-2-5.5-2.6-7.6-2.2l-3.8 3.9-3.8-3.9c-2.1-.4-4.6.2-7.6 2.2z', '#e8b64c', '#2a3550', 0.9], ['M8.5 14.5v.1M23.9 14.5v.1', 'none', '#fff3cf', 1.7]];
const BLADE = [['M12.5 13.5C12 6 13.5 0 20-6c-.5 6.5-.3 13 0 19.5z', '#e6edf6', '#2a3550', 0.9], ['M15 12C15 6.5 16 2 18.5-2', 'none', '#fff', 1]];
const fangs = [['M11.8 28.5l1 2.2 1-2.2zM18.6 28.5l1 2.2 1-2.2z', '#fff', '#8b8f9c', 0.3]];
const size = [0.55, 0.8, 1];
/** 아기가 들어앉은 알껍데기 */
const SHELL = (cx, g, w) => { const step = w / 3; return [[`M${r1(cx - w)} ${g - 9.5}${Array.from({ length: 6 }, (_, i) => `l${r1(step / 2)} 2.6 ${r1(step / 2)}-2.6`).join('')}C${r1(cx + w + 0.8)} ${g - 3} ${r1(cx + w * 0.6)} ${g + 0.5} ${cx} ${g + 0.5}S${r1(cx - w - 0.8)} ${g - 3} ${r1(cx - w)} ${g - 9.5}z`, '#fff7e6', '#c9ac77', 0.8], [`M${r1(cx - w * 0.5)} ${g - 3.5}v.1M${r1(cx + w * 0.15)} ${g - 2.6}v.1M${r1(cx + w * 0.6)} ${g - 4.8}v.1`, 'none', '#e9cf97', 1.8]]; };
// skin: 위·아래 색, belly: 배와 주둥이, line: 테두리, eye: 눈동자. draw(n, c)는 몸 뒤, 몸, 머리 뒤, 머리 앞을 돌려준다.
const DINO = {
  fire: { skin: ['#e9504d', '#b92c3f'], belly: '#ffdca6', line: '#6d1626', eye: '#e08a00', draw: (n, c) => { const b = stand(n, c); return { back: [...grow([0.6, 0.85, 1.12][n], SAIL, 16.2, 24), ...b.back], body: b.body, front: n ? [...fangs, ...(n === 2 ? both(['M5.5 20l3-1M5.3 23l2.5-.3', 'none', '#ffd04a', 1.3]) : [])] : [] }; } },
  leaf: { skin: ['#b7dc7a', '#7cb053'], belly: '#f6f3c4', line: '#33582a', eye: '#b5562a', wide: true, draw: (n, c) => { const b = walk(n, c); return { back: [...[[-38, -8, 26], [-50, -24, 4, 32, 58], [-52, -30, -6, 20, 46, 70]][n].flatMap((d, i) => along(b, d, [0.55, 0.75, 1.02][n] * (i % 2 ? 1 : 0.85), LEAF)), ...b.back], body: b.body, front: [...put(12.5, 11.8, -28, [0.4, 0.5, 0.6][n], LEAF), ...put(19.9, 11.8, 28, [0.4, 0.5, 0.6][n], LEAF), ...(n === 2 ? [0, 72, 144, 216, 288].flatMap((d) => put(6.5, 13.5, d, 0.9, [['M0 0C-2.5-1.5-2-4.5 0-4.5S2.5-1.5 0 0z', '#ff8fb5', '#a8436b', 0.4]])).concat([['M6.5 13.5v.1', 'none', '#ffe27a', 2]]) : [])] }; } },
  water: { skin: ['#5fd6c4', '#269aa3'], belly: '#fff3e0', line: '#0f4d57', eye: '#7a4fd0', draw: (n, c) => { const b = stand(n, c, 0.92); return { back: [...b.back, ...grow([0, 0.8, 1.05][n], n ? put(b.R + 6 + 2 * n, b.g - 12 - 3 * n, 10, 0.8, [['M0 0C-6-3-7-8-6-12c3 1 5 2.5 6 5 1-2.5 3-4 6-5 1 4 0 9-6 12z', '#8f86f0', '#3a2f86', 0.9]]) : [], b.R + 6, b.g - 12)], body: b.body, neck: [...grow(size[n], CREST), ...(n ? grow([0, 0.75, 1][n], EARS, 16.2, 22) : [])], front: n === 2 ? both(['M5.5 23.5l2.5.5M6 26l2.2-.2', 'none', '#e6f7ff', 1.2]) : [] }; } },
  stone: { skin: ['#dcb183', '#a87a50'], belly: '#fbecd0', line: '#5b3d25', eye: '#1f8f86', wide: true, draw: (n, c) => { const b = walk(n, c); return { back: [...[[24], [8, 34, 58], [2, 24, 46, 68]][n].flatMap((d, i) => along(b, d, [0.45, 0.7, 1][n] * (i % 2 ? 1 : 0.78), ROCK)), ...b.back], body: b.body, neck: grow([0.72, 0.86, 1][n], FRILL, 16.2, 24), front: [...grow([0.45, 0.75, 1.05][n], HORNS, 16.2, 17), ...grow([0.7, 0.9, 1.1][n], [NOSE], 16.2, 23)] }; } },
  lava: { skin: ['#8c5560', '#5c3344'], belly: '#ffbd73', line: '#2b1622', eye: '#e2501c', wide: true, draw: (n, c) => { const b = walk(n, c), [tx, ty] = b.tail, k = [0.5, 0.8, 1.1][n];
    const dome = `M${r1(b.cx - b.rx * 0.98)} ${r1(b.cy + b.ry * 0.25)}C${r1(b.cx - b.rx)} ${r1(b.cy - b.ry * 1.5)} ${r1(b.cx + b.rx)} ${r1(b.cy - b.ry * 1.5)} ${r1(b.cx + b.rx * 0.98)} ${r1(b.cy + b.ry * 0.25)}Q${b.cx} ${r1(b.cy + b.ry * 0.55)} ${r1(b.cx - b.rx * 0.98)} ${r1(b.cy + b.ry * 0.25)}z`;
    const glow = [0.15, 0.45, 0.75].map((x) => `M${r1(b.cx + b.rx * (x - 0.05))} ${r1(b.cy - b.ry * 0.95)}l${r1(-2 * k)} ${r1(3 * k)} ${r1(3 * k)} ${r1(2.5 * k)} ${r1(-1.5 * k)} ${r1(3 * k)}`).slice(0, n + 1).join('');
    return { back: [...[[0, 34], [0, 26, 52], [-6, 16, 38, 60]][n].flatMap((d) => along(b, d, [0.6, 0.8, 1.05][n], THORN, -0.5)), ...b.back, ...(n ? [[oval(tx + 1, ty - 3, 3 + n * 1.3, 2.8 + n * 1.2), '#4a3a46', '#251a26', 0.9], [`M${r1(tx - 1)} ${r1(ty - 4)}l2 2 2-2.5`, 'none', '#ff9a2e', 1.3]] : [])], body: [b.body[0], [dome, '#4a3a46', '#251a26', 0.9], [glow, 'none', '#ff8a1f', 0.9 + n * 0.35], ...b.body.slice(1)], neck: both([`M7 ${15 - n}L${1.5 - n * 1.5} ${10 - n * 2} 4.5 21z`, '#4a3a46', '#251a26', 0.8]).concat(n === 2 ? both(['M5 22.5L-3 22l7 5.5z', '#4a3a46', '#251a26', 0.8]) : []), front: [['M8.5 14.5l3 1.8-.5 2.2M23.9 14.5l-3 1.8.5 2.2M16.2 11.5v3.5', 'none', '#ff9a2e', 1.2]] }; } },
  wind: { skin: ['#a9c3ff', '#6f8fe0'], belly: '#fff6d8', line: '#34437f', eye: '#d78a00', draw: (n, c) => { const b = stand(n, c, 0.78, false); return { back: [...grow([0.5, 0.82, 1.12][n], WING, 16.2, 33), b.tail], body: b.body, neck: grow(size[n], PLUME), front: n === 2 ? both(['M5.3 23l3 .5M5.5 25.8l2.5 0', 'none', '#ffc845', 1.2]) : [] }; } },
  steel: { skin: ['#6f86ab', '#465a80'], belly: '#dfe6f0', line: '#1f2943', eye: '#c93a3a', draw: (n, c) => { const b = stand(n, c, 1.06); const plate = both([`M${r1(16.2 - b.w * 0.55)} 31C${r1(b.L - 3 - n)} 29.5 ${r1(b.L - 5 - n * 1.5)} 34 ${r1(b.L - 4 - n)} 38c3-1 5.5-1.5 ${r1(4 + n)}-1z`, '#e8b64c', '#2a3550', 0.9]); return { back: b.back, body: [...b.body, ...(n ? plate : [])], neck: n ? grow([0, 0.8, 1.1][n], BLADE, 16.2, 14) : [], front: [...HELM, ...(n ? fangs : [])] }; } },
};
const PAINTED = { blue: '#173a96', violet: '#43208c' };
const dinoBody = (kind, n, paint, id) => {
  const m = DINO[kind], tone = PAINT[paint], [hi, lo] = tone ?? m.skin, c = { hi, lo, skin: `url(#${id})`, belly: tone?.[2] ?? m.belly, line: PAINTED[paint] ?? m.line };
  const x = m.draw(n, c), shell = n ? [] : m.wide ? SHELL(19.5, 42.5, 12.5) : SHELL(16.2, 43.5, 11);
  return { colors: [hi, lo, c.belly], edge: c.line, eye: m.eye, wide: m.wide, body: HEAD, belly: oval(16.2, 27, 7.6, 5), solid: 1, back: [...x.back, ...x.body, ...shell, ...(x.neck ?? [])],
    deco: [['M14.5 24v.1M17.9 24v.1', 'none', c.line, 0.9], ...x.front] };
};
let made = 0;
/** svg는 요소를 만드는 함수. mood: calm(기본), happy(활짝), wow(놀람). kind: 캐릭터 */
export function buddy(svg, wear = {}, mood = 'calm', kind = 'flame', stage = 0) {
  const id = `bd${(made += 1)}`, me = DINO[kind] ? dinoBody(kind, stage, wear.color, id) : BODY[kind] ?? BODY.flame, [a, b, c] = PAINT[wear.color] ?? me.colors, on = ['body', 'face', 'head'].map((s) => WEAR[wear[s]]).filter(Boolean);
  const draw = (list = []) => list.map(([d, fill, stroke, w, transform]) => svg('path', { d, fill, ...(stroke && { stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), ...(transform && { transform }) }));
  // 공룡의 눈: 눈동자 색이 있고, 자랄수록 눈꺼풀이 비스듬해져 야무져 보인다
  const wild = (x) => { const k = x < 16 ? 1 : -1, ry = mood === 'wow' ? 3 : 2.7; return mood === 'happy' ? [svg('path', { d: `M${x - 2.3} 23q2.3-3.6 4.6 0`, fill: 'none', stroke: me.edge, 'stroke-width': 1.4, 'stroke-linecap': 'round' })]
    : [svg('ellipse', { cx: x, cy: 21.6, rx: 2.2, ry, fill: '#fff', stroke: me.edge, 'stroke-width': 0.7 }), svg('ellipse', { cx: x + 0.3 * k, cy: 21.9, rx: 1.55, ry: ry - 0.6, fill: me.eye }), svg('ellipse', { cx: x + 0.3 * k, cy: 21.8, rx: 0.85, ry: ry - 1.1, fill: '#1b1220' }), svg('circle', { cx: x + 0.7, cy: 20.6, r: 0.65, fill: '#fff' }),
      ...(stage && mood === 'calm' ? [svg('path', { d: `M${x - 2.8 * k} ${18.9 - stage * 0.2}L${x + 2.5 * k} ${18.9 + stage * 0.6}`, stroke: me.edge, 'stroke-width': 0.8 + stage * 0.2, 'stroke-linecap': 'round' })] : [])]; };
  const eye = (x) => (mood === 'happy' ? [svg('path', { d: `M${x - 2} 23.4q2-3 4 0`, fill: 'none', stroke: '#3b1d0e', 'stroke-width': 1.3, 'stroke-linecap': 'round' })]
    : [svg('ellipse', { cx: x, cy: 22.5, rx: 1.55, ry: mood === 'wow' ? 2.3 : 1.95, fill: '#3b1d0e' }), svg('circle', { cx: x + 0.55, cy: 21.7, r: 0.6, fill: '#fff' })]);
  const parts = [
    svg('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, 'stop-color': a }), svg('stop', { offset: 1, 'stop-color': b })),
    ...on.flatMap((x) => draw(x.back)), ...draw(me.back), svg('path', { d: me.body, fill: `url(#${id})`, ...(me.edge && { stroke: me.edge, 'stroke-width': 0.8 }) }),
    svg('path', { d: me.belly, fill: c, opacity: me.solid ?? 0.55 }), ...draw(me.deco),
    ...(DINO[kind] && stage ? [] : [8.6, 23.8].map((x) => svg('ellipse', { cx: DINO[kind] ? x + (x < 16 ? -1.4 : 1.4) : x, cy: 26, rx: 1.7, ry: 1.1, fill: '#ff4f5e', opacity: 0.5 }))),
    ...(DINO[kind] ? [...wild(11.6), ...wild(20.8)] : [...eye(12), ...eye(20.4)]),
    mood === 'calm' ? svg('path', { d: 'M14.2 25.6q2 2 4 0', fill: 'none', stroke: '#3b1d0e', 'stroke-width': 1.1, 'stroke-linecap': 'round' })
      : svg('path', { d: mood === 'happy' ? 'M13.6 25.2h5.2a2.6 2.9 0 0 1-5.2 0z' : 'M16.2 25a1.3 1.6 0 1 1 0 3.2 1.3 1.6 0 0 1 0-3.2z', fill: '#8c1f1f' }),
    ...on.flatMap((x) => draw(x.front))];
  if (!DINO[kind]) return svg('svg', { viewBox: '-5 -3 42 44', 'aria-hidden': 'true', class: `buddy ${mood}` }, ...parts);
  // 공룡은 발을 같은 바닥에 맞추고, 자랄수록 크게 그린다
  const k = (me.wide ? [1.05, 1.02, 0.98] : [1.12, 1.06, 1])[stage], g = (me.wide ? [42, 47, 52] : [43, 50, 57])[stage], x = me.wide ? [21, 23, 25][stage] : [17, 18, 18.5][stage];
  return svg('svg', { viewBox: '0 0 64 68', 'aria-hidden': 'true', class: `buddy ${mood}` }, svg('g', { transform: `translate(32 66) scale(${k}) translate(${-x} ${-g})` }, ...parts));
}
export function itemPic(svg, id, kind, stage) { return buddy(svg, id === 'blue' || id === 'violet' ? { color: id } : { [['scarf', 'bow', 'star', 'cape'].includes(id) ? 'body' : ['glasses', 'shades', 'starry'].includes(id) ? 'face' : 'head']: id }, 'calm', kind, stage); }
