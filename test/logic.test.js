import { tick, fanfare, FILLED, balloon, vibration, vibeLevel, HAPTIC } from '../src/feel.js';
import { findStar, toggleStar, starQueue } from '../src/stars.js';
import { validate as validateState } from '../src/store.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/srs.js';
import { check, editSlots, heard, keepCorrect, newSlots, slotOk, slotText, rightLetters } from '../src/answer.js';
import { parseDeck, userSentence, pickExample } from '../src/words.js';
import { decode, parseCsv, importRows } from '../src/csv.js';
import { buckets, calendar, cheer, clock, duration, learnedSeries, totals } from '../src/stats.js';
import * as L from '../src/level.js';
import { load, validate } from '../src/store.js';

const T = '2026-12-25', ok = { correct: true, hinted: false }, no = { correct: false, hinted: false };
const W = (n, p = 'w') => Array.from({ length: n }, (_, i) => ({ id: p + i, word: p + i, meaning: 'm', examples: [] }));

test('날짜 계산은 연말·윤년을 넘긴다', () => {
  assert.equal(S.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(S.addDays('2028-02-28', 1), '2028-02-29');
});
test('처음에 바로 맞히면 180일 뒤, 힌트를 쓰면 1일 뒤', () => {
  assert.equal(S.schedule(undefined, ok, T).due, S.addDays(T, 180));
  assert.equal(S.schedule(undefined, { correct: true, hinted: true }, T).interval, 1);
});
test('틀린 단어는 1,3,7,16,35,80,180으로 늘고 180에서 멈춘다', () => {
  let c = S.schedule(undefined, no, T);
  assert.equal(c.due, T); assert.equal(c.lapses, 0);
  const got = [];
  for (let i = 0; i < 8; i++) { c = S.schedule(c, ok, T); got.push(c.interval); }
  assert.deepEqual(got, [1, 3, 7, 16, 35, 80, 180, 180]);
});
test('힌트로 맞히면 간격 유지, 잊으면 횟수는 한 번만 증가', () => {
  let c = { interval: 16, seen: 3, lapses: 2, due: T };
  assert.equal(S.schedule(c, { correct: true, hinted: true }, T).interval, 16);
  c = S.schedule(S.schedule(c, no, T), no, T);
  assert.equal(c.lapses, 3); assert.equal(c.interval, 0);
});
test('옮긴 간격은 가까운 단계에서 이어지고 줄어들지 않는다', () => {
  const n = (i) => S.schedule({ interval: i, seen: 1, lapses: 0 }, ok, T).interval;
  assert.equal(n(9), 16); assert.equal(n(120), 180); assert.equal(n(270), 270);
});
test('복습은 많이 잊은 순으로 20개, 그다음 새 단어 10개', () => {
  const st = S.newState(T), words = [...W(47, 'r'), ...W(30, 'n')];
  for (let i = 0; i < 47; i++) st.cards['r' + i] = { interval: 1, due: T, seen: 1, lapses: i, known: false };
  assert.equal(S.progress(st, words, T).goal, 30);
  assert.equal(S.progress(st, words, T).backlog, 27);
  const kinds = [];
  for (let q; (q = S.nextQuestion(st, words, T));) { if (!kinds.length) assert.equal(q.id, 'r46'); kinds.push(q.kind); S.answer(st, q, ok, T); }
  assert.deepEqual(kinds, [...Array(20).fill('review'), ...Array(10).fill('new')]);
  assert.equal(S.progress(st, words, T).done, 30);
});
test('틀리면 5분 뒤 다시 나오고, 남은 문제가 없으면 바로 나온다', () => {
  const st = S.newState(T), words = W(4), M = 60000, ask = (ms) => S.nextQuestion(st, words, T, ms);
  S.answer(st, ask(0), no, T, 0);
  assert.equal(ask(1 * M).id, 'w1'); S.answer(st, ask(1 * M), no, T, 1 * M);
  assert.equal(ask(4.9 * M).id, 'w2');
  assert.deepEqual(ask(5 * M), { id: 'w0', kind: 'retry' });
  S.answer(st, ask(5 * M), ok, T, 5 * M);
  S.answer(st, ask(5.1 * M), ok, T, 5.1 * M); S.answer(st, ask(5.2 * M), ok, T, 5.2 * M);
  assert.deepEqual(ask(5.3 * M), { id: 'w1', kind: 'retry' }); // 6분이 안 됐지만 이것만 남음
  S.answer(st, ask(5.3 * M), ok, T, 5.3 * M);
  assert.equal(ask(5.4 * M), null);
  assert.equal(st.cards.w0.due, S.addDays(T, 1));
});
test('이전 버전에서 저장된 재도전 목록도 이어진다', () => {
  const st = S.newState(T); st.today = { date: T, reviewed: [], news: ['w0'], retry: ['w0'] }; delete st.level; delete st.settings.difficulty;
  st.cards.w0 = { interval: 0, due: T, seen: 1, lapses: 0, known: false };
  const v = validate(JSON.parse(JSON.stringify(st)));
  assert.deepEqual(v.level, { v: 3, n: 0 }); assert.equal(v.settings.difficulty, 'normal');
  const q = S.nextQuestion(v, W(2), T); assert.equal(q.id, 'w0'); S.answer(v, q, no, T); assert.deepEqual(v.today.retry, ['w0']);
});
test('난이도: 실력에 맞는 레벨로 수렴하고 직접 추가한 단어가 먼저다', () => {
  const words = Array.from({ length: 500 }, (_, i) => ({ id: 'n' + i, word: 'n' + i, meaning: '', examples: [], level: (i % 5) + 1 }));
  const settle = (knows, difficulty = 'normal') => {
    const st = S.newState(T); st.settings.newPerDay = 80; st.settings.difficulty = difficulty; const lv = [];
    for (let i = 0; i < 80; i++) { const w = S.pickNew(st, words); lv.push(w.level); S.answer(st, { id: w.id, kind: 'new' }, knows(w.level) ? ok : no, T); }
    const tail = lv.slice(40); return tail.reduce((a, b) => a + b) / tail.length;
  };
  assert.ok(settle(() => true) === 5); assert.ok(settle(() => false) === 1);
  const mid = settle((l) => l <= 3); assert.ok(mid > 3 && mid < 4, String(mid));
  const st = S.newState(T);
  assert.equal(S.pickNew(st, [...words, { id: 'my:1', examples: [] }]).id, 'my:1');
  st.settings.difficulty = 'order'; assert.equal(S.pickNew(st, words).id, 'n0');
  S.adjustLevel(st, true); assert.equal(st.level.v, 3);
});
test('기록 집계: 기간, 외운 단어, 달력, 시간', () => {
  const st = S.newState(T);
  st.history = { '2025-12-31': { n: 5, review: 0, correct: 0 }, '2026-01-02': { n: 10, review: 4, correct: 1, sec: 60, learned: 3 }, '2026-12-23': { n: 30, review: 20, correct: 17, sec: 480, learned: 9 }, [T]: { n: 40, review: 20, correct: 19, sec: 500, learned: 12 } };
  const w = totals(buckets(st, T, 'week')); assert.equal(w.n, 70); assert.equal(w.accuracy, 90); assert.equal(w.days, 2);
  const y = buckets(st, T, 'year'); assert.equal(y.length, 12); assert.equal(y[0].n, 10); assert.equal(y[11].n, 70);
  assert.equal(buckets(st, T, 'month').at(-1).n, 40);
  assert.deepEqual(learnedSeries(st, T, 'week').map((p) => p.v), [3, 3, 3, 3, 9, 9, 12]);
  const c = calendar(st, T); assert.equal(c.length, 53);
  const cell = (d) => c.flat().find((x) => x?.day === d);
  assert.equal(cell('2026-12-23').lv, 3); assert.equal(cell(T).lv, 4); assert.equal(cell('2026-12-24').lv, 0); assert.equal(cell('2026-12-26'), undefined);
  assert.deepEqual([0, 508, 3725].map(clock), ['0:00', '8:28', '1:02:05']);
  assert.deepEqual([duration(20), duration(480), duration(3600), duration(3900)], ['1분 미만', '8분', '1시간', '1시간 5분']);
});
test('자정이 지나면 새 날이 되고 못 푼 재출제는 복습으로 이어진다', () => {
  const st = S.newState(T), words = W(3), next = S.addDays(T, 1);
  S.answer(st, S.nextQuestion(st, words, T), no, T);
  assert.deepEqual(S.nextQuestion(st, words, next), { id: 'w0', kind: 'review' });
  assert.equal(S.progress(st, words, next).done, 0);
});
test('이미 알아요: 분량을 쓰지 않고 제외, 되돌리기 가능', () => {
  const st = S.newState(T), words = W(2);
  S.setKnown(st, 'w0', true, T);
  assert.equal(S.nextQuestion(st, words, T).id, 'w1');
  assert.equal(S.progress(st, words, T).done, 0);
  S.setKnown(st, 'w0', false, T);
  assert.deepEqual(S.nextQuestion(st, words, T), { id: 'w0', kind: 'new' });
});
test('연속일은 이어받은 날부터 세고 빠지면 끊긴다', () => {
  const st = S.newState(T); st.streakBase = { count: 414, through: '2026-12-24' };
  assert.equal(S.streak(st, T), 414);
  assert.deepEqual([T, '2026-12-24', '2025-11-06', '2025-11-05'].map((d) => S.studied(st, d)), [false, true, true, false]);
  assert.deepEqual([0, 7, 50, 99, 100, 414].map(S.streakGoal), [7, 30, 100, 100, 150, 450]);
  st.history[T] = { n: 1, review: 0, correct: 0 };
  assert.equal(S.streak(st, T), 415);
  assert.equal(S.streak(st, '2026-12-26'), 415);
  assert.equal(S.streak(st, '2026-12-27'), 0);
});
test('정답 판정', () => {
  assert.equal(check(' Learned ', 'learned', 'learn'), 'correct');
  assert.equal(check('learn', 'learned', 'learn'), 'form');
  assert.equal(check('turbulance', 'turbulence', 'turbulence'), 'close');
  assert.equal(check('recieve', 'receive', 'receive'), 'close');
  assert.equal(check('', 'at', 'at'), 'wrong');
  assert.equal(check('cat', 'learned', 'learn'), 'wrong');
  assert.equal(check('don’t', "don't", "don't"), 'correct');
  assert.ok(heard(['I learned it'], 'learned')); assert.ok(!heard(['unlearned'], 'learned'));
});
test('단어 파일: 추가 예문과 같은 단어의 다른 뜻', () => {
  const d = parseDeck('down|우울한|I feel [down].|우울해.\n+Why so [down]?|왜 우울해?\ndown|아래로|Go [down].|내려가.', { prefix: 'en', lang: 'en' });
  assert.deepEqual(d.map((w) => [w.id, w.examples.length]), [['en:down', 2], ['en:down~2', 1]]);
  assert.equal(pickExample(d[0], 3).pre, 'Why so ');
  assert.throws(() => parseDeck('x|y|no blank|z', { prefix: 'en', lang: 'en' }));
});
test('사용자 예문은 단어를 찾아 빈칸으로 만든다', () => {
  assert.equal(userSentence('art', 'Party art is fun').pre, 'Party ');
  assert.equal(userSentence('art', 'Party time'), null);
});
test('CSV: BOM, 따옴표, 줄바꿈, 엑셀 CP949', () => {
  assert.deepEqual(parseCsv('\uFEFF단어,뜻\r\na,"가, ""나"""\r\n'), [['단어', '뜻'], ['a', '가, "나"']]);
  assert.equal(decode(new Uint8Array([0xb4, 0xdc, 0xbe, 0xee])), '단어');
});
test('같은 파일을 두 번 가져와도 기록을 덮어쓰지 않는다', () => {
  const st = S.newState(T), rows = parseCsv('단어,뜻,학습 횟수,다음 복습일,잊은 횟수,간격(일)\nw0,m,48,2027. 4. 24.,23,120\nnew,뜻,,,,');
  const words = () => [...W(1), ...st.custom];
  assert.deepEqual(importRows(st, words(), rows, T), { added: 1, progress: 1, skipped: 0 });
  assert.equal(st.cards.w0.due, '2027-04-24');
  st.cards.w0.seen = 99;
  assert.deepEqual(importRows(st, words(), rows, T), { added: 0, progress: 0, skipped: 2 });
  assert.equal(st.cards.w0.seen, 99);
});
test('손상된 저장 데이터는 보존하고 새로 시작, 잘못된 백업은 거부', () => {
  const m = new Map([['vocab.v1', '{oops']]);
  const r = load({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) });
  assert.ok(r.broken); assert.equal(m.get('vocab.broken'), '{oops');
  assert.throws(() => validate({ version: 1 }));
  assert.deepEqual(validate(JSON.parse(JSON.stringify(S.newState(T)))), S.newState(T));
});
test('추가 학습: 복습 7 + 새 단어 3, 모자라면 서로 채운다', () => {
  const st = S.newState(T), words = [...W(30, 'r'), ...W(12, 'n')];
  for (let i = 0; i < 30; i++) st.cards['r' + i] = { interval: 1, due: T, seen: 1, lapses: 0, known: false };
  const run = () => { let n = 0; for (let q; (q = S.nextQuestion(st, words, T));) { S.answer(st, q, ok, T); n++; } return n; };
  assert.equal(run(), 30);
  assert.deepEqual(S.addExtra(st, words, 10, T), { review: 8, news: 2 });
  assert.equal(S.progress(st, words, T).goal, 40);
  assert.equal(run(), 10);
  assert.equal(S.nextQuestion(st, words, S.addDays(T, 1)).kind, 'review');
});
test('여러 단어: 자동으로 다음 단어로 가고 띄어쓰기는 채점하지 않는다', () => {
  const A = 'in charge of', run = (keys, a = A, s = newSlots(a)) => keys.reduce((x, k) => editSlots(x, k, a), s);
  const txt = (...v) => slotText(run(...v));
  assert.equal(txt([...'inchargeof']), A);
  assert.equal(txt([...'in charge of']), A); // 습관적으로 친 띄어쓰기는 무시
  assert.equal(txt([...'inx', 'back', 'back', 'back']), 'in'); // 맞힌 단어는 지워지지 않는다
  assert.equal(txt([...'on', 'back']), 'o'); assert.equal(txt([...'i ', 'back']), '');
  assert.equal(txt([...'fine  '], 'fine'), 'fine');
  let s = run([...'onchargeof']); // 첫 단어만 틀림 → 그 칸으로 돌아가 새로 쓴다
  assert.deepEqual([s.at, slotOk(s, 0, A), slotOk(s, 1, A), slotOk(s, 2, A)], [0, false, true, true]);
  assert.equal(slotText(run([...'in'], A, s)), A);
  s = keepCorrect(run([...'inchxxgeof']), A);
  assert.deepEqual(s, { slots: ['in', '', 'of'], at: 1, fresh: false });
  assert.equal(slotText(run([...'charge'], A, s)), A);
  assert.equal(check('incharge of', 'in charge of', 'in charge of'), 'correct');
  assert.equal(check('in charg of', 'in charge of', 'in charge of'), 'close');
});

