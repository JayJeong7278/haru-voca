import { firstsFrom, newState } from './srs.js';
import { MATES, blankGame, eggOk, fromHistory, upgrade } from './game.js';
const KEY = 'vocab.v1', BROKEN = 'vocab.broken';

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const matesOk = (g) => !g.mates || (isObj(g.mates) && Number.isFinite(g.gems) && isObj(g.mates[g.mate]) && Object.entries(g.mates).every(([id, m]) => MATES.some((x) => x.id === id) && isObj(m) && Number.isFinite(m.xp) && Number.isFinite(m.seen) && isObj(m.wear)));
/** 게임 기록이 없거나 깨졌으면 학습 기록에서 다시 만든다. 학습 기록까지 버리지는 않는다. */
const gameOf = (s) => (isObj(s.game) && Number.isFinite(s.game.xp) && ['days', 'clears', 'medals'].every((k) => isObj(s.game[k])) && matesOk(s.game) && typeof s.game.shown === 'string' ? { ...blankGame(), ...upgrade(s.game), egg: eggOk(s.game.egg) ? s.game.egg : null } : fromHistory(s.history));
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
  if (rest.focus && !(isObj(rest.focus) && Object.values(rest.focus).every((f) => isObj(f) && Number.isFinite(f.ok) && typeof f.last === 'string'))) delete rest.focus;
  if (!(isObj(rest.guard) && Number.isInteger(rest.guard.n) && rest.guard.n >= 0 && isObj(rest.guard.days))) delete rest.guard;
  return { ...base, ...rest, game: gameOf(s), firsts: s.firsts ?? firstsFrom(s.cards), settings: { ...base.settings, ...s.settings } };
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
