// 어휘력 측정. 사용 빈도 순위가 매겨진 단어를 난이도를 맞춰 가며 묻고, 아는 단어 수를 추정한다.
// 비교 기준: BRAVE 영어 어휘력 검사의 비원어민 응시자 279,000명 분포 (https://www.myvocab.info/en/results)
export const TEST_LEN = 40;
const REF = [[-0.6745, 3200], [0, 5500], [0.6745, 8600], [1.2816, 12300]].map(([z, v]) => [z, Math.log(v)]);
const TOP = 19000, SLOPE = 2.5, SLIP = 0.03, TRUST = 0.6;

export function parseTest(text) {
  return text.split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => {
    const [word, pos, meaning, rank, group = ''] = l.split('|');
    return { word, pos, meaning, rank: +rank, group: group ? group.split(',') : [] };
  });
}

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

/** answers: [{rank, correct, skipped}] → 아는 단어 수의 추정값과 범위(80%) */
export function estimate(answers) {
  let sum = 0;
  // 모를 때 찍는 사람인지 '모르겠어요'를 누르는 사람인지 보고, 찍어서 맞힌 몫을 그만큼 뺀다
  const skips = answers.filter((a) => a.skipped).length, wrongs = answers.filter((a) => !a.correct && !a.skipped).length / 0.75;
  const guess = (0.25 * (wrongs + 0.5)) / (wrongs + skips + 1.5);
  const w = GRID.map(({ t, size }) => {
    let lp = -0.5 * (zOf(size) / 1.6) ** 2; // 처음에는 분포 가운데쯤으로 약하게만 가정한다
    for (const a of answers) {
      const k = knows(a.rank, t) * (1 - SLIP);
      lp += TRUST * Math.log(a.correct ? k + (1 - k) * guess : 1 - k); // 실제 어휘는 순위대로만 쌓이지 않으므로 확신을 줄인다
    }
    return lp;
  });
  const top = Math.max(...w), p = w.map((x) => { const e = Math.exp(x - top); sum += e; return e; });
  const at = (q) => { let c = 0; for (let i = 0; i < p.length; i++) { c += p[i] / sum; if (c >= q) return GRID[i]; } return GRID.at(-1); };
  const mid = at(0.5);
  return { t: mid.t, size: mid.size, lo: at(0.1).size, hi: at(0.9).size };
}

const shuffle = (a, rnd) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];

/** 지금 추정한 실력 근처의 단어를 고른다. 지난번에 나온 단어는 되도록 피한다. */
export function nextItem(items, answers, recent = [], rnd = Math.random) {
  const used = new Set(answers.map((a) => a.word)), old = new Set(recent);
  const target = estimate(answers).t * [1, 0.6, 1.5][answers.length % 3];
  const gap = (x) => Math.abs(Math.log(x.rank / target)) + (old.has(x.word) ? 0.7 : 0);
  return pick(items.filter((x) => !used.has(x.word)).sort((a, b) => gap(a) - gap(b)).slice(0, 6), rnd);
}
/** 정답과, 난이도가 비슷하고 뜻이 다른 같은 품사의 보기 3개 */
export function choices(items, item, rnd = Math.random) {
  const out = [item];
  const near = items.filter((x) => x.pos === item.pos && x !== item).sort((a, b) => Math.abs(Math.log(a.rank / item.rank)) - Math.abs(Math.log(b.rank / item.rank)));
  for (const x of shuffle(near.slice(0, 24), rnd)) {
    if (out.length < 4 && !out.some((o) => o.group.some((g) => x.group.includes(g)))) out.push(x);
  }
  return shuffle(out.map((x) => x.meaning), rnd);
}
