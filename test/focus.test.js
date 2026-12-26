import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as F from '../src/focus.js';
import * as S from '../src/srs.js';
import * as G from '../src/game.js';
import { validate } from '../src/store.js';
const pairs = F.parsePairs(readFileSync('words/pairs.txt', 'utf8')), T = '2026-12-25';
const W = (id, answer = id) => ({ id, word: id, meaning: `${id} 뜻`, examples: [{ pre: 'a ', answer, post: '.', ko: '{가}' }, { pre: 'b ', answer, post: '.', ko: '{나}' }] });
const card = (x) => ({ interval: 1, due: T, seen: 3, lapses: 0, known: false, ...x });
const setup = (cards, wrongs = {}) => { const s = S.newState(T); Object.assign(s.cards, cards); s.wrongs = wrongs; return s; };

test('짝 자료: 설명과 예문이 있고, 빈칸은 그 단어다', () => {
  assert.ok(pairs.length >= 55);
  for (const p of pairs) {
    assert.ok(p.tip && p.items.length >= 2, p.tip); assert.equal(new Set(p.items.map((x) => x.word)).size, p.items.length);
    for (const x of p.items) { assert.equal(x.ex.answer.toLowerCase(), x.word); assert.match(x.ex.ko, /\{[^}]+\}/, x.word); }
  }
});
test('자주 틀리거나 최근에 잊은 단어만 고른다', () => {
  const s = setup({ a: card({ lapses: 6 }), b: card({ lapses: 1, lastLapse: '2026-12-20' }), c: card({}), d: card({ lapses: 9, known: true }), e: card({ lapses: 1, lastLapse: '2026-10-01' }) }, { c: ['x'] });
  assert.deepEqual(F.hardWords(s, 'abcde'.split('').map((x) => W(x)), T).map((w) => w.id), ['a', 'b', 'c']);
});
test('서로 다른 날 두 번 맞히면 빠지고, 다시 잊으면 돌아온다', () => {
  const s = setup({ a: card({ lapses: 6, lastLapse: '2026-12-20' }) }), ws = [W('a')];
  assert.equal(F.heal(s, 'a', T), false); assert.equal(F.heal(s, 'a', T), false); assert.equal(s.focus.a.ok, 1);
  assert.equal(F.plan(s, ws, [], T).writes.length, 0);
  assert.equal(F.plan(s, ws, [], '2026-12-26').writes.length, 1);
  assert.equal(F.heal(s, 'a', '2026-12-26'), true); assert.equal(F.hardWords(s, ws, '2026-12-27').length, 0);
  s.cards.a.lastLapse = '2026-12-28'; assert.equal(F.healed(s, 'a'), 0); assert.equal(F.hardWords(s, ws, '2026-12-28').length, 1);
});
test('짝이 있으면 먼저 고르고, 내가 쓴 오답이 다른 단어면 그것도 짝이 된다', () => {
  const s = setup({ affect: card({ lapses: 8 }), effect: card({ lapses: 7 }), ship: card({ lapses: 3 }) }, { ship: ['zzz', 'boat'] });
  const p = F.plan(s, [W('affect'), W('effect'), W('ship', 'ships'), W('boat')], pairs, T, () => 0.5);
  assert.deepEqual(p.picks.map((x) => x.id), ['affect', 'ship']); assert.equal(p.writes.length, 3);
  for (const x of p.picks) assert.ok(x.options.some((o) => o.word === x.answer));
  assert.deepEqual(p.picks[1].options.map((o) => o.word).sort(), ['boat', 'ships']);
  assert.equal(p.writes[0].ex.pre, 'a ');
  assert.equal(F.pairQuiz(pairs, 10).length, 10);
});
test('훈련 보상은 하루 한 번, 깨진 기록은 버린다', () => {
  const s = setup({}); const g = s.game.gems;
  assert.equal(G.focused(s, T), true); assert.equal(G.focused(s, T), false); assert.equal(s.game.gems, g + G.GEMS.focus);
  assert.equal(G.focused(s, '2026-12-26'), true);
  assert.deepEqual(validate({ ...s, focus: 'x' }).focus, {}); assert.deepEqual(validate({ ...s, focus: { a: { ok: 1, last: T } } }).focus.a.ok, 1);
  const { focus, ...old } = s; assert.deepEqual(validate(old).focus, {});
});
