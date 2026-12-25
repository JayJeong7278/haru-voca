// 영한 사전. 파일이 크므로 처음 쓸 때 한 번 받아 따로 보관한다. 자료를 바꾸면 파일 이름의 숫자를 올린다.
const FILE = './words/dict-1.txt', STORE = 'haru-dict-1';

/** 줄 형식:  단어|뜻;뜻|[단어]가 든 예문   또는  변화형>원형 */
export function parseDict(text) {
  const words = new Map(), forms = new Map();
  for (const line of text.split('\n')) {
    if (!line || line[0] === '#') continue;
    const at = line.indexOf('>');
    if (at > 0 && !line.includes('|')) { forms.set(line.slice(0, at), line.slice(at + 1)); continue; }
    const [word, means, ex = ''] = line.split('|');
    words.set(word, { word, means: means.split(';'), ex });
  }
  return { words, forms, list: [...words.values()] };
}
/** 변화형에서 원형 후보를 만든다. */
export function bases(w) {
  const out = [], cut = (end, ...to) => { if (w.endsWith(end) && w.length - end.length >= 2) for (const t of to) out.push(w.slice(0, -end.length) + t); };
  cut('ies', 'y'); cut('es', '', 'e'); cut('s', ''); cut('ied', 'y'); cut('ed', '', 'e'); cut('ing', '', 'e'); cut('er', '', 'e'); cut('est', '', 'e'); cut('ier', 'y'); cut('iest', 'y');
  const m = w.match(/^(.*)([b-df-hj-np-tv-z])\2(ed|ing|er|est)$/);
  if (m) out.push(m[1] + m[2]);
  cut("'s", ''); cut('ily', 'y'); cut('ly', '', 'le');
  return out;
}
/** 단어 하나를 찾는다. 변화형이면 원형을 돌려준다. */
export function lookup(dict, raw) {
  const w = raw.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/^[^a-z]+|[^a-z]+$/g, '');
  if (!w) return null;
  return dict.words.get(w) ?? dict.words.get(dict.forms.get(w)) ?? bases(w).map((b) => dict.words.get(b)).find(Boolean) ?? null;
}
/** 검색어에 맞는 단어들. 영어면 원형과 앞글자가 같은 단어, 한글이면 뜻이 같은 단어 먼저. */
export function search(dict, raw, max = 30) {
  const s = raw.trim().toLowerCase().replace(/[’‘]/g, "'");
  if (s.length < (/[가-힣]/.test(s) ? 1 : 2)) return [];
  if (/[가-힣]/.test(s)) {
    const same = dict.list.filter((e) => e.means.includes(s));
    return [...same, ...(s.length > 1 ? dict.list.filter((e) => !same.includes(e) && e.means.some((m) => m.startsWith(s))) : [])].slice(0, max);
  }
  const hit = lookup(dict, s), near = dict.list.filter((e) => e !== hit && e.word.startsWith(s)).sort((a, b) => a.word.length - b.word.length);
  return [...(hit ? [hit] : []), ...near].slice(0, max);
}

let loading = null;
export let dict = null;
export function loadDict() {
  loading ??= (async () => {
    const cache = await globalThis.caches?.open(STORE).catch(() => null);
    let r = await cache?.match(FILE);
    if (!r) {
      r = await fetch(FILE);
      if (!r.ok) throw new Error('dict');
      await cache?.put(FILE, r.clone()).catch(() => {});
    }
    return (dict = parseDict(await r.text()));
  })();
  loading.catch(() => { loading = null; }); // 실패하면 다음에 다시 받는다
  return loading;
}
