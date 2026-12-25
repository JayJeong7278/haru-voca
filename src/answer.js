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

/** 여러 단어 정답을 입력할 때 단어 단위로 커서를 옮긴다. 한 단어를 다 채우면 다음 단어로 넘어간다. */
export function editTyped(typed, key, expected) {
  const words = expected.split(' '), parts = typed.split(' '), i = parts.length - 1;
  const full = (n) => n < words.length - 1 && parts[n].length >= words[n].length;
  if (key === 'back') {
    // 자동으로 넘어온 빈 단어에서는 앞 단어의 글자까지 지운다
    if (parts[i] === '' && i > 0 && full(i - 1)) return typed.slice(0, -2);
    return typed.slice(0, -1);
  }
  if (key === ' ') return i < words.length - 1 && parts[i] ? `${typed} ` : typed;
  if (typed.length >= expected.length + 6) return typed;
  parts[i] += key;
  return parts.join(' ') + (full(i) ? ' ' : '');
}