test('어휘력: 기준 분포와 추정', () => {
  assert.deepEqual([3200, 5500, 8600, 12300].map(L.topPercent), [75, 50, 25, 10]);
  assert.equal(L.topPercent(400), 99);
  const run = (limit) => L.estimate(Array.from({ length: 60 }, (_, i) => ({ rank: 300 + i * 120, known: 300 + i * 120 <= limit })));
  const [a, b, c] = [1500, 3500, 6000].map(run);
  assert.ok(a.size < b.size && b.size < c.size); assert.ok(b.lo < b.size && b.size < b.hi);
});
test('어휘력: 처음 만난 새 단어만 센다', () => {
  const st = S.newState(T), words = W(30).map((w) => ({ ...w, rank: 2000 })), by = new Map(words.map((w) => [w.id, w]));
  assert.deepEqual(L.vocabulary(st, by), { n: 0, need: 20 });
  S.answer(st, { id: 'w0', kind: 'new' }, no, T); S.answer(st, { id: 'w0', kind: 'retry' }, ok, T); assert.equal(st.firsts.w0, 0);
  S.answer(st, { id: 'w1', kind: 'new' }, { correct: true, hinted: true }, T); assert.equal(st.firsts.w1, 1);
  S.setKnown(st, 'w2', true, T); assert.equal(st.firsts.w2, 1); S.setKnown(st, 'w2', false, T); assert.equal('w2' in st.firsts, false);
  S.setKnown(st, 'w0', true, T); assert.equal(st.firsts.w0, 0);
  for (let i = 2; i < 20; i++) S.answer(st, { id: 'w' + i, kind: 'new' }, ok, T);
  const v = L.vocabulary(st, by); assert.equal(v.n, 20); assert.ok(v.size > 3000);
  assert.equal(L.vocabulary({ firsts: { ...st.firsts, 'my:1': 1, 'enr:x': 0 } }, by).n, 20);
});
test('어휘력: 예전 기록에서 처음 결과를 되살린다', () => {
  const st = S.newState(T), a = (id, r, kind = 'new') => S.answer(st, { id, kind }, r, T);
  a('en:a', ok); a('en:b', { correct: true, hinted: true }); a('en:c', no); a('en:d', no); a('en:d', ok, 'retry'); S.setKnown(st, 'en:e', true, T);
  const want = { ...st.firsts }; st.cards['en:f'] = { interval: 7, due: T, seen: 30, lapses: 9, known: false }; st.cards['enr:g'] = { ...st.cards['en:a'] };
  const old = JSON.parse(JSON.stringify(st)); delete old.firsts; old.tests = [];
  assert.deepEqual(validate(old).firsts, want); assert.equal('tests' in validate(old), false);
});
test('틀린 단어는 맞힐 때까지 진행 바에 들어가지 않는다', () => {
  const st = S.newState(T), words = W(10), done = () => S.progress(st, words, T).done;
  S.answer(st, S.nextQuestion(st, words, T, 0), ok, T, 0); assert.equal(done(), 1);
  S.answer(st, S.nextQuestion(st, words, T, 0), no, T, 0); assert.equal(done(), 1);
  let n = 0, q;
  while ((q = S.nextQuestion(st, words, T, 0))) { // 새 단어는 모두 틀리고, 재도전도 처음 두 번은 틀린다
    assert.ok(done() < S.progress(st, words, T).goal, '문제가 남았으면 바가 차지 않는다');
    S.answer(st, q, q.kind === 'new' || n++ < 2 ? no : ok, T, 0);
  }
  const p = S.progress(st, words, T); assert.deepEqual([p.done, p.goal, p.retry], [10, 10, 0]);
});
test('완료 화면의 말은 실제 기록과 맞는다', () => {
  const st = S.newState(T); st.history[T] = { n: 10, review: 0, correct: 0 };
  assert.deepEqual(cheer(st, T), { n: 1, title: '첫날을 해냈어요!', sub: '한 번도 틀리지 않고 끝냈어요.', goal: 7, left: 6, big: false });
  st.today.missed = ['a', 'b']; assert.match(cheer(st, T).sub, /틀렸던 2개/);
  delete st.today.missed; assert.match(cheer(st, T).sub, /오늘 분량/);
  st.streakBase = { count: 449, through: '2026-12-24' }; const c = cheer(st, T);
  assert.deepEqual([c.title, c.big, c.goal], ['450일 연속 달성!', true, 500]);
  st.streakBase.count = 413; assert.equal(cheer(st, T).title, '414일째 해냈어요!');
  st.history['2026-12-23'] = { n: 9 }; assert.match(cheer(st, T).sub, /최고 기록/);
  st.history['2026-12-23'].n = 10; assert.doesNotMatch(cheer(st, T).sub, /최고 기록/);
});
test('새 단어는 고른 주제에서 번갈아 나온다', () => {
  const st = S.newState(T), mk = (t, level, n = 5) => Array.from({ length: n }, (_, i) => ({ id: `${t}:${i}`, topic: t, level }));
  const words = [...mk('basic', 3), ...mk('toeic', 3), ...mk('trip', 1)], next = () => { const w = S.pickNew(st, words); S.answer(st, { id: w.id, kind: 'new' }, ok, T); st.level.v = 3; return w.id; };
  st.settings.topics = ['basic', 'toeic', 'trip'];
  assert.deepEqual([next(), next(), next()], ['basic:0', 'toeic:0', 'basic:1']); // 여행은 난이도가 멀어 건너뛴다
  st.settings.topics = ['trip']; assert.equal(next(), 'trip:0');
  assert.equal(S.freshWords(st, words).length, 4); assert.equal(S.pickNew(st, [...words, { id: 'my:1' }]).id, 'my:1');
  st.settings.topics = ['toefl']; assert.equal(S.pickNew(st, words), undefined);
  st.wanted = ['trip:3']; assert.equal(S.pickNew(st, words).id, 'trip:3'); // 먼저 배우기는 꺼 둔 주제라도 나온다
});

