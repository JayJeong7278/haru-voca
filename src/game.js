// 점수, 레벨, 콤보, 오늘의 도전, 월 메달, 지난 나와의 리그. 화면과 무관한 순수 로직.
import { addDays, studied } from './srs.js';

export const MEDALS = [{ tier: 'gold', name: '금메달', days: 25 }, { tier: 'silver', name: '은메달', days: 15 }, { tier: 'bronze', name: '동메달', days: 5 }];
/** 캐릭터와 다이아 값. 처음에는 불꽃이뿐이고, 레벨과 옷은 캐릭터마다 따로 쌓인다. */
export const MATES = [
  { id: 'flame', name: '불꽃이', price: 0, about: '마을 모닥불에서 태어났어요' }, { id: 'bean', name: '콩이', price: 150, about: '물 대신 단어를 먹고 자라요' },
  { id: 'drop', name: '퐁이', price: 250, about: '졸릴 때 톡 깨워 주는 물방울' }, { id: 'cloud', name: '몽실', price: 400, about: '저녁 하늘에서 내려온 구름' },
  { id: 'spark', name: '반짝', price: 550, about: '외운 단어만큼 빛나는 별' }, { id: 'rock', name: '돌이', price: 700, about: '한 번 외우면 안 잊는 돌멩이' },
  { id: 'ghost', name: '포포', price: 900, about: '틀린 단어 곁을 맴도는 꼬마 유령' }, { id: 'dragon', name: '용용', price: 1200, about: '단어를 보물처럼 모으는 아기 용' },
];
/** 공룡. 레벨 5와 12에 진화해 세 가지 모습을 갖는다. 첫 공룡은 무료다. */
export const EVOLVE = [5, 12];
const SIZE = { fire: { m: [0.6, 1.7, 4.2], kg: [9, 68, 510] }, leaf: { m: [0.5, 1.4, 3.1], kg: [12, 95, 720] }, water: { m: [0.6, 1.6, 3.8], kg: [8, 60, 430] }, stone: { m: [0.5, 1.5, 3], kg: [18, 140, 980] }, lava: { m: [0.4, 1.1, 2.3], kg: [15, 130, 890] }, wind: { m: [0.4, 1.3, 2.9], kg: [3, 17, 46] }, steel: { m: [0.7, 2, 4.8], kg: [25, 190, 1300] } };
const dino = (id, el, species, names, abouts) => ({ id, el, species, names, abouts, dino: true, price: 300, ...SIZE[id] });
MATES.push(
  dino('fire', '불', '스피노사우루스', ['불씨노', '활활노', '불꽃스피노'], ['등에 작은 불씨가 돋았어요', '신이 나면 등의 불이 커져요', '돛처럼 펼친 불로 밤을 밝혀요']),
  dino('leaf', '풀', '스테고사우루스', ['잎새고', '덤불고', '숲스테고'], ['등에 새잎이 세 장 났어요', '햇볕을 쬐면 잎이 반짝여요', '지나간 자리에 꽃이 피어요']),
  dino('water', '물', '파라사우롤로푸스', ['방울파라', '물결파라', '파도파라'], ['볏에서 물방울이 퐁퐁 나와요', '볏으로 뱃고동 소리를 내요', '노래하면 파도가 따라 춤춰요']),
  dino('stone', '바위', '트리케라톱스', ['조약톱', '바위톱', '태산톱'], ['뿔이 조약돌만 해요', '웬만한 바람에는 끄떡없어요', '목둘레에 수정이 자라요']),
  dino('lava', '용암', '안킬로사우루스', ['따끈킬로', '용암킬로', '화산킬로'], ['껴안으면 손난로 같아요', '등딱지 틈으로 용암이 비쳐요', '꼬리를 치면 땅이 울려요']),
  dino('wind', '바람', '프테라노돈', ['산들돈', '바람돈', '태풍돈'], ['아직 나는 연습 중이에요', '바람길을 읽을 줄 알아요', '날갯짓 한 번에 구름이 걷혀요']),
  dino('steel', '철', '티라노사우루스', ['나사렉스', '강철렉스', '무쇠렉스'], ['이마에 쇠 비늘이 돋았어요', '이빨로 못도 뽑아요', '온몸이 갑옷이라 겁이 없어요']),
);
export const DINOS = MATES.filter((m) => m.dino);
export const stageAt = (level) => EVOLVE.filter((x) => level >= x).length;
/** 지금 모습(0~2). 진화 화면을 본 뒤에 바뀌도록, 보여 준 레벨을 기준으로 한다. */
export const stageOf = (state, id) => { const m = state.game.mates[id]; return m && MATES.find((x) => x.id === id).dino ? stageAt(m.seen) : 0; };
export const nameOf = (state, m) => (m.dino ? m.names[stageOf(state, m.id)] : m.name);
export const priceOf = (state, m) => (m.dino && !DINOS.some((x) => state.game.mates[x.id]) ? 0 : m.price);
export const dexNo = (id, stage) => String(DINOS.findIndex((m) => m.id === id) * 3 + stage + 1).padStart(2, '0');
/** 도감에서 찾은 모습의 수 */
export const dexCount = (state) => DINOS.reduce((n, m) => n + (state.game.mates[m.id] ? stageOf(state, m.id) + 1 : 0), 0);
export const GEMS = { evolve: 30, clear: 20, quest: 5, golden: 2, level: 10, focus: 5, medal: { bronze: 30, silver: 50, gold: 100 } };
/** 캐릭터의 옷. 그 레벨이 되면 얻는다. 자리(slot)가 다르면 함께 입을 수 있다. */
export const ITEMS = [
  { id: 'scarf', slot: 'body', level: 2, name: '빨간 목도리' }, { id: 'glasses', slot: 'face', level: 3, name: '동그란 안경' }, { id: 'cap', slot: 'head', level: 5, name: '파란 모자' },
  { id: 'bow', slot: 'body', level: 7, name: '나비넥타이' }, { id: 'shades', slot: 'face', level: 9, name: '선글라스' }, { id: 'blue', slot: 'color', level: 11, name: '파란 물감' },
  { id: 'phones', slot: 'head', level: 13, name: '헤드폰' }, { id: 'star', slot: 'body', level: 15, name: '별 목걸이' }, { id: 'grad', slot: 'head', level: 18, name: '학사모' },
  { id: 'violet', slot: 'color', level: 21, name: '보라 물감' }, { id: 'cape', slot: 'body', level: 24, name: '망토' }, { id: 'starry', slot: 'face', level: 27, name: '별 안경' }, { id: 'crown', slot: 'head', level: 30, name: '왕관' },
];

