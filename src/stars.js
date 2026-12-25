// 별표 문장. 문장을 통째로 적어 두므로 단어장이 바뀌어도 남는다. 복습 일정과는 따로 논다.
const text = (x) => x.pre + x.answer + x.post;
export const findStar = (state, id, ex) => state.stars.find((s) => s.id === id && text(s) === text(ex));
/** 별표를 켜거나 끈다. 켜졌으면 true */
export function toggleStar(state, id, ex, today) {
  const s = findStar(state, id, ex);
  if (s) { state.stars = state.stars.filter((x) => x !== s); return false; }
  state.stars.unshift({ id, pre: ex.pre, answer: ex.answer, post: ex.post, ko: ex.ko ?? '', at: today, n: 0 });
  return true;
}
/** 덜 연습한 문장부터 max개를 뽑는다. 연습 횟수가 같으면 순서를 섞는다. */
export function starQueue(state, has, max = 20, random = Math.random) {
  return state.stars.filter((s) => has(s.id)).map((s) => [s, random()]).sort((a, b) => a[0].n - b[0].n || a[1] - b[1]).slice(0, max).map(([s]) => s);
}