test('별표 문장: 켜고 끄고, 덜 연습한 것부터 뽑고, 백업에서 되살아난다', () => {
  const st = S.newState('2026-01-01'), ex = (a) => ({ pre: 'I ', answer: a, post: '.', ko: '나' });
  assert.equal(toggleStar(st, 'en:1', ex('a'), '2026-01-01'), true); toggleStar(st, 'en:1', ex('b'), '2026-01-01'); toggleStar(st, 'en:2', ex('c'), '2026-01-01');
  assert.ok(findStar(st, 'en:1', ex('a'))); assert.equal(findStar(st, 'en:2', ex('a')), undefined);
  st.stars.find((s) => s.answer === 'c').n = 2;
  assert.equal(starQueue(st, () => true).at(-1).answer, 'c'); assert.equal(starQueue(st, () => true, 2).length, 2);
  assert.deepEqual(starQueue(st, (id) => id === 'en:2').map((s) => s.answer), ['c']);
  assert.deepEqual(validateState(JSON.parse(JSON.stringify(st))).stars, st.stars);
  assert.throws(() => validateState({ ...st, stars: [{ id: 'x' }] }));
  const old = JSON.parse(JSON.stringify(st)); delete old.stars; assert.deepEqual(validateState(old).stars, []);
  assert.equal(toggleStar(st, 'en:1', ex('a'), '2026-01-02'), false); assert.equal(st.stars.length, 2);
});

