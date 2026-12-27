// 사용 인원 세기. 이 기기의 무작위 번호로 처음 쓴 날과 마지막에 쓴 날만 남긴다. 친구 리그의 번호나 별명과는 이어지지 않는다.
import { addDays } from './srs.js';
import { monday } from './game.js';
import { FIRE } from './fire.js';
import { commit, pack, post, ready, root, token, uid } from './friends.js';

const KEY = 'haru.count', OWNER = 'haru.owner';
/** 개발용 컴퓨터에서 연 것은 세지 않는다. */
export const counting = () => ready() && (!!globalThis.ForestApp || location.hostname.endsWith('.github.io') || !!FIRE.test);
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const keep = (x) => localStorage.setItem(KEY, JSON.stringify(x));
export const newId = (bytes = crypto.getRandomValues(new Uint8Array(24))) => [...bytes].map((b) => 'abcdefghijklmnopqrstuvwxyz012345'[b % 32]).join('');
/** 오늘 보낼 내용. 오늘 이미 보냈거나 시계가 뒤로 갔으면 없다. */
export const visit = (old, day, id = newId) => (old.last >= day ? null : { id: old.id ?? id(), first: old.first ?? day, last: day });
export const told = () => !!read().told;
export const tell = () => keep({ ...read(), told: 1 });
const open = (writes) => post(`${FIRE.db}/v1/${root()}:commit`, { writes }); // 로그인 없이 보낸다
export async function count(day) {
  const old = read(), v = visit(old, day);
  if (!v || !old.told) return;
  if (!old.id) keep({ ...old, id: v.id }); // 보내다 끊겨도 같은 번호로 다시 보낸다
  await open([{ update: { name: `${root()}/uses/${v.id}`, fields: pack({ first: v.first, last: v.last }) } }]);
  keep({ ...read(), ...v });
}
/** 세지 않기로 하면 서버에 남긴 것도 지운다. */
export async function uncount() { const { id } = read(); if (id) await open([{ delete: `${root()}/uses/${id}` }]); keep({ told: 1 }); }

// ── 주인만 보는 숫자 ──
export const isOwner = () => ready() && localStorage.getItem(OWNER) === '1';
export async function claim(key) { await commit([{ update: { name: `${root()}/owners/${await uid()}`, fields: pack({ key }) } }]); localStorage.setItem(OWNER, '1'); }
const how = async (...where) => {
  const f = where.map(([field, op, v]) => ({ fieldFilter: { field: { fieldPath: field }, op, value: { stringValue: v } } }));
  const r = await post(`${FIRE.db}/v1/${root()}:runAggregationQuery`, { structuredAggregationQuery: { aggregations: [{ alias: 'n', count: {} }], structuredQuery: { from: [{ collectionId: 'uses' }], ...(f.length && { where: f[0] }) } } }, await token());
  return +r[0].result.aggregateFields.n.integerValue;
};
export async function people(day) {
  const week = monday(day);
  const [all, today, thisWeek, month, fresh] = await Promise.all([how(), how(['last', 'GREATER_THAN_OR_EQUAL', day]), how(['last', 'GREATER_THAN_OR_EQUAL', week]), how(['last', 'GREATER_THAN_OR_EQUAL', addDays(day, -29)]), how(['first', 'GREATER_THAN_OR_EQUAL', week])]);
  return { all, today, week: thisWeek, month, fresh };
}
