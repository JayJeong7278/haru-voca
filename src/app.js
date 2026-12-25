import * as S from './srs.js';
import { check, editTyped, heard, normalize } from './answer.js';
import { DECKS, parseDeck, allWords, pickExample, userSentence } from './words.js';
import { decode, parseCsv, importRows, customId } from './csv.js';
import { load, save, validate } from './store.js';

const $app = document.getElementById('app'), $sheet = document.getElementById('sheet'), $toast = document.getElementById('toast');
let { state, broken } = load();
let builtin = [], words = [], byId = new Map(), q = null, extraN = 10, listening = null;

const now = () => S.dayStr();
function persist() {
  try { save(state); } catch { toast('저장 공간이 부족해 기록하지 못했어요. 설정에서 백업해 주세요.'); }
}
function reindex() { words = allWords(builtin, state); byId = new Map(words.map((w) => [w.id, w])); }

/** 요소 만들기. 문자열은 항상 텍스트로 들어간다. */
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat(9).filter((x) => x != null && x !== false));
  return el;
}
let toastTimer;
function toast(text, action) {
  $toast.replaceChildren(text, ...(action ? [h('button', { onclick: () => { action.run(); $toast.className = ''; } }, action.label)] : []));
  $toast.className = 'show';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $toast.className = ''; }, action ? 5000 : 2800);
}
function sheet(...kids) {
  $sheet.replaceChildren(h('div', {}, ...kids));
  if (!$sheet.open) $sheet.showModal();
}
$sheet.addEventListener('click', (e) => { if (e.target === $sheet) $sheet.close(); });

// ── 음성 ──
const voicesFor = (lang) => (window.speechSynthesis?.getVoices() ?? []).filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(lang));
function speak(text, rate = 1, lang = 'en-US') {
  const synth = window.speechSynthesis;
  if (!synth) return toast('이 브라우저는 음성을 지원하지 않아요.');
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const all = voicesFor(lang.slice(0, 2)), us = all.filter((v) => /en[-_]US/i.test(v.lang));
  const v = all.find((x) => x.voiceURI === state.settings.voice) ?? us.find((x) => /\bmale\b|\bguy\b|\bdavid\b/i.test(x.name)) ?? us[0];
  u.lang = lang; if (v) u.voice = v;
  u.rate = state.settings.rate * rate;
  synth.speak(u);
}
const full = (ex) => (ex.pre + ex.answer + ex.post).replaceAll(' // ', ' ');
const buzz = (p) => { if (state.settings.vibrate) navigator.vibrate?.(p); };

// ── 날짜 표현 ──
const span = (n) => (n >= 60 ? `${Math.round(n / 30)}개월` : `${n}일`);
function dueText(c) {
  if (c.known) return '복습 안 함';
  const n = S.daysBetween(now(), c.due);
  return n <= 0 ? '오늘 복습' : `${span(n)} 뒤 복습`;
}

// ── 홈 ──
function nav(cur) {
  const item = (hash, label) => h('a', { href: hash, 'aria-current': cur === hash ? 'page' : null }, label);
  return h('nav', {}, h('div', {}, item('#home', '홈'), item('#words', '단어장'), item('#wrong', '오답노트'), item('#settings', '설정')));
}
const page = (cur, ...kids) => $app.replaceChildren(h('div', { class: 'page' }, ...kids), nav(cur));

