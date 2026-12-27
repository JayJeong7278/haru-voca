// 기록 화면의 집계. 화면과 무관한 순수 로직.
import { addDays, daysBetween, streak, streakGoal } from './srs.js';
const zero = { n: 0, review: 0, correct: 0, sec: 0 };
const md = (d) => `${+d.slice(5, 7)}/${+d.slice(8)}`;
export const weekday = (d) => new Date(`${d}T00:00Z`).getUTCDay();

/** 주=7일, 월=30일, 년=12개월 단위 묶음 */
export function buckets(state, today, range) {
  if (range !== 'year') {
    const len = range === 'week' ? 7 : 30;
    return Array.from({ length: len }, (_, i) => {
      const d = addDays(today, i - len + 1);
      return { ...zero, ...state.history[d], days: state.history[d] ? 1 : 0, name: md(d), label: range === 'week' ? '일월화수목금토'[weekday(d)] : md(d) };
    });
  }
  const y = +today.slice(0, 4), m = +today.slice(5, 7) - 1;
  const out = Array.from({ length: 12 }, (_, i) => {
    const t = new Date(Date.UTC(y, m - 11 + i, 1));
    return { ...zero, days: 0, key: t.toISOString().slice(0, 7), name: `${t.getUTCFullYear()}. ${t.getUTCMonth() + 1}`, label: `${t.getUTCMonth() + 1}` };
  });
  const at = new Map(out.map((b) => [b.key, b]));
  for (const [d, h] of Object.entries(state.history)) {
    const b = at.get(d.slice(0, 7));
    if (!b || d > today) continue;
    b.days += 1;
    for (const k of Object.keys(zero)) b[k] += h[k] ?? 0;
  }
  return out;
}

export function totals(list) {
  const t = { ...zero, days: 0 };
  for (const b of list) for (const k of Object.keys(t)) t[k] += b[k] ?? 0;
  return { ...t, accuracy: t.review ? Math.round((t.correct / t.review) * 100) : null };
}

/** 외운 단어 수의 변화. 공부하지 않은 날은 앞의 값을 이어 쓴다. */
export function learnedSeries(state, today, range) {
  const seen = Object.keys(state.history).filter((d) => state.history[d].learned != null && d <= today).sort();
  if (!seen.length) return [];
  const from = addDays(today, 1 - { week: 7, month: 30, year: 365 }[range]);
  const start = seen[0] > from ? seen[0] : from;
  let v = seen.filter((d) => d <= start).map((d) => state.history[d].learned).at(-1);
  return Array.from({ length: daysBetween(start, today) + 1 }, (_, i) => {
    const d = addDays(start, i);
    v = state.history[d]?.learned ?? v;
    return { day: d, name: md(d), v };
  });
}

/** 최근 53주 달력. 세로는 월~일. 하루 분량에 견주어 새싹(1), 작은 잎(2), 큰 잎(3), 꽃(4)으로 자란다. kept는 보호권으로 지킨 날. */
export function calendar(state, today) {
  const goal = Math.max(1, state.settings.newPerDay + state.settings.reviewPerDay);
  const monday = addDays(today, -((weekday(today) + 6) % 7));
  return Array.from({ length: 53 }, (_, w) => Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, (w - 52) * 7 + i);
    if (day > today) return null;
    const n = state.history[day]?.n ?? 0, r = n / goal;
    return { day, n, lv: !n ? 0 : r < 0.5 ? 1 : r < 1 ? 2 : r <= 1.2 ? 3 : 4, kept: !n && !!state.guard?.days[day] };
  }));
}
export function duration(sec) {
  const m = Math.round(sec / 60);
  return sec > 0 && m === 0 ? '1분 미만' : m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`;
}
/** 8:28, 1:02:05 */
export function clock(sec) {
  const p = (n) => String(n).padStart(2, '0'), hr = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60;
  return `${hr ? `${hr}:${p(m)}` : m}:${p(sec % 60)}`;
}
/** 학습을 끝냈을 때 보여 줄 말. 실제 기록에서 가장 자랑할 만한 것을 고른다. */
export function cheer(state, today) {
  const n = streak(state, today), day = state.history[today] ?? zero, { missed } = state.today;
  const before = Object.entries(state.history).filter(([d]) => d < today).map(([, x]) => x.n);
  const goal = streakGoal(n), hit = n > 0 && streakGoal(n - 1) === n;
  const title = hit ? `${n}일 연속 달성!` : n <= 1 ? '첫날을 해냈어요!' : `${n}일째 해냈어요!`;
  const sub = before.length && day.n > Math.max(...before) ? '하루 최고 기록이에요. 지금까지 가장 많이 풀었어요.'
    : missed?.length ? `틀렸던 ${missed.length}개도 끝까지 다시 맞혔어요.`
      : missed ? '한 번도 틀리지 않고 끝냈어요.'
        : '오늘 분량을 끝까지 해냈어요.';
  return { n, title, sub, goal, left: goal - n, big: hit };
}
