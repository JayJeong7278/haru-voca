import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { newState } from '../src/srs.js';
import { validate } from '../src/store.js';
import { AT, BOX, GROW, VIL, plantOf, points, treeOf, unbox, unboxed, village } from '../src/village.js';
const cards = (n, x = {}) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`w${i}`, { interval: 1, ...x }]));
test('오래 기억한 단어일수록 마을이 더 자란다', () => {
  assert.equal(points({ cards: cards(5) }), 5);
  assert.equal(points({ cards: cards(5, { interval: 7 }) }), 10);
  assert.equal(points({ cards: cards(5, { interval: 35 }) }), 20);
  assert.equal(points({ cards: cards(5, { known: true }) }), 20);
});
test('점수에 맞춰 차례로 생기고, 다 생기면 다음이 없다', () => {
  assert.deepEqual(village({ cards: {} }), { n: 0, have: [], next: { id: 'tree6', name: '첫 나무', left: 3 } });
  const v = village({ cards: cards(40) });
  assert.deepEqual(v.have, ['tree6', 'tree3', 'mill']);
  assert.equal(v.next.left, 40);
  assert.equal(village({ cards: cards(900) }).next, undefined);
  assert.deepEqual(GROW.map((x) => x[0]), GROW.map((x) => x[0]).toSorted((a, b) => a - b));
});
test('그림과 자리가 모두 있다', () => {
  for (const id of ['land', 'fire', 'sail', 'bud', 'house0', ...GROW.map((x) => x[1])]) { assert.ok(BOX[id], id); assert.ok(existsSync(VIL + id + '.webp'), id); }
  for (const id of GROW.map((x) => x[1])) assert.ok(AT[id], id);
});
test('단어 나무는 기억한 기간만큼 크다', () => assert.deepEqual([undefined, { interval: 3 }, { interval: 7 }, { interval: 35 }, { known: true, interval: 0 }].map(plantOf), [0, 0, 1, 2, 2]));
test('단어마다 늘 같은 나무 그림이고, 그림이 모두 있다', () => {
  for (const size of [0, 1, 2]) for (const id of ['', 'en:run', 'toeic:refund', 'my:사과', 'en:a']) { assert.equal(treeOf(id, size), treeOf(id, size)); for (const dry of [false, true]) assert.ok(existsSync(`${VIL}${treeOf(id, size, dry)}.webp`)); }
});
test('마을에 생긴 것마다 다이아를 한 번씩만 준다', () => {
  const s = validate({ ...newState('2026-01-01'), cards: {} }), was = s.game.gems;
  assert.deepEqual(unboxed(s), []); assert.equal(unbox(s), 0); assert.equal(s.game.built, undefined);
  const met = (n) => cards(n, { due: '2026-01-05', seen: 1, lapses: 0, ease: 2.5, reps: 1 });
  s.cards = met(16); assert.deepEqual(unboxed(s).map((x) => x.id), ['tree6', 'tree3']);
  assert.equal(unbox(s), 30); assert.equal(s.game.gems, was + 30); assert.equal(unbox(s), 0);
  s.cards = met(2); assert.equal(unbox(s), 0); s.cards = met(41); // 줄었다가 다시 올라도 새로 생긴 것만
  const b = validate(structuredClone(s)); assert.deepEqual(unboxed(b), [{ id: 'mill', name: '리스닝 발전소', gems: 30 }]);
  assert.equal(unbox(b), 30); assert.equal(b.game.gems, was + 60);
  b.game.built = 'x'; assert.equal(unboxed(b).length, 3); // 망가진 값이어도 멈추지 않는다
  for (const g of GROW) { assert.ok(g[3] > 0); assert.ok(existsSync(`${VIL}g-${g[1]}.webp`), g[1]); }
});
