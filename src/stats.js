// 기록 화면의 집계. 화면과 무관한 순수 로직.
import { addDays, daysBetween } from './srs.js';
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

/** 최근 53주 달력. 세로는 월~일. 진하기는 하루 목표 대비. */
export function calendar(state, today) {
  const goal = Math.max(1, state.settings.newPerDay + state.settings.reviewPerDay);
  const monday = addDays(today, -((weekday(today) + 6) % 7));
  return Array.from({ length: 53 }, (_, w) => Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, (w - 52) * 7 + i);
    if (day > today) return null;
    const n = state.history[day]?.n ?? 0, r = n / goal;
    return { day, n, lv: !n ? 0 : r < 0.5 ? 1 : r < 1 ? 2 : r <= 1.2 ? 3 : 4 };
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
