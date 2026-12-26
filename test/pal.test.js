import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, line, petLine, reaction } from '../src/pal.js';
import { MOODS, live } from '../src/buddy.js';
import * as G from '../src/game.js';

test('콤보가 쌓일수록 더 크게 기뻐한다', () => {
  assert.deepEqual([1, 3, 5, 10].map((n) => reaction('right', n).move), ['hop', 'leap', 'leap', 'spin']);
  assert.equal(reaction('right', 5).mood, 'wow');
  assert.equal(reaction('wrong').mood, 'sad');
  for (const r of [...['wrong', 'almost', 'hint', 'copied', 'pet', 'thrilled'].map((x) => reaction(x)), reaction('right', 12)]) { assert.ok(MOVES[r.move]); assert.ok(MOODS.includes(r.mood)); }
});
test('맞혔을 때는 가끔, 다시 외웠을 때는 늘 말한다', () => {
  const said = Array.from({ length: 16 }, (_, i) => line('right', i)).filter(Boolean);
  assert.equal(said.length, 4); assert.equal(new Set(said).size, 4);
  for (let i = 0; i < 8; i++) assert.ok(line('copied', i));
});
test('쓰다듬으면 오늘 공부에 맞는 말부터 한다', () => {
  for (const m of G.MATES) for (const streak of [0, 9]) for (let n = 0; n < 10; n++) assert.equal(typeof petLine({ kind: m.id, hour: 9, streak, left: 3, done: 2 }, n), 'string', m.id);
  assert.match(petLine({ kind: 'fire', hour: 9, streak: 0, left: 3, done: 2 }, 0), /3문제만 더/);
  assert.match(petLine({ kind: 'fire', hour: 9, streak: 0, left: 0, done: 9 }, 0), /다 했어요/);
});
test('표정 다섯 개를 겹쳐 두고 하나씩 보여 준다', () => {
  const el = (tag, a, ...kids) => ({ tag, a, kids });
  const x = live(el, { head: 'cap' }, 'fire', 1);
  assert.deepEqual(x.kids.map((k) => k.a.class), [...MOODS.map((m) => `m m-${m}`), undefined]);
  assert.equal(new Set(x.kids.map((k) => k.a.href)).size, 6);
});
