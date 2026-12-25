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
  const t = normalize(typed), e = normalize(expected);
  if (t === e) return 'correct';
  if (t && t === normalize(headword)) return 'form';
  if (e.length >= 3 && offByOne(t, e)) return 'close';
  return 'wrong';
}

export const heard = (transcripts, expected) => {
  const e = normalize(expected);
  return transcripts.some((x) => ` ${normalize(x)} `.includes(` ${e} `));
};
