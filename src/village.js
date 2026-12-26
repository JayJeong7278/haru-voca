// 단어의숲 마을. 익힌 단어만큼 집과 나무가 늘어난다. 그림은 tools/village에서 뽑는다.
import { AT, BOX } from './village-map.js';
export const VIL = 'village/1/';
export { AT, BOX };
/** 마을에 차례로 생기는 것들: [필요한 자람 점수, 그림, 이름] */
export const GROW = [[3, 'tree6', '첫 나무'], [15, 'tree3', '연못가 나무'], [40, 'mill', '풍차'], [80, 'house1', '파란 알집'], [130, 'tree2', '언덕 아래 나무'],
  [200, 'tree0', '언덕 위 나무'], [300, 'tree4', '노란 열매 나무'], [450, 'house2', '보라 알집'], [650, 'tree1', '빨간 열매 나무'], [900, 'tree5', '울타리 나무']];
/** 단어 하나가 주는 점수: 만나면 1, 일주일 넘게 기억하면 2, 외우면 4 */
export const worth = (c) => (c.known || c.interval >= 35 ? 4 : c.interval >= 7 ? 2 : 1);
/** 단어 하나의 나무: 0 새싹, 1 어린나무(7일 이상), 2 큰 나무(35일 이상) */
export const plantOf = (c) => (c ? { 1: 0, 2: 1, 4: 2 }[worth(c)] : 0);
export const points = (state) => Object.values(state.cards).reduce((n, c) => n + worth(c), 0);
/** 지금 있는 것들과 다음에 생길 것 */
export function village(state) {
  const n = points(state), have = GROW.filter(([at]) => n >= at), next = GROW[have.length];
  return { n, have: have.map(([, id]) => id), next: next && { id: next[1], name: next[2], left: next[0] - n } };
}
/** 마을에 나와 있는 공룡. 함께하는 공룡이 맨 앞이다. */
export const people = (game) => [game.mate, ...Object.keys(game.mates).filter((id) => id !== game.mate)].slice(0, 7);
/** 단어 나무의 그림. 같은 단어는 늘 같은 모양이고, 시들면 가을빛이 된다. */
const LOOK = [['w-bud'], ['w-young'], ['w-big0', 'w-big1']];
export function treeOf(id, size, dry) {
  if (dry) return size ? 'w-dry' : 'w-drybud';
  let n = 0; for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return LOOK[size][n % LOOK[size].length];
}
