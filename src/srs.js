// 복습 일정과 하루 학습 큐. 화면과 무관한 순수 로직.
export const LADDER = [1, 3, 7, 16, 35, 80, 180];
export const KNOWN_FIRST_TRY_DAYS = 180;
export const HARD_LAPSES = 8;
const RETRY_GAP = 3;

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
    today: freshDay(today),
    settings: { newPerDay: 10, reviewPerDay: 20, voice: '', rate: 1, autoSpeak: true, vibrate: true, keySound: 'normal', theme: 'dark' },
  };
}
const freshDay = (date) => ({ date, reviewed: [], news: [], retry: [] });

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
    return y.lapses - x.lapses || (x.due < y.due ? -1 : x.due > y.due ? 1 : 0);
  }).map((w) => w.id);
}

/** 오늘 풀 개수. 추가 학습을 시작하면 그 시점 기준으로 늘어난다. */
const limits = (state) => state.today.limit ?? { review: state.settings.reviewPerDay, news: state.settings.newPerDay };

/** 목표를 채운 뒤 n개를 더 푼다. 복습 70%, 모자란 쪽은 다른 쪽으로 채운다. */
export function addExtra(state, words, n, today) {
  rollDay(state, today);
  const due = dueIds(state, words, today).length;
  const fresh = words.filter((w) => !state.cards[w.id]).length;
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
  const fresh = words.filter((w) => !state.cards[w.id]).length;
  const reviewLeft = Math.min(due, Math.max(0, lim.review - reviewed.length));
  const newLeft = Math.min(fresh, Math.max(0, lim.news - news.length));
  return {
    reviewDone: reviewed.length, reviewGoal: reviewed.length + reviewLeft,
    newDone: news.length, newGoal: news.length + newLeft,
    done: reviewed.length + news.length,
    goal: reviewed.length + news.length + reviewLeft + newLeft,
    retry: retry.length, backlog: due - reviewLeft,
  };
}

/** 다음 문제: 복습 → 새 단어, 틀린 단어는 몇 문제 뒤에 다시. */
export function nextQuestion(state, words, today) {
  rollDay(state, today);
  const t = state.today, lim = limits(state);
  const first = t.retry[0];
  if (first && (t.sinceRetry ?? 0) >= RETRY_GAP) return { id: first, kind: 'retry' };
  if (t.reviewed.length < lim.review) {
    const [id] = dueIds(state, words, today);
    if (id) return { id, kind: 'review' };
  }
  if (t.news.length < lim.news) {
    const w = words.find((x) => !state.cards[x.id]);
    if (w) return { id: w.id, kind: 'new' };
  }
  return first ? { id: first, kind: 'retry' } : null;
}

export function answer(state, { id, kind }, result, today) {
  rollDay(state, today);
  const t = state.today;
  state.cards[id] = schedule(state.cards[id], result, today);
  t.retry = t.retry.filter((x) => x !== id);
  if (!result.correct) t.retry.push(id);
  t.sinceRetry = kind === 'retry' || (!result.correct && t.retry.length === 1) ? 0 : (t.sinceRetry ?? 0) + 1;
  const h = (state.history[today] ??= { n: 0, review: 0, correct: 0 });
  if (kind === 'new') t.news.push(id);
  if (kind === 'review') {
    t.reviewed.push(id);
    h.review += 1;
    if (result.correct) h.correct += 1;
  }
  if (kind !== 'retry') h.n += 1;
  return state.cards[id];
}

export function setKnown(state, id, known, today) {
  const c = state.cards[id];
  if (known) {
    state.cards[id] = { ...(c ?? { interval: 0, seen: 0, lapses: 0, due: today, fresh: true }), known: true };
    state.today.retry = state.today.retry.filter((x) => x !== id);
  } else if (c?.fresh) delete state.cards[id];
  else if (c) c.known = false;
}

/** streakBase = {count, through}: through 날짜까지 이미 count일 연속. */
export function streak(state, today) {
  const base = state.streakBase;
  let d = state.history[today] ? today : addDays(today, -1);
  let n = 0;
  while (true) {
    if (base && d <= base.through) return d === base.through ? n + base.count : n;
    if (!state.history[d]) return n;
    n += 1;
    d = addDays(d, -1);
  }
}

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
