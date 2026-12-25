import { bases } from './dict.js';
// 어원. 파일이 커서 처음 볼 때 읽는다. 글은 직접 썼고 웹스터 사전(1913, 저작권 만료)의 어원란과 대조했다.
export const LANG = { 라: '라틴어', 고: '고대 영어', 영: '영어', 그: '그리스어', 프: '프랑스어', 노: '노르드어', 게: '게르만어', 네: '네덜란드어', 이: '이탈리아어', 아: '아랍어', 스: '스페인어', 독: '독일어' };
const SKIP = new Set('a an the of to and or for by it its my your his her me you i is are be been one ones us as than so if not that this no do at'.split(' '));
const SMALL = new Set('in up out off away with on over down back under through across'.split(' '));

/** 줄 형식:  단어|말|뿌리 뜻+뿌리 뜻|설명   파생어=기준 단어|덧붙임   *숙어|유래 */
export function parseEtym(text) {
  const words = new Map(), notes = new Map(), kin = new Map();
  const tie = (key, w) => kin.set(key, [...(kin.get(key) ?? []), w]);
  for (const line of text.split('\n')) {
    if (!line || line[0] === '#') continue;
    const [head, ...rest] = line.split('|');
    if (head[0] === '*') { notes.set(head.slice(1).toLowerCase(), rest[0]); continue; }
    if (head.includes('=')) { const [word, base] = head.split('='); words.set(word.toLowerCase(), { word, base, more: rest[0] ?? '' }); continue; }
    const parts = rest[1].split(/\+|; /).map((p) => { const at = p.indexOf(' '); return { root: p.slice(0, at), means: p.slice(at + 1) }; });
    words.set(head.toLowerCase(), { word: head, from: LANG[rest[0]] ?? rest[0], parts, either: rest[1].includes('; '), why: rest[2] });
  }
  for (const [w, e] of words) {
    if (e.base) tie(`=${e.base}`, w);
    else {
      tie(`=${w}`, w);
      for (const p of e.parts) if (isRoot(p)) tie(rootKey(p), w);
    }
  }
  return { words, notes, kin };
}
const isRoot = (p) => !/^-|-$/.test(p.root) && !SKIP.has(p.root) && !SMALL.has(p.root) && p.root.length > 2;
// 꼴만 같고 뜻이 다른 뿌리는 뜻까지 붙여 가른다
const rootKey = (p) => (['latus', 'stinguere', 'jacere'].includes(p.root) ? `${p.root} ${p.means}` : p.root);

const lone = (E, w) => [w, ...bases(w), ...[/ness$/, /ment$/, /less$/, /ful$/, /able$/, /^un/, /^non-?/].filter((r) => r.test(w)).map((r) => w.replace(r, ''))].map((x) => E.words.get(x)).find(Boolean) ?? null;
/** 단어 하나의 어원. 파생어는 기준 단어의 풀이에 덧붙임을 얹는다. 없으면 null */
export function etymOf(E, raw) {
  const w = raw.trim().toLowerCase().replace(/[’‘]/g, "'"), hit = lone(E, w);
  if (!hit) return null;
  const base = hit.base ? E.words.get(hit.base) : hit;
  return { ...base, word: w, base: base.word.toLowerCase() === w ? '' : base.word, why: hit.more?.includes('→') ? hit.more : base.why, more: hit.more?.includes('→') ? '' : hit.more ?? '' };
}
/** 단어나 숙어의 어원. { note: 숙어 유래, items: 단어마다의 어원 } */
export function explain(E, raw) {
  const s = raw.toLowerCase().replaceAll('~', ' ').replace(/[?!.,]/g, '').replace(/\s+/g, ' ').trim(), note = E.notes.get(raw.toLowerCase()) ?? E.notes.get(s) ?? '';
  if (!s.includes(' ')) { const e = etymOf(E, s); return { note, items: e ? [e] : [] }; }
  const all = s.split(' ').filter((w) => !SKIP.has(w.replace(/'/g, ''))).map((w) => etymOf(E, w)).filter(Boolean);
  const main = all.filter((e) => !SMALL.has(e.word));
  const items = main.length > 1 || (note && main.length) ? main : all;
  return { note, items: items.filter((e, i) => items.findIndex((x) => x.word === e.word) === i) };
}
/** 뿌리가 같은 단어들. known에 있는 것(뜻을 보여 줄 수 있는 것)만 고른다. */
export function kinOf(E, e, known, max = 6) {
  const self = (e.base || e.word).toLowerCase(), out = new Set();
  for (const key of e.parts.filter(isRoot).map(rootKey)) for (const w of E.kin.get(key) ?? []) if (w !== self) out.add(w);
  for (const w of E.kin.get(`=${self}`) ?? []) out.add(w);
  out.delete(e.word);
  return [...out].filter((w) => known.has(w)).slice(0, max);
}

let loading = null;
export let etym = null;
export function loadEtym() {
  loading ??= fetch('./words/etym.txt').then((r) => { if (!r.ok) throw new Error('etym'); return r.text(); }).then((t) => (etym = parseEtym(t)));
  loading.catch(() => { loading = null; });
  return loading;
}