test('키 소리는 짧고 깨지지 않으며, 말풍선은 화면 밖으로 나가지 않는다', () => {
  for (const kind of ['key', 'back', 'mod']) {
    const d = tick(kind, 48000), tail = d.slice(48000 * 0.05);
    assert.ok(d.every((x) => Math.abs(x) <= 1)); assert.ok(d[0] === 0 && tail.every((x) => Math.abs(x) < 0.01), kind);
  }
  for (const l of [3, 160, 325]) {
    const b = balloon({ l, r: l + 32, t: 10, b: 56 }, 360), xs = b.d.match(/[LHMV]?-?[\d.]+/g);
    assert.ok(b.x - 25.6 >= 0.9 && b.x + 25.6 <= 359.1); assert.ok(b.y < 10 && !b.d.includes('NaN') && xs.length > 20);
  }
});

test('진동: 예전 켬/끔 설정을 이어받고 세기에 따라 길이가 달라진다', () => {
  assert.deepEqual([true, false, undefined, 'soft', 'off'].map(vibeLevel), ['normal', 'off', 'normal', 'soft', 'off']);
  assert.equal(vibration(HAPTIC.tap, false), null);
  const [a, b, c] = ['soft', true, 'strong'].map((v) => vibration(HAPTIC.tap, v)[0]); assert.ok(a >= 18 && a < b && b < c);
  assert.equal(vibration(HAPTIC.bad, 'strong')[1], HAPTIC.bad[1]);
});

