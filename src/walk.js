// 마을을 돌아다니는 공룡이 다닐 길과 할 일. 화면 없이 확인할 수 있게 계산만 둔다.
/** 발 디딜 자리 [가로, 세로]. 마을 그림 크기에 대한 비율이다. */
export const SPOTS = {
  gate: [0.475, 0.815], bend: [0.565, 0.75], fire: [0.61, 0.6236], back: [0.49, 0.558], fork: [0.42, 0.535], west: [0.33, 0.522], tree3: [0.205, 0.5],
  pond: [0.405, 0.6], gap: [0.449, 0.69], field: [0.44, 0.75], row: [0.35, 0.708], tree6: [0.278, 0.71], low: [0.585, 0.558], step: [0.585, 0.475],
  hill: [0.55, 0.42], house: [0.4, 0.44], mill: [0.54, 0.335], tree1: [0.582, 0.296], east: [0.68, 0.54], tree4: [0.805, 0.512],
};
const ROADS = 'gate-bend bend-fire fire-low low-back back-fork fork-west west-tree3 fork-pond pond-gap gap-field gate-field field-row row-tree6 low-step step-hill hill-house hill-mill mill-tree1 low-east east-tree4'.split(' ').map((x) => x.split('-'));
const far = (a, b) => Math.hypot(SPOTS[a][0] - SPOTS[b][0], SPOTS[a][1] - SPOTS[b][1]);
export const near = (id) => ROADS.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));
/** 길을 따라가는 가장 가까운 길. 지나는 자리를 차례로 돌려준다(출발점은 빼고). */
export function route(from, to) {
  const cost = { [from]: 0 }, prev = {}, open = new Set([from]);
  while (open.size) {
    const at = [...open].reduce((a, b) => (cost[a] <= cost[b] ? a : b));
    if (at === to) break;
    open.delete(at);
    for (const x of near(at)) { const c = cost[at] + far(at, x); if (!(x in cost) || c < cost[x]) { cost[x] = c; prev[x] = at; open.add(x); } }
  }
  const way = []; for (let x = to; x !== from; x = prev[x]) way.unshift(x);
  return way;
}
/** 멀리 있을수록 작게 보인다. 공룡의 너비(마을 너비에 대한 비율) */
export const sizeAt = (y) => 0.135 + (y - 0.3) * 0.11;
/** 열매가 열리는 나무와 색. side: 나무가 있는 쪽 */
export const FRUIT = { tree1: ['red', 1], tree3: ['yellow', -1], tree4: ['yellow', 1], tree6: ['yellow', -1] };
/** 지금 할 수 있는 일. have: 마을에 생긴 것들, fire: 모닥불이 있는지 */
export function chores({ have, fire, hour }) {
  const night = hour >= 22 || hour < 6;
  return [
    { do: fire ? 'fire' : 'cold', at: 'fire', side: -1, w: 3 },
    ...Object.keys(FRUIT).filter((id) => have.includes(id)).map((id, _, all) => ({ do: 'eat', at: id, side: FRUIT[id][1], w: 4 / all.length })),
    { do: 'water', at: 'field', side: -1, w: 2 }, { do: 'fish', at: 'pond', side: -1, w: 1.5 }, { do: 'play', at: 'hill', side: -1, w: 1.2 }, { do: 'nap', at: 'house', side: -1, w: night ? 6 : 1 },
    ...(have.includes('mill') ? [{ do: 'wind', at: 'mill', side: -1, w: 1 }] : []),
  ];
}
/** 다음에 할 일. 방금 한 일은 다시 고르지 않는다. */
export function pick(list, last, random = Math.random) {
  const rest = list.filter((x) => x.do !== last), pool = rest.length ? rest : list;
  let n = random() * pool.reduce((a, x) => a + x.w, 0);
  return pool.find((x) => (n -= x.w) < 0) ?? pool.at(-1);
}

/** 자리들을 잇는 부드러운 길. 모서리에서 꺾이지 않고 휘어 간다. [가로, 세로, 온 거리] 점들. ratio: 마을 그림의 세로/가로 */
export function curve(ids, ratio = 1.09, n = 14) {
  const p = ids.map((id) => SPOTS[id]), out = [[...p[0], 0]];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1], m = (k) => (k <= 0 || k >= p.length - 1 ? [0, 0] : [(p[k + 1][0] - p[k - 1][0]) / 2, (p[k + 1][1] - p[k - 1][1]) / 2]);
    const cap = Math.hypot(b[0] - a[0], b[1] - a[1]), trim = ([x, y]) => { const l = Math.hypot(x, y); return l > cap ? [x * cap / l, y * cap / l] : [x, y]; }; // 짧은 구간에서 고리를 그리지 않게
    const u = i ? trim(m(i)) : [b[0] - a[0], b[1] - a[1]], v = i < p.length - 2 ? trim(m(i + 1)) : [b[0] - a[0], b[1] - a[1]];
    for (let k = 1; k <= n; k++) {
      const t = k / n, q = [0, 1].map((c) => (2 * t ** 3 - 3 * t ** 2 + 1) * a[c] + (t ** 3 - 2 * t ** 2 + t) * u[c] + (3 * t ** 2 - 2 * t ** 3) * b[c] + (t ** 3 - t ** 2) * v[c]), z = out.at(-1);
      out.push([...q, z[2] + Math.hypot(q[0] - z[0], (q[1] - z[1]) * ratio)]);
    }
  }
  return out;
}
/** 온 거리 d에서의 [가로, 세로] */
export function along(path, d) {
  const i = Math.max(1, path.findIndex((p) => p[2] >= d)), [a, b] = d >= path.at(-1)[2] ? [path.at(-1), path.at(-1)] : [path[i - 1], path[i]], k = b[2] > a[2] ? (d - a[2]) / (b[2] - a[2]) : 0;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}
/** 움직이는 쪽을 여덟 방향으로. 0 앞(아래), 2 왼쪽, 4 뒤(위), 6 오른쪽. 위아래는 비스듬히 내려다보여 짧아 보이므로 늘려 잰다. */
export function heading(dx, dy, now = null) {
  const a = Math.atan2(-dx, dy * 1.5) / (Math.PI / 4) + 8;
  if (now !== null) { const off = Math.abs(((a - now + 4) % 8 + 8) % 8 - 4); if (off < 0.8) return now; } // 경계에서 두리번거리지 않게 조금 버틴다
  return Math.round(a) % 8;
}
/** 여덟 방향 사이를 가까운 쪽으로 한 칸 돈다 */
export const turn = (from, to) => (from === to ? to : (from + ((to - from + 8) % 8 <= 4 ? 1 : 7)) % 8);
/** 걷는 그림의 줄과 좌우 뒤집기. 그림은 모두 왼쪽을 본다. */
export const row = (dir) => (dir <= 4 ? [dir, 1] : [8 - dir, -1]);