function home() {
  const t = now(), p = S.progress(state, words, t), acc = S.accuracy(state, t);
  const finished = p.done >= p.goal && !p.retry;
  const canExtra = finished && (p.backlog > 0 || words.some((w) => !state.cards[w.id]));
  const first = !Object.keys(state.history).length && !Object.keys(state.cards).length;
  const days = Array.from({ length: 7 }, (_, i) => S.addDays(t, i - 6));
  const top = Math.max(30, ...days.map((d) => state.history[d]?.n ?? 0));
  page('#home',
    broken && h('div', { class: 'card' }, '저장된 기록을 읽지 못해 새로 시작했어요. 백업 파일이 있으면 설정에서 복원해 주세요. ',
      h('button', { class: 'btn', onclick: () => download(localStorage.getItem('vocab.broken'), 'broken.json') }, '손상된 원본 저장')),
    first && h('div', { class: 'card' }, h('h2', {}, '말해보카에서 이어서 시작하기'),
      h('p', { class: 'dim small' }, '정리해 둔 단어 파일(my-words.csv)을 가져오면 복습 일정까지 이어집니다.'),
      h('div', { class: 'row' }, fileButton('단어 파일 가져오기', '.csv,text/csv', importCsv), h('button', { class: 'btn', onclick: streakSheet }, '연속일 입력'))),
    S.backupDue(state, t) && h('div', { class: 'card row between' }, h('span', {}, '백업한 지 7일이 지났어요.'), h('button', { class: 'btn', onclick: backup }, '백업')),
    h('section', { class: 'card' },
      h('div', { class: 'row between' }, h('div', {}, h('div', { class: 'dim' }, '연속 학습'), h('div', { class: 'streak' }, `${S.streak(state, t)}일`)),
        h('span', { class: 'dim small' }, state.history[t] ? '오늘 완료' : '오늘 아직 안 했어요')),
      h('div', { class: 'week' }, days.map((d) => {
        const n = state.history[d]?.n ?? 0;
        const b = h('b'); b.style.height = `${(n / top) * 100}%`;
        return h('div', { title: `${d} ${n}문제` }, h('i', {}, b), d === t ? '오늘' : '일월화수목금토'[new Date(`${d}T00:00`).getDay()]);
      }))),
    h('section', { class: 'card' },
      h('div', { class: 'row between' }, h('h2', {}, '오늘의 어휘'), h('div', { class: 'goal' }, p.done, h('small', {}, ` / ${p.goal}`))),
      bar(p),
      h('div', { class: 'counts' }, h('span', {}, '새 단어 ', h('b', {}, p.newGoal - p.newDone)), h('span', {}, '복습 ', h('b', {}, p.reviewGoal - p.reviewDone)), h('span', {}, '재도전 ', h('b', {}, p.retry))),
      !finished ? h('button', { class: 'btn primary block', onclick: () => go('#study') }, p.done ? '이어서 학습' : '학습 시작')
        : canExtra ? h('div', { class: 'row' }, stepper(), h('button', { class: 'btn primary block', onclick: startExtra }, '추가 학습'))
          : h('div', { class: 'dim' }, '오늘 볼 단어를 모두 끝냈어요.'),
      p.backlog > 0 && h('div', { class: 'dim small', style: 'margin-top:10px' }, `밀린 복습 ${p.backlog}개는 다음 날로 넘어갑니다.`)),
    h('div', { class: 'stats' },
      h('div', { class: 'card' }, h('b', {}, acc == null ? '–' : `${acc}%`), h('span', { class: 'dim small' }, '7일 복습 정답률')),
      h('div', { class: 'card' }, h('b', {}, S.learnedCount(state)), h('span', { class: 'dim small' }, '외운 단어 (35일 이상)'))));
}
function bar(p) { const i = h('i'); i.style.width = `${p.goal ? (p.done / p.goal) * 100 : 100}%`; return h('div', { class: 'bar' }, i); }
function stepper() {
  const b = h('b', {}, extraN), set = (d) => () => { extraN = Math.min(50, Math.max(5, extraN + d)); b.textContent = extraN; };
  return h('div', { class: 'stepper' }, h('button', { onclick: set(-5), 'aria-label': '줄이기' }, '−'), b, h('button', { onclick: set(5), 'aria-label': '늘리기' }, '+'));
}
function startExtra() { S.addExtra(state, words, extraN, now()); persist(); go('#study'); }
function streakSheet() {
  const input = h('input', { type: 'number', min: 0, inputMode: 'numeric', value: state.streakBase?.count ?? '' });
  sheet(h('h2', {}, '연속 학습일 이어받기'), h('label', { class: 'field' }, h('span', {}, '어제까지 며칠 연속으로 공부했나요?'), input),
    h('button', { class: 'btn primary block', onclick: () => {
      const n = parseInt(input.value, 10);
      if (!(n >= 0)) return toast('숫자를 입력해 주세요.');
      state.streakBase = { count: n, through: S.addDays(now(), -1) }; persist(); $sheet.close(); route();
    } }, '저장'));
}

