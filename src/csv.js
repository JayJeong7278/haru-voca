import { userSentence } from './words.js';

export function decode(buffer) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer); }
  catch { return new TextDecoder('euc-kr').decode(buffer); } // 한국어 엑셀 기본 CSV
}

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
}

const toDay = (s) => {
  const m = s?.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null;
};
const key = (w, m) => `${w.toLowerCase()}|${m}`;
let serial = 0;
export const customId = () => `my:${Date.now().toString(36)}${(serial++).toString(36)}`;

/** state를 직접 바꾸고 {added, progress, skipped}를 돌려준다. 이미 있는 학습 기록은 덮어쓰지 않는다. */
export function importRows(state, words, rows, today) {
  if (!rows.length) return { added: 0, progress: 0, skipped: 0 };
  const hasHead = rows[0].includes('단어');
  const head = hasHead ? rows[0] : ['단어', '뜻', '예문', '번역'];
  const known = new Map(words.map((w) => [key(w.word, w.meaning), w.id]));
  const ids = new Set(words.map((w) => w.id)), nth = {};
  const review = (word) => { const n = nth[word] = (nth[word] ?? 0) + 1, id = `enr:${word}${n > 1 ? `~${n}` : ''}`; return ids.has(id) ? id : undefined; };
  const res = { added: 0, progress: 0, skipped: 0 };
  for (const r of hasHead ? rows.slice(1) : rows) {
    const get = (n) => r[head.indexOf(n)] ?? '';
    const word = get('단어'), meaning = get('뜻');
    if (!word || !meaning) { res.skipped++; continue; }
    const due = toDay(get('다음 복습일'));
    let id = known.get(key(word, meaning)), touched = false;
    if (!id && due) id = review(word); // 뜻풀이가 달라도 복습하던 단어면 기본 단어로 잇는다
    if (!id) {
      const ex = userSentence(word, get('예문'), get('번역'));
      id = customId();
      state.custom.push({ id, lang: 'en', word, meaning, pron: '', examples: ex ? [ex] : [] });
      known.set(key(word, meaning), id);
      res.added++; touched = true;
    }
    if (due && !state.cards[id]) {
      const num = (n, d) => { const v = parseInt(get(n), 10); return Number.isFinite(v) && v >= 0 ? v : d; };
      state.cards[id] = { interval: Math.max(1, num('간격(일)', 1)), due, seen: num('학습 횟수', 0), lapses: num('잊은 횟수', 0), known: false };
      res.progress++; touched = true;
    }
    if (!touched) res.skipped++;
  }
  return res;
}
