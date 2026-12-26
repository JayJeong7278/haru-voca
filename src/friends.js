// 친구 리그. 별명, 주간 점수, 연속 학습일, 캐릭터만 서버에 올린다. 학습 기록은 올리지 않는다.
import { addDays, streak } from './srs.js';
import { ITEMS, MATES, monday, stageOf } from './game.js';
import { FIRE } from './fire.js';

const KEY = 'haru.friends', ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', CAP = 50000; // 헷갈리는 I, O, 0, 1은 뺐다
export const ready = () => !!(FIRE.project && FIRE.key);
export const newCode = (bytes = crypto.getRandomValues(new Uint8Array(8))) => [...bytes].map((b) => ABC[b % 32]).join('');
/** 적거나 붙여 넣은 글에서 초대 코드를 찾는다. 초대 주소를 통째로 넣어도 된다. */
export function codeIn(text) {
  const s = String(text ?? '').toUpperCase(), x = (/[?&]JOIN=([^&#\s]+)/.exec(s)?.[1] ?? s).replace(/[\s-]/g, '');
  return x.length === 8 && [...x].every((c) => ABC.includes(c)) ? x : '';
}
export const showCode = (c) => `${c.slice(0, 4)}-${c.slice(4)}`;
export const cleanNick = (s) => [...String(s ?? '').replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 8).join('').slice(0, 10);

/** 서버에 올릴 내 모습 */
export function card(state, day, nick) {
  const week = monday(day), sum = (from) => { let n = 0; for (let i = 0; i < 7; i++) n += state.game.days[addDays(from, i)] ?? 0; return Math.min(CAP, Math.max(0, Math.round(n))); };
  const id = state.game.mate;
  return { nick, kind: id, stage: stageOf(state, id), wear: Object.values(state.game.mates[id].wear).filter(Boolean).join(','), week, xp: sum(week), prev: sum(addDays(week, -7)), streak: Math.min(20000, streak(state, day)) };
}
/** 남이 올린 값이라 아는 캐릭터와 옷만 받아들인다. */
export function look({ kind, stage, wear }) {
  const m = MATES.find((x) => x.id === kind) ?? MATES[0], on = {};
  for (const id of String(wear ?? '').split(',')) { const x = ITEMS.find((i) => i.id === id); if (x) on[x.slot] = x.id; }
  return { kind: m.id, stage: m.dino ? Math.min(2, Math.max(0, stage | 0)) : 0, wear: on };
}
/** 순위. 이번 주에 아직 들어오지 않은 사람은 0점이고, 4주 넘게 쉰 사람은 뺀다. */
export function board(rows, uid, mine, day) {
  const week = monday(day), last = addDays(week, -7);
  const all = rows.filter((r) => r.uid !== uid && r.week >= addDays(week, -28)).concat({ ...mine, uid })
    .map((r) => ({ ...r, xp: r.week === week ? r.xp : 0, before: r.week === week ? r.prev : r.week === last ? r.xp : 0 }));
  const list = all.sort((a, b) => b.xp - a.xp || (a.uid === uid ? -1 : b.uid === uid ? 1 : a.nick < b.nick ? -1 : 1)), i = list.findIndex((r) => r.uid === uid);
  for (const r of list) r.rank = 1 + list.filter((x) => x.xp > r.xp).length;
  const top = list.reduce((a, r) => (r.before > (a?.before ?? 0) ? r : a), null);
  const above = list.slice(0, i).findLast((r) => r.xp > list[i].xp) ?? null;
  return { list, rank: list[i].rank, above, gap: above ? above.xp - list[i].xp + 1 : 0, winner: list.length > 1 ? top : null, left: 7 - Math.round((Date.parse(day) - Date.parse(week)) / 864e5) };
}

// ── 서버 ──
export class FriendError extends Error { constructor(kind) { super(kind); this.kind = kind; } }
let me = null, busy = null;
try { me = JSON.parse(localStorage.getItem(KEY)); } catch { /* 깨졌으면 처음부터 */ }
const put = (x) => { me = { ...me, ...x }; localStorage.setItem(KEY, JSON.stringify(me)); };
export const mine = () => (me?.code ? me : null);
export const setSeen = (rows) => put({ rows, seen: Date.now() });

export async function post(url, body, token, method = 'POST') {
  let r;
  try {
    r = await fetch(url, { method, keepalive: true, signal: AbortSignal.timeout(12000), headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  } catch { throw new FriendError('offline'); }
  const j = await r.json().catch(() => ({}));
  if (r.ok) return j;
  const why = `${j.error?.message ?? ''} ${j.error?.status ?? ''}`;
  throw new FriendError(r.status === 404 || /NOT_FOUND|No document/.test(why) && !/USER_NOT_FOUND/.test(why) ? 'missing' : /TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED|INVALID_REFRESH/.test(why) ? 'lost' : r.status === 429 ? 'full' : r.status === 403 ? 'denied' : 'server');
}
/** 가입 없이 이 기기만의 번호를 받는다. 한 시간마다 열쇠를 새로 받는다. */
export async function token() {
  if (me?.token && me.until > Date.now() + 60000) return me.token;
  busy ??= (async () => {
    if (me?.refresh) {
      const r = await post(`${FIRE.token}/v1/token?key=${FIRE.key}`, { grant_type: 'refresh_token', refresh_token: me.refresh });
      put({ token: r.id_token, refresh: r.refresh_token, until: Date.now() + r.expires_in * 1000 });
    } else {
      const r = await post(`${FIRE.auth}/v1/accounts:signUp?key=${FIRE.key}`, { returnSecureToken: true });
      put({ uid: r.localId, token: r.idToken, refresh: r.refreshToken, until: Date.now() + r.expiresIn * 1000 });
    }
    return me.token;
  })().finally(() => { busy = null; });
  try { return await busy; } catch (e) { if (e.kind === 'lost') forget(true); throw e; }
}
function forget(all) { if (all) me = null; else if (me) { const { uid, token: t, refresh, until, nick } = me; me = { uid, token: t, refresh, until, nick }; } localStorage.setItem(KEY, JSON.stringify(me)); }
export const uid = async () => { await token(); return me.uid; };
export const root = () => `projects/${FIRE.project}/databases/(default)/documents`;
export const pack = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v }]));
const open = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, 'integerValue' in v ? +v.integerValue : v.stringValue ?? v.timestampValue]));
const write = (path, data, more) => ({ update: { name: `${root()}/${path}`, fields: pack(data) }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }], ...more });
export const commit = async (writes) => post(`${FIRE.db}/v1/${root()}:commit`, { writes }, await token());
const get = async (path) => post(`${FIRE.db}/v1/${root()}/${path}`, null, await token(), 'GET');