// ── 학습 ──
function loadQuestion() {
  const nq = S.nextQuestion(state, words, now());
  persist();
  if (!nq) { q = null; return; }
  const word = byId.get(nq.id), card = state.cards[nq.id];
  q = { ...nq, day: now(), word, ex: pickExample(word, card?.seen ?? 0), last: card?.last, typed: '', phase: 'ask', hinted: false, second: false, msg: '', tone: '' };
}
function study() {
  stopListening();
  if (q && q.phase === 'ask' && q.day !== now()) q = null; // 자정이 지나면 새 날의 문제로
  if (!q || !byId.has(q.id)) loadQuestion();
  if (!q) return doneScreen();
  drawStudy();
}
function doneScreen() {
  const t = now(), p = S.progress(state, words, t);
  const canExtra = p.backlog > 0 || words.some((w) => !state.cards[w.id]);
  $app.replaceChildren(h('div', { class: 'page', style: 'display:grid;align-content:center;text-align:center' },
    h('div', { class: 'streak' }, `${S.streak(state, t)}일 연속`), h('p', {}, `오늘 ${p.done}문제를 끝냈어요.`),
    canExtra && h('div', { class: 'row', style: 'margin-bottom:10px' }, stepper(), h('button', { class: 'btn block', onclick: () => { startExtra(); study(); } }, '추가 학습')),
    h('button', { class: 'btn primary block', onclick: () => go('#home') }, '홈으로')));
}
/** ' // '로 나뉜 대화문을 A/B 줄로 */
const dialog = (parts) => (parts.length < 2 ? h('div', {}, parts[0])
  : parts.map((x, i) => h('div', { class: 'line' }, h('span', {}, 'AB'[i % 2]), h('div', {}, x))));
