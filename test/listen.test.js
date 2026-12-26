import test from 'node:test';
import assert from 'node:assert/strict';
import { isListen, listenQueue } from '../src/listen.js';
const T = '2026-12-25', ids = Array.from({ length: 2000 }, (_, i) => `en:w${i}`);
const share = (s, q = {}) => ids.filter((id) => isListen(s, T, { id, kind: 'review', ...q })).length / ids.length;

test('복습에만 가끔 섞이고, 설정에 따라 늘거나 꺼진다', () => {
  assert.ok(Math.abs(share({}) - 0.2) < 0.04); assert.ok(Math.abs(share({ listen: 'often' }) - 0.5) < 0.05);
  assert.equal(share({ listen: 'off' }), 0); assert.equal(share({ listenOff: T }), 0); assert.ok(share({ listenOff: '2026-12-24' }) > 0);
  for (const q of [{ kind: 'new' }, { kind: 'retry' }, { golden: true }]) assert.equal(share({ listen: 'often' }, q), 0);
  assert.equal(isListen({}, T, { id: ids[3], kind: 'review' }), isListen({}, T, { id: ids[3], kind: 'review' }));
});
test('듣기 연습은 배운 단어로만, 자주 잊은 단어가 더 잘 나온다', () => {
  const words = ids.slice(0, 200).map((id) => ({ id, word: id, examples: [{ pre: '', answer: id, post: '' }] }));
  const cards = Object.fromEntries(words.slice(0, 100).map((w, i) => [w.id, { seen: 2, lapses: i < 50 ? 4 : 0 }]));
  const got = Array.from({ length: 50 }, () => listenQueue({ cards }, words)).flat();
  assert.equal(got.length, 500); assert.ok(got.every((x) => cards[x.id] && x.listen));
  assert.ok(got.filter((x) => cards[x.id].lapses).length > 300);
  assert.equal(listenQueue({ cards: {} }, words).length, 0);
});