export async function create(name, data) {
  await token();
  const code = newCode();
  await commit([write(`leagues/${code}`, { name, owner: me.uid }, { currentDocument: { exists: false } }), write(`leagues/${code}/members/${me.uid}`, data)]);
  put({ code, name, owner: true, nick: data.nick, sent: JSON.stringify(data), rows: [], seen: 0 });
}
/** 초대 코드의 리그 이름 */
export async function peek(code) { return open((await get(`leagues/${code}`)).fields).name; }
export async function join(code, data) {
  const l = open((await get(`leagues/${code}`)).fields), old = mine()?.code;
  await commit([write(`leagues/${code}/members/${me.uid}`, data), ...(old && old !== code ? [{ delete: `${root()}/leagues/${old}/members/${me.uid}` }] : [])]);
  put({ code, name: l.name, owner: l.owner === me.uid, nick: data.nick, sent: JSON.stringify(data), rows: [], seen: 0 });
}
/** 바뀐 것이 있을 때만 올린다. 내보내진 사람이 다시 생기지 않도록 이미 있을 때만 고친다. */
export async function send(data) {
  const s = JSON.stringify(data), code = mine()?.code;
  if (!code || me.sent === s) return;
  try { await commit([write(`leagues/${code}/members/${me.uid}`, data, { currentDocument: { exists: true } })]); }
  catch (e) { if (e.kind === 'missing' && mine()?.code === code) { forget(); throw new FriendError('out'); } throw e; }
  if (mine()?.code === code) put({ sent: s, nick: data.nick });
}
export async function load() {
  const code = mine()?.code, out = [];
  if (!code) return [];
  try {
    for (let page = '', i = 0; i < 3; i++) {
      const r = await get(`leagues/${code}/members?pageSize=100${page && `&pageToken=${encodeURIComponent(page)}`}`);
      for (const d of r.documents ?? []) out.push({ uid: d.name.split('/').pop(), ...open(d.fields) });
      if (!(page = r.nextPageToken)) break;
    }
  } catch (e) {
    if (e.kind !== 'denied') throw e;
    try { await get(`leagues/${code}/members/${me.uid}`); } catch (x) { if (x.kind === 'missing') { forget(); throw new FriendError('out'); } }
    throw e;
  }
  if (mine()?.code === code) setSeen(out);
  return out;
}
export async function kick(uid) { await commit([{ delete: `${root()}/leagues/${mine().code}/members/${uid}` }]); setSeen(me.rows.filter((r) => r.uid !== uid)); }
export async function leave() { await commit([{ delete: `${root()}/leagues/${mine().code}/members/${me.uid}` }]); forget(); }
