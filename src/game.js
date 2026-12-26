// 점수, 레벨, 콤보, 오늘의 도전, 월 메달, 지난 나와의 리그. 화면과 무관한 순수 로직.
import { addDays, studied } from './srs.js';

export const MEDALS = [{ tier: 'gold', name: '금메달', days: 25 }, { tier: 'silver', name: '은메달', days: 15 }, { tier: 'bronze', name: '동메달', days: 5 }];
/** 불꽃이의 옷. 그 레벨이 되면 얻는다. 자리(slot)가 다르면 함께 입을 수 있다. */
export const ITEMS = [
  { id: 'scarf', slot: 'body', level: 2, name: '빨간 목도리' }, { id: 'glasses', slot: 'face', level: 3, name: '동그란 안경' }, { id: 'cap', slot: 'head', level: 5, name: '파란 모자' },
  { id: 'bow', slot: 'body', level: 7, name: '나비넥타이' }, { id: 'shades', slot: 'face', level: 9, name: '선글라스' }, { id: 'blue', slot: 'color', level: 11, name: '파란 불꽃' },
  { id: 'phones', slot: 'head', level: 13, name: '헤드폰' }, { id: 'star', slot: 'body', level: 15, name: '별 목걸이' }, { id: 'grad', slot: 'head', level: 18, name: '학사모' },
  { id: 'violet', slot: 'color', level: 21, name: '보라 불꽃' }, { id: 'cape', slot: 'body', level: 24, name: '망토' }, { id: 'starry', slot: 'face', level: 27, name: '별 안경' }, { id: 'crown', slot: 'head', level: 30, name: '왕관' },
];

/** 게임 기록이 없던 때의 학습 기록을 점수로 바꿔 준다. */
export function fromHistory(history) {
  const days = Object.fromEntries(Object.entries(history).map(([d, x]) => [d, (x.n ?? 0) * 10]));
  return { ...blankGame(), xp: Object.values(days).reduce((a, b) => a + b, 0), days, clears: Object.fromEntries(Object.keys(history).map((d) => [d, 0])) };
}
export const blankGame = () => ({ xp: 0, seen: 1, combo: 0, best: 0, days: {}, clears: {}, medals: {}, wear: {}, today: null, shown: '' });

/** 레벨. 한 단계 오르는 데 300점에서 시작해 100점씩 더 든다. */
export function levelOf(xp) {
  let level = 1, left = xp;
  while (left >= 200 + level * 100) { left -= 200 + level * 100; level += 1; }
  return { level, have: left, need: 200 + level * 100 };
}

const hash = (s) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619); x ^= x >>> 13; x = Math.imul(x, 0x5bd1e995); return (x ^ (x >>> 15)) >>> 0; };
/** 여덟 문제에 하나쯤 나오는 황금 문제. 같은 날 같은 단어면 나갔다 와도 그대로다. */
export const isGolden = (day, id) => hash(`${day}|${id}`) % 8 === 0;

const QUESTS = [
  [{ key: 'etym', goal: 1, name: '맞힌 단어의 어원 보기' }, { key: 'star', goal: 1, name: '마음에 드는 문장에 별표하기' }, { key: 'listen', goal: 3, name: '문장 3번 다시 듣기' }],
  [{ key: 'combo', goal: 4, name: '4콤보 만들기' }, { key: 'combo', goal: 6, name: '6콤보 만들기' }, { key: 'combo', goal: 8, name: '8콤보 만들기' }],
  [{ key: 'first', goal: 10, name: '한 번에 10문제 맞히기' }, { key: 'first', goal: 15, name: '한 번에 15문제 맞히기' }, { key: 'xp', goal: 300, name: '300점 모으기' }],
];
export const QUEST_XP = 50, CLEAR_XP = 100;
function today(state, day) {
  const g = state.game;
  if (g.today?.date !== day) { g.today = { date: day, etym: 0, star: 0, listen: 0, combo: 0, first: 0, xp: 0, won: [] }; g.combo = 0; }
  return g.today;
}
/** 오늘의 도전 세 가지. 쉬운 것, 콤보, 많이 풀기에서 하나씩 날마다 바뀐다. */
export function quests(state, day) {
  const t = today(state, day);
  return QUESTS.map((group, i) => { const x = group[hash(`${day}#${i}`) % group.length]; return { ...x, id: i, have: Math.min(x.goal, t[x.key]), done: t.won.includes(i) }; });
}
function add(state, day, xp) { state.game.xp += xp; state.game.days[day] = (state.game.days[day] ?? 0) + xp; today(state, day).xp += xp; }
/** 막 이룬 도전에 점수를 주고 돌려준다. */
function settle(state, day) {
  const now = quests(state, day).filter((x) => !x.done && x.have >= x.goal);
  for (const x of now) { today(state, day).won.push(x.id); add(state, day, QUEST_XP); }
  return now;
}
/** 어원 보기, 별표, 다시 듣기 */
export function did(state, day, key) { today(state, day)[key] += 1; return settle(state, day); }

