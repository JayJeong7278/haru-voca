import test from 'node:test';
import assert from 'node:assert/strict';
import { EASY, QUICK, buyShield, comeback, endShort, gift, guard, lastDay, startShort } from '../src/daily.js';
import { addDays, answer, newState, nextQuestion, progress, streak, studied } from '../src/srs.js';
import { validate } from '../src/store.js';
import { grown, rewards, seenRewards } from '../src/game.js';
const T = '2026-12-27', ago = (n) => addDays(T, -n), on = (s, ...n) => { for (const x of n) s.history[ago(x)] = { n: 5, review: 0, correct: 0 }; return s; };
const words = Array.from({ length: 60 }, (_, i) => ({ id: `en:w${i}`, word: `w${i}`, topic: 'basic', level: 3, examples: [{}] }));

test('1분 공부는 3문제로 끝나고, 되돌리면 원래 분량이 남는다', () => {
  const s = newState(T); for (let i = 0; i < 25; i++) s.cards[words[i].id] = { interval: i < 5 ? 1 : 16, due: ago(1), seen: 3, lapses: i < 20 ? 3 : 0, known: false };
  assert.equal(startShort(s, words, QUICK, T), 3); assert.equal(progress(s, words, T).goal, 3);
  const seen = []; let ms = 0;
  for (let q; (q = nextQuestion(s, words, T, ms));) { seen.push(q); answer(s, q, { correct: seen.length !== 1, hinted: false }, T, ms); ms += 1000; }
  assert.equal(seen.length, 4); assert.equal(seen[3].kind, 'retry'); assert.ok(seen.slice(0, 3).every((q) => +q.id.slice(4) >= 20), '쉬운 것부터');
  assert.equal(progress(s, words, T).done, 3); assert.equal(streak(s, T), 1);
  endShort(s); const p = progress(s, words, T); assert.equal(p.goal, 30); assert.equal(p.done, 3); assert.ok(nextQuestion(s, words, T));
});
test('복습이 모자라면 새 단어로 채우고, 다음 날에는 저절로 풀린다', () => {
  const s = newState(T); s.cards[words[0].id] = { interval: 1, due: T, seen: 1, lapses: 0, known: false };
  assert.equal(startShort(s, words, EASY, T), 5); const p = progress(s, words, T); assert.deepEqual([p.reviewGoal, p.newGoal], [1, 4]);
  progress(s, words, addDays(T, 1)); assert.equal(s.today.short, undefined); assert.equal(s.today.limit, undefined);
});
test('보호권은 빠진 날을 메우지만 연속일로 세지는 않는다', () => {
  const s = on(newState(ago(9)), 2, 3, 4); assert.equal(streak(s, T), 0); assert.deepEqual(guard(s, T), [ago(1)]);
  assert.equal(streak(s, T), 3); assert.equal(s.guard.n, 0); assert.equal(studied(s, ago(1)), false); on(s, 0); assert.equal(streak(s, T), 4);
  assert.deepEqual(guard(s, T), []);
});
test('모자라면 쓰지 않고, 끊긴 뒤에 사도 되살아나지 않는다', () => {
  const s = on(newState(ago(9)), 3, 4); assert.deepEqual(guard(s, T), []); assert.equal(s.guard.n, 1); assert.equal(streak(s, T), 0);
  s.game.gems = 200; assert.ok(buyShield(s)); assert.equal(s.game.gems, 120); assert.ok(!buyShield(s), '두 개까지'); assert.deepEqual(guard(s, T), []); assert.equal(streak(s, T), 0);
  const two = on(newState(ago(9)), 3, 4); two.guard.n = 2; assert.equal(guard(two, T).length, 2); assert.equal(streak(two, T), 2);
  const poor = newState(T); poor.game.gems = 79; poor.guard.n = 0; assert.ok(!buyShield(poor));
});
test('이틀 연속 하루씩 빠져도 앞서 메운 날은 다시 쓰지 않는다', () => {
  const s = on(newState(ago(9)), 3, 4); s.guard.n = 2; guard(s, ago(1)); assert.equal(s.guard.n, 1); assert.deepEqual(guard(s, T), [ago(1)]); assert.equal(s.guard.n, 0); assert.equal(streak(s, T), 2);
});
test('이어받은 연속일도 지키고, 처음 온 사람에게는 쓰지 않는다', () => {
  const s = newState(T); s.streakBase = { count: 414, through: ago(2) }; assert.equal(lastDay(s, T), ago(2)); assert.equal(guard(s, T).length, 1); assert.equal(streak(s, T), 414);
  const n = newState(T); assert.deepEqual(guard(n, T), []); assert.equal(n.guard.n, 1); assert.equal(comeback(n, T), null);
});
test('3일 넘게 쉬었을 때만 맞이하고, 선물은 한 번', () => {
  assert.equal(comeback(on(newState(ago(20)), 3), T), null); const s = on(newState(ago(20)), 4, 5, 6); assert.deepEqual(comeback(s, T), { days: 4, before: 3, kept: 0 });
  assert.equal(gift(s, T), 20); assert.equal(gift(s, T), 0); on(s, 0); assert.equal(comeback(s, T), null);
});
test('예전 기록과 깨진 기록에도 보호권이 생긴다', () => {
  const s = newState(T); delete s.guard; assert.equal(validate(JSON.parse(JSON.stringify(s))).guard.n, 1); s.guard = { n: 'x' }; assert.equal(validate(s).guard.n, 1);
  s.guard = { n: 2, days: { [T]: 1 }, checked: T, gift: '' }; assert.deepEqual(validate(s).guard, s.guard);
});

test('하루 3문제를 풀어야 연속 학습으로 치고, 예전 기록은 한 문제여도 그대로다', () => {
  const day = (n) => ({ n, review: 0, correct: 0 }), s = newState(ago(9));
  s.history[ago(2)] = day(1); s.history[ago(1)] = day(2); s.history[T] = day(2);
  assert.equal(streak(s, T), 2); assert.equal(studied(s, T), false);
  s.history[T].n = 3; assert.equal(streak(s, T), 3); assert.ok(studied(s, T));
  const next = addDays(T, 1); s.history[next] = day(1); assert.equal(streak(s, next), 3); assert.equal(lastDay(s, addDays(T, 2)), T);
  s.game.clears[next] = 1; assert.equal(streak(s, next), 4, '남은 문제가 모자라도 오늘 분량을 끝내면 친다');
});
test('중간에 그만해도 레벨 업은 한 번만, 오늘 끝냈을 때의 보상은 그대로 남는다', () => {
  const s = newState(T); s.history[T] = { n: 3, review: 0, correct: 0 }; s.game.mates[s.game.mate].xp = 400;
  const list = grown(s, T); assert.deepEqual(list.map((r) => r.type), ['level']);
  seenRewards(s, list, T, s.game.shown); assert.deepEqual(grown(s, T), []);
  assert.deepEqual(rewards(s, T, `${T}:9`).slice(0, 2).map((r) => r.type), ['points', 'trophy']);
});
