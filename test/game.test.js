import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/game.js';
import * as S from '../src/srs.js';
import { validate } from '../src/store.js';
import { itemPic, buddy, layers } from '../src/buddy.js';
import { statSync } from 'node:fs';
const T = '2026-12-25', ok = { correct: true, hinted: false }, no = { correct: false, hinted: false };

test('콤보는 힌트 없이 맞히면 오르고, 힌트는 그대로, 틀리면 끊긴다', () => {
  const s = S.newState(T);
  assert.deepEqual([1, 2, 3].map(() => G.score(s, T, ok).combo), [1, 2, 3]);
  assert.equal(G.score(s, T, { correct: true, hinted: true }).combo, 0); assert.equal(s.game.combo, 3);
  assert.equal(G.score(s, T, no).xp, 2); assert.equal(s.game.combo, 0); assert.equal(s.game.best, 3);
});
test('틀렸다가 다시 맞히는 것이 한 번에 맞히는 것보다 점수가 적다', () => {
  const s = S.newState(T);
  assert.ok(G.score(s, T, no).xp + G.score(s, T, { ...ok, retry: true }).xp < G.score(S.newState(T), T, ok).xp);
  assert.equal(s.game.today.first, 0);
});
test('황금 문제는 3배, 콤보 덤은 10점까지', () => {
  const s = S.newState(T);
  assert.equal(G.score(s, T, { ...ok, golden: true }).xp, 30);
  for (let i = 0; i < 30; i++) G.score(s, T, ok);
  assert.equal(G.score(s, T, ok).xp, 20);
  assert.equal(G.score(s, T, { ...no, golden: true }).golden, false);
  const n = Array.from({ length: 4000 }, (_, i) => G.isGolden(T, `en:w${i}`)).filter(Boolean).length;
  assert.ok(n > 400 && n < 600, `황금 문제 ${n}/4000`);
});
test('점수 합계는 총점, 그날 점수와 늘 같고 도전 보상은 한 번만 준다', () => {
  const s = S.newState(T);
  for (let i = 0; i < 40; i++) G.score(s, T, ok);
  for (let i = 0; i < 9; i++) for (const k of ['etym', 'star', 'listen']) G.did(s, T, k);
  G.clear(s, T); G.clear(s, T);
  assert.ok(G.quests(s, T).every((x) => x.done)); assert.equal(s.game.today.won.length, 3);
  assert.equal(s.game.xp, 10 + 11 + 12 + 13 + 14 + 15 + 16 + 17 + 18 + 19 + 20 * 30 + 150 + 100);
  assert.equal(s.game.days[T], s.game.xp);
  assert.ok(G.quests(s, '2026-12-26').every((x) => !x.done && x.have === 0)); assert.equal(s.game.combo, 0);
});
test('오늘의 도전은 날마다 바뀌고 같은 날에는 그대로다', () => {
  const s = S.newState(T), sets = new Set(Array.from({ length: 30 }, (_, i) => G.quests(s, S.addDays(T, i)).map((x) => x.name).join()));
  assert.ok(sets.size > 8);
  assert.deepEqual(G.quests(s, T), G.quests(s, T));
});
test('레벨은 300점에서 시작해 100점씩 더 든다', () => {
  assert.deepEqual(G.levelOf(0), { level: 1, have: 0, need: 300 });
  assert.deepEqual(G.levelOf(299), { level: 1, have: 299, need: 300 });
  assert.deepEqual(G.levelOf(700), { level: 3, have: 0, need: 500 });
});
test('예전 기록은 점수로 바뀌고, 깨진 게임 기록은 학습 기록을 해치지 않는다', () => {
  const s = S.newState(T); s.history = { '2026-12-23': { n: 30, review: 0, correct: 0 }, '2026-12-24': { n: 12, review: 0, correct: 0 } };
  delete s.game;
  const a = validate(structuredClone(s)); assert.equal(a.game.xp, 420); assert.equal(a.game.days['2026-12-24'], 120); assert.equal(G.clearCount(a), 2);
  for (const bad of [null, 3, [], { xp: 'x' }, { xp: 1, days: [] }]) assert.equal(validate({ ...structuredClone(s), game: bad }).game.xp, 420);
  G.score(a, T, ok); assert.deepEqual(validate(structuredClone(a)).game, JSON.parse(JSON.stringify(a.game)));
});
test('이어받은 연속일은 완료 횟수에 겹치지 않게 더한다', () => {
  const s = S.newState(T); s.streakBase = { count: 414, through: '2026-12-24' };
  s.history = { '2026-12-24': { n: 1 }, [T]: { n: 1 } }; s.game.clears = { '2026-12-24': 0, [T]: 1 };
  assert.equal(G.clearCount(s), 415); assert.equal(G.monthDays(s, '2026-12'), 25);
});
test('리그는 월요일에 시작하고 쉰 주는 빼고 겨룬다', () => {
  assert.equal(G.monday('2026-12-27'), '2026-12-21'); assert.equal(G.monday('2026-12-21'), '2026-12-21');
  const s = S.newState(T); s.game.days = { '2026-12-22': 100, '2026-12-14': 80, '2026-12-19': 300, '2026-12-02': 50 };
  const l = G.league(s, T);
  assert.deepEqual(l.rows, [{ ago: 1, xp: 380 }, { ago: 0, xp: 100 }, { ago: 3, xp: 50 }]);
  assert.equal(l.rank, 2); assert.equal(l.pace, 80); assert.equal(l.above.xp, 380);
});
test('보상은 점수, 트로피, 메달, 레벨 순서로 한 번씩만 나온다', () => {
  const s = S.newState(T); s.streakBase = { count: 30, through: '2026-12-24' }; s.history[T] = { n: 30 };
  for (let i = 0; i < 30; i++) G.score(s, T, ok);
  G.clear(s, T);
  const list = G.rewards(s, T, `${T}:30`);
  assert.deepEqual(list.map((x) => x.type), ['points', 'trophy', 'medal', 'level']); assert.equal(list[2].medal.tier, 'gold');
  assert.equal(list[3].items[0].id, 'scarf');
  G.seenRewards(s, list, T, `${T}:30`);
  assert.equal(G.mateOf(s).wear.body, 'scarf'); assert.deepEqual(G.rewards(s, T, `${T}:30`), []);
  assert.deepEqual(G.rewards(s, T, `${T}:40`).map((x) => x.type), ['points']);
});
test('옷 그림은 모두 그려지고 숫자가 깨지지 않는다', () => {
  const svg = (tag, a, ...kids) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}>${kids.flat().join('')}`;
  for (const x of G.ITEMS) { const out = itemPic(svg, x.id); assert.ok(!/NaN|undefined/.test(out)); assert.notEqual(out.replace(/bd\d+/g, ''), buddy(svg).replace(/bd\d+/g, ''), x.id); }
});

test('캐릭터는 다이아로 한 번만 사고, 레벨은 고른 캐릭터에만 쌓인다', () => {
  const s = S.newState(T); s.game.gems = 160;
  assert.equal(G.buy(s, 'dragon'), false); assert.equal(G.buy(s, 'flame'), false); assert.equal(G.buy(s, 'x'), false); assert.equal(s.game.gems, 160);
  G.score(s, T, ok); assert.equal(G.buy(s, 'bean'), true); assert.equal(s.game.gems, 10); s.game.gems = 999; assert.equal(G.buy(s, 'bean'), false);
  G.score(s, T, ok);
  assert.deepEqual([s.game.mates.flame.xp, s.game.mates.bean.xp, s.game.xp], [10, 11, 21]);
  G.choose(s, 'ghost'); assert.equal(s.game.mate, 'bean'); G.choose(s, 'flame'); assert.equal(s.game.mate, 'flame');
});
test('다이아는 완료, 도전, 메달, 레벨에 한 번씩만 준다', () => {
  const s = S.newState(T); s.streakBase = { count: 30, through: '2026-12-24' }; s.history[T] = { n: 30 };
  for (let i = 0; i < 30; i++) G.score(s, T, ok);
  G.clear(s, T); G.clear(s, T);
  const base = s.game.gems, list = G.rewards(s, T, 'k'), lv = G.levelOf(s.game.xp).level;
  assert.equal(base, 100 + G.GEMS.clear + G.GEMS.quest * s.game.today.won.length);
  G.seenRewards(s, list, T, 'k'); assert.equal(s.game.gems, base + 100 + 10 * (lv - 1)); assert.equal(s.game.today.gems, s.game.gems - 100);
  G.seenRewards(s, G.rewards(s, T, 'k'), T, 'k'); assert.equal(s.game.gems, base + 100 + 10 * (lv - 1));
});
test('불꽃이뿐이던 기록은 레벨과 옷을 지키며 옮겨지고, 다시 옮기지 않는다', () => {
  const s = S.newState(T); const { mates, mate, gems, ...old } = s.game;
  s.game = { ...old, xp: 720, seen: 3, wear: { body: 'scarf' }, days: { [T]: 720 }, clears: { [T]: 1 } };
  const a = validate(structuredClone(s)).game;
  assert.deepEqual(a.mates, { flame: { xp: 720, seen: 3, wear: { body: 'scarf' } } }); assert.equal(a.gems, 110); assert.ok(!('wear' in a));
  a.gems = 5; assert.equal(validate({ ...s, game: structuredClone(a) }).game.gems, 5);
  for (const bad of [{ mates: {} }, { gems: 'x' }, { mate: 'zzz' }, { mates: { flame: 1 } }]) assert.ok(G.mateOf(validate({ ...s, game: { ...structuredClone(a), ...bad } })).xp >= 0);
});
test('캐릭터 그림은 모두 다르고 숫자가 깨지지 않는다', () => {
  const svg = (tag, a, ...kids) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}>${kids.flat().join('')}`;
  const all = G.MATES.map((m) => buddy(svg, {}, 'calm', m.id).replace(/bd\d+/g, '')); assert.equal(new Set(all).size, G.MATES.length);
  assert.ok(all.every((x) => !/NaN|undefined/.test(x)));
});

