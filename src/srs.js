// 복습 일정과 하루 학습 큐. 화면과 무관한 순수 로직.
import { blankGame } from './game.js';
export const LADDER = [1, 3, 7, 16, 35, 80, 180];
export const KNOWN_FIRST_TRY_DAYS = 180;
export const HARD_LAPSES = 8;
export const RETRY_MS = 5 * 60 * 1000;

export const dayStr = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function addDays(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

export function newState(today = dayStr()) {
  return {
    version: 1, created: today, lastBackup: null, streakBase: null,
    cards: {}, custom: [], extra: {}, memos: {}, wrongs: {}, history: {},
    today: freshDay(today), level: { v: 3, n: 0 }, firsts: {}, wanted: [], stars: [], focus: {}, game: blankGame(), guard: { n: 1, days: {}, checked: '', gift: '' },
    settings: { newPerDay: 10, reviewPerDay: 20, voice: '', rate: 1, autoSpeak: true, cheerSound: true, vibrate: true, keySound: 'normal', difficulty: 'normal', mode: 'light', listen: 'some', game: true, count: true, topics: ['basic', 'toeic', 'toefl', 'biz', 'trip'] },
  };
}
const freshDay = (date) => ({ date, reviewed: [], news: [], retry: [], retryAt: {}, missed: [] });

export function rollDay(state, today) {
  if (state.today.date !== today) state.today = freshDay(today);
}

export function nearestStep(interval) {
  let best = 0;
  LADDER.forEach((v, i) => { if (Math.abs(v - interval) < Math.abs(LADDER[best] - interval)) best = i; });
  return best;
}

/** 답한 결과로 다음 일정을 계산한다. card가 없으면 처음 보는 단어. */
export function schedule(card, { correct, hinted }, today) {
  const isNew = !card;
  const c = card ? { ...card } : { interval: 0, seen: 0, lapses: 0, known: false };
  c.seen += 1;
  c.last = today;
  if (!correct) {
    if (c.interval > 0) { c.lapses += 1; c.lastLapse = today; }
    c.interval = 0;
    c.due = today;
    return c;
  }
  if (isNew && !hinted) c.interval = KNOWN_FIRST_TRY_DAYS;
  else if (c.interval === 0) c.interval = LADDER[0];
  else if (!hinted) {
    const s = nearestStep(c.interval);
    c.interval = Math.max(c.interval, LADDER[Math.min(s + 1, LADDER.length - 1)]);
  }
  c.due = addDays(today, c.interval);
  return c;
}

export function dueIds(state, words, today) {
  const done = new Set([...state.today.reviewed, ...state.today.news, ...state.today.retry]);
  return words.filter((w) => {
    const c = state.cards[w.id];
    return c && !c.known && c.due <= today && !done.has(w.id);
  }).sort((a, b) => {
    const x = state.cards[a.id], y = state.cards[b.id];
    if (state.today.short) return x.lapses - y.lapses || y.interval - x.interval; // 짧은 공부는 쉬운 것부터
    return y.lapses - x.lapses || (x.due < y.due ? -1 : x.due > y.due ? 1 : 0);
  }).map((w) => w.id);
}

/** 오늘 풀 개수. 추가 학습을 시작하면 그 시점 기준으로 늘어난다. */
const limits = (state) => state.today.limit ?? { review: state.settings.reviewPerDay, news: state.settings.newPerDay };

/** 목표를 채운 뒤 n개를 더 푼다. 복습 70%, 모자란 쪽은 다른 쪽으로 채운다. */
export function addExtra(state, words, n, today) {
  rollDay(state, today);
  const due = dueIds(state, words, today).length;
  const fresh = freshWords(state, words).length;
  let review = Math.min(due, Math.ceil(n * 0.7));
  const news = Math.min(fresh, n - review);
  review = Math.min(due, n - news);
  state.today.limit = { review: state.today.reviewed.length + review, news: state.today.news.length + news };
  return { review, news };
}

export function progress(state, words, today) {
  rollDay(state, today);
  const { reviewed, news, retry } = state.today;
  const lim = limits(state);
  const due = dueIds(state, words, today).length;
  const fresh = freshWords(state, words).length;
  const reviewLeft = Math.min(due, Math.max(0, lim.review - reviewed.length));
  const newLeft = Math.min(fresh, Math.max(0, lim.news - news.length));
  return {
    reviewDone: reviewed.length, reviewGoal: reviewed.length + reviewLeft,
    newDone: news.length, newGoal: news.length + newLeft,
    // 틀려서 다시 풀어야 하는 단어는 맞힐 때까지 끝낸 것으로 세지 않는다
    done: reviewed.length + news.length - retry.length, started: reviewed.length + news.length > 0,
    goal: reviewed.length + news.length + reviewLeft + newLeft,
    retry: retry.length, backlog: due - reviewLeft,
  };
}

/** 난이도 설정별로, 새 단어 중 이미 아는 단어가 이 비율이 되도록 맞춘다. */
export const KNOWN_TARGET = { easy: 0.75, normal: 0.6, hard: 0.4 };
export function adjustLevel(state, knew) {
  const goal = KNOWN_TARGET[state.settings.difficulty];
  if (goal == null) return;
  const k = state.level.n < 20 ? 0.4 : 0.2; // 처음에는 빨리 맞춘다
  const v = state.level.v + (knew ? k * (1 - goal) : -k * goal);
  state.level = { v: Math.min(5, Math.max(1, Math.round(v * 1000) / 1000)), n: state.level.n + 1 };
}
/** 아직 배우지 않은 단어 중 고른 주제의 것. 직접 추가했거나 먼저 배우기로 한 단어는 주제와 상관없이 나온다. */
export const freshWords = (state, words) => words.filter((w) => !state.cards[w.id] && (w.id.startsWith('my:') || state.wanted?.includes(w.id) || state.settings.topics.includes(w.topic ?? 'basic')));
/** 직접 추가했거나 먼저 배우기로 한 단어가 먼저, 그다음 주제를 번갈아 가며 지금 난이도에 가장 가까운 단어 */
export function pickNew(state, words) {
  const fresh = freshWords(state, words), mine = fresh.find((w) => w.id.startsWith('my:') || state.wanted?.includes(w.id));
  if (mine || !fresh.length) return mine;
  const { topics, difficulty } = state.settings, turn = state.today.news.length;
  const gap = (w) => (difficulty === 'order' ? 0 : Math.abs((w.level ?? 3) - state.level.v));
  const best = topics.map((_, i) => topics[(turn + i) % topics.length])
    .map((t) => fresh.filter((w) => (w.topic ?? 'basic') === t).reduce((a, b) => (a && gap(a) <= gap(b) ? a : b), null)).filter(Boolean);
  // 차례인 주제에 난이도가 맞는 단어가 없으면 다음 주제로, 모두 없으면 가장 가까운 것
  return best.find((w) => gap(w) <= 1) ?? best.reduce((a, b) => (gap(b) < gap(a) ? b : a));
}

/** 다음 문제: 복습 → 새 단어. 틀린 단어는 5분 뒤, 다른 문제가 없으면 바로 다시. */
export function nextQuestion(state, words, today, ms = Date.now()) {
  rollDay(state, today);
  const t = state.today, lim = limits(state);
  const at = (id) => t.retryAt?.[id] ?? 0;
  const first = [...t.retry].sort((a, b) => at(a) - at(b))[0];
  if (first && ms >= at(first)) return { id: first, kind: 'retry' };
  if (t.reviewed.length < lim.review) {
    const [id] = dueIds(state, words, today);
    if (id) return { id, kind: 'review' };
  }
  if (t.news.length < lim.news) {
    const w = pickNew(state, words);
    if (w) return { id: w.id, kind: 'new' };
  }
  return first ? { id: first, kind: 'retry' } : null;
}

/** 처음 만났을 때 알았는지(firsts)를 적지 않던 예전 기록에서 되살린다. 확실한 것만 쓴다. */
export function firstsFrom(cards) {
  const out = {};
  for (const [id, c] of Object.entries(cards)) {
    if (!id.startsWith('en:') || c.lapses > 0 || c.seen > 4) continue;
    if (c.seen === 0) { if (c.known) out[id] = 1; } else out[id] = c.interval === KNOWN_FIRST_TRY_DAYS || (c.seen === 1 && c.interval > 0) ? 1 : 0;
  }
  return out;
}

export function answer(state, { id, kind }, result, today, ms = Date.now()) {
  rollDay(state, today);
  const t = state.today;
  state.cards[id] = schedule(state.cards[id], result, today);
  t.retry = t.retry.filter((x) => x !== id);
  t.retryAt ??= {};
  delete t.retryAt[id];
  if (!result.correct) { t.retry.push(id); t.retryAt[id] = ms + RETRY_MS; if (t.missed && !t.missed.includes(id)) t.missed.push(id); }
  const h = (state.history[today] ??= { n: 0, review: 0, correct: 0 });
  if (kind === 'new') { t.news.push(id); adjustLevel(state, result.correct && !result.hinted); state.firsts[id] = result.correct ? 1 : 0; }
  if (kind === 'review') {
    t.reviewed.push(id);
    h.review += 1;
    if (result.correct) h.correct += 1;
  }
  if (kind !== 'retry') h.n += 1;
  h.learned = learnedCount(state);
  return state.cards[id];
}

/** 내일 복습할 단어 수 */
export const dueTomorrow = (state, words, today) => words.filter((w) => { const c = state.cards[w.id]; return c && !c.known && c.due <= addDays(today, 1); }).length;

export function setKnown(state, id, known, today) {
  const c = state.cards[id];
  if (known) {
    if (!c) state.firsts[id] = 1; // 처음 만난 단어를 이미 알고 있었다
    state.cards[id] = { ...(c ?? { interval: 0, seen: 0, lapses: 0, due: today, fresh: true }), known: true };
    state.today.retry = state.today.retry.filter((x) => x !== id);
  } else if (c?.fresh) { delete state.cards[id]; delete state.firsts[id]; }
  else if (c) c.known = false;
}

/** 하루에 이만큼 풀어야 연속 학습으로 친다. 남은 문제가 모자란 날은 오늘 분량을 끝내면 된다. 이 규칙이 생기기 전날까지는 한 문제만 풀었어도 친다. */
export const STREAK_MIN = 3, STREAK_RULE = '2026-12-27';
const counts = (state, d) => { const x = state.history[d]; return !!x && (d < STREAK_RULE || x.n >= STREAK_MIN || !!state.game.clears[d]); };
/** streakBase = {count, through}: through 날짜까지 이미 count일 연속. */
export function streak(state, today) {
  const base = state.streakBase;
  let d = counts(state, today) ? today : addDays(today, -1);
  let n = 0;
  while (true) {
    if (base && d <= base.through) return d === base.through ? n + base.count : n;
    if (counts(state, d)) n += 1;
    else if (!state.guard?.days[d]) return n; // 보호권으로 지킨 날은 잇기만 하고 세지 않는다
    d = addDays(d, -1);
  }
}

/** 그날 공부했는지. 이어받은 연속일에 들어가는 날도 포함한다. */
export function studied(state, d) {
  const b = state.streakBase;
  return counts(state, d) || !!(b && d <= b.through && d > addDays(b.through, -b.count));
}
/** 다음 목표: 7, 30, 50, 100, 그 뒤로는 50일마다 */
export const streakGoal = (n) => [7, 30, 50].find((g) => g > n) ?? (Math.floor(n / 50) + 1) * 50;

export function accuracy(state, today, days = 7) {
  let r = 0, c = 0;
  for (let i = 0; i < days; i++) {
    const h = state.history[addDays(today, -i)];
    if (h) { r += h.review; c += h.correct; }
  }
  return r ? Math.round((c / r) * 100) : null;
}
export const learnedCount = (state) =>
  Object.values(state.cards).filter((c) => c.known || c.interval >= 35).length;
export const backupDue = (state, today) =>
  Object.keys(state.history).length > 0 && daysBetween(state.lastBackup ?? state.created, today) >= 7;