test('달성 효과음은 깨지지 않고, 오늘 불꽃이 다 찰 때 종이 울리고, 조용히 끝난다', () => {
  for (const big of [false, true]) {
    const r = 24000, d = fanfare(r, big), loud = (a, b) => Math.sqrt(d.slice(a * r, b * r).reduce((x, y) => x + y * y, 0) / ((b - a) * r));
    assert.ok(d.every((x) => Number.isFinite(x) && Math.abs(x) <= 1)); assert.ok(Math.abs(d.at(-1)) < 0.001);
    assert.ok(loud(FILLED + 0.01, FILLED + 0.12) > loud(FILLED - 0.12, FILLED - 0.01));
  }
});

test('절반 이상 맞으면 맞은 글자의 자리를 알려 준다', () => {
  const see = (a, b) => { const x = rightLetters(a, b); return x && [...b].map((c, i) => (x[i] ? c : '_')).join(''); };
  assert.equal(see('agunta', 'agenda'), 'ag_n_a');
  assert.equal(see('acomodate', 'accommodate').replace(/_/g, '').length, 9);
  assert.equal(see('recieve', 'receive').length, 7);
  assert.equal(see('zzzz', 'agenda'), null);
  assert.equal(see('agxxxx', 'agenda'), null); // 6개 중 2개
  assert.equal(see('agexxx', 'agenda'), 'age___'); // 딱 절반
  assert.equal(see('ageabcdefghijk', 'agenda'), null); // 아무 글자나 길게 쓴 것
  assert.equal(see('cat', 'car'), null);
  assert.equal(see('', 'agenda'), null);
  assert.equal(see('agenda', 'agenda'), null);
  assert.equal(see('ripof', 'rip-off'), 'rip-of_');
});
