import { newState } from './srs.js';
const KEY = 'vocab.v1', BROKEN = 'vocab.broken';

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
export function validate(s) {
  if (!isObj(s) || s.version !== 1 || !isObj(s.cards) || (s.level && !Number.isFinite(s.level.v)) || (s.tests && !(Array.isArray(s.tests) && s.tests.every((x) => isObj(x) && typeof x.date === 'string' && [x.size, x.lo, x.hi].every((n) => n > 0) && Array.isArray(x.words)))) || !isObj(s.history) || !Array.isArray(s.custom)
    || !isObj(s.today) || !Array.isArray(s.today.retry) || !Array.isArray(s.today.reviewed) || !Array.isArray(s.today.news)
    || !Object.values(s.cards).every((c) => isObj(c) && typeof c.due === 'string' && Number.isFinite(c.interval))
    || !s.custom.every((w) => isObj(w) && typeof w.word === 'string' && Array.isArray(w.examples))) {
    throw new Error('학습 기록 형식이 아닙니다.');
  }
  const base = newState(s.created);
  return { ...base, ...s, settings: { ...base.settings, ...s.settings } };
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
