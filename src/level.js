// 어휘력 추정. 따로 시험을 보지 않고, 처음 만난 새 단어를 알고 있었는지로 아는 단어 수를 추정한다.
// 비교 기준: BRAVE 영어 어휘력 검사의 비원어민 응시자 279,000명 분포 (https://www.myvocab.info/en/results)
export const MIN_WORDS = 20;
const RECENT = 150; // 실력이 느는 것을 따라가도록 최근에 만난 단어만 본다
const REF = [[-0.6745, 3200], [0, 5500], [0.6745, 8600], [1.2816, 12300]].map(([z, v]) => [z, Math.log(v)]);
// SLIP: 알지만 못 쓰는 비율. TRUST: 어휘가 빈도순으로만 쌓이지 않는 만큼 확신을 줄인다.
const TOP = 19000, SLOPE = 2.5, SLIP = 0.08, TRUST = 0.6;

const knows = (rank, t) => 1 / (1 + (rank / t) ** SLOPE);
/** t: 절반쯤 아는 순위. 그때 아는 단어 수는 순위별 확률의 합이다. */
export function sizeOf(t) {
  let n = 0;
  for (let r = 50; r < TOP; r += 100) n += knows(r, t) * 100;
  return n;
}
const GRID = Array.from({ length: 121 }, (_, i) => { const t = 300 * (100 ** (i / 120)); return { t, size: sizeOf(t) }; });

export function zOf(size) {
  const x = Math.log(size);
  let i = REF.findIndex(([, v]) => x <= v);
  i = i < 0 ? REF.length - 1 : Math.max(1, i);
  const [z0, a] = REF[i - 1], [z1, b] = REF[i];
  return z0 + ((x - a) / (b - a)) * (z1 - z0);
}
/** 비원어민 중 상위 몇 %인지. 1~99. */
export function topPercent(size) {
  const z = Math.abs(zOf(size)), k = 1 / (1 + 0.2316419 * z);
  const tail = 0.39894228 * Math.exp((-z * z) / 2) * k * (0.31938153 + k * (-0.356563782 + k * (1.781477937 + k * (-1.821255978 + k * 1.330274429))));
  return Math.min(99, Math.max(1, Math.round((zOf(size) > 0 ? tail : 1 - tail) * 100)));
}

/** answers: [{rank, known}] → 아는 단어 수의 추정값과 범위(80%) */
export function estimate(answers) {
  const w = GRID.map(({ t, size }) => answers.reduce((lp, a) => {
    const k = knows(a.rank, t) * (1 - SLIP);
    return lp + TRUST * Math.log(a.known ? k : 1 - k);
  }, -0.5 * (zOf(size) / 1.6) ** 2)); // 처음에는 분포 가운데쯤으로 약하게만 가정한다
  const top = Math.max(...w), p = w.map((x) => Math.exp(x - top)), sum = p.reduce((a, b) => a + b);
  const at = (q) => { let c = 0; for (let i = 0; i < p.length; i++) { c += p[i] / sum; if (c >= q) return Math.round(GRID[i].size); } return Math.round(GRID.at(-1).size); };
  return { size: at(0.5), lo: at(0.1), hi: at(0.9) };
}
/** 학습 기록으로 추정한다. 단어가 모자라면 need에 더 필요한 수가 들어간다. */
export function vocabulary(state, byId) {
  const seen = Object.entries(state.firsts).map(([id, known]) => ({ rank: byId.get(id)?.rank, known: !!known })).filter((a) => a.rank);
  if (seen.length < MIN_WORDS) return { n: seen.length, need: MIN_WORDS - seen.length };
  return { n: seen.length, need: 0, ...estimate(seen.slice(-RECENT)) };
}