/** 게임 기록이 없던 때의 학습 기록을 점수로 바꿔 준다. */
export function fromHistory(history) {
  const days = Object.fromEntries(Object.entries(history).map(([d, x]) => [d, (x.n ?? 0) * 10]));
  return upgrade({ ...blankGame(), mates: null, xp: Object.values(days).reduce((a, b) => a + b, 0), days, clears: Object.fromEntries(Object.keys(history).map((d) => [d, 0])) });
}
/** 캐릭터가 불꽃이뿐이던 때의 기록을 옮긴다. 쌓은 레벨과 옷은 불꽃이 것이 되고, 공부한 날만큼 다이아를 준다. */
export function upgrade({ seen, wear, ...g }) {
  if (g.mates) return g;
  return { ...g, mate: 'flame', mates: { flame: { xp: g.xp, seen: seen ?? 1, wear: wear ?? {} } }, gems: 100 + Math.min(200, Object.keys(g.days).length * 10) };
}
const newMate = () => ({ xp: 0, seen: 1, wear: {} });
export const mateOf = (state) => state.game.mates[state.game.mate];
export const mateInfo = (state) => { const m = MATES.find((x) => x.id === state.game.mate); return { ...m, name: nameOf(state, m) }; };
/** 다이아로 캐릭터를 데려온다. 모자라거나 이미 있으면 아무 일도 없다. */
export function buy(state, id) {
  const g = state.game, m = MATES.find((x) => x.id === id);
  if (!m || g.mates[id] || g.gems < priceOf(state, m)) return false;
  g.gems -= priceOf(state, m); g.mates[id] = newMate(); g.mate = id;
  return true;
}
/** 공룡알. 알마다 태어날 수 있는 속성이 정해져 있고, 그 안에서는 모두 같은 확률이다. */
export const EGGS = [
  { kind: 'warm', name: '따뜻한 알', ids: ['fire', 'lava'] }, { kind: 'cool', name: '시원한 알', ids: ['water', 'wind', 'steel'] }, { kind: 'earth', name: '포근한 알', ids: ['leaf', 'stone'] },
];
export const EGG_PRICE = 300;
/** 이 알에서 태어날 수 있는 공룡. 이미 함께 사는 공룡은 나오지 않는다. */
export const inEgg = (state, kind) => DINOS.filter((m) => EGGS.find((e) => e.kind === kind)?.ids.includes(m.id) && !state.game.mates[m.id]);
export const eggPrice = (state) => (DINOS.some((m) => state.game.mates[m.id]) ? EGG_PRICE : 0);
/** 알을 하나 품는다. 첫 알은 무료이고 need문제를 풀어야 태어난다. 다이아로 산 알은 바로 깨울 수 있다. */
export function takeEgg(state, kind, need = 0) {
  const g = state.game, price = eggPrice(state);
  if (g.egg || !inEgg(state, kind).length || g.gems < price) return false;
  g.gems -= price; g.egg = { kind, n: 0, need: price ? 0 : need };
  return true;
}
export const ripe = (egg) => egg.n >= egg.need;
/** 금이 간 정도(0~2) */
export const crackOf = (egg) => (ripe(egg) ? 2 : Math.floor((3 * egg.n) / egg.need));
/** 문제를 하나 풀 때마다 알이 따뜻해진다. 금이 더 갔으면 true */
export function warm(state) {
  const e = state.game.egg;
  if (!e || ripe(e)) return false;
  const was = crackOf(e); e.n += 1;
  return crackOf(e) > was;
}
/** 알에서 공룡이 태어난다. 태어난 공룡의 id를 돌려준다. */
export function hatch(state, random = Math.random) {
  const g = state.game;
  if (!g.egg) return null;
  const mine = inEgg(state, g.egg.kind), pool = mine.length ? mine : DINOS.filter((m) => !g.mates[m.id]);
  g.egg = null;
  if (!pool.length) return null;
  const { id } = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  g.mates[id] = newMate(); g.mate = id;
  return id;
}
/** 선물 코드. 코드는 적어 두지 않고 지문(SHA-256)만 둔다. 기록 하나에 한 번씩만 받는다. */
export const GIFTS = { 'acb4cbc45ffa8703d321424840a6a6ce0dd8388df2329bc29248bfa4188baf5a': 2100 };
export const cleanCode = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
/** 받은 다이아. 이미 받았으면 0, 없는 코드면 null */
export function openGift(state, print) {
  const g = state.game, n = Object.hasOwn(GIFTS, print) ? GIFTS[print] : null;
  if (!n) return null;
  if (g.gifts?.includes(print)) return 0;
  g.gems += n; g.gifts = [...(g.gifts ?? []), print];
  return n;
}
export const eggOk = (e) => EGGS.some((x) => x.kind === e?.kind) && [e.n, e.need].every((n) => Number.isInteger(n) && n >= 0);
export function choose(state, id) { if (state.game.mates[id]) state.game.mate = id; }
export const blankGame = () => ({ xp: 0, gems: 100, mate: 'flame', mates: { flame: newMate() }, combo: 0, best: 0, days: {}, clears: {}, medals: {}, today: null, shown: '', egg: null });