test('첫 공룡은 무료이고, 레벨 5와 12에 한 번씩 진화해 도감이 찬다', () => {
  const s = S.newState(T); s.game.gems = 299;
  assert.equal(G.dexCount(s), 0); assert.equal(G.buy(s, 'lava'), true); assert.equal(s.game.gems, 299); assert.equal(G.buy(s, 'wind'), false);
  assert.equal(G.dexCount(s), 1); assert.equal(G.mateInfo(s).name, '따끈킬로');
  const m = G.mateOf(s), go = (xp, key) => { m.xp = xp; const l = G.rewards(s, T, key).filter((x) => x.type === 'evolve'); G.seenRewards(s, G.rewards(s, T, key), T, key); return l; };
  assert.equal(go(1799, 'a').length, 0);
  m.xp = 1800; assert.equal(G.stageOf(s, 'lava'), 0); assert.equal(go(1800, 'b')[0].name, '용암킬로'); assert.equal(G.dexCount(s), 2);
  assert.equal(go(8799, 'c').length, 0); assert.equal(go(8800, 'd')[0].stage, 2); assert.equal(go(99999, 'e').length, 0); assert.equal(G.dexCount(s), 3);
  const f = S.newState(T); f.game.mates.flame.xp = 99999; assert.ok(G.rewards(f, T, 'x').every((x) => x.type !== 'evolve')); assert.equal(G.stageOf(f, 'flame'), 0);
});
test('공룡 그림은 단계마다 다르고 숫자가 깨지지 않는다', () => {
  const svg = (tag, a, ...kids) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}>${kids.flat().join('')}`;
  const all = G.DINOS.flatMap((m) => [0, 1, 2].map((n) => buddy(svg, {}, 'calm', m.id, n).replace(/bd\d+/g, '')));
  assert.equal(new Set(all).size, 21); assert.ok(all.every((x) => !/NaN|undefined/.test(x)));
  assert.equal(new Set(G.MATES.map((m) => m.id)).size, G.MATES.length);
});

test('캐릭터와 옷의 모든 조합에 그림 파일이 있다', () => {
  for (const m of G.MATES) for (const n of m.dino ? [0, 1, 2] : [0]) for (const color of [undefined, 'blue', 'violet']) for (const mood of ['calm', 'happy', 'wow', 'sad', 'blink'])
    for (const x of G.ITEMS) for (const f of layers({ color, ...(x.slot !== 'color' && { [x.slot]: x.id }) }, mood, m.id, n)) assert.ok(statSync(f).size > 500, `${f}: 빈 그림`);
});

test('첫 알은 무료이고 문제를 풀면 금이 가다가 태어난다', () => {
  const s = S.newState(T); s.game.gems = 10;
  assert.equal(G.takeEgg(s, 'x', 6), false); assert.equal(G.takeEgg(s, 'warm', 6), true); assert.equal(s.game.gems, 10); assert.equal(G.takeEgg(s, 'cool', 6), false, '한 번에 하나');
  const seen = []; for (let i = 0; i < 6; i++) { G.warm(s); seen.push(G.crackOf(s.game.egg)); }
  assert.deepEqual(seen, [0, 1, 1, 2, 2, 2]); assert.ok(G.ripe(s.game.egg)); assert.equal(G.warm(s), false);
  assert.deepEqual(validate(structuredClone(s)).game.egg, { kind: 'warm', n: 6, need: 6 });
  for (const bad of [{ kind: 'zz', n: 0, need: 1 }, { kind: 'warm', n: 'x', need: 1 }, 3]) assert.equal(validate({ ...structuredClone(s), game: { ...structuredClone(s.game), egg: bad } }).game.egg, null);
  assert.equal(G.hatch(s, () => 0.99), 'lava'); assert.equal(s.game.mate, 'lava'); assert.equal(s.game.egg, null); assert.equal(G.hatch(s), null);
});
test('산 알에서는 없는 공룡만 같은 확률로 나오고, 다 모으면 살 수 없다', () => {
  assert.deepEqual(G.EGGS.flatMap((e) => e.ids).sort(), G.DINOS.map((m) => m.id).sort());
  const count = {}; for (let i = 0; i < 300; i++) { const s = S.newState(T); G.takeEgg(s, 'cool'); const id = G.hatch(s, () => i / 300); count[id] = (count[id] ?? 0) + 1; }
  assert.deepEqual(count, { water: 100, wind: 100, steel: 100 });
  const s = S.newState(T); G.takeEgg(s, 'warm'); G.hatch(s); s.game.gems = 299; assert.equal(G.takeEgg(s, 'cool'), false);
  s.game.gems = 1800; for (const k of ['warm', 'cool', 'cool', 'cool', 'earth', 'earth']) { assert.equal(G.takeEgg(s, k), true); assert.ok(G.ripe(s.game.egg)); G.hatch(s); }
  assert.equal(s.game.gems, 0); assert.equal(G.dexCount(s), 7); s.game.gems = 999; for (const e of G.EGGS) assert.equal(G.takeEgg(s, e.kind), false); assert.equal(s.game.gems, 999);
});
test('선물 코드는 기록 하나에 한 번만 받는다', () => {
  const s = S.newState(T), [[print, n]] = Object.entries(G.GIFTS), was = s.game.gems;
  assert.equal(G.openGift(s, 'toString'), null); assert.equal(G.openGift(s, print), n); assert.equal(s.game.gems, was + n);
  const b = validate(structuredClone(s)); assert.equal(G.openGift(b, print), 0); assert.equal(b.game.gems, was + n); assert.equal(G.cleanCode(' ab-c 2'), 'ABC2');
});
