// 듣기 문제: 문장을 듣고 빈칸을 채운다. 이미 배운 단어의 복습에만 섞는다.
import { hash } from './game.js';
const EVERY = { off: 0, some: 5, often: 2 };
/** 이번 문제를 듣기로 낼지. 같은 날 같은 단어면 나갔다 와도 그대로다. */
export function isListen({ listen = 'some', listenOff }, day, { id, kind, golden }) {
  const n = EVERY[listen] ?? EVERY.some;
  return n > 0 && kind === 'review' && !golden && listenOff !== day && hash(`${id}~${day}`) % n === 0;
}
/** 듣기 연습에 낼 배운 단어. 자주 잊은 단어가 조금 더 잘 나온다. */
export function listenQueue(state, words, max = 10, random = Math.random) {
  return words.map((w) => [w, state.cards[w.id]]).filter(([w, c]) => c?.seen > 0 && w.examples.length)
    .map(([w, c]) => [w, random() ** (1 / (1 + Math.min(c.lapses, 4)))]).sort((a, b) => b[1] - a[1]).slice(0, max)
    .map(([w]) => ({ type: 'write', id: w.id, listen: true, ex: w.examples[Math.floor(random() * w.examples.length)] }));
}
