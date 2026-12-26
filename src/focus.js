// 집중 훈련: 자꾸 틀리는 단어를 골라 짧게 다시 익히고, 헷갈리는 짝은 나란히 비교한다. 복습 일정은 건드리지 않는다.
import { parseSentence } from './words.js';
import { addDays } from './srs.js';
export const SIZE = 8, CURED = 2; // 한 번에 나오는 단어 수, 서로 다른 날 몇 번 맞히면 졸업하는지

export function parsePairs(text) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    if (line.startsWith('=')) { out.push({ tip: line.slice(1).trim(), items: [] }); continue; }
    const [word, meaning, s, ko] = line.split('|').map((x) => x.trim()), ex = s && parseSentence(s, ko);
    if (!word || !meaning || !ex || !out.length) throw new Error(`짝 형식 오류: ${line}`);
    out.at(-1).items.push({ word, meaning, ex });
  }
  return out;
}
const key = (w) => w.replaceAll('~', '').trim().toLowerCase();
let loading = null;
export let pairs = [];
export function loadPairs() {
  loading ??= fetch('./words/pairs.txt').then((r) => { if (!r.ok) throw new Error('pairs'); return r.text(); }).then((t) => (pairs = parsePairs(t)));
  loading.catch(() => { loading = null; });
  return loading;
}
/** 이 단어가 들어 있는 짝 묶음 */
export const pairOf = (pairs, word) => pairs.find((p) => p.items.some((x) => x.word === key(word)));

/** 서로 다른 날에 맞힌 횟수. 그 뒤에 다시 잊으면 처음부터 센다. */
export function healed(state, id) {
  const f = state.focus[id], c = state.cards[id];
  return !f || (c?.lastLapse && c.lastLapse > f.last) ? 0 : f.ok;
}
/** 훈련할 단어를 급한 순서로. 최근에 잊었거나, 여러 번 잊었거나, 오답을 자주 쓴 단어가 먼저다. */
export function hardWords(state, words, today) {
  const recent = addDays(today, -14), missed = new Set(state.today.date === today ? state.today.missed ?? [] : []);
  const score = (w) => {
    const c = state.cards[w.id];
    if (!c || c.known || healed(state, w.id) >= CURED) return 0;
    return (missed.has(w.id) ? 5 : 0) + (c.lastLapse >= recent ? 4 : 0) + (c.lapses >= 2 ? Math.min(c.lapses, 8) : 0) + Math.min(state.wrongs[w.id]?.length ?? 0, 3) * 1.5;
  };
  return words.map((w) => [w, score(w)]).filter(([, n]) => n >= 1.5).sort((a, b) => b[1] - a[1]).map(([w]) => w);
}
/** 내가 잘못 쓴 답이 다른 단어였다면 그 단어. 나만의 헷갈리는 짝이 된다. */
export function mixedUp(state, words, w) {
  const own = new Set([key(w.word), ...w.examples.map((x) => key(x.answer))]);
  for (const typed of state.wrongs[w.id] ?? []) {
    const t = key(typed), hit = !own.has(t) && words.find((x) => key(x.word) === t);
    if (hit) return hit;
  }
  return null;
}
/** 오늘의 훈련 문제. 짝이 있는 단어는 먼저 둘 중 고르고, 모든 단어는 직접 써 본다. */
export function plan(state, words, all, today, random = Math.random) {
  const pool = hardWords(state, words, today).filter((w) => state.focus[w.id]?.last !== today), list = pool.slice(0, SIZE), used = new Set(), picks = [];
  for (const w of list) {
    const p = pairOf(all, w.word), mix = !p && mixedUp(state, words, w);
    if (p && !used.has(p)) { used.add(p); const it = p.items.find((x) => x.word === key(w.word)); picks.push({ type: 'pick', id: w.id, ex: it.ex, options: p.items.map((x) => ({ word: x.word, meaning: x.meaning })), answer: it.word, pair: p }); }
    else if (mix && w.examples[0]) picks.push({ type: 'pick', id: w.id, ex: w.examples[0], options: [w, mix].map((x) => ({ word: x === w ? w.examples[0].answer : x.word, meaning: x.meaning })), answer: w.examples[0].answer, mine: true });
  }
  for (const p of picks) p.options = p.options.map((o) => [o, random()]).sort((a, b) => a[1] - b[1]).map(([o]) => o);
  // 최근에 본 예문과 다른 예문으로 쓴다
  const writes = list.map((w) => { const n = w.examples.length; return { type: 'write', id: w.id, ex: w.examples[((state.cards[w.id].seen ?? 0) + (n > 1 ? 1 : 0)) % Math.max(1, n)] ?? { pre: '', answer: w.word, post: '', ko: '' } }; });
  return { picks, writes, left: pool.length };
}
/** 짝만 모아 푸는 문제. 묶음마다 한 단어씩 묻는다. */
export function pairQuiz(list, max = 10, random = Math.random) {
  const mix = (a) => a.map((x) => [x, random()]).sort((x, y) => x[1] - y[1]).map(([x]) => x);
  return mix(list).slice(0, max).map((p) => { const it = p.items[Math.floor(random() * p.items.length)]; return { type: 'pick', id: '', ex: it.ex, options: mix(p.items).map((x) => ({ word: x.word, meaning: x.meaning })), answer: it.word, pair: p }; });
}
/** 한 번에 맞힌 단어를 적는다. 하루에 한 번만 센다. 졸업했으면 true */
export function heal(state, id, today) {
  const ok = healed(state, id);
  if (state.focus[id]?.last === today && ok) return false;
  state.focus[id] = { ok: ok + 1, last: today };
  return ok + 1 >= CURED;
}
