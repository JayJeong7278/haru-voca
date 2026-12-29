export const normalize = (s) => s.toLowerCase().replace(/[‘’`´]/g, "'").replace(/[~.,!?;:"“”]/g, ' ')
  .replace(/\s+/g, ' ').trim();

/** 한 글자 추가·누락·오타 또는 이웃 글자 순서 바뀜이면 true */
export function offByOne(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    return a.slice(i + 1) === b.slice(i + 1)
      || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/** 'correct' | 'form'(단어는 맞고 형태만 다름) | 'close' | 'wrong' */
export function check(typed, expected, headword) {
  // 띄어쓰기 실수는 틀린 것으로 보지 않는다
  const flat = (s) => normalize(s).replaceAll(' ', '');
  const t = flat(typed), e = flat(expected);
  if (t === e) return 'correct';
  if (t && t === flat(headword)) return 'form';
  if (e.length >= 3 && offByOne(t, e)) return 'close';
  return 'wrong';
}

export const heard = (transcripts, expected) => {
  const e = normalize(expected);
  return transcripts.some((x) => ` ${normalize(x)} `.includes(` ${e} `));
};

/** 단어별 입력 칸. fresh는 틀린 채로 채워진 칸에 막 돌아왔다는 뜻이고, 이때 글자를 치면 새로 쓴다. */
export const newSlots = (expected) => ({ slots: expected.split(' ').map(() => ''), at: 0, fresh: false });
export const slotOk = (s, i, expected) => s.slots[i] !== '' && normalize(s.slots[i]) === normalize(expected.split(' ')[i]);
export const slotText = (s) => s.slots.filter(Boolean).join(' ');
const open = (s, expected) => s.slots.map((_, i) => i).filter((i) => !slotOk(s, i, expected));

/** 한 글자 입력. 맞힌 단어는 잠기고, 커서는 아직 못 맞힌 칸으로만 움직인다. */
export function editSlots(s, key, expected) {
  const words = expected.split(' '), slots = [...s.slots], left = open(s, expected);
  let { at } = s;
  const put = (v) => { slots[at] = v; };
  const move = (to) => ({ slots, at: to, fresh: slots[to] !== '' });
  if (key === 'back') {
    if (slots[at] === '' || slotOk(s, at, expected)) {
      const prev = left.filter((i) => i < at).at(-1);
      if (prev === undefined) return s;
      at = prev;
    }
    put(slots[at].slice(0, -1));
    return { slots, at, fresh: false };
  }
  if (key === ' ') {
    const to = left.find((i) => i > at);
    return slots[at] && !s.fresh && to !== undefined ? move(to) : s;
  }
  const old = s.fresh ? '' : slots[at];
  if (old.length >= words[at].length + 6) return s;
  put(old + key);
  const next = { slots, at, fresh: false }, rest = open(next, expected), after = rest.find((i) => i > at);
  if (slotOk(next, at, expected)) return rest.length ? move(after ?? rest[0]) : next;
  return slots[at].length >= words[at].length && after !== undefined ? move(after) : next;
}
/** 맞힌 단어만 남기고 첫 빈칸으로 간다 */
export function keepCorrect(s, expected) {
  const slots = s.slots.map((x, i) => (slotOk(s, i, expected) ? x : ''));
  return { slots, at: Math.max(0, slots.indexOf('')), fresh: false };
}

/** 절반 이상 맞게 쓴 단어에서 맞은 글자의 자리. 순서가 맞는 글자만 치고, 절반이 안 되거나 짧은 단어면 null */
export function rightLetters(typed, word) {
  const a = [...normalize(typed).replaceAll(' ', '')], b = [...word.toLowerCase().replace(/[‘’]/g, "'")], n = a.length, m = b.length;
  const letter = b.map((c) => /\p{L}/u.test(c)), size = letter.filter(Boolean).length;
  if (size < 4 || !n) return null;
  const len = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) len[i][j] = a[i] === b[j] ? 1 + len[i + 1][j + 1] : Math.max(len[i + 1][j], len[i][j + 1]);
  const on = b.map((_, j) => !letter[j]);
  for (let i = 0, j = 0; i < n && j < m;) if (a[i] === b[j]) { on[j] = true; i++; j++; } else if (len[i + 1][j] > len[i][j + 1]) i++; else j++;
  const hit = on.filter((x, j) => x && letter[j]).length;
  return hit < size && hit * 2 >= Math.max(n, size) ? on : null;
}
