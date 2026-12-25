import { firstsFrom, newState } from './srs.js';
const KEY = 'vocab.v1', BROKEN = 'vocab.broken';

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
export function validate(s) {
  if (!isObj(s) || s.version !== 1 || !isObj(s.cards) || (s.level && !Number.isFinite(s.level.v)) || (s.firsts && !isObj(s.firsts)) || (s.wanted && !Array.isArray(s.wanted))
    || (s.stars && !(Array.isArray(s.stars) && s.stars.every((x) => isObj(x) && ['id', 'pre', 'answer', 'post', 'ko'].every((k) => typeof x[k] === 'string')))) || !isObj(s.history) || !Array.isArray(s.custom)
    || !isObj(s.today) || !Array.isArray(s.today.retry) || !Array.isArray(s.today.reviewed) || !Array.isArray(s.today.news)
    || !Object.values(s.cards).every((c) => isObj(c) && typeof c.due === 'string' && Number.isFinite(c.interval))
    || !s.custom.every((w) => isObj(w) && typeof w.word === 'string' && Array.isArray(w.examples))) {
    throw new Error('학습 기록 형식이 아닙니다.');
  }
  const base = newState(s.created);
  const { tests, ...rest } = s; // 없어진 시험 방식 측정의 기록
  if (s.settings?.topics && !(Array.isArray(s.settings.topics) && s.settings.topics.length)) delete s.settings.topics;
  return { ...base, ...rest, firsts: s.firsts ?? firstsFrom(s.cards), settings: { ...base.settings, ...s.settings } };
}
export function load(storage = localStorage) {
  const raw = storage.getItem(KEY);
  if (!raw) return { state: newState(), broken: false };
  try { return { state: validate(JSON.parse(raw)), broken: false }; }
  catch {
    storage.setItem(BROKEN, raw); // 복구할 수 있도록 원본 보존
    return { state: newState(), broken: true };
  }
}
export const save = (state, storage = localStorage) => storage.setItem(KEY, JSON.stringify(state));