const koNodes = (s) => s.split(/(\{[^}]*\})/).map((x) => (x.startsWith('{') ? h('em', {}, x.slice(1, -1)) : x));
/** 빈칸. 정답이 여러 단어면 단어마다 밑줄을 따로 그린다. */
function blank() {
  const { answer } = q.ex, typed = q.typed.split(' ');
  let from = 0;
  const cells = answer.split(' ').map((w, i, all) => {
    const el = h('span', { class: `blank ${q.phase === 'done' ? 'ok' : ''}` });
    if (q.phase === 'done') el.append(w);
    else if (q.phase === 'copy') {
      const n = Math.min(w.length, Math.max(0, q.typed.length - from));
      el.append(h('span', { class: 't' }, w.slice(0, n)), h('u', {}, w.slice(n)));
    } else {
      el.append((i === all.length - 1 ? typed.slice(i).join('') : typed[i]) || '\u00a0');
      if (all.length > 1 && i === typed.length - 1) el.classList.add('now');
      el.style.minWidth = `${Math.max(1.4, w.length * 0.62 + 0.7)}em`;
    }
    from += w.length + 1;
    return [i > 0 && ' ', el];
  });
  return h('span', { id: 'blank', 'aria-label': `빈칸, 단어 ${cells.length}개` }, cells);
}
/** 글자를 칠 때는 빈칸과 안내만 바꾼다. 키보드를 다시 그리면 눌림 효과가 끊긴다. */
function drawInput() {
  document.getElementById('blank').replaceWith(blank());
  const m = $app.querySelector('.msg'); m.className = `msg ${q.tone}`; m.textContent = q.msg;
}
function drawStudy() {
  const { ex, word, phase } = q, p = S.progress(state, words, now());
  const pre = ex.pre.split(' // '), post = ex.post.split(' // ');
  const lines = [...pre.slice(0, -1).map((x) => [x]), [pre.at(-1), blank(), post[0]], ...post.slice(1).map((x) => [x])];
  const kind = { new: '새 단어', review: '복습', retry: '재도전' }[q.kind];
  const when = phase === 'ask' ? (q.last ? (S.daysBetween(q.last, now()) ? `${span(S.daysBetween(q.last, now()))} 전 학습` : '오늘 학습') : '') : dueText(state.cards[q.id]);
  $app.replaceChildren(h('div', { class: 'study' },
    h('div', { class: 'top' }, h('button', { onclick: () => go('#home'), 'aria-label': '홈으로' }, '‹'), bar(p), h('span', { class: 'small dim' }, `${p.done}/${p.goal}`)),
    h('div', { class: 'q' }, h('div', { class: 'qcard' },
      h('div', { class: 'tags' }, h('span', { class: 'tag' }, kind), when, phase === 'ask' && h('button', { onclick: know }, '이미 알아요')),
      h('div', { class: 'ko' }, ex.ko ? dialog(ex.ko.split(' // ').map(koNodes)) : null, h('div', { class: ex.ko ? 'gloss' : '' }, word.meaning)),
      h('div', { class: 'en', lang: word.lang }, dialog(lines))),
    h('div', { class: `msg ${q.tone}`, role: 'status' }, q.msg),
    phase === 'done' && state.memos[q.id] && h('div', { class: 'card small' }, `메모: ${state.memos[q.id]}`)),
    phase === 'done' ? afterPanel() : typing()));
}
// 키를 누르는 순간 화면이 바뀌면 같은 터치의 click이 새 버튼에 떨어진다. 키보드에서 시작한 터치는 키보드 밖을 누르지 못하게 한다.
let fromKey = false;
document.addEventListener('pointerdown', (e) => { fromKey = !!e.target.closest?.('.kb'); }, true);
document.addEventListener('click', (e) => {
  if (fromKey && e.detail > 0 && !e.target.closest?.('.kb')) { e.preventDefault(); e.stopPropagation(); }
}, true);
const press = (key) => (e) => { e.preventDefault(); feel(key, e.currentTarget); type(key); };
let audio;
/** 키감: 눌림 표시, 짧은 진동, 딸깍 소리 */
function feel(key, el) {
  el.classList.add('down'); setTimeout(() => el.classList.remove('down'), 110);
  buzz(15);
  const vol = { off: 0, soft: 0.12, normal: 0.3 }[state.settings.keySound];
  if (!vol) return;
  try {
    audio ??= new AudioContext({ latencyHint: 'interactive' });
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime, big = key.length > 1 || key === ' ';
    const buf = audio.createBuffer(1, audio.sampleRate * 0.03, audio.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.14));
    const src = audio.createBufferSource(), tone = audio.createBiquadFilter(), gain = audio.createGain();
    src.buffer = buf; tone.type = 'bandpass'; tone.Q.value = 1.1;
    tone.frequency.value = (big ? 1100 : 1900) * (0.94 + Math.random() * 0.12);
    gain.gain.value = vol * (big ? 1.4 : 1);
    src.connect(tone).connect(gain).connect(audio.destination); src.start(t);
  } catch { /* 소리를 못 내도 입력은 계속된다 */ }
}
function typing() {
  const key = (k, label = k, cls = '') => h('button', { class: cls, 'data-k': k.length === 1 && k !== ' ' ? k : null, onpointerdown: press(k), onclick: (e) => { if (e.detail === 0) type(k); }, 'aria-label': { back: '지우기', enter: '확인', ' ': '띄어쓰기' }[k] ?? k }, label);
  const mic = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  return h('div', {},
    q.phase === 'ask' && h('div', { class: 'tools' },
      q.hinted ? h('button', { onclick: reveal }, '정답 보기') : h('button', { onclick: hint }, '힌트 보기'),
      mic && h('button', { class: listening ? 'on' : '', onclick: listen }, listening ? '듣는 중… 누르면 중지' : '말로 답하기')),
    h('div', { class: 'kb', lang: 'en' },
      h('div', {}, [...'qwertyuiop'].map((k) => key(k))), h('div', {}, [...'asdfghjkl'].map((k) => key(k))),
      h('div', {}, key("'"), [...'zxcvbnm'].map((k) => key(k)), key('back', '⌫', 'w')),
      h('div', {}, key('-', '-', 'w'), key(' ', '띄어쓰기', 'sp'), key('enter', '확인', 'go'))));
}
function afterPanel() {
  const { ex, word } = q, wrongs = state.wrongs[q.id] ?? [];
  return h('div', {},
    h('div', { class: 'tools' }, h('button', { onclick: () => speak(word.word.replaceAll('~', '')) }, '단어 듣기'),
      wrongs.length > 0 && h('button', { onclick: () => sheet(h('h2', {}, '내가 썼던 오답'), wrongs.map((w) => h('div', { class: 'item' }, h('b', {}, w))), h('p', {}, '정답: ', h('b', { class: 'good' }, ex.answer))) }, `오답 ${wrongs.length}`),
      h('button', { onclick: () => wordSheet(q.id) }, '단어 정보'), dict(word)),
    h('div', { class: 'after' }, h('button', { class: 'btn', onclick: () => speak(full(ex), 0.6) }, '느리게'),
      h('button', { class: 'btn', onclick: () => speak(full(ex)) }, '다시 듣기'), h('button', { class: 'btn primary', onclick: next }, '다음 문제')));
}
const dict = (w, cls = '') => h('a', { class: cls, href: `https://en.dict.naver.com/#/search?query=${encodeURIComponent(w.word.replaceAll('~', '').trim())}`, target: '_blank', rel: 'noopener' }, '사전');

