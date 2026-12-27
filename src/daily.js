// 매일 잇게 돕는 것: 1분 공부, 연속 기록 보호권, 돌아온 사람 맞이하기. 화면과 무관한 순수 로직.
import { addDays, daysBetween, dueIds, freshWords, rollDay, streak, studied } from './srs.js';

export const QUICK = 3, EASY = 5, AWAY = 3, SHIELD = { price: 80, max: 2 }, GIFT = 20;

/** 오늘 분량을 잠시 n문제로 줄인다. 쉬운 복습을 먼저, 모자라면 새 단어로 채운다. */
export function startShort(state, words, n, today) {
  rollDay(state, today);
  const t = state.today, review = Math.min(n, dueIds(state, words, today).length), news = Math.min(n - review, freshWords(state, words).length);
  t.short = n; t.limit = { review: t.reviewed.length + review, news: t.news.length + news };
  return review + news;
}
/** 원래 분량으로 되돌린다. */
export function endShort(state) { delete state.today.short; delete state.today.limit; }

/** 마지막으로 공부한 날. 이어받은 연속일도 친다. */
export function lastDay(state, today) {
  const days = Object.keys(state.history).filter((d) => d < today && studied(state, d)), b = state.streakBase;
  if (b?.count > 0 && b.through < today) days.push(b.through);
  return days.sort().at(-1) ?? null;
}
/** 하루에 한 번, 빠진 날이 가진 보호권으로 다 메워지면 메운다. 메운 날들을 돌려준다.
 * 하루 한 번만 보므로, 끊긴 것을 보고 나서 산 보호권으로 되살릴 수는 없다. */
export function guard(state, today) {
  const g = state.guard;
  if (g.checked === today) return [];
  g.checked = today;
  const last = lastDay(state, today), gap = [];
  if (!last) return [];
  for (let d = addDays(today, -1); d > last; d = addDays(d, -1)) if (!g.days[d]) gap.push(d);
  if (!gap.length || gap.length > g.n || !studied(state, last)) return [];
  for (const d of gap) g.days[d] = 1;
  g.n -= gap.length;
  return gap;
}
export function buyShield(state) {
  if (state.guard.n >= SHIELD.max || state.game.gems < SHIELD.price) return false;
  state.game.gems -= SHIELD.price; state.guard.n += 1;
  return true;
}

/** 3일 넘게 쉬었다가 돌아왔으면 며칠 만인지와 지난 연속일. 오늘 이미 공부했으면 없다. */
export function comeback(state, today) {
  const last = lastDay(state, today);
  if (!last || state.history[today] || daysBetween(last, today) <= AWAY) return null;
  return { days: daysBetween(last, today), before: streak(state, last), kept: streak(state, today) };
}
/** 돌아온 선물. 한 번 돌아올 때 한 번 */
export function gift(state, today) {
  if (state.guard.gift === today) return 0;
  state.guard.gift = today; state.game.gems += GIFT;
  return GIFT;
}