/** 답 하나의 점수. 힌트 없이 맞히면 콤보가 오르고, 틀리면 끊긴다. 힌트를 쓰면 콤보는 그대로다.
 * 재도전은 5점이라, 틀렸다가 다시 맞히는 쪽이 한 번에 맞히는 것보다 득이 되지 않는다. */
export function score(state, day, { correct, hinted, golden, retry }) {
  const g = state.game, t = today(state, day);
  if (!correct) g.combo = 0;
  else if (!hinted) { g.combo += 1; g.best = Math.max(g.best, g.combo); t.combo = Math.max(t.combo, g.combo); if (!retry) t.first += 1; }
  const xp = !correct ? 2 : retry ? 5 : (hinted ? 6 : 10 + Math.min(10, g.combo - 1)) * (golden ? 3 : 1);
  add(state, day, xp);
  return { xp, combo: correct && !hinted ? g.combo : 0, golden: !!(golden && correct), won: settle(state, day) };
}
/** 오늘 분량을 끝냈을 때. 보너스는 하루에 한 번이다. */
export function clear(state, day) {
  if (state.game.clears[day]) return;
  state.game.clears[day] = 1; add(state, day, CLEAR_XP);
}

/** 지금까지 공부를 마친 날 수. 이어받은 연속일도 센다. */
export function clearCount(state) {
  const b = state.streakBase, days = Object.keys(state.game.clears);
  return days.length + (b ? b.count - days.filter((d) => d <= b.through && d > addDays(b.through, -b.count)).length : 0);
}
export function monthDays(state, month) {
  let n = 0;
  for (let i = 1; i <= 31; i++) if (studied(state, `${month}-${String(i).padStart(2, '0')}`)) n += 1;
  return n;
}
export const medalFor = (n) => MEDALS.find((m) => n >= m.days) ?? null;
export const nextMedal = (n) => MEDALS.findLast((m) => n < m.days) ?? null;

export const monday = (d) => addDays(d, -((new Date(`${d}T00:00Z`).getUTCDay() + 6) % 7));
/** 이번 주 점수를 지난 주들의 나와 겨룬다. pace는 지난주 같은 요일까지의 점수. */
export function league(state, day) {
  const start = monday(day), sum = (from, to) => { let n = 0; for (let d = from; d <= to; d = addDays(d, 1)) n += state.game.days[d] ?? 0; return n; };
  const mine = { ago: 0, xp: sum(start, day) }, past = [];
  for (let i = 1; i <= 26 && past.length < 4; i++) { const s = addDays(start, -7 * i), xp = sum(s, addDays(s, 6)); if (xp) past.push({ ago: i, xp }); }
  const rows = [mine, ...past].sort((a, b) => b.xp - a.xp || a.ago - b.ago);
  return { rows, rank: rows.indexOf(mine) + 1, mine: mine.xp, pace: past[0]?.ago === 1 ? sum(addDays(start, -7), addDays(day, -7)) : null, above: rows[rows.indexOf(mine) - 1] ?? null };
}

/** 끝냈을 때 차례로 보여 줄 보상. 다 보면 seenRewards로 적어 둔다. */
export function rewards(state, day, key) {
  const g = state.game;
  if (g.shown === key) return [];
  const { level } = levelOf(g.xp), month = day.slice(0, 7), n = monthDays(state, month), medal = medalFor(n), first = !g.shown.startsWith(day), out = [{ type: 'points' }];
  if (first) out.push({ type: 'trophy', n: clearCount(state) });
  if (medal && g.medals[month] !== medal.tier) out.push({ type: 'medal', medal, n, month: +day.slice(5, 7) });
  if (level > g.seen) out.push({ type: 'level', level, items: ITEMS.filter((x) => x.level > g.seen && x.level <= level) });
  return out;
}
export function seenRewards(state, list, day, key) {
  const g = state.game;
  g.shown = key;
  for (const r of list) {
    if (r.type === 'medal') g.medals[day.slice(0, 7)] = r.medal.tier;
    if (r.type === 'level') { g.seen = r.level; const mine = { ...g.wear }; for (const x of r.items) if (x.slot !== 'color' && !mine[x.slot]) g.wear[x.slot] = x.id; } // 비어 있던 자리에는 가장 새것을 입힌다
  }
}
