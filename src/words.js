// 단어 파일 형식:  단어|뜻|빈칸은 [대괄호]인 문장|번역, 해당 뜻은 {중괄호}[|발음 표기|난이도 1~5|빈도 순위]
// 대화문은 ' // '로 A와 B를 나눈다.
// 바로 아래 줄이 + 로 시작하면 같은 단어의 추가 예문:  +문장|번역
const deck = (prefix, file, topic, name, about) => ({ prefix, lang: 'en', speech: 'en-US', file: `./words/${file}.txt`, topic, name, about });
/** topic이 같은 묶음은 설정에서 함께 켜고 끈다. */
export const DECKS = [
  deck('en', 'en', 'basic', '일상', '자주 쓰는 단어와 표현'),
  deck('enr', 'en-review', 'basic'),
  deck('toeic', 'toeic', 'toeic', '토익', '사무실, 주문, 안내문'),
  deck('toefl', 'toefl', 'toefl', '토플', '과학, 역사, 학술 글'),
  deck('biz', 'biz', 'biz', '비즈니스', '회의, 계약, 이메일'),
  deck('trip', 'trip', 'trip', '여행', '공항, 호텔, 식당, 길 찾기'),
];
export const TOPICS = DECKS.filter((d) => d.name);

export function parseSentence(s, ko = '') {
  const m = s.match(/^(.*?)\[([^\]]+)\](.*)$/s);
  return m ? { pre: m[1], answer: m[2], post: m[3], ko: ko.trim() } : null;
}

export function parseDeck(text, { prefix, lang, topic = 'basic' }) {
  const out = [], count = {};
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith('#')) continue;
    if (line.startsWith('+')) {
      const [s, ko] = line.slice(1).split('|');
      const ex = parseSentence(s, ko);
      if (!ex || !out.length) throw new Error(`예문 형식 오류: ${line}`);
      out.at(-1).examples.push(ex);
      continue;
    }
    const [word, meaning, s, ko, pron, level, rank] = line.split('|').map((x) => x.trim());
    const ex = s && parseSentence(s, ko);
    if (!word || !meaning || !ex) throw new Error(`단어 형식 오류: ${line}`);
    count[word] = (count[word] ?? 0) + 1;
    // 같은 단어의 다른 뜻은 ~2, ~3. 순서가 곧 id이므로 새 뜻은 뒤에만 추가할 것.
    out.push({ id: `${prefix}:${word}${count[word] > 1 ? `~${count[word]}` : ''}`, lang, topic, word, meaning, pron: pron ?? '', ...(level && { level: +level }), ...(rank && { rank: +rank }), examples: [ex] });
  }
  return out;
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** 사용자가 쓴 예문. 빈칸 표시가 없으면 문장에서 단어를 찾아 빈칸으로 만든다. */
export function userSentence(word, sentence, ko = '') {
  if (!sentence?.trim()) return null;
  const direct = parseSentence(sentence.trim(), ko);
  if (direct) return direct;
  const m = sentence.match(new RegExp(`(^|[^\\p{L}])(${esc(word)})(?=$|[^\\p{L}])`, 'iu'));
  if (!m) return null;
  const at = m.index + m[1].length;
  return { pre: sentence.slice(0, at).trimStart(), answer: m[2], post: sentence.slice(at + m[2].length).trimEnd(), ko: ko.trim() };
}

/** 기본 단어 + 직접 추가한 단어 + 추가 예문 */
export function allWords(builtin, state) {
  return [...state.custom, ...builtin].map((w) =>
    (state.extra[w.id] ? { ...w, examples: [...w.examples, ...state.extra[w.id]] } : w));
}
export function pickExample(word, seen) {
  const n = word.examples.length;
  return n ? word.examples[seen % n] : { pre: '', answer: word.word, post: '', ko: '' };
}
