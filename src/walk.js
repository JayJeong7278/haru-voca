// 마을을 돌아다니는 공룡이 다닐 길과 할 일. 화면 없이 확인할 수 있게 계산만 둔다.
/** 발 디딜 자리 [가로, 세로]. 마을 그림 크기에 대한 비율이다. */
export const SPOTS = {
  gate: [0.475, 0.815], bend: [0.565, 0.75], fire: [0.61, 0.6236], back: [0.49, 0.558], fork: [0.42, 0.535], west: [0.33, 0.522], tree3: [0.205, 0.5],
  pond: [0.405, 0.6], gap: [0.449, 0.69], field: [0.44, 0.75], row: [0.35, 0.708], tree6: [0.215, 0.702], low: [0.585, 0.558], step: [0.585, 0.475],
  hill: [0.55, 0.42], house: [0.4, 0.44], mill: [0.54, 0.335], tree1: [0.61, 0.3], east: [0.68, 0.54], tree4: [0.785, 0.505],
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
