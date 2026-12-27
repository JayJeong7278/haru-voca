import test from 'node:test';
import assert from 'node:assert/strict';
import { FRUIT, SPOTS, along, chores, curve, heading, near, pick, route, row, turn } from '../src/walk.js';
import { HOLD, ROWS, SEQ, onStage } from '../src/acts.js';
import { WALKS } from '../src/buddy.js';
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
test('휘어 가는 길은 출발점에서 도착점까지 끊기지 않고 이어진다', () => {
  for (const a of Object.keys(SPOTS)) for (const b of Object.keys(SPOTS)) {
    if (a === b) continue;
    const ids = [a, ...route(a, b)], path = curve(ids), all = path.at(-1)[2];
    path.slice(0, 1).concat([path.at(-1)]).forEach((p, i) => [0, 1].forEach((c) => assert.ok(Math.abs(p[c] - SPOTS[[a, b][i]][c]) < 1e-9)));
    for (let d = 0, p = along(path, 0); d <= all; d += 0.005) { const q = along(path, d); assert.ok(Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.006); p = q; }
    let straight = 0; ids.reduce((x, y) => { straight += Math.hypot(SPOTS[x][0] - SPOTS[y][0], (SPOTS[x][1] - SPOTS[y][1]) * 1.09); return y; }); assert.ok(all < straight * 1.15, `${a}-${b} ${all / straight}`);
  }
});
test('가는 쪽을 보고, 가까운 쪽으로 돌아선다', () => {
  assert.deepEqual([heading(0, 1), heading(-1, 0), heading(0, -1), heading(1, 0), heading(-1, 0.67), heading(1, 0.67)], [0, 2, 4, 6, 1, 7]);
  assert.deepEqual([heading(-1, -0.35, 2), heading(-1, -0.35, 3), heading(0, 1, 2), heading(0.1, 1, 0), heading(0.05, -1, 0)], [2, 3, 0, 0, 4]);
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) { let d = a, n = 0; while (d !== b) { d = turn(d, b); n++; } assert.ok(n <= 4); }
  assert.deepEqual([row(1), row(7), row(4), row(6)], [[1, 1], [1, -1], [4, 1], [2, -1]]);
});
test('행동 순서는 있는 그림만 쓰고, 물건 자리가 모두 있다', () => {
  for (const [name, seq] of Object.entries(SEQ)) { if (!['taste', 'chew'].includes(name)) assert.ok(ROWS.includes(seq[0]), name); for (const [c, ms] of seq.filter(Array.isArray)) assert.ok(c >= 0 && c < 8 && ms > 0 && ms <= 1200, name); }
  for (const f of Object.keys(HOLD)) for (const k of ['log', 'fruit', 'spout']) assert.ok(HOLD[f]?.[k]?.every((x) => x > 0 && x < 1), `${f} ${k}`);
  for (const f of Object.keys(HOLD)) assert.ok(WALKS.includes(f));
  const l = onStage([0.3, 0.5], [0.5, 0.6], 0.16, 1.09, -1), r = onStage([0.3, 0.5], [0.5, 0.6], 0.16, 1.09, 1); assert.ok(l[0] < 0.5 && r[0] > 0.5 && Math.abs(l[0] + r[0] - 1) < 1e-9 && l[1] < 0.6);
});
