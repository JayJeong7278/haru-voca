import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { AT, BOX, GROW, VIL, people, plantOf, points, treeOf, village } from '../src/village.js';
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
test('함께하는 공룡이 맨 앞에 선다', () => assert.deepEqual(people({ mate: 'b', mates: { a: {}, b: {}, c: {} } }), ['b', 'a', 'c']));
test('단어 나무는 기억한 기간만큼 크다', () => assert.deepEqual([undefined, { interval: 3 }, { interval: 7 }, { interval: 35 }, { known: true, interval: 0 }].map(plantOf), [0, 0, 1, 2, 2]));
test('단어마다 늘 같은 나무 그림이고, 그림이 모두 있다', () => {
  for (const size of [0, 1, 2]) for (const id of ['', 'en:run', 'toeic:refund', 'my:사과', 'en:a']) { assert.equal(treeOf(id, size), treeOf(id, size)); for (const dry of [false, true]) assert.ok(existsSync(`${VIL}${treeOf(id, size, dry)}.webp`)); }
});
