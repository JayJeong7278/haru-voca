import test from 'node:test';
import assert from 'node:assert/strict';
import { board, card, cleanNick, codeIn, look, newCode, showCode } from '../src/friends.js';
import { newState } from '../src/srs.js';
const D = '2026-12-26', W = '2026-12-21', L = '2026-12-14';
test('초대 코드는 주소째 넣어도 찾고, 틀린 글자는 받지 않는다', () => {
  for (let i = 0; i < 50; i++) { const c = newCode(); assert.equal(codeIn(c), c); assert.equal(codeIn(` ${showCode(c).toLowerCase()} `), c); assert.equal(codeIn(`https://a.io/haru-voca/?join=${c}`), c); }
  for (const x of ['', null, 'ABC', 'ABCDEFG0', 'ABCDEFGH2', '../../ABCD']) assert.equal(codeIn(x), '');
});
test('올리는 것은 정해진 항목뿐이다', () => {
  const s = newState('2026-12-01'); s.game.days = { '2026-12-26': 120, [W]: 30, '2026-12-20': 70, [L]: 5, '2026-12-13': 999 }; s.game.mates.flame.wear = { head: 'cap', body: 'scarf' };
  const c = card(s, D, '지호'); assert.deepEqual(Object.keys(c).sort(), ['kind', 'nick', 'prev', 'stage', 'streak', 'wear', 'week', 'xp']);
  assert.equal(c.xp, 150); assert.equal(c.prev, 75); assert.equal(c.week, W); assert.deepEqual(look(c), { kind: 'flame', stage: 0, wear: { head: 'cap', body: 'scarf' } });
  s.game.days[D] = 1e9; assert.equal(card(s, D, 'a').xp, 50000);
});
test('모르는 캐릭터와 옷은 무시한다', () => {
  assert.deepEqual(look({ kind: '../../x', stage: 9, wear: 'cap,<b>,../x' }), { kind: 'flame', stage: 0, wear: { head: 'cap' } }); assert.equal(look({ kind: 'fire', stage: 99 }).stage, 2);
  assert.equal(cleanNick('  가 \n\u202e 나  '), '가 나'); assert.equal(cleanNick('가나다라마바사아자차'), '가나다라마바사아'); assert.ok(cleanNick('😀'.repeat(9)).length <= 10);
});
test('순위는 이번 주 점수로, 지난주 1등은 따로', () => {
  const r = (uid, week, xp, prev = 0) => ({ uid, nick: uid, week, xp, prev });
  const b = board([r('a', W, 300, 10), r('b', L, 900), r('c', '2026-11-01', 5000), r('d', W, 100), r('me', W, 1)], 'me', r('', W, 100, 50), D);
  assert.deepEqual(b.list.map((x) => [x.uid, x.xp, x.rank]), [['a', 300, 1], ['me', 100, 2], ['d', 100, 2], ['b', 0, 4]]);
  assert.equal(b.gap, 201); assert.equal(b.above.uid, 'a'); assert.equal(b.winner.uid, 'b'); assert.equal(b.left, 2);
  assert.equal(board([], 'me', r('', W, 5, 5), D).winner, null); assert.equal(board([r('a', W, 0)], 'me', r('', W, 0), D).winner, null);
});