/** 레벨. 한 단계 오르는 데 300점에서 시작해 100점씩 더 든다. */
export function levelOf(xp) {
  let level = 1, left = xp;
  while (left >= 200 + level * 100) { left -= 200 + level * 100; level += 1; }
  return { level, have: left, need: 200 + level * 100 };
}

export const hash = (s) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619); x ^= x >>> 13; x = Math.imul(x, 0x5bd1e995); return (x ^ (x >>> 15)) >>> 0; };
/** 여덟 문제에 하나쯤 나오는 황금 문제. 같은 날 같은 단어면 나갔다 와도 그대로다. */
export const isGolden = (day, id) => hash(`${day}|${id}`) % 8 === 0;

const QUESTS = [
  [{ key: 'etym', goal: 1, name: '단어 어원 1번 보기' }, { key: 'star', goal: 1, name: '좋아하는 문장 1개 저장하기' }, { key: 'listen', goal: 3, name: '예문 3번 다시 듣기' }],
  [{ key: 'combo', goal: 4, name: '4문제 연속 맞히기' }, { key: 'combo', goal: 6, name: '6문제 연속 맞히기' }, { key: 'combo', goal: 8, name: '8문제 연속 맞히기' }],
  [{ key: 'first', goal: 10, name: '첫 시도에 10문제 맞히기' }, { key: 'first', goal: 15, name: '첫 시도에 15문제 맞히기' }, { key: 'xp', goal: 300, name: '경험치 300 모으기' }],
];
/** 도전을 누르면 나오는 방법 */
export const HOW = {
  etym: '정답을 맞힌 뒤 문장 속 그 단어를 누르면 어원이 나와요.',
  star: '정답을 맞힌 뒤 별표를 누르면 별표 문장에 저장돼요.',
  listen: '정답을 맞힌 뒤 다시 듣기나 느리게를 누르면 돼요.',
  combo: '힌트 없이 틀리지 않고 이어서 맞혀요. 틀리면 처음부터 다시 세고, 힌트를 쓴 문제는 세지 않아요.',
  first: '힌트 없이 처음에 바로 맞힌 문제를 세요. 연속이 아니어도 괜찮아요.',
  xp: '문제를 풀 때마다 경험치가 쌓여요. 연속으로 맞히면 더 많이 받아요.',
};
export const QUEST_XP = 50, CLEAR_XP = 100, FOCUS_XP = 50;
function today(state, day) {
  const g = state.game;
  if (g.today?.date !== day) { g.today = { date: day, etym: 0, star: 0, listen: 0, combo: 0, first: 0, xp: 0, gems: 0, won: [] }; g.combo = 0; }
  return g.today;
}
/** 오늘의 도전 세 가지. 쉬운 것, 콤보, 많이 풀기에서 하나씩 날마다 바뀐다. */
export function quests(state, day) {
  const t = today(state, day);
  return QUESTS.map((group, i) => { const x = group[hash(`${day}#${i}`) % group.length]; return { ...x, id: i, have: Math.min(x.goal, t[x.key]), done: t.won.includes(i) }; });
}
function gem(state, day, n) { state.game.gems += n; const t = today(state, day); t.gems = (t.gems ?? 0) + n; }
function add(state, day, xp) { state.game.xp += xp; mateOf(state).xp += xp; state.game.days[day] = (state.game.days[day] ?? 0) + xp; today(state, day).xp += xp; }
/** 막 이룬 도전에 점수를 주고 돌려준다. */
function settle(state, day) {
  const now = quests(state, day).filter((x) => !x.done && x.have >= x.goal);
  for (const x of now) { today(state, day).won.push(x.id); add(state, day, QUEST_XP); gem(state, day, GEMS.quest); }
  return now;
}
/** 집중 훈련을 끝낸 보상. 하루 한 번이다. 받았으면 true */
export function focused(state, day) {
  const t = today(state, day);
  if (t.focus) return false;
  t.focus = 1; add(state, day, FOCUS_XP); gem(state, day, GEMS.focus);
  return true;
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
  if (golden && correct) gem(state, day, GEMS.golden);
  return { xp, combo: correct && !hinted ? g.combo : 0, golden: !!(golden && correct), won: settle(state, day) };
}
/** 오늘 분량을 끝냈을 때. 보너스는 하루에 한 번이다. */
export function clear(state, day) {
  if (state.game.clears[day]) return;
  state.game.clears[day] = 1; add(state, day, CLEAR_XP); gem(state, day, GEMS.clear);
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
  const g = state.game, me = mateOf(state);
  if (g.shown === key) return [];
  const { level } = levelOf(me.xp), month = day.slice(0, 7), n = monthDays(state, month), medal = medalFor(n), first = !g.shown.startsWith(day), out = [{ type: 'points' }];
  if (first) out.push({ type: 'trophy', n: clearCount(state) });
  if (medal && g.medals[month] !== medal.tier) out.push({ type: 'medal', medal, n, gems: GEMS.medal[medal.tier], month: +day.slice(5, 7) });
  if (level > me.seen) out.push({ type: 'level', level, gems: GEMS.level * (level - me.seen), items: ITEMS.filter((x) => x.level > me.seen && x.level <= level) });
  const info = MATES.find((m) => m.id === g.mate), stage = stageAt(level);
  if (info.dino && stage > stageAt(me.seen)) out.push({ type: 'evolve', from: stageAt(me.seen), stage, name: info.names[stage], about: info.abouts[stage], gems: GEMS.evolve });
  return out;
}
/** 중간에 그만할 때 보여 줄 레벨 업과 진화. 오늘 분량을 끝냈을 때의 보상은 남겨 둔다. */
export const grown = (state, day) => rewards(state, day, null).filter((r) => r.type === 'level' || r.type === 'evolve');
export function seenRewards(state, list, day, key) {
  const g = state.game, me = mateOf(state);
  g.shown = key;
  for (const r of list) {
    if (r.gems) gem(state, day, r.gems);
    if (r.type === 'medal') g.medals[day.slice(0, 7)] = r.medal.tier;
    if (r.type === 'level') { me.seen = r.level; const mine = { ...me.wear }; for (const x of r.items) if (x.slot !== 'color' && !mine[x.slot]) me.wear[x.slot] = x.id; } // 비어 있던 자리에는 가장 새것을 입힌다
  }
}
