import test from 'node:test';
import assert from 'node:assert/strict';
import { FRUIT, SPOTS, chores, near, pick, route } from '../src/walk.js';
import { AT, GROW } from '../src/village.js';
test('어디서든 어디로든 길을 따라 갈 수 있다', () => {
  for (const a of Object.keys(SPOTS)) for (const b of Object.keys(SPOTS)) {
    const way = route(a, b); assert.equal(way.at(-1) ?? a, b);
    [a, ...way].reduce((x, y) => { assert.ok(near(x).includes(y), `${x}-${y}`); return y; });
  }
});
test('생긴 나무에서만 열매를 따고, 나무 옆에 선다', () => {
  assert.equal(chores({ have: [], fire: false, hour: 12 }).some((x) => x.do === 'eat' || x.do === 'fire' || x.do === 'wind'), false);
  const all = chores({ have: GROW.map((g) => g[1]), fire: true, hour: 12 });
  for (const x of all) assert.ok(SPOTS[x.at], x.at);
  assert.equal(all.filter((x) => x.do === 'eat').length, Object.keys(FRUIT).length);
  for (const [id, [, side]] of Object.entries(FRUIT)) assert.equal(Math.sign(AT[id][0] - SPOTS[id][0]), side, id);
});
test('방금 한 일은 바로 또 하지 않는다', () => {
  const all = chores({ have: ['tree3', 'mill'], fire: true, hour: 23 });
  for (const x of all) for (let r = 0; r < 1; r += 0.05) assert.notEqual(pick(all, x.do, () => r).do, x.do);
});
