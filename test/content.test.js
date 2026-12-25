import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { DECKS, parseDeck, allWords } from '../src/words.js';
import { decode, parseCsv, importRows } from '../src/csv.js';
import { newState } from '../src/srs.js';
import { check } from '../src/answer.js';
import { version } from '../scripts/release.js';
const decks = DECKS.map((d) => parseDeck(readFileSync(d.file, 'utf8'), d));
const all = decks.flat();

test('묶음별 단어 수', () => assert.deepEqual(decks.map((d) => d.length), [1000, 104, 249, 241, 492, 232]));
test('새 단어에는 모두 난이도 1~5가 있다', () => assert.ok(all.filter((w) => !w.id.startsWith('enr:')).every((w) => [1, 2, 3, 4, 5].includes(w.level) && w.rank > 0)));
test('id와 단어+뜻이 겹치지 않는다', () => {
  assert.equal(new Set(all.map((w) => w.id)).size, all.length);
  assert.equal(new Set(all.map((w) => `${w.word}|${w.meaning}`)).size, all.length);
});
test('모든 예문은 빈칸 하나, 번역 강조, 대화 줄 수 일치', () => {
  for (const w of all) for (const e of w.examples) {
    assert.ok(!/[[\]]/.test(e.pre + e.post), w.word);
    assert.match(e.ko, /\{[^{}]+\}/, w.word);
    assert.equal((e.ko.match(/[{}]/g).length) % 2, 0, w.word);
    assert.equal(`${e.pre}${e.post}`.split(' // ').length, e.ko.split(' // ').length, w.word);
    assert.match(e.answer, /^[A-Za-z' ?-]+$/, `키보드로 칠 수 없는 답: ${w.word}`);
    assert.equal(check(e.answer.toLowerCase(), e.answer, w.word), 'correct');
  }
});
test('개인 단어 파일의 104개가 모두 기본 단어와 짝지어지고 복습일이 그대로다', { skip: !existsSync('data/my-words.csv') }, () => {
  const st = newState('2026-12-25'), rows = parseCsv(decode(readFileSync('data/my-words.csv')));
  assert.deepEqual(importRows(st, allWords(all, st), rows, '2026-12-25'), { added: 0, progress: 104, skipped: 0 });
  for (const r of rows.slice(1)) {
    const w = decks[1].find((x) => x.word === r[0] && x.meaning === r[1]);
    assert.equal(st.cards[w.id].due, r[3]);
    if (+r[4] >= 8) assert.ok(w.examples.length >= 3, w.word);
  }
});
test('배포 버전이 현재 파일과 일치한다 (npm run release)', () => {
  const { sw, hash } = version();
  assert.ok(sw.includes(`VERSION = '${hash}'`));
});