function type(k) {
  if (!q || q.phase === 'done') return;
  if (k === 'enter') return submit();
  q.msg = ''; q.tone = '';
  if (q.phase === 'ask') q.typed = editTyped(q.typed, k, q.ex.answer);
  else if (k === 'back') q.typed = q.typed.slice(0, -1);
  else if (k !== q.ex.answer[q.typed.length]?.toLowerCase()) return buzz(30); // 따라 쓰기는 맞는 글자만 받는다
  else q.typed += k;
  if (q.phase === 'copy') {
    // 따라 쓰기: 띄어쓰기와 기호는 자동으로 채운다
    while (q.typed.length < q.ex.answer.length && /[^\p{L}\p{N}]/u.test(q.ex.answer[q.typed.length]) && k !== 'back') q.typed += q.ex.answer[q.typed.length];
    if (normalize(q.typed) === normalize(q.ex.answer)) return finish();
  }
  drawInput();
}
function shake(msg) { q.msg = msg; q.tone = 'bad'; buzz(60); drawStudy(); $app.querySelector('.qcard')?.classList.add('shake'); }
function grade(correct) { S.answer(state, q, { correct, hinted: q.hinted }, now()); persist(); }
function submit() {
  if (q.phase === 'copy') return shake('주황색 글자를 따라 써 보세요.');
  if (!normalize(q.typed)) return shake('모르겠으면 힌트를 눌러 보세요.');
  const r = check(q.typed, q.ex.answer, q.word.word);
  if (r === 'correct') { grade(true); return finish(); }
  if ((r === 'form' || r === 'close') && !q.second) {
    q.second = true;
    return shake(r === 'form' ? '단어는 맞아요. 문장에 맞게 형태를 바꿔 보세요.' : '거의 맞았어요. 한 글자만 다시 보세요.');
  }
  const log = (state.wrongs[q.id] ??= []);
  if (!log.includes(q.typed.trim())) log.unshift(q.typed.trim());
  state.wrongs[q.id] = log.slice(0, 5);
  toCopy('아쉬워요. 정답을 한 번 따라 써 보세요.');
}
function toCopy(msg) { stopListening(); grade(false); q.typed = ''; q.phase = 'copy'; q.failed = true; shake(msg); }
function hint() { q.hinted = true; q.typed = q.ex.answer[0]; q.msg = '힌트를 쓰면 맞혀도 복습 간격이 늘지 않아요.'; q.tone = ''; drawStudy(); }
function reveal() { toCopy('정답을 한 번 따라 써 보세요.'); }
function finish() {
  stopListening();
  q.phase = 'done'; q.msg = q.failed ? '잠시 뒤에 다시 나와요.' : '정답이에요.'; q.tone = q.failed ? '' : 'good';
  buzz(20); drawStudy();
  if (state.settings.autoSpeak) speak(full(q.ex));
}
function next() { window.speechSynthesis?.cancel(); q = null; study(); }
function know() {
  const { id } = q;
  S.setKnown(state, id, true, now()); persist(); q = null; study();
  toast('이 단어는 더 이상 내지 않아요.', { label: '되돌리기', run: () => { S.setKnown(state, id, false, now()); persist(); q = null; route(); } });
}
function stopListening() { const r = listening; listening = null; r?.abort(); }
function listen() {
  if (listening) { stopListening(); return drawStudy(); }
  const R = window.SpeechRecognition ?? window.webkitSpeechRecognition, r = new R(), cur = q;
  r.lang = 'en-US'; r.maxAlternatives = 5;
  r.onresult = (e) => {
    if (q !== cur || q.phase !== 'ask') return;
    const said = [...e.results[0]].map((x) => x.transcript);
    listening = null;
    if (heard(said, q.ex.answer)) { q.typed = q.ex.answer; submit(); }
    else { q.msg = `“${said[0]}”(으)로 들렸어요. 다시 말하거나 입력해 보세요.`; q.tone = ''; drawStudy(); }
  };
  r.onerror = (e) => {
    if (listening !== r) return;
    toast({ 'not-allowed': '마이크 권한을 허용해 주세요.', network: '말하기는 인터넷 연결이 필요해요.' }[e.error] ?? '잘 들리지 않았어요. 다시 눌러 주세요.');
  };
  r.onend = () => { if (listening === r) { listening = null; if (q === cur && location.hash === '#study') drawStudy(); } };
  window.speechSynthesis?.cancel();
  listening = r; r.start(); drawStudy();
}
addEventListener('keydown', (e) => {
  if (location.hash !== '#study' || !q || $sheet.open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (q.phase === 'done') { if (e.key === 'Enter' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A') { e.preventDefault(); next(); } return; }
  const k = e.key === 'Backspace' ? 'back' : e.key === 'Enter' ? 'enter' : /^[a-z' -]$/i.test(e.key) ? e.key.toLowerCase() : null;
  if (k) { e.preventDefault(); type(k); }
});

// ── 단어장 / 오답노트 ──
function wordRow(w, extra) {
  const c = state.cards[w.id];
  return h('button', { class: 'item', onclick: () => wordSheet(w.id) }, h('div', { class: 'row between' }, h('b', {}, w.word), h('span', { class: 'dim small' }, extra ?? (c ? dueText(c) : '새 단어'))), h('span', { class: 'dim' }, w.meaning));
}
let query = '', filter = 'all', shown = 60;
function wordbook() {
  const list = h('div');
  const draw = () => {
    const s = query.trim().toLowerCase();
    const hit = words.filter((w) => (!s || w.word.toLowerCase().includes(s) || w.meaning.includes(s)) && {
      all: true, learning: state.cards[w.id] && !state.cards[w.id].known, known: state.cards[w.id]?.known, mine: w.id.startsWith('my:'),
    }[filter]);
    list.replaceChildren(h('p', { class: 'dim small' }, `${hit.length}개`), ...hit.slice(0, shown).map((w) => wordRow(w)),
      ...(hit.length > shown ? [h('button', { class: 'btn block', style: 'margin-top:12px', onclick: () => { shown += 100; draw(); } }, '더 보기')] : []));
  };
  page('#words', h('div', { class: 'row between' }, h('h1', {}, '단어장'), h('button', { class: 'btn', onclick: () => editSheet() }, '단어 추가')),
    h('div', { class: 'row' }, h('input', { type: 'search', placeholder: '단어나 뜻 검색', 'aria-label': '검색', value: query, oninput: (e) => { query = e.target.value; shown = 60; draw(); } }),
      select([['all', '전체'], ['learning', '학습 중'], ['known', '아는 단어'], ['mine', '직접 추가']], filter, (v) => { filter = v; shown = 60; draw(); }, '보기')), list);
  draw();
}
function wrongNote() {
  const ws = words.filter((w) => state.cards[w.id]);
  const recent = ws.filter((w) => state.cards[w.id].lastLapse).sort((a, b) => (state.cards[a.id].lastLapse < state.cards[b.id].lastLapse ? 1 : -1)).slice(0, 30);
  const most = ws.filter((w) => state.cards[w.id].lapses > 0).sort((a, b) => state.cards[b.id].lapses - state.cards[a.id].lapses).slice(0, 30);
  page('#wrong', h('h1', {}, '오답노트'),
    h('section', { class: 'card' }, h('h2', {}, '가장 많이 잊은 단어'), most.length ? most.map((w) => wordRow(w, `${state.cards[w.id].lapses}회`)) : h('p', { class: 'dim' }, '아직 잊은 단어가 없어요.')),
    h('section', { class: 'card' }, h('h2', {}, '최근에 잊은 단어'), recent.length ? recent.map((w) => wordRow(w, state.cards[w.id].lastLapse.slice(5).replace('-', '/'))) : h('p', { class: 'dim' }, '이 앱에서 잊은 단어가 여기에 모여요.')));
}
function wordSheet(id) {
  const w = byId.get(id), c = state.cards[id];
  const memo = h('textarea', { rows: 2, value: state.memos[id] ?? '', placeholder: '외우는 방법, 헷갈리는 점', onchange: (e) => { if (e.target.value.trim()) state.memos[id] = e.target.value.trim(); else delete state.memos[id]; persist(); } });
  const en = h('input', { placeholder: `${w.word} 이(가) 들어간 문장` }), ko = h('input', { placeholder: '번역 (선택)' });
  sheet(h('div', { class: 'row between' }, h('h1', { style: 'margin:0' }, w.word), h('button', { class: 'btn', onclick: () => speak(w.word.replaceAll('~', '')) }, '듣기')),
    h('p', {}, w.meaning, w.pron && ` · ${w.pron}`),
    c && h('p', { class: 'dim small' }, `총 ${c.seen}회 학습 · ${c.lapses}회 잊음 · ${dueText(c)}`),
    w.examples.map((ex) => h('div', { class: 'ex' }, ex.pre.replaceAll(' // ', ' – '), h('span', { class: 'good' }, ex.answer), ex.post.replaceAll(' // ', ' – '), h('small', {}, ex.ko.replace(/[{}]/g, '').replaceAll(' // ', ' – ')))),
    h('label', { class: 'field', style: 'margin-top:16px' }, h('span', {}, '메모'), memo),
    h('details', { class: 'field' }, h('summary', {}, '예문 추가'), h('div', { style: 'display:grid;gap:8px;margin-top:8px' }, en, ko, h('button', { class: 'btn', onclick: () => {
      const ex = userSentence(w.word, en.value, ko.value);
      if (!ex) return toast('문장에서 단어를 찾지 못했어요. 빈칸으로 만들 부분을 [ ]로 감싸 주세요.');
      (state.extra[id] ??= []).push(ex); persist(); reindex(); wordSheet(id);
    } }, '예문 저장'))),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: () => { S.setKnown(state, id, !c?.known, now()); persist(); if (q?.id === id && q.phase === 'ask') q = null; $sheet.close(); route(); } }, c?.known ? '다시 학습하기' : '이미 알아요'),
      dict(w, 'btn'),
      id.startsWith('my:') && h('button', { class: 'btn', onclick: () => {
        if (!confirm(`“${w.word}”을(를) 삭제할까요? 학습 기록도 함께 지워집니다.`)) return;
        state.custom = state.custom.filter((x) => x.id !== id);
        for (const k of ['cards', 'memos', 'wrongs', 'extra']) delete state[k][id];
        for (const k of ['retry', 'reviewed', 'news']) state.today[k] = state.today[k].filter((x) => x !== id);
        if (q?.id === id) q = null;
        persist(); reindex(); $sheet.close(); route();
      } }, '삭제')));
}
function editSheet() {
  const f = {}, field = (k, label, ph) => h('label', { class: 'field' }, h('span', {}, label), f[k] = h('input', { placeholder: ph }));
  sheet(h('h2', {}, '단어 추가'), field('word', '영어 단어나 표현', 'postpone'), field('meaning', '뜻', '미루다'), field('en', '예문 (선택)', 'They [postponed] the meeting.'), field('ko', '번역 (선택)', '회의를 미뤘다.'),
    h('button', { class: 'btn primary block', onclick: () => {
      const word = f.word.value.trim(), meaning = f.meaning.value.trim();
      if (!word || !meaning) return toast('단어와 뜻을 입력해 주세요.');
      const ex = userSentence(word, f.en.value, f.ko.value);
      if (f.en.value.trim() && !ex) return toast('예문에서 단어를 찾지 못했어요. 빈칸으로 만들 부분을 [ ]로 감싸 주세요.');
      if (words.some((w) => w.word.toLowerCase() === word.toLowerCase() && w.meaning === meaning)) return toast('이미 있는 단어예요.');
      state.custom.push({ id: customId(), lang: 'en', word, meaning, pron: '', examples: ex ? [ex] : [] });
      persist(); reindex(); $sheet.close(); route(); toast('추가했어요. 새 단어로 먼저 나옵니다.');
    } }, '추가'));
}

// ── 설정 ──
const select = (opts, value, on, label) => h('select', { 'aria-label': label, onchange: (e) => on(e.target.value) }, opts.map(([v, t]) => h('option', { value: v, selected: v === value }, t)));
function fileButton(label, accept, on) {
  const input = h('input', { type: 'file', accept, hidden: true, onchange: async () => { const f = input.files[0]; input.value = ''; if (f) await on(f); } });
  return h('span', {}, input, h('button', { class: 'btn', onclick: () => input.click() }, label));
}
async function importCsv(file) {
  const r = importRows(state, words, parseCsv(decode(await file.arrayBuffer())), now());
  persist(); reindex(); if (q?.phase === 'ask') q = null; route();
  toast(`새 단어 ${r.added}개, 학습 기록 ${r.progress}개를 가져왔어요. 건너뜀 ${r.skipped}개.`);
}
function download(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function backup() { state.lastBackup = now(); persist(); download(JSON.stringify(state), `haru-voca-${now()}.json`); route(); }
async function restore(file) {
  let s;
  try { s = validate(JSON.parse(await file.text())); } catch { return toast('이 앱의 백업 파일이 아니에요. 지금 기록은 그대로예요.'); }
  if (!confirm('지금 기록을 지우고 백업 파일의 기록으로 바꿀까요?')) return;
  state = s; broken = false; q = null; persist(); reindex(); theme(); route(); toast('복원했어요.');
}
const theme = () => { document.documentElement.dataset.theme = state.settings.theme; };
function settings() {
  const st = state.settings, put = (k, v) => { st[k] = v; persist(); };
  const row = (label, el) => h('label', { class: 'set' }, h('span', {}, label), el);
  const num = (k, max) => h('input', { type: 'number', min: 0, max, value: st[k], onchange: (e) => { const n = Math.min(max, Math.max(0, Math.round(+e.target.value) || 0)); e.target.value = n; put(k, n); } });
  const tick = (k) => h('input', { type: 'checkbox', checked: st[k], onchange: (e) => put(k, e.target.checked) });
  page('#settings', h('h1', {}, '설정'),
    h('section', { class: 'card' }, h('h2', {}, '하루 분량'), row('새 단어', num('newPerDay', 100)), row('복습', num('reviewPerDay', 200)),
      h('div', { class: 'set' }, h('span', {}, `이어받은 연속일 ${state.streakBase?.count ?? 0}일`), h('button', { class: 'btn', onclick: streakSheet }, '수정'))),
    h('section', { class: 'card' }, h('h2', {}, '소리와 화면'),
      row('음성', select([['', '자동 (미국식)'], ...voicesFor('en').map((v) => [v.voiceURI, `${v.name} (${v.lang})`])], st.voice, (v) => { put('voice', v); speak('This is how I sound.'); }, '음성')),
      row('말하는 속도', select([['0.8', '느리게'], ['1', '보통'], ['1.2', '빠르게']], String(st.rate), (v) => { put('rate', +v); speak('This is how I sound.'); }, '속도')),
      row('답한 뒤 문장 읽어주기', tick('autoSpeak')), row('키보드 소리', select([['normal', '보통'], ['soft', '작게'], ['off', '끄기']], st.keySound, (v) => put('keySound', v), '키보드 소리')), row('진동', tick('vibrate')),
      row('화면', select([['dark', '어둡게'], ['light', '밝게']], st.theme, (v) => { put('theme', v); theme(); }, '화면'))),
    h('section', { class: 'card' }, h('h2', {}, '데이터'), h('p', { class: 'dim small' }, `기록은 이 폰에만 저장됩니다. 마지막 백업: ${state.lastBackup ?? '없음'}`),
      h('div', { class: 'row', style: 'flex-wrap:wrap' }, h('button', { class: 'btn primary', onclick: backup }, '백업 저장'), fileButton('백업 복원', '.json,application/json', restore), fileButton('단어 파일 가져오기', '.csv,text/csv', importCsv)),
      h('p', { class: 'dim small' }, 'CSV 열: 단어, 뜻, 예문, 번역 (뒤의 두 개는 선택)')));
}

// ── 시작 ──
const routes = { '#home': home, '#study': study, '#words': wordbook, '#wrong': wrongNote, '#settings': settings };
function route() { (routes[location.hash] ?? home)(); }
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
addEventListener('hashchange', () => { stopListening(); window.speechSynthesis?.cancel(); if (q?.phase === 'done' || q?.phase === 'copy') q = null; if ($sheet.open) $sheet.close(); scrollTo(0, 0); route(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && builtin.length && (location.hash !== '#study' || q?.phase === 'ask') && !$sheet.open) route(); });
addEventListener('storage', (e) => { if (e.key === 'vocab.v1') { state = load().state; q = null; reindex(); route(); } });
window.speechSynthesis?.addEventListener?.('voiceschanged', () => { if (location.hash === '#settings') route(); });

theme();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
navigator.storage?.persist?.();
try {
  const texts = await Promise.all(DECKS.map(async (d) => { const r = await fetch(d.file); if (!r.ok) throw new Error(d.file); return r.text(); }));
  builtin = DECKS.flatMap((d, i) => parseDeck(texts[i], d));
  reindex(); route();
} catch (e) {
  $app.replaceChildren(h('div', { class: 'page' }, h('p', {}, '단어 파일을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.'), h('p', { class: 'dim small' }, e.message)));
}
