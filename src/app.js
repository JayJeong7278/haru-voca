import * as S from './srs.js';
import { check, editSlots, heard, keepCorrect, newSlots, normalize, slotOk, slotText, rightLetters } from './answer.js';
import { DECKS, TOPICS, parseDeck, allWords, pickExample, userSentence } from './words.js';
import { decode, parseCsv, importRows, customId } from './csv.js';
import * as T from './stats.js';
import * as L from './level.js';
import { load, save, validate } from './store.js';
import * as D from './dict.js';
import * as Y from './etym.js';
import * as G from './game.js';
import { MOODS, buddy, itemPic, layers, live, strides } from './buddy.js';
import { HOLD } from './acts.js';
import { place, roam } from './roam.js';
import { FRUIT } from './walk.js';
import { LEAF, branch, sprig } from './leaf.js';
import { MOVES, line as palLine, petLine, reaction } from './pal.js';
import * as F from './focus.js';
import { isListen, listenQueue } from './listen.js';
import * as P from './friends.js';
import * as C from './count.js';
import * as Day from './daily.js';
import * as V from './village.js';
import * as N from './native.js';
import { AMOUNTS, LEVELS, outside, steps, where } from './start.js';
import { HAPTIC, NOTES, chime, comboNotes, vibration, vibeLevel, playKey, playFanfare, balloon, dragToClose } from './feel.js';
import { findStar, toggleStar, starQueue } from './stars.js';

const $app = document.getElementById('app'), $sheet = document.getElementById('sheet'), $toast = document.getElementById('toast');
let { state, broken } = load();
let builtin = [], words = [], byId = new Map(), q = null, extraN = 10, listening = null;

const now = () => S.dayStr();
function persist() {
  try { save(state); if (N.native) N.tell(S.studied(state, now()) ? now() : S.addDays(now(), -1), S.streak(state, now())); } catch { toast('저장 공간이 부족해 기록하지 못했어요. 설정에서 백업해 주세요.'); }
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
dragToClose($sheet);

// ── 음성 ──
const voicesFor = (lang) => (window.speechSynthesis?.getVoices() ?? []).filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(lang));
function speak(text, rate = 1, lang = 'en-US', on = {}) {
  const synth = window.speechSynthesis;
  if (!synth) return toast('이 브라우저는 음성을 지원하지 않아요.');
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const all = voicesFor(lang.slice(0, 2)), us = all.filter((v) => /en[-_]US/i.test(v.lang));
  const v = all.find((x) => x.voiceURI === state.settings.voice) ?? us.find((x) => /\bmale\b|\bguy\b|\bdavid\b/i.test(x.name)) ?? us[0];
  u.lang = lang; if (v) u.voice = v;
  u.rate = state.settings.rate * rate; Object.assign(u, on);
  synth.speak(u);
}
const full = (ex) => (ex.pre + ex.answer + ex.post).replaceAll(' // ', ' ');
const buzz = (p) => { const v = vibration(p, state.settings.vibrate); if (v) N.native ? N.buzz(p, vibeLevel(state.settings.vibrate)) : navigator.vibrate?.(v); };

// ── 날짜 표현 ──
const span = (n) => (n >= 60 ? `${Math.round(n / 30)}개월` : `${n}일`);
function dueText(c) {
  if (c.known) return '복습 안 함';
  const n = S.daysBetween(now(), c.due);
  return n <= 0 ? '오늘 복습' : `${span(n)} 뒤 복습`;
}

// ── 홈 ──
const ICON = {
  star: 'M12 2.8a1 1 0 0 1 .9.56l2.5 5.06 5.6.82a1 1 0 0 1 .55 1.7l-4.04 3.94.95 5.56a1 1 0 0 1-1.45 1.05L12 18.87l-5 2.62a1 1 0 0 1-1.46-1.05l.96-5.56-4.05-3.94a1 1 0 0 1 .56-1.7l5.6-.82 2.5-5.06a1 1 0 0 1 .89-.56z',
  home: 'M11.2 3.3 3.6 9.6A1.6 1.6 0 0 0 3 10.9V19a2 2 0 0 0 2 2h4.2v-5.5a1 1 0 0 1 1-1h3.6a1 1 0 0 1 1 1V21H19a2 2 0 0 0 2-2v-8.1a1.6 1.6 0 0 0-.6-1.3l-7.6-6.3a1.3 1.3 0 0 0-1.6 0z',
  words: 'M12 2.2a5 5 0 0 1 4.9 4 4.4 4.4 0 0 1-.9 8.7H13.2V20a1.2 1.2 0 0 1-2.4 0v-5.1H8a4.4 4.4 0 0 1-.9-8.7A5 5 0 0 1 12 2.2z',
  book: 'M5 3h12.5A1.5 1.5 0 0 1 19 4.5v12a.5.5 0 0 1-.5.5H6.5a1.2 1.2 0 0 0 0 2.4h12a.8.8 0 0 1 0 1.6H6.2A3.2 3.2 0 0 1 3 17.8V5a2 2 0 0 1 2-2zm3 4a1 1 0 0 0 0 2h6a1 1 0 0 0 0-2z',
  wrong: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM9.7 8.3a1 1 0 0 0-1.4 1.4l2.3 2.3-2.3 2.3a1 1 0 0 0 1.4 1.4l2.3-2.3 2.3 2.3a1 1 0 0 0 1.4-1.4L13.4 12l2.3-2.3a1 1 0 0 0-1.4-1.4L12 10.6z',
  stats: 'M5 12.5h2A1.5 1.5 0 0 1 8.5 14v5A1.5 1.5 0 0 1 7 20.5H5A1.5 1.5 0 0 1 3.5 19v-5A1.5 1.5 0 0 1 5 12.5zM11 3.5h2A1.5 1.5 0 0 1 14.5 5v14a1.5 1.5 0 0 1-1.5 1.5h-2A1.5 1.5 0 0 1 9.5 19V5A1.5 1.5 0 0 1 11 3.5zM17 8.5h2a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-2a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 17 8.5z',
  settings: 'M5 5.5h7.2a3 3 0 0 1 5.6 0H19a1.25 1.25 0 0 1 0 2.5h-1.2a3 3 0 0 1-5.6 0H5a1.25 1.25 0 0 1 0-2.5zM5 16h1.2a3 3 0 0 1 5.6 0H19a1.25 1.25 0 0 1 0 2.5h-7.2a3 3 0 0 1-5.6 0H5A1.25 1.25 0 0 1 5 16z',
};
const icon = (name) => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: ICON[name], 'fill-rule': 'evenodd' }));
/** 홈 메뉴 그림. [모양, 칠]을 차례로 겹친다. hi는 밝은 색에서 진한 색으로 물들고, 색은 style.css의 .ic에서 정한다. */
const PIC = {
  // 색이 다른 네 묶음
  topics: [['M5.2 2.5h3.6a2.7 2.7 0 0 1 2.7 2.7v3.6a2.7 2.7 0 0 1-2.7 2.7H5.2a2.7 2.7 0 0 1-2.7-2.7V5.2a2.7 2.7 0 0 1 2.7-2.7z', 'hi'], ['M17 2.3a4.7 4.7 0 1 1 0 9.4 4.7 4.7 0 0 1 0-9.4z', 'c1'],
    ['M7 12.3a4.7 4.7 0 1 1 0 9.4 4.7 4.7 0 0 1 0-9.4z', 'c2'], ['M15.2 12.5h3.6a2.7 2.7 0 0 1 2.7 2.7v3.6a2.7 2.7 0 0 1-2.7 2.7h-3.6a2.7 2.7 0 0 1-2.7-2.7v-3.6a2.7 2.7 0 0 1 2.7-2.7z', 'c3']],
  // 별이 든 말풍선
  star: [['M6.5 2.5h11A4.5 4.5 0 0 1 22 7v7a4.5 4.5 0 0 1-4.5 4.5h-3.8l-3.9 3.2a.9.9 0 0 1-1.5-.7v-2.5H6.5A4.5 4.5 0 0 1 2 14V7a4.5 4.5 0 0 1 4.5-4.5z', 'hi'],
    ['M12 5.6l1.55 3.15 3.45.500-2.5 2.45.600 3.45-3.1-1.63-3.1 1.63.600-3.45L7 9.25l3.45-.5z', 'em']],
  // 트로피
  trophy: [['M7 4.8H3.8v1.7A4 4 0 0 0 7.8 10.5M17 4.8h3.2v1.7A4 4 0 0 1 16.2 10.5', 'arm'], ['M10.6 13h2.8v5h-2.8z', 'lo'], ['M8.7 17.3h6.6a1.7 1.7 0 0 1 1.7 1.7v1.3a1.2 1.2 0 0 1-1.2 1.2H8.2A1.2 1.2 0 0 1 7 20.3V19a1.7 1.7 0 0 1 1.7-1.7z', 'c1'],
    ['M7.7 2.3h8.6a1.5 1.5 0 0 1 1.5 1.5v5a5.8 5.8 0 0 1-11.6 0v-5a1.5 1.5 0 0 1 1.5-1.5z', 'hi'], ['M12 4.7l1.05 2.13 2.35.340-1.7 1.66.400 2.34-2.1-1.1-2.1 1.1.400-2.34-1.7-1.66 2.35-.34z', 'em']],
  // 과녁 한가운데 꽂힌 화살
  rate: [['M11 4a9 9 0 1 1 0 18 9 9 0 0 1 0-18z', 'hi'], ['M11 7a6 6 0 1 1 0 12 6 6 0 0 1 0-12z', 'em'], ['M11 9.8a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4z', 'hi'], ['M11 13l7-7', 'arrow'], ['M17 7l.3-3.4L20.2 1l.5 2.4 2.4.500-2.6 2.9z', 'c1']],
  // 다 외워서 체크한 낱말 카드
  book: [['M9.3 1.9l9.4 1.7a2.5 2.5 0 0 1 2 2.9l-1.7 9.6-14.3-2.5L6.4 3.9a2.5 2.5 0 0 1 2.9-2z', 'lo'], ['M4.7 6h10.6a2.7 2.7 0 0 1 2.7 2.7v9.6a2.7 2.7 0 0 1-2.7 2.7H4.7A2.7 2.7 0 0 1 2 18.3V8.7A2.7 2.7 0 0 1 4.7 6z', 'hi'], ['M7 16.8l3-7.3 3 7.3M8 14.5h4', 'ln'],
    ['M18.3 13.8a4.3 4.3 0 1 1 0 8.6 4.3 4.3 0 0 1 0-8.6z', 'ok'], ['M16.5 18.2l1.3 1.3 2.4-2.6', 'ln']],
};
const pic = (name) => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
  svg('linearGradient', { id: `pic-${name}`, x1: 0, y1: 0, x2: 0.6, y2: 1 }, svg('stop', { offset: 0, class: 'g0' }), svg('stop', { offset: 1, class: 'g1' })),
  ...PIC[name].map(([d, c]) => svg('path', { d, class: c, ...(c === 'hi' && { fill: `url(#pic-${name})` }) })));
const chev = () => h('span', { class: 'chev', 'aria-hidden': 'true' }, '›');
function nav(cur) {
  const item = (key, label) => h('a', { href: `#${key}`, 'aria-current': cur === `#${key}` ? 'page' : null }, icon(key), label);
  return h('nav', {}, h('div', {}, item('home', '홈'), item('words', '단어 숲'), item('wrong', '오답노트'), item('stats', '기록'), item('settings', '설정')));
}
let shownPage = '';
/** 다른 탭으로 옮길 때만 떠오르는 움직임을 준다 */
function page(cur, ...kids) {
  $app.replaceChildren(h('div', { class: 'page vil' }, ...kids), nav(cur));
  shownPage = cur;
}

function home() {
  if (playing() && !broken && V.unboxed(state).length) return builtShow();
  guardStreak();
  if (state.today.short && S.progress(state, words, now()).done >= S.progress(state, words, now()).goal) fullDay();
  const t = now(), p = S.progress(state, words, t), back = !p.started && !state.today.short && p.goal > 0 && Day.comeback(state, t), short = state.today.short && state.today.date === t, acc = S.accuracy(state, t), vocab = L.vocabulary(state, byId);
  const finished = p.done >= p.goal && !p.retry, left = p.goal - p.done;
  const todo = (name, n, goal) => h('span', {}, name, n > 0 ? h('b', {}, `${n}개`) : h('b', { class: goal > 0 ? 'ok' : 'none' }, goal > 0 ? ['완료', line('check')] : '없음'));
  const canExtra = finished && (p.backlog > 0 || S.freshWords(state, words).length > 0);
  const days = Array.from({ length: 7 }, (_, i) => S.addDays(t, i - 6));
  page('#home',
    broken && h('div', { class: 'card' }, '저장된 기록을 읽지 못해 새로 시작했어요. 백업 파일이 있으면 설정에서 복원해 주세요. ',
      h('button', { class: 'btn', onclick: () => download(localStorage.getItem('vocab.broken'), 'broken.json') }, '손상된 원본 저장')),
    S.backupDue(state, t) && h('div', { class: 'card row between' }, h('span', {}, '백업한 지 7일이 지났어요.'), h('button', { class: 'btn', onclick: backup }, '백업')),
    villageTop(t, p),
    back ? backCard(back, p) : h('section', { class: 'card wood' },
      h('div', { class: 'ask' }, playing() && h('div', {}, me('happy')), h('div', {}, playing() && h('span', { class: 'dim small' }, `${josa(G.mateInfo(state).name, '과', '와')} 오늘의 공부`),
        h('div', { class: 'lead' }, finished ? '오늘 학습을 모두 끝냈어요' : p.started && left <= 5 ? (left > 0 ? `${left}문제만 더 하면 끝!` : '오답 복습만 하면 끝!') : short ? `짧은 공부, ${p.goal - p.done}문제 남았어요` : p.started ? `${p.goal - p.done}문제 남았어요` : `오늘은 ${p.goal}문제예요`))),
      !finished ? h('button', { class: 'btn primary block', onclick: () => go('#study') }, p.started ? '이어서 공부하기' : '오늘 공부 시작하기')
        : canExtra ? h('div', { class: 'row' }, stepper(), h('button', { class: 'btn primary block', onclick: startExtra }, '추가 학습'))
          : h('div', { class: 'dim' }, '오늘 볼 단어를 모두 끝냈어요.'),
      !p.started && !short && p.goal > Day.QUICK && h('button', { class: 'plain', onclick: () => startShort(Day.QUICK) }, `바쁜 날엔 1분 공부, ${Day.QUICK}문제만`),
      short && !finished && h('button', { class: 'plain', onclick: () => { fullDay(); home(); } }, '원래 분량으로 하기'),
      finished && F.hardWords(state, words, t).length > 2 && h('a', { class: 'btn block', style: 'margin-top:10px', href: '#wrong' }, '시든 나무 살리기'),
      h('div', { class: 'row prog' }, bar(p), h('div', { class: 'goal' }, p.done, h('small', {}, ` / ${p.goal}`))),
      h('div', { class: 'counts' }, todo('새 단어', p.newGoal - p.newDone, p.newGoal), todo('복습', p.reviewGoal - p.reviewDone, p.reviewGoal), todo('오답 복습', p.retry, 0)),
      p.backlog > 0 && !short && h('div', { class: 'dim small', style: 'margin-top:10px' }, `남은 복습 ${p.backlog}개는 내일 이어서 해요.`)),
    streakCard(days, t),
    playing() && buddyCard(t),
    weekCard(days, t),
    h('section', { class: 'card list' },
      leagueOn() && leagueTile(),
      h('a', { class: 'tile', href: '#topics' }, h('span', { class: 'ic' }, pic('topics')), h('span', {}, '학습 주제', h('small', {}, topicNames())), chev()),
      h('a', { class: 'tile', href: '#stars' }, h('span', { class: 'ic y' }, pic('star')), h('span', {}, '별표 문장', h('small', {}, '좋아하는 문장 모음')), h('b', {}, `${state.stars.length}개`), chev()),
      Object.keys(state.cards).length > 0 && !!window.speechSynthesis && h('button', { class: 'tile', onclick: () => startFocus('listen') }, h('span', { class: 'ic g' }, line('word')), h('span', {}, '리스닝 연습', h('small', {}, '배운 단어를 듣고 써 보기')), h('b', {}, '10문제'), chev()),
      h('a', { class: 'tile', href: '#level' }, h('span', { class: 'ic o' }, pic('trophy')), h('span', {}, '내 어휘력', h('small', {}, vocab.need ? `새 단어 ${vocab.need}개 더 풀면 나와요` : `만난 새 단어 ${vocab.n}개로 추정`)), h('b', {}, vocab.need ? '–' : `상위 ${L.topPercent(vocab.size)}%`), chev()),
      h('a', { class: 'tile', href: '#stats' }, h('span', { class: 'ic g' }, pic('rate')), h('span', {}, '복습 정답률', h('small', {}, '최근 7일')), h('b', {}, acc == null ? '–' : `${acc}%`), chev()),
      h('a', { class: 'tile', href: '#words' }, h('span', { class: 'ic p' }, pic('book')), h('span', {}, '외운 단어', h('small', {}, '복습 간격 35일 이상')), h('b', {}, `${S.learnedCount(state)}개`), chev()),
      h('button', { class: 'tile', onclick: share }, h('span', { class: 'ic o' }, line('share')), h('span', {}, '친구에게 알리기', h('small', {}, '단어의숲 주소 보내기')), chev())));
}
/** 마을 그림. 조각을 뒤에서 앞으로 겹치고, 이름표를 누르면 그 일을 한다. */
function villageTop(t, p) {
  const v = V.village(state), n = S.streak(state, t), lit = S.studied(state, t), key = 'haru.village', before = localStorage.getItem(key), fresh = popped.length ? popped : before === null ? [] : v.have.slice(+before);
  popped = [];
  if (!broken) localStorage.setItem(key, v.have.length);
  const pc = (x) => `${x * 100}%`, img = (id, cls = '') => { const [x, y, w, hh] = V.BOX[id]; return h('img', { 'data-id': id, src: `${V.VIL}${id}.webp`, alt: '', class: `${cls} ${fresh.includes(id) ? 'grown' : ''}`, style: `left:${pc(x)};top:${pc(y)};width:${pc(w)};height:${pc(hh)};z-index:${id === 'land' ? 0 : Math.round(V.AT[id === 'mill' ? 'tree1' : id][1] * 1000)}` }); };
  const at = (id, box) => { const [x, y] = V.AT[id], [bx, by, w, hh] = V.BOX[box]; return `left:${pc(x - w / 2)};top:${pc(y - hh * (box === 'sail' ? 0.5 : 0.75))};width:${pc(w)};height:${pc(hh)}`; };
  const things = [['house0', img('house0')], ...v.have.map((id) => [id, img(id)])];
  if (v.next) things.push([v.next.id, h('img', { src: `${V.VIL}bud.webp`, alt: '', class: 'bud', style: at(v.next.id, 'bud') })]);
  things.push(['fire', n > 0 && img('fire', lit ? 'flame' : 'flame low')]);
  let folk = null, parts;
  if (playing()) { // 함께하는 공룡 하나만 나와서 마을을 돌아다닌다
    const pic = live(svg, G.mateOf(state).wear, state.game.mate, G.stageOf(state, state.game.mate)), step = h('span', { class: 'step' }, pic), body = h('span', { class: 'side' }, step);
    parts = { body, step, pic }; folk = h('a', { class: 'folk walk', href: '#play', 'aria-label': `${G.mateInfo(state).name} 보러 가기`, style: place() }, body);
  }
  const egg = playing() && state.game.egg;
  if (egg) things.push(['egg', h('button', { class: `eggv ${G.ripe(egg) ? 'ripe' : ''}`, 'aria-label': `${eggName(egg.kind)}. ${eggLeft(egg)}`, onclick: tapEgg, style: `left:${pc(0.465)};top:${pc(0.385)};z-index:385` }, eggPic(egg.kind, G.crackOf(egg)))]);
  const tag = (x, y, text, b, onclick) => h('button', { class: 'tagv', style: `left:${pc(x)};top:${pc(y)}`, onclick }, text, b && h('b', {}, b)), news = p.newGoal - p.newDone, water = p.reviewGoal - p.reviewDone;
  if (fresh.length && !playing()) setTimeout(() => toast(`마을에 ${V.GROW.filter((g) => fresh.includes(g[1])).map((g) => g[2]).at(-1)}${fresh.length > 1 ? ` 말고도 ${fresh.length - 1}개가 더` : fresh[0].startsWith('house') ? '이' : '가'} 생겼어요.`), 600);
  const stage = h('div', { class: 'stage' }, img('land'), ...things.map((x) => x[1]).filter(Boolean), folk,
    v.have.includes('mill') && h('div', { class: 'sail', style: at('hub', 'sail') }, h('img', { src: `${V.VIL}sail.webp`, alt: '' })),
    tag(0.715, 0.705, n > 0 ? '연속 학습' : '연속 학습 시작하기', n > 0 && `${n}일`, () => (n > 0 ? document.querySelector('.scard').scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'center' }) : go('#study'))),
    news > 0 && tag(0.31, 0.845, '새 단어', news, () => go('#study')), water > 0 && tag(0.24, 0.535, '복습', water, () => go('#study')),
    v.have.includes('mill') && !!window.speechSynthesis && tag(0.5448, 0.066, '리스닝 발전소', '', () => startFocus('listen')));
  const looks = folk && [G.mateOf(state).wear, state.game.mate, G.stageOf(state, state.game.mate)];
  if (folk && !still()) roam({ stage, el: folk, parts, art: V.VIL, h, have: v.have, fire: n > 0, strides: strides(...looks), acts: strides(...looks, 'a'), hold: HOLD[looks[1] + looks[2]] });
  return h('section', { class: 'top-v' },
    h('div', { class: 'row between' }, h('div', {}, h('span', { class: 'small day' }, `${+t.slice(5, 7)}월 ${+t.slice(8)}일 ${'일월화수목금토'[T.weekday(t)]}요일`), h('h1', {}, '단어의숲')), h('a', { class: 'plate', href: '#words' }, '외운 단어 ', h('b', {}, S.learnedCount(state)))),
    stage,
    h('button', { class: 'grow', onclick: scoreSheet }, v.next
      ? [h('span', {}, `단어를 ${v.have.length ? '더 ' : ''}익히면 ${josa(v.next.name, '이', '가')} 생겨요`), h('b', {}, `${v.next.left}점 남음`, line('next'))] : h('span', {}, '마을이 가득 찼어요', line('next'))));
}
/** 방금 선물을 받아서 마을 그림에서 자라날 것들 */
let popped = [];
const builtPic = (id) => h('img', { class: 'built', src: `${V.VIL}g-${id}.webp`, alt: '' });
/** 마을에 새로 생긴 것을 축하하고 다이아를 준다. 받기를 누르기 전에 나가면 다음에 다시 보여 준다. */
function builtShow() {
  const list = V.unboxed(state), one = list.length === 1 && list[0], sum = list.reduce((a, x) => a + x.gems, 0), at = Date.now();
  const about = one && (one.id === 'mill' ? '배운 단어를 귀로도 익혀 보세요.' : FRUIT[one.id] ? `${josa(G.mateInfo(state).name, '이', '가')} 열매를 따 먹으러 갈 거예요.` : '단어를 익힌 만큼 마을이 자랐어요.');
  const take = () => { if (Date.now() - at < 350) return; V.unbox(state); popped = list.map((x) => x.id); persist(); ding(NOTES.coin, 0.13); route(); scrollTo(0, 0); };
  shownPage = '';
  $app.replaceChildren(h('div', { class: 'done reward r-built' }, confetti(), h('div', { class: 'mid' },
    h('div', { class: `big ${one ? '' : 'many'}` }, list.map((x) => builtPic(x.id))),
    h('p', { class: 'eyebrow' }, one ? '마을에 새로 생겼어요' : '단어를 익힌 만큼 마을이 자랐어요'), h('h1', {}, one ? one.name : `마을에 ${list.length}가지가 생겼어요`), one && h('p', {}, about), gems(sum, '+')),
  h('div', { class: 'foot' }, h('button', { class: 'btn primary block', onclick: take }, `다이아 ${sum}개 받기`))));
  ding(NOTES.medal, 0.13); buzz([30, 50, 60]);
}
/** 마을 점수가 어떻게 쌓이는지, 지금 몇 점인지 */
function scoreSheet() {
  const v = V.village(state), n = [0, 0, 0]; for (const c of Object.values(state.cards)) n[V.plantOf(c)]++;
  sheet(h('h2', {}, '마을 점수'), h('p', { class: 'dim' }, v.next ? [`${v.next.left}점 더 모으면 ${josa(v.next.name, '이', '가')} 생겨요.`, playing() && [h('br'), `다이아 ${V.GROW.find((g) => g[1] === v.next.id)[3]}개도 받아요.`]] : '마을에 생길 것을 모두 모았어요.'),
    h('table', { class: 'score' }, h('thead', {}, h('tr', {}, h('th', {}, '단어'), h('th', {}, '하나에'), h('th', {}, '내 단어'))),
      h('tbody', {}, [['새로 만난 단어', '한 번 이상 공부', 1], ['기억하는 단어', '일주일 넘게 기억', 2], ['외운 단어', '35일 넘게 기억', 4]].map(([name, how, pt], i) =>
        h('tr', {}, h('th', {}, treePic('', i, [0.5, 0.45, 0.38][i]), h('span', {}, name, h('small', {}, how))), h('td', {}, `${pt}점`), h('td', {}, `${n[i].toLocaleString()}개`)))),
      h('tfoot', {}, h('tr', {}, h('th', {}, '지금까지 모은 점수'), h('td', { colspan: 2 }, `${v.n.toLocaleString()}점`)))),
    h('button', { class: 'btn primary block', onclick: () => $sheet.close() }, '확인'));
}
/** 최근 7일을 나뭇가지 하나로. 공부한 날은 초록 잎, 보호권을 쓴 날은 노란 단풍잎, 7일을 이으면 꽃이 핀다. */
const leaves = (days, t) => {
  const kind = days.map((d) => (S.studied(state, d) ? 'on' : state.guard.days[d] ? 'kept' : d === t ? 'bud' : ''));
  return h('div', { class: 'leaves' }, branch(svg, kind, S.streak(state, t) >= 7), h('div', { class: 'days' }, days.map((d, i) => {
    const name = d === t ? '오늘' : '일월화수목금토'[T.weekday(d)];
    return h('span', { class: `${kind[i] === 'on' ? 'on' : ''} ${d === t ? 'today' : ''}`, role: 'img', 'aria-label': `${name} ${{ on: '공부함', kept: '보호권으로 지킴' }[kind[i]] ?? '아직 안 함'}` }, name);
  })));
};
/** 오늘 연속 학습까지 남은 문제 수 */
const toStreak = () => Math.max(0, S.STREAK_MIN - (state.history[now()]?.n ?? 0));
/** 연속 학습일과 최근 7일 */
function streakCard(days, t) {
  const n = S.streak(state, t), goal = S.streakGoal(n);
  return h('section', { class: 'card scard' },
    h('div', { class: 'row between' }, h('h2', { class: 'sline' }, '연속 학습 ', h('span', { class: 'streak' }, `${n}일`)), h('span', { class: 'dim small' }, `목표 ${goal}일`)),
    leaves(days, t),
    !S.studied(state, t) && h('p', { class: 'tip' }, state.guard.days[S.addDays(t, -1)] ? `보호권이 ${n}일 연속 기록을 지켰어요. 오늘 ${toStreak()}문제만 풀면 이어져요.` : `${toStreak()}문제만 ${toStreak() < S.STREAK_MIN ? '더 ' : ''}풀면 ${n > 0 ? '연속일이 이어져요' : '연속 학습이 시작돼요'}.`),
    h('button', { class: 'guard', onclick: shieldSheet }, line('shield'), h('span', {}, '연속 기록 보호권'), h('b', {}, `${state.guard.n}개`), chev()));
}
/** 보호권 설명과 사기 */
function shieldSheet() {
  const { n } = state.guard, { price, max } = Day.SHIELD, g = state.game.gems;
  sheet(h('div', { class: 'center' }, h('div', { class: 'shield' }, line('shield')), h('h2', {}, `보호권 ${n}개`)),
    h('p', { class: 'dim', style: 'word-break:keep-all' }, `공부를 못 한 날이 있으면 저절로 하나를 써서 연속 기록을 지켜요. 그날은 노란 단풍잎이 달리고, 연속일에 더해지지는 않아요. ${max}개까지 가질 수 있고, 이미 끊긴 기록은 되살리지 못해요.`),
    playing() && h('button', { class: 'btn primary block', disabled: n >= max || g < price, onclick: () => { if (Day.buyShield(state)) { persist(); $sheet.close(); ding(NOTES.level, 0.13); buzz(HAPTIC.ok); toast('보호권을 샀어요.'); home(); } } },
      n >= max ? '가득 찼어요' : g < price ? `다이아 ${price - g}개가 더 필요해요` : `다이아 ${price}개로 하나 사기`));
}
/** 하루에 한 번, 어제까지 빠진 날을 보호권으로 메운다 */
function guardStreak() {
  if (broken || state.guard.checked === now()) return;
  const used = Day.guard(state, now());
  if (Day.lastDay(state, now())) persist();
  if (used.length) toast(`보호권 ${used.length}개로 ${S.streak(state, now())}일 연속 기록을 지켰어요.`);
}

const startShort = (n) => { Day.startShort(state, words, n, now()); persist(); q = null; go('#study'); };
const fullDay = () => { Day.endShort(state); persist(); q = null; };
/** 며칠 쉬었다 온 사람에게는 쌓인 양 대신 쉬운 문제부터 */
function backCard(c, p) {
  return h('section', { class: 'card wood back' }, playing() && h('div', { class: 'big' }, me('wow')), h('h2', {}, `${c.days}일 만이에요, 반가워요!`),
    h('p', { class: 'dim' }, c.kept ? `${c.kept}일 연속 기록은 그대로예요.` : c.before > 1 ? `지난번에는 ${c.before}일 연속으로 공부했어요. 오늘이 새로운 첫날이에요.` : '오늘이 새로운 첫날이에요.', ' 쌓인 복습은 천천히 해도 괜찮아요.'),
    h('button', { class: 'btn primary block', onclick: () => startShort(Day.EASY) }, `쉬운 ${Math.min(Day.EASY, p.goal)}문제로 시작`), h('button', { class: 'plain', onclick: () => go('#study') }, `오늘 분량 ${p.goal}문제 모두 하기`));
}
// ── 캐릭터: 다이아, 점수, 레벨, 도전, 메달 ──
const playing = () => state.settings.game !== false;
const ding = (notes, volume) => { if (state.settings.cheerSound !== false) chime(notes, volume); };
const num = (n) => n.toLocaleString('ko-KR');
const me = (mood, wear = G.mateOf(state).wear) => buddy(svg, wear, mood, state.game.mate, G.stageOf(state, state.game.mate));
/** 인터넷이 없을 때도 보이도록, 함께하는 캐릭터와 다음 진화 모습을 미리 받아 둔다 */
function fetchMates() {
  if (!playing()) return;
  const list = Object.keys(state.game.mates).flatMap((id) => {
    const n = G.stageOf(state, id), { wear } = state.game.mates[id], next = G.DINOS.some((m) => m.id === id) && n < 2 ? [n, n + 1] : [n];
    return next.flatMap((k) => (id === state.game.mate ? MOODS : ['calm', 'happy']).flatMap((mood) => layers(wear, mood, id, k)));
  });
  if (state.game.egg) for (const m of G.inEgg(state, state.game.egg.kind)) list.push(...['wow', 'calm', 'happy'].flatMap((mood) => layers({}, mood, m.id, 0)));
  for (const src of new Set(list)) new Image().src = src;
}
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** 움직이고 표정이 바뀌는 캐릭터 */
function makePal() {
  const pic = live(svg, G.mateOf(state).wear, state.game.mate, G.stageOf(state, state.game.mate)), body = h('div', { class: 'body' }, pic), el = h('div', { class: 'pal' }, body);
  let rest;
  const move = (name) => { if (!still()) body.animate(MOVES[name][0], { duration: MOVES[name][1], easing: 'ease-in-out' }); };
  /** 튀어나오는 별이나 하트 */
  const burst = (n, d) => {
    if (still()) return;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (1.12 + (0.76 * (i + 0.5)) / n), far = 46 + Math.random() * 26, to = `translate(${Math.cos(a) * far}px,${Math.sin(a) * far}px)`;
      const s = svg('svg', { viewBox: '0 0 24 24', class: 'bit', 'aria-hidden': 'true' }, svg('path', { d, style: `fill:${d === HEART ? '#ff5c8a' : ['#ffc53d', '#ff8a3d', '#4dabf7'][i % 3]}` }));
      el.append(s);
      s.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: `${to} scale(1)`, opacity: 1, offset: 0.45 }, { transform: `${to} translateY(-10px) scale(.6)`, opacity: 0 }], { duration: 800 + Math.random() * 300, delay: i * 25, fill: 'backwards', easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => s.remove();
    }
  };
  /** ms가 있으면 그 뒤에 평소 얼굴로 돌아온다 */
  const react = (r, ms, d = STAR) => {
    clearTimeout(rest); pic.dataset.mood = r.mood; move(r.move); burst(r.burst ?? 0, d);
    if (ms) rest = setTimeout(() => { pic.dataset.mood = 'calm'; }, ms);
  };
  return { el, move, react, calm: () => { clearTimeout(rest); pic.dataset.mood = 'calm'; } };
}
const HEART = 'M12 20.5C5 15.5 2.5 12 2.5 8.4A4.9 4.9 0 0 1 12 6.7a4.9 4.9 0 0 1 9.5 1.7c0 3.6-2.5 7.1-9.5 12.1z', STAR = 'M12 2.2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.4l-6.1 3.4 1.4-6.8L2.2 9.3l6.9-.8z';
/** 쓰다듬을 수 있는 캐릭터. 홈과 내 캐릭터 화면에서 쓴다. */
let pets = 0;
function petPal() {
  const p = makePal(), t = now();
  let word, hide, last = 0, fast = 0;
  const btn = h('button', { class: 'pet', 'aria-label': `${G.mateInfo(state).name} 쓰다듬기`, onclick: () => {
    const at = Date.now(), day = S.progress(state, words, t); fast = at - last < 700 ? fast + 1 : 0; last = at;
    p.react(reaction(fast > 0 && fast % 4 === 0 ? 'thrilled' : 'pet'), 1800, HEART); buzz(HAPTIC.tap);
    if (word && fast % 4) return; // 빠르게 여러 번 누르면 말은 천천히 바뀐다
    word?.remove(); clearTimeout(hide);
    word = h('span', { class: 'word', role: 'status' }, petLine({ kind: state.game.mate, hour: new Date().getHours(), streak: S.streak(state, t), left: day.goal - day.done, done: day.done }, pets++));
    btn.append(word); hide = setTimeout(() => { word?.remove(); word = null; }, 2600);
  } }, p.el);
  return btn;
}
const gems = (n, sign = '') => h('span', { class: 'gem', 'aria-label': `다이아 ${n}개` }, svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: 'M6.5 3.5h11L22.5 9.5 12 21.5 1.5 9.5z', class: 'g1' }), svg('path', { d: 'M8 9.5h8L12 21.5zM6.5 3.5L8 9.5H1.5zM17.5 3.5L16 9.5h6.5z', class: 'g2' })), `${sign}${num(n)}`);
const levelBar = (lv) => h('div', { class: 'lvbar' }, h('b', {}, `Lv.${lv.level}`), bar({ done: lv.have, goal: lv.need }), h('span', {}, `${num(lv.have)} / ${num(lv.need)}`));
/** 어원 보기, 별표, 다시 듣기로도 오늘의 도전이 채워진다 */
function did(key) { const won = G.did(state, now(), key); persist(); announce(won); }
function announce(won) {
  if (!won.length || !playing()) return;
  toast(`${won.length > 1 ? `도전 ${won.length}개 성공!` : `도전 성공! ${won[0].name}.`} 경험치 +${G.QUEST_XP * won.length}, 다이아 +${G.GEMS.quest * won.length}`); ding(NOTES.coin);
}
const tapEgg = () => { const e = state.game.egg; if (G.ripe(e)) return hatchShow(route); buzz(HAPTIC.tap); toast(`${josa(eggName(e.kind), '이', '가')} 꿈틀거려요. ${eggLeft(e)}.`); };
/** 도전을 누르면 어떻게 하는지 알려 준다 */
const questSheet = (x) => sheet(h('h2', {}, x.name), h('p', { class: 'dim', style: 'word-break:keep-all' }, G.HOW[x.key]), h('p', { class: 'row between qnow' }, h('span', {}, '지금까지'), h('b', {}, x.done ? '완료' : `${x.have}/${x.goal}`)),
  h('button', { class: 'btn primary block', onclick: () => $sheet.close() }, '확인'));
function buddyCard(t) {
  const list = G.quests(state, t), left = list.filter((x) => !x.done).length;
  return h('section', { class: 'card' },
    h('div', { class: 'mate' }, petPal(), h('a', { href: '#play' }, h('div', { class: 'row between' }, h('h2', {}, G.mateInfo(state).name), h('span', { class: 'row', style: 'gap:0' }, gems(state.game.gems), chev())), levelBar(G.levelOf(G.mateOf(state).xp)))),
    state.game.egg ? h('button', { class: 'eggline', onclick: tapEgg }, eggPic(state.game.egg.kind, G.crackOf(state.game.egg)), h('span', {}, h('b', {}, eggName(state.game.egg.kind)), eggLeft(state.game.egg)), G.ripe(state.game.egg) && h('i', {}, '깨우기')) : !G.dexCount(state) && h('a', { class: 'btn block starter', href: '#play' }, '첫 공룡알을 무료로 받아 보세요'),
    h('div', { class: 'quests' }, h('p', {}, h('b', {}, left ? ['오늘의 도전 ', h('i', {}, `${list.length - left}/${list.length}`)] : '오늘의 도전 완료!'), h('small', {}, `하나마다 경험치 ${G.QUEST_XP} · 다이아 ${G.GEMS.quest}개`)),
      list.map((x) => h('button', { class: x.done ? 'won' : '', onclick: () => questSheet(x) }, line(x.done ? 'good' : 'ring'), h('span', {}, x.name), h('em', {}, x.done ? ['완료', line('check')] : `${x.have}/${x.goal}`)))));
}
const medalPic = (tier) => svg('svg', { viewBox: '0 0 48 56', class: `medal ${tier}`, 'aria-hidden': 'true' },
  svg('path', { d: 'M13 2h9l5 17-9 5zM35 2h-9l-5 17 9 5z', class: 'rib' }), svg('circle', { cx: 24, cy: 36, r: 17, class: 'rim' }), svg('circle', { cx: 24, cy: 36, r: 12.5, class: 'disc' }),
  svg('path', { d: 'M24 27.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.9z', class: 'st' }));
const TINT = { fire: '#d63d2e', leaf: '#3d8a35', water: '#1b77bd', stone: '#8a6640', lava: '#a34a1c', wind: '#3f7fa8', steel: '#566579' };
const el = (m) => h('span', { class: 'el', style: `background:${TINT[m.id]}` }, m.el);
function evolveText(mate, lv) {
  const next = G.EVOLVE.find((x) => x > mate.seen);
  return !next ? '끝까지 진화했어요.' : lv.level >= next ? '오늘 분량을 끝내면 진화해요!' : `레벨 ${next}에 진화해요.`;
}
// ── 공룡알 ──
const TEAR = '0,178 34,150 72,192 112,152 152,196 194,154 236,194 268,158 300,176';
const CRACK = ['', 'M176 6L158 44L186 70L164 104', `M176 6L158 44L186 70L164 104L152 196M186 70L214 88M164 104L138 116M${TEAR.replaceAll(' ', 'L')}M72 192L62 226M236 194L250 232`];
const eggPic = (kind, crack = 0) => h('span', { class: 'egg', 'aria-hidden': 'true' }, h('img', { src: `${V.VIL}e-${kind}.webp`, alt: '' }), crack > 0 && svg('svg', { viewBox: '0 0 300 384' }, svg('path', { d: CRACK[crack], class: 'cw' }), svg('path', { d: CRACK[crack] })));
const eggName = (kind) => G.EGGS.find((e) => e.kind === kind).name;
/** 받침에 맞는 조사를 붙인다. 숫자로 끝나면 읽는 소리(영일이삼사오육칠팔구)를 따른다. */
const josa = (word, a, b) => { const c = String(word).at(-1); return word + ((/\d/.test(c) ? '013678'.includes(c) : (c.charCodeAt(0) - 0xac00) % 28) ? a : b); };
/** 알에서 나올 수 있는 속성. 확률을 숨기지 않는다. */
const eggOdds = (kind) => { const list = G.inEgg(state, kind); return list.length > 1 ? `${list.map((m) => m.el).join(', ')} 속성 중 하나가 같은 확률로 태어나요.` : `${list[0].el} 속성이 태어나요.`; };
const eggLeft = (e) => (G.ripe(e) ? '이제 태어날 것 같아요!' : `${e.need - e.n}문제만 더 풀면 태어나요`);
/** 알 고르기 칸 */
const eggCells = (picked, onpick) => h('div', { class: 'eggs' }, G.EGGS.map((e) => { const list = G.inEgg(state, e.kind);
  return h('button', { 'data-egg': e.kind, 'aria-pressed': picked === e.kind, disabled: !list.length, onclick: () => onpick(e.kind) }, eggPic(e.kind), h('b', {}, e.name), h('small', {}, list.length ? list.map((m) => m.el).join(' · ') : '다 태어났어요')); }));
const firstNeed = () => { const p = S.progress(state, words, now()); return p.goal > 0 && p.done >= p.goal ? 0 : Math.max(3, Math.min(15, state.settings.newPerDay)); };
function eggSheet(kind) {
  const price = G.eggPrice(state), short = price - state.game.gems;
  sheet(h('div', { class: 'center' }, h('div', { class: 'bigegg' }, eggPic(kind)), h('h2', { style: 'margin:12px 0 0' }, eggName(kind)), h('p', { class: 'dim' }, eggOdds(kind)), price > 0 && h('p', {}, gems(price))),
    h('button', { class: 'btn primary block', style: 'margin-top:18px', disabled: short > 0, onclick: () => {
      if (!G.takeEgg(state, kind, firstNeed())) return;
      persist(); $sheet.close(); buzz(HAPTIC.ok); fetchMates();
      if (G.ripe(state.game.egg)) return hatchShow(() => { playPage(); scrollTo(0, 0); });
      playPage(); scrollTo(0, 0); toast('알을 품었어요. 공부하면 태어나요.');
    } }, short > 0 ? `다이아 ${num(short)}개가 더 필요해요` : price ? '다이아로 알 데려오기' : '무료로 알 품기'));
}
/** 알을 세 번 두드리면 공룡이 태어난다. 다 보면 after를 부른다. */
function hatchShow(after) {
  const { kind } = state.game.egg, where = location.hash, box = h('button', { class: 'nest', 'aria-label': '알 두드리기' }), text = h('div', { class: 'born', role: 'status' }), foot = h('div', { class: 'foot' });
  let tap = 0;
  const say = (small, big) => text.replaceChildren(h('p', { class: 'eyebrow' }, small), h('h1', {}, big));
  const show = () => box.replaceChildren(eggPic(kind, Math.min(2, tap)));
  const shell = (cls, clip) => { const e = eggPic(kind, 2); e.classList.add('shell', cls); e.style.clipPath = clip; return e; };
  const line = TEAR.split(' ').map((p) => p.split(',')).map(([x, y]) => `${(x / 3).toFixed(1)}% ${(y / 3.84).toFixed(1)}%`);
  box.onclick = () => {
    if (location.hash !== where || !state.game.egg) return;
    tap += 1;
    if (tap < 3) { show(); say(eggName(kind), tap === 1 ? '안에서 움직였어요!' : '한 번만 더!'); buzz([20, 40, 30]); ding(NOTES.coin.slice(0, 1)); if (!still()) box.animate([0, -9, 8, -7, 6, -3, 0].map((d) => ({ transform: `rotate(${d}deg)` })), { duration: 420, easing: 'ease-in-out' }); return; }
    const id = G.hatch(state), m = G.MATES.find((x) => x.id === id);
    persist(); fetchMates(); if (!m) return after();
    box.disabled = true; box.classList.add('open'); el0.classList.add('out');
    box.replaceChildren(buddy(svg, {}, 'wow', id, 0), shell('up', `polygon(0 0,${line.join()},100% 0)`), shell('down', `polygon(${line.join()},100% 100%,0 100%)`));
    ding(NOTES.level, 0.13); buzz([30, 50, 60]); el0.prepend(h('div', { class: 'rays', 'aria-hidden': 'true' }), confetti());
    text.replaceChildren(h('p', { class: 'eyebrow' }, '공룡이 태어났어요!'), h('h1', {}, m.names[0]), h('p', {}, el(m), ` ${m.species}`), h('p', {}, `${m.abouts[0]}.`));
    foot.replaceChildren(h('button', { class: 'btn primary block', onclick: () => { if (location.hash === where) after(); } }, '반가워!'));
    setTimeout(() => foot.querySelector('button')?.focus({ preventScroll: true }), 900);
  };
  shownPage = ''; show(); say(eggName(kind), '톡톡 두드려 보세요');
  const el0 = h('div', { class: 'done hatching' }, h('div', { class: 'mid' }, box, text), foot);
  $app.replaceChildren(el0); scrollTo(0, 0);
}
/** 캐릭터 고르기 칸 */
const mateCells = (list) => h('div', { class: 'closet mates' }, list.map((m) => {
  const own = state.game.mates[m.id], price = G.priceOf(state, m);
  return h('button', { 'data-id': m.id, 'aria-pressed': state.game.mate === m.id, onclick: () => (own ? pickMate(m) : shopSheet(m)) }, buddy(svg, own?.wear, 'calm', m.id, G.stageOf(state, m.id)),
    h('span', {}, G.nameOf(state, m)), own ? h('small', {}, `Lv.${G.levelOf(own.xp).level}`) : gems(price));
}));
/** 공룡 도감: 일곱 속성의 세 가지 모습 */
function dexPage() {
  const n = G.dexCount(state), all = G.DINOS.length * 3;
  page('#dex', h('div', { class: 'row between' }, h('h1', {}, '공룡 도감'), h('b', {}, `${n} / ${all}`)),
    h('section', { class: 'card' }, h('p', { class: 'dim small', style: 'margin-top:0' }, `공룡은 레벨 ${josa(G.EVOLVE[0], '과', '와')} ${G.EVOLVE[1]}에 진화해요. 진화하면 도감이 채워져요.`), bar({ done: n, goal: all })),
    G.DINOS.map((m) => {
      const have = state.game.mates[m.id] ? G.stageOf(state, m.id) : -1;
      return h('section', { class: 'card' }, h('div', { class: 'row' }, el(m), h('h2', { style: 'margin:0' }, m.species)),
        h('div', { class: 'closet dex' }, m.names.map((name, i) => h('button', { class: i > have ? 'lock' : '', onclick: () => (i > have ? toast(have < 0 ? '아직 만나지 못한 공룡이에요.' : `레벨 ${G.EVOLVE[i - 1]}에 진화하면 볼 수 있어요.`) : dexSheet(m, i)) }, buddy(svg, {}, 'calm', m.id, i), h('span', {}, h('small', {}, `No.${G.dexNo(m.id, i)}`), i > have ? '???' : name)))));
    }));
}
const dexSheet = (m, i) => sheet(h('div', { class: 'center' }, h('div', { class: 'big' }, buddy(svg, {}, 'happy', m.id, i)), h('h2', { style: 'margin:0 0 6px' }, m.names[i]), h('div', {}, el(m), h('span', { class: 'dim small' }, ` ${m.species}`)), h('p', {}, `${m.abouts[i]}.`),
  h('div', { class: 'trio spec' }, h('div', {}, h('b', {}, `No.${G.dexNo(m.id, i)}`), h('span', {}, '도감 번호')), h('div', {}, h('b', {}, `${m.m[i]}m`), h('span', {}, '키')), h('div', {}, h('b', {}, `${num(m.kg[i])}kg`), h('span', {}, '몸무게')))));
const weekName = (ago) => (ago === 0 ? '이번 주의 나' : ago === 1 ? '지난주의 나' : `${ago}주 전의 나`);
/** 다이아를 어떻게 받는지 */
function gemSheet() {
  const m = G.GEMS.medal, v = V.GROW.map((x) => x[3]);
  sheet(h('h2', {}, '다이아 받는 방법'), h('table', { class: 'score earn' }, h('tbody', {}, [['하루 분량 끝내기', G.GEMS.clear], ['오늘의 도전 하나', G.GEMS.quest], ['황금 문제 맞히기', G.GEMS.golden], ['헷갈리는 단어 훈련', G.GEMS.focus, '하루에 한 번'], ['레벨 업', G.GEMS.level], ['공룡 진화', G.GEMS.evolve],
    ['이달의 메달', `${m.bronze}~${m.gold}`, '동·은·금메달마다 달라요'], ['마을에 새로 생긴 것', `${Math.min(...v)}~${Math.max(...v)}`, '나중에 생길수록 많아요']].map(([name, n, how]) => h('tr', {}, h('th', {}, h('span', {}, name, how && h('small', {}, how))), h('td', {}, gems(n)))))),
    h('button', { class: 'btn primary block', onclick: () => $sheet.close() }, '확인'));
}
function playPage() {
  const t = now(), g = state.game, mate = G.mateOf(state), info = G.mateInfo(state), lv = G.levelOf(mate.xp), lg = G.league(state, t), month = t.slice(0, 7), days = G.monthDays(state, month), next = G.nextMedal(days);
  const medals = Object.entries(g.medals).sort(([a], [b]) => (a < b ? 1 : -1)), coming = G.ITEMS.find((x) => x.level > lv.level);
  const wear = (x) => {
    if (x.level > lv.level) return toast(`레벨 ${x.level}부터 입을 수 있어요.`);
    if (mate.wear[x.slot] === x.id) delete mate.wear[x.slot]; else mate.wear[x.slot] = x.id;
    persist(); buzz(HAPTIC.tap); playPage();
  };
  page('#play', h('div', { class: 'row between' }, h('h1', {}, `내 ${info.dino ? '공룡' : '친구'} ${info.name}`), h('button', { class: 'purse', 'aria-label': `다이아 ${num(g.gems)}개. 받는 방법 보기`, onclick: gemSheet }, gems(g.gems), chev())),
    h('section', { class: 'card center' }, h('div', { class: 'big' }, petPal()), levelBar(lv), info.dino && h('p', { class: 'small' }, el(info), ` 속성 · ${evolveText(mate, lv)}`), h('p', { class: 'dim small' }, coming ? `${josa(`레벨 ${coming.level}`, '이', '가')} 되면 ${josa(coming.name, '을', '를')} 받아요.` : '옷장에 있는 것을 모두 받았어요.')),
    eggCard(),
    h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', {}, '함께할 공룡'), h('span', { class: 'dim small' }, '고른 공룡이 경험치를 받아요')),
      G.dexCount(state) > 0 ? mateCells(G.DINOS.filter((m) => g.mates[m.id])) : h('p', { class: 'dim small' }, '아직 태어난 공룡이 없어요.'), h('a', { class: 'btn block', href: '#dex' }, `공룡 도감 ${G.dexCount(state)} / ${G.DINOS.length * 3}`)),
    h('section', { class: 'card' }, h('h2', {}, '함께할 친구'), mateCells(G.MATES.filter((m) => !m.dino))),
    h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', {}, `${info.name}의 옷장`), h('span', { class: 'dim small' }, `${G.ITEMS.length}개 중 ${G.ITEMS.filter((x) => x.level <= lv.level).length}개`)),
      h('div', { class: 'closet' }, G.ITEMS.map((x) => { const open = x.level <= lv.level; return h('button', { class: open ? '' : 'lock', 'aria-pressed': mate.wear[x.slot] === x.id, onclick: () => wear(x) }, itemPic(svg, x.id, state.game.mate, G.stageOf(state, state.game.mate)), h('span', {}, open ? x.name : `레벨 ${x.level}`)); }))),
    h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', {}, '지난주의 나와 겨루기'), h('span', { class: 'dim small' }, '매주 새로 시작')),
      h('p', { class: 'dim small' }, lg.rows.length < 2 ? '다음 주부터 지난주의 나와 겨룰 수 있어요.' : lg.above ? `${num(lg.above.xp - lg.mine + 1)}점만 더 모으면 ${weekName(lg.above.ago)}를 앞질러요.` : '지금까지 중 가장 잘하고 있어요!'),
      h('ol', { class: 'league' }, lg.rows.map((r, i) => h('li', { class: r.ago ? '' : 'me' }, h('b', {}, i + 1), h('span', {}, weekName(r.ago)), h('span', {}, `${num(r.xp)}점`))))),
    h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', {}, '이달의 메달'), h('span', { class: 'dim small' }, days ? `${+month.slice(5)}월에 ${days}일 공부했어요` : '이번 달은 아직이에요')),
      h('p', { class: 'dim small' }, next ? `${next.days - days}일 더 공부하면 ${next.name}이에요.` : '금메달까지 다 채웠어요.'),
      h('div', { class: 'medals' }, G.MEDALS.toReversed().map((m) => h('div', { class: days >= m.days ? '' : 'lock' }, medalPic(m.tier), h('span', {}, `${m.days}일`)))),
      medals.length > 0 && h('div', { class: 'shelf' }, medals.map(([m, tier]) => h('span', {}, medalPic(tier), `${m.slice(2, 4)}년 ${+m.slice(5)}월`)))),
    h('section', { class: 'card nums' }, h('div', {}, h('b', {}, num(g.xp)), h('span', { class: 'dim small' }, '모은 경험치')), h('div', {}, h('b', {}, `${g.best}콤보`), h('span', { class: 'dim small' }, '최고 콤보'))));
}
/** 품고 있는 알이나, 데려올 수 있는 알 */
function eggCard() {
  const e = state.game.egg, price = G.eggPrice(state), left = G.DINOS.filter((m) => !state.game.mates[m.id]).length;
  if (e) return h('section', { class: 'card center' }, h('div', { class: 'bigegg' }, eggPic(e.kind, G.crackOf(e))), h('h2', { style: 'margin:12px 0 0' }, eggName(e.kind)), h('p', { class: 'dim' }, eggLeft(e)), G.ripe(e) ? h('button', { class: 'btn primary block', style: 'margin-top:14px', onclick: tapEgg }, '알 깨우기') : h('div', { style: 'margin-top:14px' }, bar({ done: e.n, goal: e.need })));
  if (!left) return h('section', { class: 'card' }, h('h2', {}, '공룡알'), h('p', { class: 'dim', style: 'margin:0' }, '공룡 일곱이 모두 태어났어요. 이제 진화시켜 도감을 채워 보세요.'));
  return h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', {}, '공룡알 데려오기'), price ? h('span', { class: 'row dim small', style: 'gap:5px' }, '알 하나에 ', gems(price)) : h('b', { class: 'free' }, '첫 알 무료')), eggCells('', eggSheet), h('p', { class: 'dim small', style: 'margin:12px 0 0' }, '이미 있는 공룡은 다시 안 나와요. 알에 적힌 속성은 나올 확률이 같아요.'));
}
function pickMate(m) { G.choose(state, m.id); persist(); buzz(HAPTIC.tap); playPage(); scrollTo(0, 0); }
function shopSheet(m) {
  const price = G.priceOf(state, m), short = price - state.game.gems;
  sheet(h('div', { class: 'center' }, h('div', { class: 'big' }, buddy(svg, {}, 'happy', m.id)), h('h2', { style: 'margin:0 0 6px' }, G.nameOf(state, m)), h('p', { class: 'dim' }, `${m.about}.`), h('p', {}, gems(price))),
    h('button', { class: 'btn primary block', style: 'margin-top:18px', disabled: short > 0, onclick: () => {
      if (!G.buy(state, m.id)) return;
      persist(); $sheet.close(); ding(NOTES.level, 0.13); buzz(HAPTIC.ok); playPage(); scrollTo(0, 0); toast(`${G.nameOf(state, m)}, 이제 함께 공부해요!`);
    } }, short > 0 ? `다이아 ${num(short)}개가 더 필요해요` : '다이아로 데려오기'));
}
/** 공부하는 중에 잠깐 나타났다 사라지는 응원. 누를 필요도, 기다릴 필요도 없다. */
function pep(title, sub, mood) {
  if (pal && q.room) return say(title, sub);
  document.querySelector('.pep')?.remove();
  const el = h('div', { class: 'pep', role: 'status' }, me(mood), h('div', {}, h('b', {}, title), h('span', {}, sub)));
  document.body.append(el); setTimeout(() => el.remove(), 2600);
}
const hush = () => document.querySelector('.pep')?.remove();
/** 답한 뒤의 점수, 콤보, 응원 */
function celebrate() {
  const g = q.got;
  if (!g || !playing()) return;
  const n = state.today.reviewed.length + state.today.news.length, p = S.progress(state, words, now()), left = p.goal - p.done;
  pal?.react(reaction('right', g.combo));
  if (g.combo > 1) ding(comboNotes(g.combo)); else if (g.golden) ding(NOTES.coin);
  if (q.kind !== 'retry' && state.history[now()].n === S.STREAK_MIN && left > 0) { const d = S.streak(state, now()); pep(d > 1 ? `${d}일 연속 달성!` : '연속 학습 1일째!', '이제 언제 그만둬도 기록이 이어져요', 'wow'); buzz([30, 60, 30]); }
  else if (g.combo && g.combo % 5 === 0) { pep(`${g.combo}콤보!`, g.combo >= 15 ? '아무도 못 말려요' : g.combo >= 10 ? '완전히 불붙었어요' : '한 번도 안 틀리고 있어요', 'wow'); buzz([30, 60, 30, 60, 60]); }
  else if (g.golden) pep('황금 문제 성공!', `경험치 +${g.xp}, 다이아 +${G.GEMS.golden}`, 'wow');
  else if (q.kind !== 'retry' && n % 10 === 0 && left > 0) pep(left <= 10 ? '거의 다 왔어요' : '좋아요, 이 흐름이에요', `벌써 ${n}문제를 풀었어요`, 'happy');
  if (q.crack && !g.won.length) { toast(G.ripe(state.game.egg) ? '알이 흔들려요. 곧 태어날 것 같아요!' : '알에 금이 갔어요!'); ding(NOTES.coin); }
  announce(g.won);
}
/** 숫자가 0에서 차오른다 */
function countUp(el, total, pre = '') {
  el.textContent = pre + num(total);
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const at = Date.now(), run = () => { const k = Math.min(1, (Date.now() - at) / 900); el.textContent = pre + num(Math.round(total * (1 - (1 - k) ** 3))); if (k < 1 && el.isConnected) requestAnimationFrame(run); };
  run();
}
/** 학습을 끝낸 뒤 한 장씩 넘기는 보상 화면. 다 보면 done을 부른다. */
function rewardSlides(list, done) {
  const t = now(), lg = G.league(state, t);
  const show = (i) => {
    if (location.hash !== '#study') return;
    if (i === list.length) return done();
    const r = list[i], total = state.game.days[t] ?? 0, count = h('b', { class: 'count' }, num(total)), at = Date.now();
    const next = () => { if (Date.now() - at > 350) show(i + 1); }; // 앞 장을 누른 손가락이 다음 장까지 넘기지 않게
    const body = {
      points: () => [h('div', { class: 'big' }, me('happy')), h('p', { class: 'eyebrow' }, '오늘 모은 경험치'), count, state.game.today?.date === t && state.game.today.gems > 0 && gems(state.game.today.gems, '+'), levelBar(G.levelOf(G.mateOf(state).xp)),
        lg.pace != null && h('p', {}, lg.mine > lg.pace ? `지난주 이맘때보다 ${num(lg.mine - lg.pace)}점 앞서고 있어요.` : lg.mine === lg.pace ? '지난주 이맘때와 똑같아요.' : `지난주 이맘때의 나까지 ${num(lg.pace - lg.mine)}점 남았어요.`)],
      trophy: () => [h('div', { class: 'big cup' }, pic('trophy')), h('h1', {}, `${num(r.n)}번째 학습 완료`), h('p', {}, '하루하루가 쌓여 여기까지 왔어요.')],
      medal: () => [h('div', { class: 'big' }, medalPic(r.medal.tier)), h('h1', {}, `${r.month}월 ${r.medal.name}`), h('p', {}, `이번 달에 ${r.n}일이나 공부했어요.`), gems(r.gems, '+')],
      level: () => [h('div', { class: 'big' }, me('wow', { ...G.mateOf(state).wear, ...Object.fromEntries(r.items.filter((x) => x.slot !== 'color' || r.items.length === 1).map((x) => [x.slot, x.id])) })), h('p', { class: 'eyebrow' }, '레벨 업!'), h('h1', {}, `${G.mateInfo(state).name} 레벨 ${r.level} 달성`), gems(r.gems, '+'),
        r.items.length > 0 ? [h('p', {}, r.items.length > 1 ? `선물 ${r.items.length}개를 받았어요.` : '선물을 받았어요.'), h('div', { class: 'gifts' }, r.items.map((x) => h('div', {}, itemPic(svg, x.id, state.game.mate, G.stageOf(state, state.game.mate)), h('span', {}, x.name))))] : h('p', {}, '다음 레벨에는 어떤 선물이 있을까요?')],
      evolve: () => [h('div', { class: 'big morph' }, buddy(svg, G.mateOf(state).wear, 'wow', state.game.mate, r.from), buddy(svg, G.mateOf(state).wear, 'happy', state.game.mate, r.stage)), h('p', { class: 'eyebrow' }, '진화했어요!'), h('h1', {}, r.name), h('p', {}, `${r.about}.`), gems(r.gems, '+')],
    }[r.type]();
    shownPage = '';
    $app.replaceChildren(h('div', { class: `done reward r-${r.type}`, onclick: next }, r.type === 'evolve' ? h('div', { class: 'rays', 'aria-hidden': 'true' }) : r.type !== 'points' && confetti(), h('div', { class: 'mid' }, body), h('div', { class: 'foot' }, h('button', { class: 'btn primary block' }, '계속'))));
    ding(r.type === 'points' ? NOTES.coin : r.type === 'level' || r.type === 'evolve' ? NOTES.level : NOTES.medal, 0.13); buzz([30, 50, 60]);
    if (r.type === 'points') countUp(count, total);
  };
  show(0);
}
/** 최근 7일 막대와 그날의 시간·문제 수. 막대를 누르면 그날 값으로 바뀐다. */
function weekCard(days, t) {
  const of = (d) => state.history[d] ?? {}, top = Math.max(1, ...days.map((d) => of(d).n ?? 0));
  const day = (d) => (d === t ? '오늘' : '일월화수목금토'[T.weekday(d)]);
  const when = h('span', { class: 'dim small' }), time = h('b'), count = h('b');
  const bars = days.map((d) => {
    const n = of(d).n ?? 0, b = h('b'); b.style.height = `${(n / top) * 100}%`;
    return h('button', { onclick: () => pick(d), 'aria-label': `${day(d)} ${n}문제, ${T.duration(of(d).sec ?? 0)}` }, h('i', {}, b), h('span', {}, day(d)));
  });
  function pick(d) {
    bars.forEach((b, i) => b.setAttribute('aria-pressed', String(days[i] === d)));
    when.textContent = d === t ? '오늘' : `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
    time.textContent = of(d).n && of(d).sec == null ? '–' : T.clock(of(d).sec ?? 0); count.textContent = of(d).n ?? 0;
  }
  pick(t);
  return h('section', { class: 'card' }, h('a', { class: 'row between head', href: '#stats' }, h('h2', {}, '학습 정보'), h('span', { class: 'row', style: 'gap:0' }, when, chev())),
    h('div', { class: 'week' }, bars),
    h('div', { class: 'sum' }, h('div', {}, h('span', { class: 'dim' }, '시간'), time), h('div', {}, h('span', { class: 'dim' }, '문제'), count)));
}
function bar(p) { const i = h('i'); i.style.width = `${p.goal ? (p.done / p.goal) * 100 : 100}%`; return h('div', { class: 'bar' }, i); }
function stepper() {
  const b = h('b', {}, extraN), set = (d) => () => { extraN = Math.min(50, Math.max(5, extraN + d)); b.textContent = extraN; };
  return h('div', { class: 'stepper' }, h('button', { onclick: set(-5), 'aria-label': '줄이기' }, '−'), b, h('button', { onclick: set(5), 'aria-label': '늘리기' }, '+'));
}
function startExtra() { S.addExtra(state, words, extraN, now()); persist(); go('#study'); }

// ── 학습 ──
let drill = null; // 별표 문장이나 헷갈리는 단어만 푸는 연습. 복습 일정, 오답, 오늘 문제 수에는 반영하지 않는다.
function startDrill() {
  const queue = starQueue(state, (id) => byId.has(id));
  if (!queue.length) return toast('별표한 문장이 아직 없어요.');
  drill = { queue, goal: queue.length, done: 0, clean: 0 }; q = null; go('#study');
}
/** 헷갈리는 단어 집중 훈련. only가 'pairs'면 짝 고르기만 한다. */
async function startFocus(only) {
  try { await F.loadPairs(); } catch { if (only === 'pairs') return toast('인터넷에 연결한 뒤 다시 눌러 주세요.'); }
  let queue;
  if (only === 'listen') queue = listenQueue(state, words);
  else if (only === 'pairs') queue = F.pairQuiz(F.pairs);
  else { const p = F.plan(state, words, F.pairs, now()); queue = [...p.picks, ...p.writes]; }
  if (!queue.length) return toast(only === 'listen' ? '먼저 단어를 몇 개 배워 주세요.' : '오늘 훈련할 단어를 모두 끝냈어요.');
  drill = { queue: queue.map((x) => ({ ...x, ...x.ex, answer: x.answer ?? x.ex.answer })), goal: queue.length, done: 0, clean: 0, focus: only ?? 'words', cured: [], again: [] };
  q = null;
  if (location.hash === '#study') study(); else go('#study');
}
/** 짝을 나란히 놓고 비교한다. mark는 이번 문제의 답 */
const compare = (p, mark) => h('div', { class: 'cmp' }, p.tip && h('p', { class: 'tipline' }, p.tip),
  h('div', { class: 'duo' }, p.items.map((x) => h('button', { class: x.word === mark ? 'on' : '', onclick: () => speak(x.ex ? full(x.ex) : x.word) }, h('b', { lang: 'en' }, x.word), h('span', {}, x.meaning), x.ex && h('small', { lang: 'en' }, x.ex.pre, h('i', {}, x.ex.answer), x.ex.post)))));
function drawPick() {
  const { ex, item } = q, over = q.phase === 'done', right = q.chosen === item.answer;
  shownPage = '';
  const choose = (o) => {
    if (q.phase !== 'pick') return;
    q.chosen = o.word; q.phase = 'done'; doneAt = Date.now(); q.failed = o.word !== item.answer;
    if (q.failed) { item.options = [...item.options.slice(1), item.options[0]]; drill.queue.push(item); } else { drill.done++; if (!drill.missed?.includes(item)) drill.clean++; }
    if (q.failed) (drill.missed ??= []).push(item);
    flushTime(); persist(); buzz(q.failed ? HAPTIC.bad : HAPTIC.ok); drawPick();
    pal?.react(reaction(q.failed ? 'wrong' : 'right'), q.failed ? 2600 : 0);
    if (state.settings.autoSpeak) speak(full(ex));
  };
  const pair = item.pair ?? { tip: `전에 ‘${item.options.find((o) => o.word !== item.answer).word}’라고 쓴 적이 있어요. 뜻을 비교해 보세요.`, items: item.options };
  const said = !over ? '어느 쪽이 맞을까요?' : right ? '맞아요!' : `여기서는 ‘${item.answer}’ 쪽이 맞아요`;
  sitting();
  $app.replaceChildren(h('div', { class: 'study' }, studyTop(),
    h('div', { class: 'q' }, h('div', { class: 'qcard' }, h('div', { class: 'tags' }, h('span', { class: 'tag' }, '헷갈리는 짝')),
      h('div', { class: 'en', lang: 'en' }, dialog([[ex.pre.replaceAll(' // ', ' – '), h('span', { class: `gap ${over ? 'ok' : ''}` }, over ? ex.answer : ' '), ex.post.replaceAll(' // ', ' – ')]])),
      h('div', { class: 'ko' }, dialog(ex.ko.split(' // ').map(koNodes))),
      over && compare(pair, item.answer)),
    !over && (pal ? h('div', { class: 'talk' }, h('div', { class: 'msg' }, said), pal.el) : h('div', { class: 'msg' }, said))),
    h('div', { class: 'picks' }, over ? [h('div', { class: `msg ${right ? 'good' : 'bad'}`, role: 'status' }, line(right ? 'good' : 'again'), said), h('button', { class: 'next', onclick: next }, '다음 문제')]
      : item.options.map((o) => h('button', { onclick: () => choose(o), lang: 'en' }, o.word)))));
  if (over) $app.querySelector('.qcard').classList.add(right ? 'fine' : 'shake'); else if (pal) fitPal();
}
/** 별표 단추. 켜고 끈 뒤 after를 부른다. */
const starButton = (id, ex, after) => {
  const on = !!findStar(state, id, ex);
  return h('button', { class: 'star', 'aria-pressed': on, 'aria-label': on ? '별표 지우기' : '별표 문장에 보관', onclick: () => {
    const before = state.stars, added = toggleStar(state, id, ex, now());
    persist(); buzz(HAPTIC.tap); after(added);
    if (added) { toast('별표 문장에 보관했어요.'); did('star'); }
    else toast('별표를 지웠어요.', { label: '되돌리기', run: () => { state.stars = before; persist(); after(); } });
  } }, icon('star'));
};
function starsPage() {
  const list = state.stars.filter((s) => byId.has(s.id)), draw = () => { if (location.hash === '#stars') starsPage(); };
  page('#stars', h('h1', {}, '별표 문장'),
    !list.length ? h('div', { class: 'card' }, h('p', { class: 'dim' }, '아직 보관한 문장이 없어요. 문제를 맞힌 뒤 아래의 별표를 눌러 보세요.'))
      : [h('button', { class: 'btn primary block', onclick: startDrill }, list.length > 20 ? '20문장 공부하기' : `${list.length}문장 공부하기`),
        h('p', { class: 'dim small' }, '문장을 누르면 읽어 줘요. 여기서 푼 결과는 복습 일정에 영향을 주지 않아요.'),
        h('section', { class: 'card stars' }, list.map((s) => h('div', { class: 'row between' },
          h('button', { class: 'say', onclick: () => speak(full(s)) }, h('span', { lang: 'en' }, s.pre.replaceAll(' // ', ' – '), h('b', {}, s.answer), s.post.replaceAll(' // ', ' – ')),
            h('small', {}, s.ko.replace(/[{}]/g, '').replaceAll(' // ', ' – ') || byId.get(s.id).meaning)), starButton(s.id, s, draw))))]);
}
function focusDone() {
  const { goal, clean, focus, cured, again } = drill, t = now(), won = focus === 'words' && playing() && G.focused(state, t), left = focus === 'words' ? F.plan(state, words, F.pairs, t).left : 1;
  const text = { words: ['시든 나무를 돌봤어요', '다른 나무도 살리기', '#wrong', '오답노트로'], pairs: ['짝 고르기를 끝냈어요', '한 번 더', '#pairs', '짝 모음 보기'], listen: ['리스닝 연습을 끝냈어요', '10문제 더 듣기', '#home', '홈으로'] }[focus];
  const names = (ids) => h('div', { class: 'chips' }, [...new Set(ids)].map((id) => byId.get(id)?.word).filter(Boolean).map((w) => h('span', {}, w)));
  shownPage = ''; persist();
  $app.replaceChildren(h('div', { class: 'done' }, h('div', { class: 'mid' }, playing() && h('div', { class: 'big' }, me(clean === goal ? 'wow' : 'happy')),
    h('p', { class: 'eyebrow' }, text[0]), h('h1', {}, clean === goal ? '모두 한 번에 맞혔어요' : `${goal}개 중 ${clean}개를 한 번에 맞혔어요`),
    won && h('p', { class: 'row', style: 'justify-content:center' }, `경험치 +${G.FOCUS_XP}`, gems(G.GEMS.focus, '+')),
    cured.length > 0 && h('div', { class: 'card' }, h('h2', {}, '이제 헷갈리지 않는 단어'), names(cured)),
    again.length > 0 && h('div', { class: 'card' }, h('h2', {}, '한 번 더 볼 단어'), names(again), focus === 'words' && h('p', { class: 'dim small' }, '다음 훈련에 먼저 나와요.'))),
    h('div', { class: 'foot' }, left > 0 && h('button', { class: 'btn primary block', onclick: () => startFocus(focus === 'words' ? undefined : focus) }, text[1]), h('button', { class: `btn block ${left > 0 ? '' : 'primary'}`, onclick: () => go(text[2]) }, text[3]))));
  if (won) ding(NOTES.coin);
}
/** 헷갈리는 짝 모음. 내가 배운 단어가 든 짝이 먼저 나온다. */
async function pairsPage() {
  try { await F.loadPairs(); } catch { return page('#pairs', h('h1', {}, '헷갈리는 짝'), h('div', { class: 'card' }, '인터넷에 연결한 뒤 다시 열어 주세요.')); }
  if (location.hash !== '#pairs') return;
  const seen = new Set(words.filter((w) => state.cards[w.id]).map((w) => w.word.replaceAll('~', '').trim().toLowerCase())), mine = (p) => p.items.some((x) => seen.has(x.word));
  const block = (title, list) => list.length > 0 && h('section', { class: 'card' }, h('h2', {}, title), list.map((p) => h('button', { class: 'item', onclick: () => sheet(h('h2', {}, p.items.map((x) => x.word).join(' · ')), compare(p), h('p', { class: 'dim small' }, '단어를 누르면 예문을 읽어 줘요.')) }, h('b', { lang: 'en' }, p.items.map((x) => x.word).join(' · ')), h('span', { class: 'dim', style: 'display:block' }, p.items.map((x) => x.meaning).join(' / ')))));
  page('#pairs', h('h1', {}, '헷갈리는 짝'), h('button', { class: 'btn primary block', onclick: () => startFocus('pairs') }, '10문제 풀어 보기'),
    block('내가 배운 단어의 짝', F.pairs.filter(mine)), block('다른 짝', F.pairs.filter((p) => !mine(p))));
}
function drillDone() {
  if (drill.focus) return focusDone();
  const { goal, clean } = drill;
  shownPage = '';
  $app.replaceChildren(h('div', { class: 'done' }, h('div', { class: 'mid' }, h('p', { class: 'eyebrow' }, `별표 문장 ${goal}개를 끝냈어요`), h('h1', {}, clean === goal ? '모두 한 번에 맞혔어요' : `${clean}개를 한 번에 맞혔어요`), h('p', {}, '자주 볼수록 입에 붙어요.')),
    h('div', { class: 'foot' }, h('button', { class: 'btn primary block', onclick: startDrill }, '한 번 더'), h('button', { class: 'btn block', onclick: () => go('#stars') }, '별표 문장 보기'))));
}
function loadQuestion() {
  if (drill) {
    let s; do s = drill.queue.shift(); while (s && s.type !== 'pick' && !byId.has(s.id));
    if (s?.type === 'pick') { q = { id: s.id, kind: 'pick', item: s, ex: s.ex, day: now(), phase: 'pick', input: newSlots(''), msg: '', tone: '' }; return; }
    q = s ? { id: s.id, kind: drill.focus ? 'focus' : 'star', star: s, listen: !!s.listen, day: now(), word: byId.get(s.id), ex: s, input: newSlots(s.answer), typed: '', phase: 'ask', hinted: false, second: false, msg: '', tone: '' } : null;
    return;
  }
  const nq = S.nextQuestion(state, words, now());
  persist();
  if (!nq) { q = null; return; }
  const word = byId.get(nq.id), card = state.cards[nq.id];
  const ex = pickExample(word, card?.seen ?? 0);
  const golden = playing() && nq.kind !== 'retry' && G.isGolden(now(), nq.id);
  const listen = !!window.speechSynthesis && isListen(state.settings, now(), { ...nq, golden });
  q = { ...nq, golden, listen, day: now(), word, ex, last: card?.last, input: newSlots(ex.answer), typed: '', phase: 'ask', hinted: false, second: false, msg: '', tone: '' };
}
function study() {
  stopListening(); asking = false;
  if (!drill) guardStreak();
  if (!drill && q && q.phase === 'ask' && q.day !== now()) q = null; // 자정이 지나면 새 날의 문제로
  if (!q && applyUpdate()) return;
  if (!q || (q.kind !== 'pick' && !byId.has(q.id))) loadQuestion();
  if (!q) return drill ? drillDone() : state.today.short && state.today.date === now() && S.progress(state, words, now()).done ? shortDone() : doneScreen();
  if (q.kind === 'pick') return drawPick();
  if (!drill && !trip) { trip = { n: 0, first: 0, fresh: 0, again: 0, sec: 0, xp: state.game.xp, gems: state.game.gems }; keepTrip(); }
  drawStudy();
  if (q.listen && q.phase === 'ask' && !q.heard) { q.heard = true; sayIt(); }
}
/** 듣기 문제의 문장을 읽는다. 소리를 낼 수 없는 폰이면 뜻을 보고 푸는 문제로 바꾼다. */
function sayIt(rate) {
  const mine = q, wave = (on) => $app.querySelector('.hear')?.classList.toggle('on', on);
  speak(full(q.ex), rate, undefined, { onstart: () => wave(true), onend: () => wave(false), onerror: (e) => {
    wave(false);
    if (q === mine && q.phase === 'ask' && q.listen && !['interrupted', 'canceled', 'not-allowed'].includes(e.error)) { q.listen = false; drawStudy(); toast('소리를 낼 수 없어 뜻을 보고 푸는 문제로 바꿨어요.'); }
  } });
}
function readInstead() {
  q.listen = false; window.speechSynthesis.cancel(); drawStudy();
  if (drill) for (const x of drill.queue) x.listen = false;
  else toast('뜻을 보고 풀어 보세요.', { label: '오늘은 리스닝 끄기', run: () => { state.settings.listenOff = now(); persist(); } });
}
const hearBox = () => h('div', { class: 'hear' }, h('button', { class: 'play', onclick: () => sayIt() }, line('word'), '다시 듣기'), h('button', { onclick: () => sayIt(0.6) }, line('slow'), '느리게'));
let cheered = ''; // 같은 결과를 다시 그릴 때는 축하 효과를 되풀이하지 않는다
function confetti() {
  const colors = ['#2272eb', '#ff7a1a', '#ffc53d', '#12b886', '#f06595'], r = Math.random;
  return h('div', { class: 'confetti', 'aria-hidden': 'true' }, Array.from({ length: 36 }, (_, i) =>
    h('i', { style: `left:${r() * 100}%;background:${colors[i % 5]};--x:${r() * 80 - 40}px;--r:${r() * 900 - 450}deg;animation-duration:${1.6 + r() * 1.4}s;animation-delay:${r() * 0.5}s` })));
}
/** 끝낸 화면의 큰 그림. 새로 돋은 가지 앞에서 공룡이 기뻐한다. */
const hero = () => h('div', { class: `hero ${playing() ? 'duo' : ''}` }, sprig(svg), playing() && me('happy'));
/** 짧은 공부를 끝낸 화면. 원래 분량으로 되돌려 두고, 더 할지 묻는다. */
function shortDone() {
  if (playing() && state.game.egg) return hatchShow(shortDone);
  setTrip(null); localStorage.setItem('haru.lit', now());
  const t = now(), n = state.today.short, before = state.today.reviewed.length + state.today.news.length, was = n === Day.EASY;
  fullDay();
  const p = S.progress(state, words, t), left = p.goal - p.done, streak = S.streak(state, t), got = was && playing() ? Day.gift(state, t) : 0;
  if (left <= 0 && !p.retry) return doneScreen();
  persist(); shownPage = '';
  $app.replaceChildren(h('div', { class: 'done fresh' }, confetti(), h('div', { class: 'mid' }, hero(),
    h('p', { class: 'eyebrow' }, was ? '다시 시작했어요' : `${Math.min(n, before)}문제를 끝냈어요`), h('h1', {}, streak > 1 ? `${streak}일 연속을 지켰어요` : '오늘 공부를 해냈어요'),
    h('p', {}, was ? '다시 돌아온 게 제일 어려운 일이에요. 내일도 잠깐 만나요.' : '짧아도 매일 하는 게 오래 기억하는 비결이에요.'), got > 0 && h('p', { class: 'row', style: 'justify-content:center' }, '돌아온 선물 ', gems(got, '+')),
    h('div', { class: 'card', style: 'margin-top:14px' }, leaves(Array.from({ length: 7 }, (_, i) => S.addDays(t, i - 6)), t))),
  h('div', { class: 'foot' }, h('p', { class: 'more' }, `오늘 분량은 ${left}문제 남았어요.`), h('button', { class: 'btn block', style: 'margin:0', onclick: () => study() }, '이어서 더 하기'), h('button', { class: 'btn primary block', onclick: () => go('#home') }, '오늘은 여기까지'))));
  buzz([30, 50, 60]); if (state.settings.cheerSound !== false) playFanfare(false);
}
/** 이번에 앉아서 푼 것. 새 버전으로 다시 열려도 이어지게 창이 열려 있는 동안 적어 둔다. xp와 gems는 시작할 때 가진 양이다. */
let trip = (() => { try { return JSON.parse(sessionStorage.getItem('haru.trip')); } catch { return null; } })(), asking = false, parked = null;
function keepTrip() { if (trip) sessionStorage.setItem('haru.trip', JSON.stringify(trip)); else sessionStorage.removeItem('haru.trip'); }
function setTrip(x) { trip = x; keepTrip(); }
const tried = () => !!trip && trip.n + trip.again > 0;
/** 공부하다가 그만할 때. 푼 것이 있으면 그냥 나가지 않고, 연속 학습 → 레벨 업·진화 → 이번에 공부한 것을 차례로 보여 준다. */
function quit() {
  const t = now();
  if (!tried()) { setTrip(null); return go('#home'); }
  stopListening(); hush(); window.speechSynthesis?.cancel(); clearTimeout(idle); flushTime(); keepTrip(); persist();
  if (q?.phase !== 'ask' && !S.nextQuestion(state, words, t)) { q = null; return study(); } // 마지막 문제까지 풀었으면 끝낸 화면으로
  parked = q?.phase === 'ask' ? q : null; q = null; asking = true;
  if (!S.studied(state, t)) return nearScreen();
  const grown = () => {
    const list = playing() ? G.grown(state, t) : [];
    if (list.length) return rewardSlides(list, () => { G.seenRewards(state, list, t, state.game.shown); persist(); hatch(); });
    hatch();
  };
  const hatch = () => (playing() && state.game.egg && G.ripe(state.game.egg) ? hatchShow(tripScreen) : tripScreen());
  if (localStorage.getItem('haru.lit') === t) return grown();
  localStorage.setItem('haru.lit', t); litScreen(grown);
}
function resume() { q = parked; parked = null; study(); }
const leave = () => go('#home');
const last7 = (t) => leaves(Array.from({ length: 7 }, (_, i) => S.addDays(t, i - 6)), t);
/** 연속 학습까지 조금 남았을 때 */
function nearScreen() {
  const left = toStreak(), n = S.streak(state, now()), xp = state.game.xp - trip.xp;
  shownPage = '';
  $app.replaceChildren(h('div', { class: 'done near' }, h('div', { class: 'mid' }, playing() && h('div', { class: 'big' }, me('wow')),
    h('p', { class: 'eyebrow' }, '잠깐만요!'), h('h1', {}, `${left}문제만 더 풀면`, h('br'), n > 0 ? `${n + 1}일 연속이에요` : '연속 학습 1일째예요'),
    h('div', { class: 'sprouts', role: 'img', 'aria-label': `${S.STREAK_MIN}문제 중 ${S.STREAK_MIN - left}문제` }, Array.from({ length: S.STREAK_MIN }, (_, i) => svg('svg', { viewBox: '-17 -39 34 41', class: i < S.STREAK_MIN - left ? 'on' : '' }, svg('path', { d: LEAF })))),
    h('p', {}, playing() && xp > 0 ? `푼 문제와 경험치 +${num(xp)}, 모두 저장했어요.` : '푼 문제는 모두 저장했어요.')),
  h('div', { class: 'foot' }, h('button', { class: 'btn primary block', onclick: resume }, '이어서 풀기'), h('button', { class: 'btn block', onclick: leave }, '그만하기'))));
  buzz(HAPTIC.tap);
}
/** 오늘 처음으로 연속 학습을 이었을 때 */
function litScreen(after) {
  const t = now(), c = T.cheer(state, t), at = Date.now();
  shownPage = '';
  $app.replaceChildren(h('div', { class: 'done fresh lit' }, confetti(), h('div', { class: 'mid' }, hero(),
    h('p', { class: 'eyebrow' }, c.n > 1 ? '연속 학습을 이었어요' : '연속 학습이 시작됐어요'), h('h1', {}, c.n > 1 ? `${c.n}일 연속 달성!` : '연속 1일째!'), h('p', {}, '오늘 기록은 이제 안전해요.'),
    h('div', { class: 'card', style: 'margin-top:18px' }, last7(t), h('div', { class: 'row between goalrow' }, h('span', {}, `${c.goal}일 연속까지`), h('b', {}, `${c.left}일 남았어요`)), bar({ done: c.n, goal: c.goal }))),
  h('div', { class: 'foot' }, h('button', { class: 'btn primary block', onclick: () => { if (Date.now() - at > 350) after(); } }, '계속'))));
  buzz(c.big ? [40, 60, 40, 60, 120] : [30, 50, 60]); if (state.settings.cheerSound !== false) playFanfare(c.big);
}
/** 이번에 공부한 것과 얻은 것 */
function tripScreen() {
  const t = now(), { n, first, fresh, again, sec } = trip, xp = state.game.xp - trip.xp, got = state.game.gems - trip.gems, p = S.progress(state, words, t), left = p.goal - p.done;
  const stat = (v, label) => h('div', {}, h('b', {}, v), h('span', {}, label)), points = h('b', { class: 'plus' });
  const line = !n ? '포기하지 않고 다시 풀어서 더 오래 기억할 거예요.' : first === n && n > 2 ? '한 번도 틀리지 않았어요. 대단해요!' : again ? `틀렸던 단어 ${again}개도 다시 맞혔어요.` : fresh ? `새 단어 ${fresh}개를 마을에 심었어요.` : '잊기 전에 다시 봐서 더 오래 기억할 거예요.';
  shownPage = '';
  $app.replaceChildren(h('div', { class: 'done trip' }, h('div', { class: 'mid' }, playing() ? h('div', { class: 'big' }, me('happy')) : hero(),
    h('p', { class: 'eyebrow' }, '여기까지도 잘했어요'), h('h1', {}, n ? `이번에 ${n}문제를 풀었어요` : `틀렸던 단어 ${again}개를 맞혔어요`), h('p', {}, line),
    h('div', { class: 'trio' }, n ? [stat(n, '푼 문제'), stat(`${Math.round((first / n) * 100)}%`, '한 번에 맞힘')] : stat(again, '다시 맞힘'), stat(sec ? T.clock(sec) : '–', '공부 시간')),
    h('div', { class: 'card earned' }, playing() && [h('div', { class: 'row between' }, h('span', {}, '경험치'), points), levelBar(G.levelOf(G.mateOf(state).xp)), got > 0 && h('div', { class: 'row between' }, h('span', {}, '다이아'), gems(got, '+'))],
      h('div', { class: 'row between' }, h('span', {}, '연속 학습'), h('b', { class: 'streak' }, `${S.streak(state, t)}일`)))),
  h('div', { class: 'foot' }, left > 0 && h('p', { class: 'more' }, `오늘 분량은 ${left}문제 남았어요.`), h('button', { class: 'btn block', style: 'margin:0', onclick: resume }, '이어서 풀기'), h('button', { class: 'btn primary block', onclick: leave }, '홈으로'))));
  if (playing()) { countUp(points, xp, '+'); ding(NOTES.coin, 0.13); } buzz([30, 50, 60]);
}
function doneScreen() {
  const t = now(), p = S.progress(state, words, t), day = state.history[t];
  setTrip(null); if (p.done) localStorage.setItem('haru.lit', t);
  if (p.done && !state.game.clears[t]) { G.clear(state, t); persist(); }
  const c = T.cheer(state, t);
  const canExtra = p.backlog > 0 || S.freshWords(state, words).length > 0;
  const buttons = [
    canExtra && h('p', { class: 'more' }, p.done ? '이 기세로 조금만 더 해 볼까요?' : '새로 공부를 시작해 볼까요?'),
    canExtra && h('div', { class: 'row' }, stepper(), h('button', { class: 'btn block', style: 'margin:0', onclick: () => { startExtra(); study(); } }, '추가 학습')),
    h('button', { class: 'btn primary block', onclick: () => go('#home') }, '홈으로')];
  shownPage = '';
  if (!p.done) return $app.replaceChildren(h('div', { class: 'done' }, h('div', { class: 'mid' }, h('h1', {}, '지금 풀 문제가 없어요')), ...buttons.filter(Boolean)));
  const key = `${t}:${p.done}`, fresh = cheered !== key;
  if (playing()) {
    const list = G.rewards(state, t, key);
    if (list.length) { hush(); return rewardSlides(list, () => { G.seenRewards(state, list, t, key); persist(); doneScreen(); }); }
  }
  if (playing() && state.game.egg) return hatchShow(doneScreen);
  cheered = key;
  const miss = state.today.missed, first = miss && Math.max(0, Math.round(((p.done - miss.length) / p.done) * 100));
  const fixed = (miss ?? []).map((id) => byId.get(id)?.word).filter(Boolean), tomorrow = S.dueTomorrow(state, words, t);
  const stat = (v, label) => h('div', {}, h('b', {}, v), h('span', {}, label));
  $app.replaceChildren(h('div', { class: `done ${fresh ? 'fresh' : ''}` }, fresh && confetti() || '',
    h('div', { class: 'mid' },
      hero(),
      h('p', { class: 'eyebrow' }, `오늘 ${p.done}문제를 끝냈어요`), h('h1', {}, c.title), h('p', {}, c.sub),
      h('div', { class: 'trio' }, stat(p.done, '푼 문제'), stat(day?.sec ? T.clock(day.sec) : '–', '공부 시간'), first == null ? stat(state.today.news.length, '새 단어') : stat(`${first}%`, '한 번에 맞힘')),
      h('div', { class: 'card' }, leaves(Array.from({ length: 7 }, (_, i) => S.addDays(t, i - 6)), t),
        h('div', { class: 'row between goalrow' }, h('span', {}, `${c.goal}일 연속까지`), h('b', {}, `${c.left}일 남았어요`)), bar({ done: c.n, goal: c.goal })),
      fixed.length > 0 && h('div', { class: 'card' }, h('h2', {}, '틀렸지만 다시 맞힌 단어'), h('div', { class: 'chips' }, fixed.slice(0, 6).map((w) => h('span', {}, w)), fixed.length > 6 && h('span', {}, `+${fixed.length - 6}`))),
      tomorrow > 0 && h('p', { class: 'small' }, `내일은 복습할 단어 ${tomorrow}개가 기다려요.`)),
    h('div', { class: 'foot' }, buttons)));
  if (fresh) { buzz(c.big ? [40, 60, 40, 60, 120] : [30, 50, 60]); if (state.settings.cheerSound !== false) playFanfare(c.big); }
}
/** 예문에서 모르는 단어를 누르면 사전이 열린다. */
const tapWords = (s) => s.split(/([A-Za-z][A-Za-z'’-]*)/).map((x, i) => (i % 2 ? h('span', { class: 'tap', role: 'button', tabindex: 0, onclick: () => addSheet(x), onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); addSheet(x); } } }, x) : x));
/** ' // '로 나뉜 대화문을 A/B 줄로 */
const dialog = (parts) => (parts.length < 2 ? h('div', {}, parts[0])
  : parts.map((x, i) => h('div', { class: 'line' }, h('span', {}, 'AB'[i % 2]), h('div', {}, x))));
const koNodes = (s) => s.split(/(\{[^}]*\})/).map((x) => (x.startsWith('{') ? h('em', {}, x.slice(1, -1)) : x));
/** 빈칸 바로 뒤의 문장 부호. 혼자 다음 줄로 떨어지지 않게 빈칸에 붙여 둔다. */
const tail = (ex) => /^[^\s\p{L}\p{N}]*/u.exec(ex.post.split(' // ')[0])[0];
/** 빈칸. 정답이 여러 단어면 단어마다 밑줄을 따로 그린다. */
function blank() {
  const { answer } = q.ex, { slots, at } = q.input;
  let from = 0;
  const caret = () => h('i', { class: 'caret', 'aria-hidden': 'true' });
  const cells = answer.split(' ').map((w, i, all) => {
    // data-w는 보이지 않게 깔려 칸 폭을 단어 길이에 딱 맞춘다
    const text = h('span'), el = h('span', { class: 'blank', 'data-w': w }, text);
    if (q.phase === 'done') {
      const open = () => etymSheet(q.word); // 맞힌 단어를 누르면 어원이 나온다
      text.append(w); el.classList.add('ok', 'tap'); el.setAttribute('role', 'button'); el.setAttribute('aria-label', `${w}, 어원 보기`); el.tabIndex = 0;
      el.addEventListener('click', open); el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); open(); } });
    }
    else if (q.phase === 'copy') {
      const n = Math.min(w.length, Math.max(0, q.typed.length - from)), here = q.typed.length >= from && n < w.length;
      text.append(h('span', { class: 't' }, w.slice(0, n)), here ? caret() : '', h('u', {}, w.slice(n)));
      el.classList.add(n === w.length ? 'ok' : here ? 'now' : 'todo');
    } else {
      const now = all.length === 1 || i === at;
      const seen = q.seen?.[i], n = slots[i].length; // 절반 넘게 맞았을 때 맞은 글자만 흐리게 깔아 둔다
      text.append(slots[i] || '', now ? caret() : '', seen && n < w.length ? h('u', { class: 'seen' }, [...w].map((c, j) => (seen[j] ? c : '_')).slice(n).join('')) : '');
      if (all.length > 1) el.classList.add(slotOk(q.input, i, answer) ? 'ok' : now ? 'now' : 'todo');
    }
    from += w.length + 1;
    return [i > 0 && ' ', i === all.length - 1 && tail(q.ex) ? h('span', { class: 'keep' }, el, tail(q.ex)) : el];
  });
  return h('span', { id: 'blank', 'aria-label': `빈칸, 단어 ${cells.length}개` }, cells);
}
/** 글자를 칠 때는 빈칸과 안내만 바꾼다. 키보드를 다시 그리면 눌림 효과가 끊긴다. */
function drawInput() {
  document.getElementById('blank').replaceWith(blank());
  const m = $app.querySelector('.msg'); m.className = `msg ${q.tone}`; m.textContent = q.msg;
  fitPal(); waitIdle();
}
/** 공부 화면 아래에 앉아 있는 캐릭터. 안내도 이 친구가 말풍선으로 말한다. */
let pal, palOf = '', idle, spoke = 0;
function sitting() {
  if (!playing()) return (pal = null);
  const key = JSON.stringify([state.game.mate, G.stageOf(state, state.game.mate), G.mateOf(state).wear]);
  if (!pal || palOf !== key) { pal = makePal(); palOf = key; pal.el.addEventListener('click', () => { pal.react(reaction('pet'), q?.phase === 'done' ? 0 : 1600, HEART); buzz(HAPTIC.tap); }); }
  return pal;
}
const sayBox = (s) => h('div', { class: 'bubble', role: 'status' }, h('b', {}, s.title), s.sub && h('span', {}, s.sub));
function say(title, sub) { q.say = { title, sub }; $app.querySelector('.talk')?.firstChild.replaceWith(sayBox(q.say)); }
/** 문장이 길어 자리가 모자라면 캐릭터를 줄이고, 그래도 모자라면 숨긴다 */
function fitPal() {
  const box = $app.querySelector('.q'), talk = $app.querySelector('.talk');
  if (!talk) return;
  const px = (el, ...keys) => { const c = getComputedStyle(el); return keys.reduce((n, k) => n + (parseFloat(c[k]) || 0), 0); };
  const need = () => [...box.children].reduce((n, x) => n + x.offsetHeight + (x.matches('.qcard') ? 0 : px(x, 'marginTop', 'marginBottom')), px(box, 'paddingTop', 'paddingBottom')); // 표지판의 위아래 여백은 남는 자리다
  for (q.room ??= 3; q.room > 0; q.room--) { talk.dataset.room = q.room; if (need() <= box.clientHeight) return; } // 몸짓 때문에 넘친 것은 세지 않는다
  talk.dataset.room = 0;
}
/** 한참 못 쓰고 있으면 힌트가 있다고 한 번 알려 준다 */
function waitIdle() {
  clearTimeout(idle);
  if (!pal || q.phase !== 'ask' || q.nudged || q.hinted) return;
  const mine = q;
  idle = setTimeout(() => { if (q !== mine || q.phase !== 'ask' || location.hash !== '#study' || q.msg) return; q.nudged = true; q.msg = '천천히 해도 돼요. 어려우면 힌트를 눌러 보세요.'; drawInput(); pal?.react(reaction('almost'), 1500); }, 25000);
}
function studyTop() {
  const p = drill ?? S.progress(state, words, now()), back = !drill ? ['#home', '홈으로'] : drill.focus === 'pairs' ? ['#pairs', '짝 모음으로'] : drill.focus === 'listen' ? ['#home', '홈으로'] : drill.focus ? ['#wrong', '오답노트로'] : ['#stars', '별표 문장으로'];
  return h('div', { class: 'top' }, h('button', { onclick: () => (drill ? go(back[0]) : quit()), 'aria-label': back[1] }, svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: 'M15 5l-7 7 7 7' }))), bar(p), h('span', { class: 'small dim' }, `${p.done}/${p.goal}`), !drill && playing() && state.game.egg && eggPic(state.game.egg.kind, G.crackOf(state.game.egg)));
}
/** 이 단어의 나무. 오래 기억할수록 크고, 틀린 단어는 시들었다가 맞히면 살아난다. */
function plant() {
  const c = state.cards[q.id], over = q.phase === 'done', size = V.plantOf(c), grew = over && !q.failed && !q.watered;
  if (over) q.watered = true;
  const dry = q.failed || (!over && q.kind === 'retry');
  return h('div', { class: `plant p${size} ${dry ? 'dry' : ''} ${grew ? 'water' : ''}`, role: 'img', 'aria-label': dry ? '시든 나무' : STAGE[size] },
    h('img', { src: `${V.VIL}${V.treeOf(q.id, size, dry)}.webp`, alt: '' }), grew && [0, 1, 2].map((i) => h('i', { style: `--i:${i}` })));
}
function drawStudy() {
  if (N.native) requestAnimationFrame(paintBars);
  const { ex, word, phase } = q, ears = q.listen && phase === 'ask'; // 듣기 문제는 답하기 전까지 뜻을 가린다
  const pre = ex.pre.split(' // '), post = ex.post.split(' // ');
  const t = phase === 'done' ? tapWords : (x) => x;
  const lines = [...pre.slice(0, -1).map((x) => [t(x)]), [t(pre.at(-1)), blank(), t(post[0].slice(tail(ex).length))], ...post.slice(1).map((x) => [t(x)])];
  const kind = { new: '새 단어', review: '복습', retry: '오답 복습', star: '별표 문장', focus: '시든 나무' }[q.kind];
  const when = drill ? '' : phase === 'ask' ? (q.last ? (S.daysBetween(q.last, now()) ? `${span(S.daysBetween(q.last, now()))} 전 학습` : '오늘 학습') : '') : dueText(state.cards[q.id]);
  const foot = phase !== 'done' ? h('div', { class: `msg ${q.tone}`, role: 'status' }, q.msg) : q.say && playing() && q.room ? sayBox(q.say) : h('div', { class: 'peek' }, '파란 단어를 누르면 어원, 다른 단어를 누르면 뜻이 나와요');
  shownPage = '';
  $app.replaceChildren(h('div', { class: 'study' },
    studyTop(),
    h('div', { class: 'q' }, h('div', { class: 'qcard' },
      h('div', { class: 'tags' }, h('span', { class: 'tag' }, q.listen ? '리스닝' : kind), q.golden && h('span', { class: 'tag gold' }, '황금 문제 ×3'), q.kind === 'new' && !q.golden && word.level && h('span', {}, `${TOPICS.find((d) => d.topic === word.topic)?.name ?? ''} · 난이도 ${word.level}`), when && h('span', {}, when)),
      plant(),
      h('div', { class: 'en', lang: word.lang }, dialog(lines)),
      h('div', { class: `ko ${q.listen ? 'ears' : ''} ${ears ? 'mask' : ''}` }, ears && hearBox(), ex.ko ? dialog(ex.ko.split(' // ').map(koNodes)) : null, h('div', { class: ex.ko ? 'gloss' : '' }, word.meaning))),
    phase === 'done' && state.memos[q.id] && h('div', { class: 'memo small' }, `메모: ${state.memos[q.id]}`),
    sitting() ? h('div', { class: 'talk' }, foot, pal.el) : foot),
    phase === 'done' ? afterPanel() : typing()));
  fitPal(); waitIdle();
}
// 키를 누르는 순간 화면이 바뀌면 같은 터치의 click이 새 버튼에 떨어진다. 키보드에서 시작한 터치는 키보드 밖을 누르지 못하게 한다.
// 저절로 정답 처리된 직후 습관적으로 누른 '확인'이 '다음 문제'를 누르지 않게 잠깐 막는다.
let fromKey = false, doneAt = 0;
const justDone = () => q?.phase === 'done' && Date.now() - doneAt < 600;
document.addEventListener('pointerdown', (e) => { fromKey = !!e.target.closest?.('.kb'); }, true);
document.addEventListener('click', (e) => {
  if (e.detail > 0 && !e.target.closest?.('.kb') && (fromKey || justDone())) { e.preventDefault(); e.stopPropagation(); }
}, true);
/** 손가락이 닿은 키. 키 사이 틈을 눌러도 가장 가까운 키로 친다. */
function keyAt(kb, e) {
  const hit = e.target.closest('button');
  if (hit) return hit;
  const far = (el) => { const b = el.getBoundingClientRect(); return Math.hypot(Math.max(b.left - e.clientX, 0, e.clientX - b.right), Math.max(b.top - e.clientY, 0, e.clientY - b.bottom)); };
  return [...kb.querySelectorAll('button')].reduce((a, b) => (far(b) < far(a) ? b : a));
}
const lift = new Map(); // 누르고 있는 손가락마다 떼었을 때 할 일
function press(e) {
  e.preventDefault();
  const kb = e.currentTarget, el = keyAt(kb, e), key = el.dataset.key, t0 = Date.now();
  lift.get(e.pointerId)?.();
  let pop, wait, again;
  if (/^[a-z]$/.test(key)) {
    const k = el.getBoundingClientRect(), box = kb.getBoundingClientRect();
    const b = balloon({ l: k.left - box.left, r: k.right - box.left, t: k.top - box.top, b: k.bottom - box.top }, box.width);
    kb.append(pop = svg('svg', { class: 'pop', 'aria-hidden': 'true' }, svg('path', { d: b.d }), svg('text', { x: b.x, y: b.y }, key)));
  } else el.classList.add('down');
  const stop = () => { clearTimeout(wait); clearTimeout(again); };
  lift.set(e.pointerId, () => {
    lift.delete(e.pointerId); stop();
    setTimeout(() => { pop?.remove(); el.classList.remove('down'); }, Math.max(0, 80 - (Date.now() - t0)));
  });
  const hit = () => { buzz(HAPTIC.tap); playKey(key, { off: 0, soft: 0.14, normal: 0.36 }[state.settings.keySound]); type(key); };
  hit();
  // 지우기를 누르고 있으면 계속 지운다
  if (key === 'back') { const loop = () => { if (!el.isConnected || document.hidden) return stop(); hit(); again = setTimeout(loop, 95); }; wait = setTimeout(loop, 420); }
}
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => lift.get(e.pointerId)?.(), true);
function typing() {
  const key = (k, label = k, cls = '') => h('button', { class: cls, 'data-key': k, onclick: (e) => { if (e.detail === 0) type(k); }, 'aria-label': { back: '지우기', enter: '확인', ' ': '띄어쓰기' }[k] ?? k }, label);
  const mic = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  return h('div', {},
    h('div', { class: 'tools' }, q.phase === 'ask' && [
      q.asked ? h('button', { onclick: reveal }, '정답 보기') : h('button', { onclick: hint }, '힌트 보기'),
      q.listen ? h('button', { onclick: readInstead }, '뜻 보고 풀기') : mic && h('button', { class: listening ? 'on' : '', onclick: listen }, listening ? '듣는 중… 누르면 중지' : '말로 답하기')]),
    h('div', { class: 'kb', lang: 'en', onpointerdown: press, oncontextmenu: (e) => e.preventDefault() },
      h('div', {}, [...'qwertyuiop'].map((k) => key(k))), h('div', {}, [...'asdfghjkl'].map((k) => key(k))),
      h('div', {}, key("'", "'", 'fn l'), [...'zxcvbnm'].map((k) => key(k)), key('back', svg('svg', { viewBox: '0 0 26 20', 'aria-hidden': 'true' }, svg('path', { d: 'M8.5 2H22a2.5 2.5 0 0 1 2.5 2.5v11A2.5 2.5 0 0 1 22 18H8.5a2.5 2.5 0 0 1-1.9-.9L1.5 10l5.1-7.1A2.5 2.5 0 0 1 8.5 2zM12 7l6 6M18 7l-6 6' })), 'fn r')),
      h('div', {}, key('-', '-', 'fn w'), key(' ', '띄어쓰기', 'sp'), key('enter', '확인', 'go'))));
}
/** 맞힌 뒤 화면. 문장이 움직이지 않게 도구 줄과 키보드가 있던 자리에 같은 크기로 놓는다. */
const LINE = { check: 'M5 12.5l4.8 4.8L19 7.5', next: 'M9 5.5l6.5 6.5L9 18.5',
  again: 'M4 12a8 8 0 1 0 2.6-5.9M4 3.8v4.7h4.7', slow: 'M5.3 18a8.7 8.7 0 1 1 13.4 0M12 13.3L8.3 9.6', word: 'M4 9.5v5h3.3L12 18.5v-13L7.3 9.5zM15.3 9.2a4 4 0 0 1 0 5.6M18 6.5a7.8 7.8 0 0 1 0 11',
  info: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 11v5M12 7.7v.1', dict: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.3 15.3L20 20',
  pen: 'M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3.5 3.5L8.5 19z',
  share: 'M12 15V3.8M7.8 7.7L12 3.5l4.2 4.2M5.5 12v6.5a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V12',
  shield: 'M12 3l7 2.8v5.4c0 4.6-3 7.9-7 9.8-4-1.9-7-5.2-7-9.8V5.8z',
  ring: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z', good: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM8 12.3l2.8 2.8L16 9.5',
};
const line = (name) => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: LINE[name] }));
function afterPanel() {
  const { ex, word } = q, wrongs = state.wrongs[q.id] ?? [];
  const tile = (name, label, onclick) => h('button', { onclick }, line(name), label);
  const star = starButton(q.id, ex, () => { if (q?.phase === 'done' && location.hash === '#study') drawStudy(); });
  star.append('별표');
  return h('div', { class: `after ${Date.now() - doneAt < 300 ? 'appear' : ''}` },
    h('div', { class: 'tools' }, h('div', { class: `msg ${q.tone}`, role: 'status' }, line(q.failed ? 'again' : 'good'), q.msg, playing() && q.got && !q.failed && h('span', { class: 'pt' }, `+${q.got.xp}`)),
      playing() && q.got?.combo > 1 && h('div', { class: `combo ${q.got.combo >= 10 ? 'hot' : ''}` }, h('b', {}, q.got.combo), '콤보'),
      wrongs.length > 0 && h('button', { class: 'mine', onclick: () => sheet(h('h2', {}, '내가 썼던 오답'), wrongs.map((w) => h('div', { class: 'item' }, h('b', {}, w))), h('p', {}, '정답: ', h('b', { class: 'good' }, ex.answer))) }, `오답 ${wrongs.length}`)),
    h('div', { class: 'tray' }, h('div', { class: 'tiles' },
      tile('again', '다시 듣기', () => { speak(full(ex)); did('listen'); }), tile('slow', '느리게', () => { speak(full(ex), 0.6); did('listen'); }), tile('word', '단어 듣기', () => speak(word.word.replaceAll('~', ''))),
      star, tile('info', '단어 정보', () => wordSheet(q.id)), dict(word, '', [line('dict'), '사전'])),
    h('button', { class: 'next', onclick: next }, '다음 문제')));
}
const dict = (w, cls = '', label = '사전') => h('a', { class: cls, href: `https://en.dict.naver.com/#/search?query=${encodeURIComponent(w.word.replaceAll('~', '').trim())}`, target: '_blank', rel: 'noopener' }, label);

function type(k) {
  if (!q || q.phase === 'done' || q.phase === 'pick') return;
  if (k === 'enter') return submit();
  q.msg = ''; q.tone = '';
  if (q.phase === 'ask') {
    q.input = editSlots(q.input, k, q.ex.answer);
    if (check(slotText(q.input), q.ex.answer, q.word.word) === 'correct') return submit(); // 다 맞게 쓰면 확인을 누르지 않아도 된다
  }
  else if (k === 'back') q.typed = q.typed.slice(0, -1);
  else if (k !== q.ex.answer[q.typed.length]?.toLowerCase()) return buzz(HAPTIC.bad); // 따라 쓰기는 맞는 글자만 받는다
  else q.typed += k;
  if (q.phase === 'copy') {
    // 따라 쓰기: 띄어쓰기와 기호는 자동으로 채운다
    while (q.typed.length < q.ex.answer.length && /[^\p{L}\p{N}]/u.test(q.ex.answer[q.typed.length]) && k !== 'back') q.typed += q.ex.answer[q.typed.length];
    if (normalize(q.typed) === normalize(q.ex.answer)) return finish();
  }
  pal?.move('tap'); drawInput();
}
function shake(msg) { q.msg = msg; q.tone = 'bad'; buzz(HAPTIC.bad); drawStudy(); $app.querySelector('.qcard')?.classList.add('shake'); pal?.react(reaction(q.failed ? 'wrong' : 'almost'), q.failed ? 2600 : 1600); }
function grade(correct) {
  if (drill) {
    if (drill.focus === 'words' && correct && !q.hinted && !drill.missed?.includes(q.star) && F.heal(state, q.id, now())) drill.cured.push(q.id);
    if (drill.focus && (!correct || q.hinted)) drill.again.push(q.id);
    if (!correct) drill.queue.push(q.star);
    else { drill.done++; if (!q.hinted && !drill.missed?.includes(q.star)) { drill.clean++; q.star.n = (q.star.n ?? 0) + 1; } }
    if (!correct) (drill.missed ??= []).push(q.star);
    flushTime(); return persist();
  }
  S.answer(state, q, { correct, hinted: q.hinted }, now());
  const { size } = q.kind === 'new' ? L.vocabulary(state, byId) : {};
  if (size) state.history[now()].vocab = size;
  q.got = G.score(state, now(), { correct, hinted: q.hinted, golden: q.golden, retry: q.kind === 'retry' });
  if (q.kind !== 'retry' && G.warm(state)) q.crack = true;
  if (trip) { if (q.kind === 'retry') trip.again += +correct; else { trip.n++; trip.first += +correct; trip.fresh += +(q.kind === 'new'); } }
  flushTime(); keepTrip(); persist();
}
function submit() {
  if (q.phase === 'copy') return shake('흐린 글자를 그대로 따라 써 보세요.');
  const typed = slotText(q.input);
  if (!normalize(typed)) return shake('모르겠으면 힌트를 눌러 보세요.');
  const r = check(typed, q.ex.answer, q.word.word);
  if (r === 'correct') { grade(true); return finish(); }
  if ((r === 'form' || r === 'close') && !q.second) {
    q.second = true;
    return shake(r === 'form' ? '단어는 맞아요. 문장에 맞게 형태를 바꿔 보세요.' : '거의 맞았어요. 한 글자만 다시 보세요.');
  }
  const kept = keepCorrect(q.input, q.ex.answer), was = q.input.slots, words = q.ex.answer.split(' ');
  // 절반 이상 맞았으면 맞은 글자를 남겨 두고 한 번 더 기회를 준다. 힌트를 쓴 것으로 친다.
  const seen = q.seen ? [] : words.map((w, i) => (slotOk(q.input, i, q.ex.answer) ? null : rightLetters(was[i], w)));
  if (seen.some(Boolean)) {
    q.seen = seen; q.second = q.hinted = true; q.input = kept;
    return shake('절반 이상 맞았어요. 맞은 글자를 보고 다시 써 보세요.');
  }
  if (!q.second && kept.slots.some(Boolean)) {
    q.second = true; q.input = kept;
    return shake('맞힌 단어는 그대로 뒀어요. 나머지를 다시 써 보세요.');
  }
  if (!drill) {
    const log = (state.wrongs[q.id] ??= []);
    if (!log.includes(typed)) log.unshift(typed);
    state.wrongs[q.id] = log.slice(0, 5);
  }
  toCopy('아쉬워요. 정답을 한 번 따라 써 보세요.');
}
function toCopy(msg) { stopListening(); grade(false); q.typed = ''; q.phase = 'copy'; q.failed = true; shake(msg); }
/** 아직 못 맞힌 첫 단어의 첫 글자를 보여 준다 */
function hint() {
  q.hinted = q.asked = true;
  const kept = keepCorrect(q.input, q.ex.answer);
  q.input = editSlots(kept, q.ex.answer.split(' ')[kept.at][0], q.ex.answer);
  if (check(slotText(q.input), q.ex.answer, q.word.word) === 'correct') return submit();
  q.msg = drill ? '첫 글자를 넣어 드렸어요.' : '힌트를 쓰면 맞혀도 복습 간격이 늘지 않아요.'; q.tone = ''; drawStudy(); pal?.react(reaction('hint'), 1500);
}
function reveal() { toCopy('정답을 한 번 따라 써 보세요.'); }
function finish() {
  stopListening();
  doneAt = Date.now();
  q.phase = 'done'; q.msg = q.failed ? (drill ? '마지막에 한 번 더 나와요.' : '5분쯤 뒤에 다시 나와요.') : '정답이에요.'; q.tone = q.failed ? '' : 'good';
  buzz(q.failed ? HAPTIC.tap : HAPTIC.ok); drawStudy();
  if (!q.failed) $app.querySelectorAll('.blank').forEach((el) => el.classList.add('ding'));
  if (pal) {
    const what = q.failed ? 'copied' : 'right', text = palLine(what, spoke++);
    pal.react(reaction(what)); if (text && q.room) say(text);
  }
  celebrate();
  if (state.settings.autoSpeak) speak(full(q.ex));
}
function next() { flushTime(); hush(); window.speechSynthesis?.cancel(); q = null; pal?.calm(); study(); $app.querySelector('.qcard')?.classList.add('in'); }
function stopListening() { const r = listening; listening = null; r?.abort(); }
function listen() {
  if (listening) { stopListening(); return drawStudy(); }
  const R = window.SpeechRecognition ?? window.webkitSpeechRecognition, r = new R(), cur = q;
  r.lang = 'en-US'; r.maxAlternatives = 5;
  r.onresult = (e) => {
    if (q !== cur || q.phase !== 'ask') return;
    const said = [...e.results[0]].map((x) => x.transcript);
    listening = null;
    if (heard(said, q.ex.answer)) { q.input = { slots: q.ex.answer.split(' '), at: 0, fresh: false }; submit(); }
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
  if (q.phase === 'done') { if (e.key === 'Enter' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A') { e.preventDefault(); if (!justDone()) next(); } return; }
  const k = e.key === 'Backspace' ? 'back' : e.key === 'Enter' ? 'enter' : /^[a-z' -]$/i.test(e.key) ? e.key.toLowerCase() : null;
  if (k) { e.preventDefault(); type(k); }
});

// ── 단어 숲 / 오답노트 ──
function wordRow(w, extra) {
  const c = state.cards[w.id];
  return h('button', { class: 'item', onclick: () => wordSheet(w.id) }, h('div', { class: 'row between' }, h('b', {}, w.word), h('span', { class: 'dim small' }, extra ?? (c ? dueText(c) : '새 단어'))), h('span', { class: 'dim' }, w.meaning));
}
/** 단어 나무 그림 */
const treePic = (id, size, k = 1, dry) => h('span', { class: 'tree', 'aria-hidden': 'true' }, h('img', { src: `${V.VIL}${V.treeOf(id, size, dry)}.webp`, alt: '', loading: 'lazy', style: `width:${Math.round([66, 72, 92][size] * k)}px` }));
const STAGE = ['새싹', '어린나무', '큰 나무'];
let query = '', filter = 'all', group = 'trees', shown = 48, asList = localStorage.getItem('haru.forest') === 'list';
/** 단어 숲. 만난 단어가 기억한 기간만큼 자란 나무로 서 있고, 자꾸 틀리는 단어는 시들어 있다. */
function wordbook() {
  const list = h('div'), found = h('section', { class: 'card', hidden: true }), top = h('div');
  const hard = F.hardWords(state, words, now()), dry = new Set(hard.map((w) => w.id)), left = hard.filter((w) => state.focus[w.id]?.last !== now());
  const kindOf = (w) => (dry.has(w.id) ? 'dry' : String(V.plantOf(state.cards[w.id])));
  const met = words.filter((w) => state.cards[w.id]).sort((a, b) => dry.has(b.id) - dry.has(a.id) || (state.cards[b.id].last ?? '').localeCompare(state.cards[a.id].last ?? ''));
  const count = { dry: 0, 0: 0, 1: 0, 2: 0 }; for (const w of met) count[kindOf(w)]++;
  const tab = (key, size, name) => h('button', { 'aria-pressed': filter === key && group === 'trees', onclick: () => { filter = filter === key ? 'all' : key; group = 'trees'; shown = 48; buzz(HAPTIC.tap); draw(); } }, treePic('', size, 0.6, key === 'dry'), h('b', {}, num(count[key])), h('span', {}, name));
  const drawTop = () => top.replaceChildren(...query.trim() || !met.length ? [] : [h('div', { class: 'grown4', role: 'group', 'aria-label': '나무 고르기' }, tab('0', 0, '새싹'), tab('1', 1, '어린나무'), tab('2', 2, '큰 나무'), tab('dry', 1, '시든 나무')),
    ...(group === 'trees' && (filter === 'dry' || filter === 'all') && hard.length ? [h('section', { class: 'card wood save' }, h('div', { class: 'ask' }, playing() && h('div', {}, me(left.length ? 'sad' : 'happy')), h('div', {}, h('b', {}, left.length ? `시든 나무 ${hard.length}그루` : '오늘 돌볼 시든 나무를 다 돌봤어요'), h('span', { class: 'dim small' }, left.length ? '서로 다른 날 두 번 맞히면 살아나요.' : '내일 한 번 더 맞히면 살아나요.')),
      left.length > 0 && h('button', { class: 'btn primary', onclick: () => startFocus() }, '살리기')))] : [])]);
  const draw = () => {
    drawTop();
    const s = query.trim().toLowerCase(), many = s ? Math.min(shown, 5 + shown - 48) : shown;
    const hit = s ? words.filter((w) => w.word.toLowerCase().includes(s) || w.meaning.includes(s))
      : group === 'new' ? words.filter((w) => !state.cards[w.id]) : group === 'mine' ? words.filter((w) => w.id.startsWith('my:')) : met.filter((w) => filter === 'all' || kindOf(w) === filter);
    if (s) hit.sort((a, b) => (b.word.toLowerCase() === s) - (a.word.toLowerCase() === s));
    const more = hit.length > many ? h('button', { class: 'btn block', style: 'margin-top:12px', onclick: () => { shown += 96; draw(); } }, '더 보기') : '', forest = !s && group === 'trees' && !asList;
    const line1 = h('div', { class: 'row between fhead' }, h('span', {}, `${s ? '내 단어 ' : ''}${num(hit.length)}개`), !s && group === 'trees' && met.length > 0 && h('button', { onclick: () => { asList = !asList; localStorage.setItem('haru.forest', asList ? 'list' : 'trees'); draw(); } }, asList ? '숲으로 보기' : '목록으로 보기'));
    if (!s && group === 'trees' && !met.length) list.replaceChildren(h('section', { class: 'card wood back' }, treePic('', 0, 1.3), h('h2', {}, '아직 심은 단어가 없어요'), h('p', { class: 'dim' }, '새 단어를 배우면 여기에 새싹이 돋고, 오래 기억할수록 큰 나무로 자라요.'), h('button', { class: 'btn primary block', onclick: () => go('#study') }, '첫 단어 심기')));
    else if (forest) list.replaceChildren(h('div', { class: 'forest' }, line1, hit.length ? h('div', { class: 'woods' }, hit.slice(0, many).map((w) => { const size = V.plantOf(state.cards[w.id]), d = dry.has(w.id); return h('button', { onclick: () => wordSheet(w.id), 'aria-label': `${w.word}, ${d ? '시든 나무' : STAGE[size]}` }, treePic(w.id, size, 1, d), h('span', { class: 'name' }, w.word)); })) : h('p', { class: 'dim' }, { dry: '시든 나무가 없어요. 잘 돌보고 있어요.', 0: '지금은 새싹이 없어요.', 1: '일주일 넘게 기억한 단어가 여기에 자라요.', 2: '한 달 넘게 기억한 단어가 여기에 자라요.' }[filter]), more));
    else list.replaceChildren(h('section', { class: 'card' }, line1, ...hit.slice(0, many).map((w) => wordRow(w)), !hit.length && !s && h('p', { class: 'dim' }, group === 'mine' ? '직접 추가한 단어가 없어요.' : '해당하는 단어가 없어요.'), more));
    if (!s) { found.hidden = true; return found.replaceChildren(); }
    found.hidden = false;
    const head = h('h2', { style: 'margin:0 0 4px' }, '사전에서 찾기');
    if (!D.dict) {
      found.replaceChildren(head, h('p', { class: 'dim small' }, '사전을 불러오는 중이에요.'));
      return D.loadDict().then(() => list.isConnected && draw(), () => found.replaceChildren(head, h('p', { class: 'dim small' }, '사전을 받지 못했어요. 인터넷 연결을 확인해 주세요.')));
    }
    const es = D.search(D.dict, s, 8);
    found.replaceChildren(head, ...(es.length ? es.map((e) => h('button', { class: 'item row between', onclick: () => addSheet(e.word) }, h('span', { style: 'min-width:0' }, h('b', {}, e.word), h('span', { class: 'dim', style: 'display:block' }, e.means.slice(0, 3).join(', '))), h('span', { class: 'plus', 'aria-hidden': 'true' }, '+')))
      : [h('p', { class: 'dim small' }, '사전에 없는 말이에요.')]),
    !es.length && /[a-z]/i.test(s) ? h('div', { class: 'row lost' }, h('button', { class: 'btn', onclick: () => addSheet(query.trim()) }, '직접 추가'), dict({ word: query }, 'btn', '네이버 사전')) : '');
  };
  page('#words', h('div', { class: 'row between fh' }, h('h1', {}, '단어 숲'), h('button', { class: 'btn', onclick: () => addSheet() }, '단어 추가')),
    h('div', { class: 'row' }, h('input', { type: 'search', placeholder: '단어나 뜻 검색', 'aria-label': '검색', value: query, oninput: (e) => { query = e.target.value; shown = 48; draw(); } }),
      select([['trees', '심은 단어'], ['new', '안 심은 단어'], ['mine', '직접 추가']], group, (v) => { group = v; filter = 'all'; shown = 48; draw(); }, '보기')), top, list, found);
  draw();
}
function wrongNote() {
  const ws = words.filter((w) => state.cards[w.id]);
  const recent = ws.filter((w) => state.cards[w.id].lastLapse).sort((a, b) => (state.cards[a.id].lastLapse < state.cards[b.id].lastLapse ? 1 : -1)).slice(0, 30);
  const most = ws.filter((w) => state.cards[w.id].lapses > 0).sort((a, b) => state.cards[b.id].lapses - state.cards[a.id].lapses).slice(0, 30);
  const hard = F.hardWords(state, words, now()), left = hard.filter((w) => state.focus[w.id]?.last !== now());
  page('#wrong', h('h1', {}, '오답노트'),
    h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', {}, '시든 나무 살리기'), hard.length > 0 && h('span', { class: 'dim small' }, `${hard.length}그루`)),
      h('p', { class: 'dim small' }, !hard.length ? '자꾸 틀리는 단어는 나무가 시들어요. 생기면 여기서 모아 살릴 수 있어요.' : !left.length ? '오늘은 다 돌봤어요. 내일 한 번 더 맞히면 살아나요.' : `자주 틀린 단어부터 ${Math.min(F.SIZE, left.length)}개씩 풀어요. 서로 다른 날 두 번 맞히면 살아나요.`),
      left.length > 0 && [h('div', { class: 'chips' }, left.slice(0, F.SIZE).map((w) => h('span', {}, w.word))), h('button', { class: 'btn primary block', style: 'margin-top:14px', onclick: () => startFocus() }, '살리기')],
      h('a', { class: 'btn block', style: 'margin-top:10px', href: '#pairs' }, '헷갈리는 짝 모음')),
    h('section', { class: 'card' }, h('h2', {}, '가장 많이 잊은 단어'), most.length ? most.map((w) => wordRow(w, `${state.cards[w.id].lapses}회`)) : h('p', { class: 'dim' }, '아직 잊은 단어가 없어요.')),
    h('section', { class: 'card' }, h('h2', {}, '최근에 잊은 단어'), recent.length ? recent.map((w) => wordRow(w, state.cards[w.id].lastLapse.slice(5).replace('-', '/'))) : h('p', { class: 'dim' }, '이 앱에서 잊은 단어가 여기에 모여요.')));
}
function wordSheet(id) {
  const w = byId.get(id), c = state.cards[id];
  const memo = h('textarea', { rows: 2, value: state.memos[id] ?? '', placeholder: '외우는 방법, 헷갈리는 점', onchange: (e) => { if (e.target.value.trim()) state.memos[id] = e.target.value.trim(); else delete state.memos[id]; persist(); } });
  const en = h('input', { placeholder: `${w.word} 이(가) 들어간 문장` }), ko = h('input', { placeholder: '번역 (선택)' });
  const size = V.plantOf(c), dry = c && F.hardWords(state, [w], now()).length > 0;
  sheet(h('div', { class: 'row between' }, h('h1', { style: 'margin:0' }, w.word), h('button', { class: 'btn', onclick: () => speak(w.word.replaceAll('~', '')) }, '듣기')),
    h('p', {}, w.meaning, w.pron && ` · ${w.pron}`),
    c && h('div', { class: 'grows' }, treePic(id, size, [0.85, 0.75, 0.6][size], dry), h('div', {}, h('b', {}, dry ? '시든 나무' : STAGE[size]), h('span', { class: 'dim small' }, dry ? '자꾸 틀린 단어예요. 서로 다른 날 두 번 맞히면 살아나요.' : ['일주일 넘게 기억하면 어린나무가 돼요.', '35일 넘게 기억하면 큰 나무가 돼요.', '오래 기억하고 있는 단어예요.'][size]))),
    c && h('p', { class: 'dim small' }, `총 ${c.seen}회 학습 · ${c.lapses}회 잊음 · ${dueText(c)}`),
    F.pairOf(F.pairs, w.word) && h('div', { class: 'field' }, h('b', {}, '헷갈리기 쉬운 짝'), compare(F.pairOf(F.pairs, w.word))),
    w.examples.map((ex) => h('div', { class: 'ex' }, starButton(id, ex, () => { if ($sheet.open) wordSheet(id); }), ex.pre.replaceAll(' // ', ' – '), h('span', { class: 'good' }, ex.answer), ex.post.replaceAll(' // ', ' – '), h('small', {}, ex.ko.replace(/[{}]/g, '').replaceAll(' // ', ' – ')))),
    h('label', { class: 'field', style: 'margin-top:16px' }, h('span', {}, '메모'), memo),
    h('details', { class: 'field' }, h('summary', {}, '예문 추가'), h('div', { style: 'display:grid;gap:8px;margin-top:8px' }, en, ko, h('button', { class: 'btn', onclick: () => {
      const ex = userSentence(w.word, en.value, ko.value);
      if (!ex) return toast('문장에서 단어를 찾지 못했어요. 빈칸으로 만들 부분을 [ ]로 감싸 주세요.');
      (state.extra[id] ??= []).push(ex); persist(); reindex(); wordSheet(id);
    } }, '예문 저장'))),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: () => { S.setKnown(state, id, !c?.known, now()); persist(); if (q?.id === id && q.phase === 'ask') q = null; $sheet.close(); route(); } }, c?.known ? '다시 학습하기' : '이미 알아요'),
      h('button', { class: 'btn', onclick: () => etymSheet(w) }, '어원'), dict(w, 'btn'),
      !c && h('button', { class: 'btn', onclick: () => {
        state.wanted = state.wanted.includes(id) ? state.wanted.filter((x) => x !== id) : [...state.wanted, id];
        persist(); wordSheet(id); toast(state.wanted.includes(id) ? '새 단어로 먼저 나와요.' : '원래 순서대로 나와요.');
      } }, state.wanted.includes(id) ? '먼저 배우기 취소' : '먼저 배우기'),
      id.startsWith('my:') && h('button', { class: 'btn', onclick: () => {
        if (!confirm(`“${w.word}”을(를) 삭제할까요? 학습 기록도 함께 지워집니다.`)) return;
        state.custom = state.custom.filter((x) => x.id !== id); state.stars = state.stars.filter((x) => x.id !== id);
        for (const k of ['cards', 'memos', 'wrongs', 'extra']) delete state[k][id];
        for (const k of ['retry', 'reviewed', 'news']) state.today[k] = state.today[k].filter((x) => x !== id);
        if (q?.id === id) q = null;
        persist(); reindex(); $sheet.close(); route();
      } }, '삭제')));
}
/** 어원. 숙어는 유래를 먼저, 이어서 단어마다 풀이한다. */
async function etymSheet(w) {
  const name = w.word.replaceAll('~', ' ').trim();
  const draw = (...body) => sheet(h('div', { class: 'row between' }, h('h1', { style: 'margin:0' }, name), h('button', { class: 'btn', onclick: () => speak(name) }, '듣기')), h('p', {}, w.meaning), ...body);
  if (!Y.etym) {
    try { await Y.loadEtym(); } catch { return draw(h('p', { class: 'dim' }, '어원을 불러오지 못했어요. 인터넷에 연결한 뒤 다시 눌러 주세요.')); }
  }
  const { note, items } = Y.explain(Y.etym, w.word), known = new Map(words.filter((x) => !/[ ~]/.test(x.word)).map((x) => [x.word.toLowerCase(), x]).reverse());
  const one = (e) => {
    const kin = Y.kinOf(Y.etym, e, known);
    return h('section', { class: 'etym' }, h('h3', {}, items.length > 1 || note ? `${e.word} ` : '어원 ', h('small', {}, e.from === '영어' ? '영어에서 만든 말' : `${e.from}에서 온 말`)),
      h('div', { class: 'roots' }, e.parts.map((p, i) => [i > 0 && h('i', {}, e.either ? '·' : '+'), h('div', {}, h('b', {}, p.root), h('span', {}, p.means))])),
      h('p', {}, e.base && `${e.base}에서 갈라진 말이에요. `, !e.parts.some((p) => p.means === e.why) && e.why, e.more && `. ${e.more}`),
      kin.length > 0 && items.length === 1 && h('div', { class: 'kin' }, h('h3', {}, '뿌리가 같은 단어'), kin.map((k) => { const x = known.get(k); return h('button', { onclick: () => etymSheet(x) }, h('b', {}, x.word), h('span', {}, x.meaning)); })));
  };
  draw(note && h('section', { class: 'etym' }, h('h3', {}, '유래'), h('p', {}, note)), items.map(one),
    !note && !items.length && h('p', { class: 'dim' }, '아직 어원 설명이 없는 단어예요. '),
    h('div', { class: 'row' }, byId.has(w.id) && h('button', { class: 'btn', onclick: () => wordSheet(w.id) }, '단어 정보'), dict(w, 'btn', '네이버 사전')));
  $sheet.scrollTop = 0;
  if (w.id === q?.id && q.phase === 'done') did('etym');
}
/** 단어 추가. 영어를 치면 사전에서 뜻을 찾아 주고, 뜻은 눌러서 고른다. */
function addSheet(start = '') {
  let entry = null, picked = new Set(), exFrom = '';
  const word = h('input', { value: start, placeholder: '예: meticulous', autocapitalize: 'off', autocomplete: 'off', spellcheck: false, oninput: () => find() });
  const own = h('input', { placeholder: '뜻을 직접 써도 돼요' }), en = h('input', { placeholder: 'They [postponed] the meeting.' }), ko = h('input', { placeholder: '회의를 미뤘다.' });
  const info = h('div'), chips = h('div', { class: 'pick' });
  const drawChips = () => chips.replaceChildren(...(entry?.means ?? []).map((m) => h('button', { 'aria-pressed': picked.has(m), onclick: () => { if (!picked.delete(m)) picked.add(m); drawChips(); } }, m)));
  const find = () => {
    const w = word.value.trim(), was = entry;
    entry = D.dict && w ? D.lookup(D.dict, w) : null;
    if (entry !== was) {
      picked = new Set(entry?.means.slice(0, 1));
      if (en.value === exFrom) en.value = entry?.ex ?? ''; // 직접 고친 예문은 건드리지 않는다
      exFrom = entry?.ex ?? '';
    }
    drawChips();
    const base = entry && entry.word !== w.toLowerCase(), key = (entry?.word ?? w).toLowerCase(), have = words.filter((x) => x.word.toLowerCase() === key);
    info.replaceChildren(
      !D.dict && w ? h('p', { class: 'dim small' }, '사전을 불러오는 중이에요.') : '',
      base ? h('p', { class: 'dim small' }, '기본형: ', h('b', {}, entry.word)) : '',
      D.dict && w.length > 1 && !entry ? h('p', { class: 'dim small' }, '사전에 없는 말이에요. 뜻을 직접 써 주세요. ', dict({ word: w }, '', '네이버 사전에서 보기')) : '',
      have.length ? h('div', {}, h('p', { class: 'dim small', style: 'margin-bottom:0' }, '이미 단어 숲에 있어요. 누르면 먼저 배울 수 있어요.'), ...have.map((x) => wordRow(x))) : '');
  };
  const add = () => {
    const w = entry?.word ?? word.value.trim(), meaning = [...(entry?.means ?? []).filter((m) => picked.has(m)), own.value.trim()].filter(Boolean).join(', ');
    if (!w) return toast('영어 단어를 입력해 주세요.');
    if (!/^[a-z][a-z' -]*$/i.test(w)) return toast('영어 글자로 된 단어만 추가할 수 있어요.');
    if (!meaning) return toast('뜻을 고르거나 직접 써 주세요.');
    const ex = userSentence(w, en.value, ko.value);
    if (en.value.trim() && !ex) return toast('예문에서 단어를 찾지 못했어요. 빈칸으로 만들 부분을 [ ]로 감싸 주세요.');
    if (words.some((x) => x.word.toLowerCase() === w.toLowerCase() && x.meaning === meaning)) return toast('이미 단어 숲에 있어요.');
    state.custom.push({ id: customId(), lang: 'en', word: w, meaning, pron: '', examples: ex ? [ex] : [] });
    persist(); reindex(); $sheet.close(); if (location.hash !== '#study') route();
    toast('추가했어요. 새 단어로 먼저 나와요.');
  };
  sheet(h('div', { class: 'row between' }, h('h2', { style: 'margin:0' }, '단어 추가'), h('button', { class: 'btn', onclick: () => { const w = entry?.word ?? word.value.trim(); if (w) speak(w); } }, '듣기')),
    h('label', { class: 'field' }, h('span', {}, '영어 단어나 표현'), word), info,
    h('div', { class: 'field' }, h('span', {}, '뜻 (여러 개 고를 수 있어요)'), chips, own),
    h('details', { class: 'field' }, h('summary', {}, '예문 (선택)'), h('div', { style: 'display:grid;gap:8px;margin-top:8px' }, en, ko)),
    h('button', { class: 'btn primary block', onclick: add }, '단어 숲에 추가'));
  find();
  if (!D.dict) D.loadDict().then(find, () => info.replaceChildren(h('p', { class: 'dim small' }, '사전을 받지 못했어요. 뜻을 직접 써서 추가할 수 있어요.')));
  if (!start) word.focus();
}

// ── 기록 ──
// 학습 화면에서 손을 댄 시간만 센다. 30초 넘게 멈추면 쉬는 것으로 본다.
let lastTouch = 0, pendingMs = 0;
function touchTime() {
  if (location.hash !== '#study' || !q) { lastTouch = 0; return; }
  const t = Date.now();
  if (lastTouch) pendingMs += Math.min(t - lastTouch, 30000);
  lastTouch = t;
}
function flushTime() {
  const day = state.history[now()];
  if (!day) return;
  const sec = Math.round(pendingMs / 1000); pendingMs = 0;
  day.sec = (day.sec ?? 0) + sec; if (trip && !drill) trip.sec += sec;
}
document.addEventListener('pointerdown', touchTime, true);
document.addEventListener('keydown', touchTime, true);
document.addEventListener('visibilitychange', () => { lastTouch = 0; });

const NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids); return el;
}
/** 막대 또는 선 하나짜리 그래프. 누르거나 끌면 위쪽에 그 날의 값이 나온다. */
function chart(title, pts, { line = false, fmt }) {
  const W = 320, H = 132, L = 4, R = 4, top = 12, base = 108, n = pts.length;
  const vals = pts.map((p) => p.v), hi = Math.max(1, ...vals), lo = line ? Math.min(...vals) : 0;
  const floor = line ? Math.max(0, lo - Math.max(1, (hi - lo) * 0.15)) : 0;
  const band = (W - L - R) / n, x = (i) => (line && n > 1 ? L + 5 + ((W - L - R - 10) * i) / (n - 1) : L + band * (i + 0.5));
  const y = (v) => base - ((v - floor) / (hi - floor || 1)) * (base - top);
  const read = h('div', { class: 'read' }), marks = svg('g', {}), cursor = svg('g', {});
  const bw = Math.min(24, Math.max(3, band - 2));
  const barPath = (i) => { const h2 = base - y(vals[i]), r = Math.min(4, bw / 2, h2), a = x(i) - bw / 2; return `M${a} ${base}v${-(h2 - r)}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${h2 - r}z`; };
  if (line) marks.append(svg('path', { d: pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(''), class: 'ln' }));
  const bars = line ? [] : vals.map((v, i) => { const b = svg('path', { d: v > 0 ? barPath(i) : 'M0 0', class: 'br' }); marks.append(b); return b; });
  const step = Math.ceil(n / (n > 12 ? 5 : 12)), labels = pts.map((p, i) => ((n - 1 - i) % step ? null
    : Object.assign(svg('text', { x: x(i), y: 126, class: 'tx', 'text-anchor': i === n - 1 && (line || n > 12) ? 'end' : i === 0 && (line || n > 12) ? 'start' : 'middle' }), { textContent: p.label ?? p.name }))).filter(Boolean);
  const pick = (i, by) => {
    read.replaceChildren(h('b', {}, fmt(pts[i].v)), ` ${pts[i].name}`);
    bars.forEach((b, j) => b.classList.toggle('off', by && j !== i));
    cursor.replaceChildren(...(line ? [svg('line', { x1: x(i), x2: x(i), y1: top, y2: base, class: 'gr' }), svg('circle', { cx: x(i), cy: y(vals[i]), r: 4.5, class: 'dt' })] : []));
    cur = i;
  };
  let cur = n - 1;
  const el = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', tabindex: 0, 'aria-label': `${title}. 최근 ${fmt(vals[n - 1])}, 최대 ${fmt(Math.max(...vals))}` },
    svg('line', { x1: 0, x2: W, y1: base, y2: base, class: 'gr' }), marks, cursor, ...labels);
  const move = (e) => { const b = el.getBoundingClientRect(), px = ((e.clientX - b.left) / b.width) * W; let best = 0; pts.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; }); pick(best, true); };
  el.addEventListener('pointerdown', move); el.addEventListener('pointermove', move);
  el.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); pick(Math.min(n - 1, Math.max(0, cur + d)), true); } });
  pick(n - 1, false);
  return h('section', { class: 'card chart' }, h('div', { class: 'row between' }, h('h2', {}, title), read), el);
}
let range = 'week';
function stats() {
  const t = now(), list = T.buckets(state, t, range), sum = T.totals(list), grow = T.learnedSeries(state, t, range);
  const stat = (v, label) => h('div', {}, h('b', {}, v), h('span', { class: 'dim small' }, label));
  const info = h('p', { class: 'dim small', role: 'status' }, '누르면 그날 기록이 나와요.');
  const weeks = T.calendar(state, t);
  const cal = h('div', { class: 'cal' }, weeks.map((w, i) => {
    const m = w[0].day.slice(5, 7), newMonth = i > 0 && m !== weeks[i - 1][0].day.slice(5, 7);
    return h('div', {}, h('span', {}, newMonth ? `${+m}월` : ''), w.map((c) => (c ? h('i', { class: c.kept ? 'kept' : `lv${c.lv}`, 'data-day': c.day, 'data-n': c.n }) : h('i', { class: 'no' }))));
  }));
  cal.addEventListener('click', (e) => { const { day, n } = e.target.dataset; if (!day) return; info.textContent = `${day.replaceAll('-', '. ')} · ${+n ? `${n}문제` : e.target.classList.contains('kept') ? '보호권으로 지킨 날' : '쉰 날'}`; cal.querySelector('.sel')?.classList.remove('sel'); e.target.classList.add('sel'); });
  const v = state.level.v, auto = state.settings.difficulty !== 'order';
  const table = h('table', {}, h('tr', {}, ['기간', '문제', '시간', '정답률'].map((x) => h('th', {}, x))),
    list.filter((b) => b.n).reverse().map((b) => h('tr', {}, [b.name, b.n, b.sec ? T.duration(b.sec) : '–', b.review ? `${Math.round((b.correct / b.review) * 100)}%` : '–'].map((x) => h('td', {}, x)))));
  page('#stats', h('h1', {}, '기록'),
    h('div', { class: 'seg', role: 'group', 'aria-label': '기간' }, [['week', '7일'], ['month', '30일'], ['year', '12개월']].map(([k, l]) => h('button', { 'aria-pressed': String(k === range), onclick: () => { range = k; stats(); } }, l))),
    h('section', { class: 'card nums' }, stat(sum.sec ? T.duration(sum.sec) : '–', '학습 시간'), stat(sum.n, '푼 문제'), stat(sum.accuracy == null ? '–' : `${sum.accuracy}%`, '복습 정답률'), stat(`${sum.days}일`, '공부한 날')),
    chart('푼 문제', list.map((b) => ({ ...b, v: b.n })), { fmt: (x) => `${x}문제` }),
    chart('학습 시간', list.map((b) => ({ ...b, v: b.sec })), { fmt: T.duration }),
    grow.length > 1 ? chart('외운 단어', grow, { line: true, fmt: (x) => `${x}개` })
      : h('section', { class: 'card' }, h('h2', {}, '외운 단어'), h('div', { class: 'goal' }, S.learnedCount(state), h('small', {}, '개')), h('p', { class: 'dim small' }, '이틀 이상 공부하면 변화가 그래프로 나와요.')),
    h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', {}, '새 단어 난이도'), h('div', { class: 'read' }, h('b', {}, auto ? v.toFixed(1) : '–'), ' / 5')),
      h('p', { class: 'dim small', style: 'margin:0' }, !auto ? '정해진 순서로 나오고 있어요. 설정에서 자동 조절을 켤 수 있어요.' : state.level.n < 10 ? '새 단어를 몇 개 더 풀면 실력에 맞춰져요.' : '바로 맞히면 올라가고, 틀리거나 힌트를 쓰면 내려가요.')),
    h('section', { class: 'card' }, h('h2', {}, '연간 학습'), cal, info,
      h('div', { class: 'key' }, [['lv1', '조금'], ['lv2', '절반 넘게'], ['lv3', '하루 분량'], ['lv4', '더 많이'], weeks.flat().some((c) => c?.kept) && ['kept', '보호권']].filter(Boolean).map(([c, name]) => h('span', {}, h('i', { class: c }), name)))),
    h('details', { class: 'card' }, h('summary', {}, '표로 보기'), sum.n ? table : h('p', { class: 'dim' }, '아직 기록이 없어요.')));
  cal.scrollLeft = cal.scrollWidth;
}

// ── 학습 주제 ──
const topicNames = () => { const on = TOPICS.filter((d) => state.settings.topics.includes(d.topic)); return on.length === TOPICS.length ? '전체' : on.map((d) => d.name).join(', '); };
function topicsPage() {
  const { topics } = state.settings;
  const toggle = (id) => {
    const next = TOPICS.map((d) => d.topic).filter((x) => (x === id ? !topics.includes(x) : topics.includes(x)));
    if (!next.length) return toast('주제를 하나 이상 골라 주세요.');
    state.settings.topics = next;
    if (q?.phase === 'ask' && q.kind === 'new') q = null;
    persist(); topicsPage();
  };
  page('#home', h('h1', {}, '학습 주제'), h('p', { class: 'dim', style: 'margin:-6px 4px 16px' }, '고른 주제에서 새 단어가 번갈아 나와요.'),
    h('section', { class: 'card list topics' }, TOPICS.map((d) => {
      const all = builtin.filter((w) => w.topic === d.topic), met = all.filter((w) => state.cards[w.id]).length, on = topics.includes(d.topic);
      return h('button', { class: 'tile', role: 'switch', 'aria-checked': on, onclick: () => toggle(d.topic) },
        h('span', {}, d.name, h('small', {}, d.about), h('small', {}, `${all.length.toLocaleString('ko')}개 중 ${met}개 만남`)), h('i', { class: 'sw' }));
    })),
    h('p', { class: 'dim small', style: 'margin:0 4px' }, '주제를 꺼도 이미 배운 단어의 복습은 계속 나와요.'));
}

// ── 어휘력 ──
const about = (n) => (Math.round(n / 100) * 100).toLocaleString('ko');
function levelPage() {
  const r = L.vocabulary(state, byId);
  const how = h('section', { class: 'card' }, h('h2', {}, '이렇게 계산해요'),
    h('p', { class: 'dim small', style: 'margin:0' }, '처음 만난 새 단어를 맞혔는지, 그 단어가 얼마나 드물게 쓰이는지로 아는 단어 수를 추정해요. 그다음 온라인 어휘력 검사(BRAVE)를 본 비원어민 27만 9천 명의 분포와 비교해요.'),
    h('p', { class: 'dim small', style: 'margin:8px 0 0' }, '가볍게 보는 추정치예요. 직접 써서 맞혀야 아는 단어로 치기 때문에 실제보다 낮게 나올 수 있고, 한국인만의 순위도 아니에요. '),
    h('a', { class: 'small', href: 'https://www.myvocab.info/en/results', target: '_blank', rel: 'noopener' }, '분포 자료 보기'));
  if (r.need) {
    return page('#home', h('h1', {}, '내 어휘력'), h('section', { class: 'card' }, h('div', { class: 'lead', style: 'margin-bottom:8px' }, `새 단어를 ${r.need}개만`, h('br'), '더 만나면 나와요'),
      h('p', { class: 'dim', style: 'margin:0 0 18px' }, '시험은 없어요. 평소처럼 공부하면 저절로 계산돼요.'), bar({ done: r.n, goal: L.MIN_WORDS }), h('div', { class: 'row between small dim', style: 'margin-top:8px' }, h('span', {}, '만난 새 단어'), h('span', {}, `${r.n} / ${L.MIN_WORDS}`))),
    h('button', { class: 'btn primary block', style: 'margin-bottom:12px', onclick: () => go('#study') }, '공부하러 가기'), how);
  }
  const top = L.topPercent(r.size), a = L.topPercent(r.hi), b = L.topPercent(r.lo);
  const past = Object.keys(state.history).filter((d) => state.history[d].vocab).sort().slice(-60).map((d) => ({ name: `${+d.slice(5, 7)}/${+d.slice(8)}`, v: state.history[d].vocab }));
  page('#home', h('h1', {}, '내 어휘력'),
    h('section', { class: 'card' }, h('div', { class: 'dim' }, `만난 새 단어 ${r.n}개로 추정했어요`), h('div', { class: 'huge' }, '상위 ', h('b', {}, `${top}%`)),
      h('div', { class: 'gauge', role: 'img', 'aria-label': `영어 학습자 중 상위 ${top}%` }, h('i', { style: `left:${100 - top}%` }), [[50, '중간'], [75, '25%'], [90, '10%']].map(([x, l]) => h('span', { style: `left:${x}%` }, l))),
      h('div', { class: 'sum tall' }, h('div', {}, h('span', { class: 'dim' }, '아는 단어'), h('b', {}, `약 ${about(r.size)}개`)), h('div', {}, h('span', { class: 'dim' }, '예상 범위'), h('b', {}, a === b ? `${a}%` : `${a}~${b}%`))),
      h('p', { class: 'dim small', style: 'margin:14px 0 0' }, r.n < 60 ? '아직은 대략적인 값이에요. 공부할수록 정확해져요.' : '공부할 때마다 새로 계산돼요.')),
    past.length > 1 && chart('아는 단어 변화', past, { line: true, fmt: (x) => `약 ${about(x)}개` }), how);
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
/** 파일로 저장한다. 앱에서는 저장할 곳을 고르게 하고, 저장했는지 돌려준다. */
async function download(text, name) {
  if (N.native) return N.saveFile(name, text);
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}
async function backup() {
  const old = state.lastBackup;
  state.lastBackup = now(); persist();
  if (!await download(JSON.stringify(state), `단어의숲-${now()}.json`)) { state.lastBackup = old; persist(); return; }
  if (N.native) toast('백업을 저장했어요.');
  route();
}
async function restore(file) {
  let s;
  try { s = validate(JSON.parse(await file.text())); } catch { return toast('이 앱의 백업 파일이 아니에요. 지금 기록은 그대로예요.'); }
  if (!confirm('지금 기록을 지우고 백업 파일의 기록으로 바꿀까요?')) return;
  state = s; broken = false; q = null; persist(); reindex(); theme(); route(); toast('복원했어요.');
  if (N.native && !N.reminder().asked) remindSheet();
}
const dark = matchMedia('(prefers-color-scheme: dark)');
function theme() {
  const { mode } = state.settings, on = mode === 'dark' || (mode === 'auto' && dark.matches);
  document.documentElement.dataset.theme = on ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = on ? '#111b3a' : '#bfe6ff';
  paintBars();
}
/** 앱에서는 폰의 위아래 줄을 지금 화면의 색에 맞춘다. */
function paintBars() {
  if (!N.native) return;
  const root = getComputedStyle(document.documentElement), on = document.documentElement.dataset.theme === 'dark', kb = $app.querySelector('.kb');
  const hex = (c) => (c.startsWith('#') ? c : `#${c.match(/\d+/g).slice(0, 3).map((x) => (+x).toString(16).padStart(2, '0')).join('')}`);
  N.bars(on ? '#111b3a' : '#bfe6ff', hex($app.querySelector('nav') ? root.getPropertyValue('--card').trim() : kb ? getComputedStyle(kb).backgroundColor : root.backgroundColor), on);
}
dark.addEventListener('change', theme);
/** 1초 동안 길게 울려 본다. 이것도 안 느껴지면 앱이 아니라 폰이 막고 있는 것이다. */
function vibeTest() {
  const sent = N.native ? (N.buzz([1500], 'strong'), true) : navigator.vibrate?.(1500); // 안드로이드 13부터 1초 이하는 터치 진동으로 분류돼 따로 막힐 수 있어 더 길게 울린다
  const step = (title, text) => h('div', { class: 'item' }, h('b', {}, title), h('div', { class: 'dim' }, text));
  sheet(h('h2', {}, '진동 시험'),
    N.native ? [h('p', {}, '방금 1.5초 동안 울렸어요. 안 느껴졌다면 차례로 확인해 주세요.'),
      step('1. 폰의 진동 세기 올리기', '설정 → 소리 및 진동 → 진동 세기에서 ‘시스템’과 ‘미디어’를 올리고, 터치할 때 울리는 진동도 켜 주세요.'), step('2. 절전 모드 꺼 보기', '폰에 따라 절전 중에 진동이 멈춰요.'),
      h('p', { class: 'dim' }, '길게는 느껴지는데 글자를 칠 때 약하면, 진동 세기를 ‘강하게’로 바꿔 보세요.')]
    : !navigator.vibrate ? h('p', {}, '이 브라우저는 진동을 지원하지 않아요. 크롬으로 설치하면 쓸 수 있어요.')
      : !sent ? h('p', {}, '브라우저가 진동을 막았어요. 창을 닫고 다시 눌러 보세요.')
        : [h('p', {}, '방금 1.5초 동안 울리라고 보냈어요. 안 느껴졌다면 차례로 확인해 주세요.'),
          step('1. 무음 풀기', '크롬은 폰이 무음이면 웹앱의 진동을 보내지 않아요. 다른 앱은 무음에서도 울릴 수 있어요. 소리를 끄고 싶으면 무음 대신 ‘진동’ 모드로 바꿔 주세요.'),
          step('2. 폰의 진동 세기 올리기', '설정 → 소리 및 진동 → 진동 세기에서 ‘미디어’와 ‘시스템’도 올려 주세요. 터치할 때 울리는 진동도 켜 주세요.'), step('3. 크롬 업데이트하기', '옛 크롬은 짧은 진동이 폰 설정에 막힐 수 있어요.'), step('4. 절전 모드 꺼 보기', '폰에 따라 절전 중에 진동이 멈춰요.'),
          h('p', { class: 'dim' }, '길게는 느껴지는데 글자를 칠 때 안 느껴지면, 진동 세기를 ‘강하게’로 바꿔 보세요.')],
    h('button', { class: 'btn primary block', style: 'margin-top:14px', onclick: vibeTest }, '다시 울려 보기'));
}
/** 매일 알림. 폰이 스스로 보내므로 인터넷이 없어도 온다. */
function remindCard() {
  const r = N.reminder(), set = (on, at) => N.remind(on, at).then((x) => { if (on && !x.allowed) remindBlocked(); if (location.hash === '#settings') { const y = scrollY; route(); scrollTo(0, y); } });
  return h('section', { class: 'card' }, h('h2', {}, '매일 알림'),
    h('label', { class: 'set' }, h('span', {}, '공부할 시간에 알려 주기'), h('input', { type: 'checkbox', checked: r.on && r.allowed, onchange: (e) => set(e.target.checked, r.at) })),
    h('label', { class: 'set' }, h('span', {}, '알림 시간'), h('input', { type: 'time', value: r.at, onchange: (e) => { if (e.target.value) set(true, e.target.value); } })),
    h('p', { class: 'dim small' }, '이미 공부한 날에는 보내지 않아요. 폰이 절전 중이면 조금 늦게 올 수 있어요.'),
    r.on && r.allowed && h('button', { class: 'btn block', onclick: () => { N.tryRemind(); toast('알림을 한 번 보냈어요.'); } }, '지금 한번 받아 보기'));
}
const remindBlocked = () => sheet(h('h2', {}, '폰에서 알림이 꺼져 있어요'), h('p', {}, '폰 설정에서 단어의숲의 알림을 켜면 받을 수 있어요.'), h('button', { class: 'btn primary block', onclick: () => { $sheet.close(); N.openAlarmSettings(); } }, '폰 설정 열기'));
const remindSheet = () => sheet(h('h2', {}, '매일 언제 알려 드릴까요?'), h('p', { class: 'dim small' }, '이미 공부한 날에는 보내지 않아요.'),
  h('div', { class: 'pickhour' }, N.HOURS.map(([at, name]) => h('button', { class: 'btn', onclick: () => { $sheet.close(); N.remind(true, at).then((x) => (x.allowed ? toast(`매일 ${name}에 알려 드릴게요.`) : remindBlocked())); } }, name))),
  h('button', { class: 'plain', onclick: () => { $sheet.close(); N.remind(false, '20:00'); } }, '알림 받지 않기'));
function giftSheet() {
  const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false });
  sheet(h('h2', {}, '선물 코드'), h('label', { class: 'field' }, h('span', {}, '받은 코드를 넣어 주세요'), input), h('button', { class: 'btn primary block', onclick: async () => {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(G.cleanCode(input.value))), n = G.openGift(state, [...new Uint8Array(bytes)].map((x) => x.toString(16).padStart(2, '0')).join(''));
    if (!n) return toast(n === 0 ? '이미 받은 선물이에요.' : '코드를 다시 확인해 주세요.');
    persist(); $sheet.close(); ding(NOTES.level, 0.13); buzz(HAPTIC.ok); go('#play'); toast(`다이아 ${num(n)}개를 받았어요!`);
  } }, '선물 받기'));
}
function settings() {
  let taps = 0; // 버전을 다섯 번 누르면 주인 열쇠를 넣는 창이 열린다
  const ver = h('span', { class: 'dim small', onclick: () => { if (P.ready() && ++taps === 5) { taps = 0; ownerSheet(); } } }, '버전 확인 중');
  const st = state.settings, put = (k, v) => { st[k] = v; persist(); };
  const row = (label, el) => h('label', { class: 'set' }, h('span', {}, label), el);
  const num = (k, max) => h('input', { type: 'number', min: 0, max, value: st[k], onchange: (e) => { const n = Math.min(max, Math.max(0, Math.round(+e.target.value) || 0)); e.target.value = n; put(k, n); } });
  const tick = (k) => h('input', { type: 'checkbox', checked: st[k], onchange: (e) => put(k, e.target.checked) });
  page('#settings', h('h1', {}, '설정'),
    h('section', { class: 'card' }, h('h2', {}, '하루 분량'), row('새 단어', num('newPerDay', 100)), row('복습', num('reviewPerDay', 200)),
      row('학습 주제', h('button', { class: 'btn', onclick: () => go('#topics') }, topicNames())),
      row('새 단어 난이도', select([['easy', '쉽게'], ['normal', '적당히'], ['hard', '어렵게'], ['order', '정해진 순서']], st.difficulty, (v) => { put('difficulty', v); if (q?.phase === 'ask') q = null; }, '새 단어 난이도'))),
    h('section', { class: 'card' }, h('h2', {}, '소리와 화면'),
      row('음성', select([['', '자동 (미국식)'], ...voicesFor('en').map((v) => [v.voiceURI, `${v.name} (${v.lang})`])], st.voice, (v) => { put('voice', v); speak('This is how I sound.'); }, '음성')),
      row('말하는 속도', select([['0.8', '느리게'], ['1', '보통'], ['1.2', '빠르게']], String(st.rate), (v) => { put('rate', +v); speak('This is how I sound.'); }, '속도')),
      row('리스닝 문제', select([['off', '끄기'], ['some', '가끔'], ['often', '자주']], st.listen, (v) => { put('listen', v); st.listenOff = ''; persist(); if (q?.phase === 'ask') q = null; }, '리스닝 문제')),
      row('답한 뒤 문장 읽어주기', tick('autoSpeak')), row('게임 효과 (경험치·콤보·보상)', tick('game')), row('콤보와 달성 효과음', tick('cheerSound')), row('키보드 소리', select([['normal', '보통'], ['soft', '작게'], ['off', '끄기']], st.keySound, (v) => put('keySound', v), '키보드 소리')), row('진동', select([['strong', '강하게'], ['normal', '보통'], ['soft', '약하게'], ['off', '끄기']], vibeLevel(st.vibrate), (v) => { put('vibrate', v); buzz(HAPTIC.tap); }, '진동')),
      row('진동이 안 느껴지나요?', h('button', { class: 'btn', onclick: vibeTest }, '시험하기')),
      row('화면', select([['light', '밝게'], ['dark', '어둡게'], ['auto', '휴대폰 설정 따라']], st.mode, (v) => { put('mode', v); theme(); }, '화면'))),
    N.native && remindCard(),
    h('section', { class: 'card' }, h('h2', {}, '데이터'), h('p', { class: 'dim small' }, `기록은 이 폰에만 저장됩니다. 마지막 백업: ${state.lastBackup ?? '없음'}`),
      h('div', { class: 'row', style: 'flex-wrap:wrap' }, h('button', { class: 'btn primary', onclick: backup }, '백업 저장'), fileButton('백업 복원', '.json,application/json', restore), fileButton('단어 파일 가져오기', '.csv,text/csv', importCsv)),
      h('p', { class: 'dim small' }, 'CSV 열: 단어, 뜻, 예문, 번역 (뒤의 두 개는 선택)')),
    h('section', { class: 'card' }, h('h2', {}, '친구와 함께'), h('p', { class: 'dim small' }, '친구는 자기 폰에서 처음부터 시작해요. 내 기록은 보이지 않아요.'), h('button', { class: 'btn primary block', onclick: share }, '친구에게 알리기'),
      !HERE.standalone && h('button', { class: 'btn block', style: 'margin-top:10px', onclick: () => sheet(h('h2', {}, '앱으로 설치하기'), HERE.os === 'ios' && !HERE.inapp && h('p', { class: 'dim small' }, '홈 화면에 추가한 앱에는 기록이 따로 저장돼요. 이미 공부한 기록이 있으면 먼저 백업을 저장하고, 새로 연 앱에서 복원해 주세요.'), howInstall()) }, '앱으로 설치하는 방법')),
    C.counting() && h('section', { class: 'card' }, row('사용 인원 세기에 참여', h('input', { type: 'checkbox', checked: st.count, onchange: (e) => setCount(e.target.checked) })), h('p', { class: 'dim small' }, '이름이나 학습 기록 없이, 이 기기에서 처음 쓴 날과 마지막에 쓴 날만 서버에 남겨요.'),
      C.isOwner() && h('a', { class: 'btn block', href: '#people' }, '사용 인원 보기')),
    playing() && h('section', { class: 'card' }, h('div', { class: 'set' }, h('span', {}, '선물 코드'), h('button', { class: 'btn', onclick: giftSheet }, '넣기'))),
    h('section', { class: 'card' }, h('div', { class: 'row between' }, ver, !N.native && h('button', { class: 'btn', onclick: checkUpdate }, '업데이트 확인')), h('button', { class: 'credit', onclick: creditSheet }, h('span', {}, '자료 출처와 라이선스'), chev()), h('a', { class: 'credit', href: `${N.WEB}privacy.html`, target: '_blank', rel: 'noopener' }, h('span', {}, '개인정보처리방침'), chev())));
  if (N.native) ver.textContent = `버전 ${N.version()}`;
  else globalThis.caches?.keys().then((ks) => { const k = ks.filter((x) => x.startsWith('haru-voca-')).at(-1); if (k) ver.textContent = `버전 ${k.slice(-6)}`; });
}

/** 앱에 쓴 공개 자료. 저작자와 사용 조건을 적는 것이 이 자료들을 쓰는 조건이다. */
const CREDITS = [
  ['kengdic', '한영사전 · Joe Speigle 외', 'MPL 2.0', 'https://github.com/garfieldnate/kengdic', 'https://www.mozilla.org/MPL/2.0/'],
  ['Wiktionary', '위키낱말사전의 한국어 번역 · Wiktionary 기여자들', 'CC BY-SA 4.0', 'https://www.wiktionary.org/', 'https://creativecommons.org/licenses/by-sa/4.0/deed.ko'],
  ['Open Multilingual Wordnet', '위 번역을 정리한 자료', 'CC BY-SA', 'https://github.com/omwn/omw-data', 'https://creativecommons.org/licenses/by-sa/4.0/deed.ko'],
  ['WordNet 3.0', '사전의 영어 예문 · © 2006 Princeton University. All rights reserved.', 'WordNet 3.0 License', 'https://wordnet.princeton.edu/', 'https://wordnet.princeton.edu/license-and-commercial-use'],
  ['Pretendard', '글꼴 · © 2021 길형진', 'SIL OFL 1.1', 'https://github.com/orioncactus/pretendard', 'fonts/LICENSE.txt'],
];
function creditSheet() {
  const out = (href, text) => h('a', { href, target: '_blank', rel: 'noopener' }, text);
  sheet(h('h2', {}, '자료 출처와 라이선스'), h('p', { class: 'dim small', style: 'word-break:keep-all' }, '학습 단어의 뜻과 예문, 어원 설명, 그림은 직접 만들었어요. 단어를 찾아 추가하는 사전과 글꼴은 아래 공개 자료를 골라 다듬어 썼어요.'),
    h('div', { class: 'credits' }, CREDITS.map(([name, what, lic, home, terms]) => h('div', {}, h('b', {}, out(home, name)), h('span', {}, what), out(terms, lic)))),
    h('p', { class: 'dim small', style: 'word-break:keep-all' }, '다듬은 사전 자료는 CC BY-SA 4.0으로 누구나 쓸 수 있어요. ', out('words/DICT-LICENSE.md', '자세히')),
    h('button', { class: 'btn primary block', onclick: () => $sheet.close() }, '확인'));
}

// ── 친구 리그 ──
const WHY = { offline: '인터넷 연결을 확인하고 다시 시도해 주세요.', missing: '그 코드의 리그를 찾지 못했어요. 코드를 다시 확인해 주세요.', out: '이 리그에서 나왔어요. 다시 들어가려면 초대 코드가 필요해요.', full: '오늘은 접속이 많아요. 내일 다시 시도해 주세요.', lost: '접속 정보가 만료됐어요. 초대 코드로 다시 들어와 주세요.' };
const why = (e) => WHY[e.kind] ?? '지금은 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요.';
let invite = '', ownerKey = '';
try {
  ownerKey = (P.ready() && new URLSearchParams(location.search).get('owner')) || '';
  const code = P.ready() && P.codeIn(new URLSearchParams(location.search).get('join'));
  if (code) localStorage.setItem('haru.invite', code);
  if (location.search) history.replaceState(null, '', location.pathname + location.hash);
  invite = (P.ready() && P.codeIn(localStorage.getItem('haru.invite'))) || '';
} catch { /* 초대 없이 연다 */ }
const setInvite = (code) => { invite = code; if (code) localStorage.setItem('haru.invite', code); else localStorage.removeItem('haru.invite'); };
const leagueOn = () => P.ready() && playing();
const myCard = (nick = P.mine()?.nick) => P.card(state, now(), nick);
const leagueNow = () => { const m = P.mine(); return P.board(m.rows ?? [], m.uid, myCard(), now()); };
/** 내 점수를 올리고 순위를 받는다. 자주 열어도 서버에는 가끔만 묻는다. */
let sending = null, triedAt = 0;
function syncLeague(force) {
  if (!leagueOn() || !P.mine() || broken) return Promise.resolve();
  if (sending) return sending;
  if (!force && Date.now() - Math.max(P.mine().seen || 0, triedAt) < 3 * 60000) return Promise.resolve();
  triedAt = Date.now();
  return sending = P.send(myCard()).then(P.load).finally(() => { sending = null; });
}
const leagueText = () => { const m = P.mine(); if (!m) return ['친구와 주간 점수 겨루기', '']; const b = leagueNow(); return [b.list.length < 2 ? '친구를 초대해 보세요' : b.above ? `${num(b.gap)}점 더 모으면 ${b.above.nick} 추월` : b.list[0].xp ? '지금 1등이에요' : '이번 주 첫 점수를 내 보세요', b.list.length < 2 ? '' : `${b.rank}위`]; };
function leagueTile() {
  const draw = () => { const [a, b] = leagueText(); return h('a', { class: 'tile', href: '#friends' }, h('span', { class: 'ic y' }, pic('trophy')), h('span', {}, '친구 리그', h('small', {}, a)), b && h('b', {}, b), chev()); };
  let el = draw();
  syncLeague().then(() => { if (el.isConnected) { const x = draw(); el.replaceWith(x); el = x; } }, () => {});
  return el;
}
const nickField = () => h('input', { type: 'text', maxLength: 10, value: P.mine()?.nick ?? localStorage.getItem('haru.nick') ?? '', placeholder: '예: 지호', autocomplete: 'off' });
/** 버튼을 누르는 동안 두 번 눌리지 않게 막고, 실패하면 까닭을 알린다. */
const working = (run) => async (e) => {
  const b = e.currentTarget; if (b.disabled) return;
  b.disabled = true;
  try { await run(); } catch (x) { if (!x.kind) console.error(x); toast(why(x)); if (['out', 'lost'].includes(x.kind)) { $sheet.close(); if (location.hash === '#friends') friendsPage(); } } finally { b.disabled = false; }
};
/** 만 14세 미만은 보호자 동의 없이 별명을 받을 수 없어서 처음 한 번 확인한다. */
const AGE = 'haru.age14';
const ageField = () => localStorage.getItem(AGE) !== '1' && h('label', { class: 'row agree' }, h('span', {}, '만 14세 이상이에요'), h('input', { type: 'checkbox', id: 'age14' }));
const ageOk = () => { const box = document.getElementById('age14'); if (!box) return true; if (!box.checked) { toast('친구 리그는 만 14세부터 쓸 수 있어요.'); return false; } localStorage.setItem(AGE, '1'); return true; };
const nickOf = (input) => { const n = P.cleanNick(input.value); if (!n) { toast('별명을 적어 주세요.'); input.focus(); return ''; } localStorage.setItem('haru.nick', n); return n; };
const SHARED = '별명, 주간 점수, 연속 학습일, 캐릭터만 같은 리그 친구에게 보여요. 공부한 단어와 기록은 올리지 않아요.';
function entered(text) { setInvite(''); $sheet.close(); ding(NOTES.level, 0.13); buzz(HAPTIC.ok); toast(text); go('#friends'); syncLeague(true).then(() => location.hash === '#friends' && friendsPage(), () => {}); }
function makeLeague() {
  const nick = nickField(), name = h('input', { type: 'text', maxLength: 12, placeholder: '예: 영어 모임', autocomplete: 'off' });
  sheet(h('h2', {}, '새 리그 만들기'), h('label', { class: 'field' }, h('span', {}, '내 별명 (8자까지)'), nick), h('label', { class: 'field' }, h('span', {}, '리그 이름'), name), ageField(), h('p', { class: 'dim small' }, SHARED),
    h('button', { class: 'btn primary block', onclick: working(async () => { const n = nickOf(nick); if (!n || !ageOk()) return; await P.create(P.cleanNick(name.value) || '우리 리그', myCard(n)); entered('리그를 만들었어요. 친구를 초대해 보세요!'); }) }, '만들기'));
}
function enterLeague(code = '') {
  const nick = nickField(), input = h('input', { type: 'text', value: code && P.showCode(code), placeholder: '예: ABCD-EFGH', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false }), old = P.mine();
  const title = h('h2', {}, code ? '친구 리그 초대' : '초대 코드로 들어가기');
  if (code) P.peek(code).then((n) => { title.textContent = `'${n}' 리그에 초대받았어요`; }, (e) => { if (e.kind === 'missing') toast(why(e)); });
  sheet(title, h('label', { class: 'field' }, h('span', {}, '내 별명 (8자까지)'), nick), h('label', { class: 'field' }, h('span', {}, '초대 코드'), input),
    old && h('p', { class: 'small' }, `지금 있는 '${old.name}' 리그에서는 나가게 돼요.`), ageField(), h('p', { class: 'dim small' }, SHARED),
    h('button', { class: 'btn primary block', onclick: working(async () => {
      const n = nickOf(nick), c = P.codeIn(input.value);
      if (!n) return;
      if (!c) return toast('초대 코드는 글자와 숫자 8자리예요.');
      if (c === old?.code) { setInvite(''); $sheet.close(); return toast('이미 들어와 있는 리그예요.'); }
      if (!ageOk()) return;
      await P.join(c, myCard(n)); entered(`'${P.mine().name}' 리그에 들어왔어요!`);
    }) }, '들어가기'));
}
const inviteFriends = () => { const m = P.mine(); return share({ title: '단어의숲 친구 리그', text: `단어의숲 '${m.name}' 리그에서 같이 영어 단어 공부해요! 초대 코드: ${P.showCode(m.code)}`, url: `${HOME_URL}?join=${m.code}` }); };
function editNick() {
  const nick = nickField();
  sheet(h('h2', {}, '별명 바꾸기'), h('label', { class: 'field' }, h('span', {}, '내 별명 (8자까지)'), nick), h('button', { class: 'btn primary block', onclick: working(async () => { const n = nickOf(nick); if (!n) return; await P.send(myCard(n)); $sheet.close(); friendsPage(); }) }, '저장'));
}
const leaveLeague = () => sheet(h('h2', {}, '리그에서 나갈까요?'), h('p', { class: 'dim' }, '서버에 있는 내 별명과 점수를 지워요. 이 폰의 학습 기록은 그대로예요.'), h('button', { class: 'btn danger block', onclick: working(async () => { await P.leave(); $sheet.close(); toast('리그에서 나왔어요.'); friendsPage(); }) }, '나가기'));
const memberSheet = (r) => sheet(h('div', { class: 'center' }, h('div', { class: 'big' }, buddy(svg, r.look.wear, 'happy', r.look.kind, r.look.stage)), h('h2', {}, r.nick), h('p', { class: 'dim' }, `이번 주 ${num(r.xp)}점 · 지난주 ${num(r.before)}점 · 연속 ${num(r.streak)}일`)),
  P.mine().owner && r.uid !== P.mine().uid && h('button', { class: 'btn danger block', onclick: working(async () => { await P.kick(r.uid); $sheet.close(); toast(`${r.nick} 님을 내보냈어요.`); friendsPage(); }) }, '리그에서 내보내기'));
function friendsPage(fresh) {
  if (!P.ready()) return go('#home');
  const m = P.mine();
  if (!playing()) return page('#home', h('h1', {}, '친구 리그'), h('section', { class: 'card' }, h('p', {}, '점수로 겨루는 곳이라 게임 효과가 켜져 있어야 해요.'), h('button', { class: 'btn primary block', onclick: () => { state.settings.game = true; persist(); friendsPage(true); } }, '게임 효과 켜기')));
  if (!m) {
    page('#home', h('h1', {}, '친구 리그'),
      h('section', { class: 'card center' }, h('div', { class: 'trio3' }, me('happy')), h('h2', {}, '친구와 주간 점수를 겨뤄요'), h('p', { class: 'dim', style: 'margin-bottom:18px;word-break:keep-all' }, '공부해서 모은 점수로 순위가 정해지고, 월요일마다 새로 시작해요.'),
        h('button', { class: 'btn primary block', onclick: makeLeague }, '새 리그 만들기'), h('button', { class: 'btn block', style: 'margin-top:10px', onclick: () => enterLeague(invite) }, '초대 코드로 들어가기')),
      h('p', { class: 'dim small', style: 'margin:0 4px' }, SHARED));
    if (fresh && invite) enterLeague(invite);
    return;
  }
  const b = leagueNow(), alone = b.list.length < 2;
  page('#home', h('h1', {}, m.name),
    h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', {}, alone ? '아직 혼자예요' : b.above ? `${num(b.gap)}점 더 모으면 추월해요` : b.list[0].xp ? '지금 1등이에요' : '새로운 한 주예요'), h('span', { class: 'dim small' }, b.left === 1 ? '오늘까지' : `${b.left}일 남음`)),
      b.winner && h('p', { class: 'small won' }, medalPic('gold'), `지난주 1등 ${b.winner.nick}, ${num(b.winner.before)}점`),
      h('ol', { class: 'league pals' }, b.list.map((r) => { const x = { ...r, look: P.look(r) }; return h('li', { class: r.uid === m.uid ? 'me' : '' }, h('button', { onclick: () => memberSheet(x) }, h('b', {}, r.xp ? r.rank : '–'), buddy(svg, x.look.wear, 'calm', x.look.kind, x.look.stage), h('span', {}, r.nick, h('small', {}, `연속 ${num(r.streak)}일`)), h('span', {}, `${num(r.xp)}점`))); })),
      h('button', { class: `btn block ${alone ? 'primary' : ''}`, style: 'margin-top:14px', onclick: inviteFriends }, '친구 초대하기'), h('p', { class: 'dim small center' }, `초대 코드 ${P.showCode(m.code)}`)),
    h('section', { class: 'card' }, h('div', { class: 'set' }, h('span', {}, `내 별명 ${m.nick}`), h('button', { class: 'btn', onclick: editNick }, '바꾸기')), h('div', { class: 'set' }, h('span', {}, '다른 리그로 옮기기'), h('button', { class: 'btn', onclick: () => enterLeague() }, '코드 입력')), h('div', { class: 'set' }, h('span', {}, '이 리그에서'), h('button', { class: 'btn', onclick: leaveLeague }, '나가기'))),
    h('p', { class: 'dim small', style: 'margin:0 4px' }, `${SHARED} 4주 넘게 쉰 친구는 순위에서 빠져요.`));
  if (fresh) {
    syncLeague(true).then(() => { if (location.hash === '#friends' && !$sheet.open) { const y = scrollY; friendsPage(); scrollTo(0, y); } }, (e) => { if (location.hash === '#friends') { toast(why(e)); if (['out', 'lost'].includes(e.kind)) friendsPage(); } });
    if (invite) { if (invite === m.code) setInvite(''); else enterLeague(invite); }
  }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && leagueOn() && P.mine() && !broken) P.send(myCard()).catch(() => {}); });

// ── 사용 인원 ──
/** 하루에 한 번 '오늘 씀'만 남긴다. 쓰던 사람에게는 먼저 알리고 다음에 열 때부터 센다. */
function countMe() {
  if (!C.counting() || !state.settings.count || broken || newcomer()) return;
  if (C.told()) return C.count(now()).catch(() => {});
  C.tell();
  toast('다음부터 몇 명이 쓰는지 익명으로 세요.', { label: '세지 않기', run: () => setCount(false) });
}
function setCount(on) {
  state.settings.count = on; persist();
  if (on) { C.tell(); countMe(); } else C.uncount().catch(() => toast('인터넷에 연결된 뒤 다시 꺼 주세요. 서버에 남은 표시를 지우지 못했어요.'));
}
async function becomeOwner(key) {
  try { await C.claim(key.trim()); toast('이제 이 기기에서 사용 인원을 볼 수 있어요.'); go('#people'); } catch (e) { toast(e.kind === 'denied' ? '주인 열쇠가 맞지 않아요.' : why(e)); }
}
const ownerSheet = () => { const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: false }); sheet(h('h2', {}, '주인 열쇠 넣기'), h('label', { class: 'field' }, h('span', {}, '사용 인원을 볼 수 있는 열쇠'), input), h('button', { class: 'btn primary block', onclick: () => { $sheet.close(); becomeOwner(input.value); } }, '확인')); };
function peoplePage() {
  if (!C.isOwner()) return go('#home');
  const cell = (n, name) => h('div', {}, h('b', {}, n), h('span', { class: 'dim small' }, name)), box = h('div', { class: 'people' }, h('p', { class: 'dim' }, '세는 중이에요.'));
  page('#settings', h('h1', {}, '사용 인원'), h('section', { class: 'card' }, box),
    h('p', { class: 'dim small', style: 'margin:0 4px' }, '기기 수로 세요. 한 사람이 폰과 컴퓨터에서 쓰면 2명이고, 앱을 지웠다 다시 깔아도 새로 세요. 세지 않기로 한 사람은 빠져요. 이 화면은 주인 열쇠를 넣은 기기에서만 보여요.'));
  C.people(now()).then((x) => box.replaceChildren(h('div', { class: 'nums' }, cell(num(x.today), '오늘'), cell(num(x.week), '이번 주')), h('div', { class: 'nums' }, cell(num(x.month), '최근 30일'), cell(num(x.all), '지금까지')), h('p', { class: 'small', style: 'margin:0' }, `이번 주에 새로 온 사람 ${num(x.fresh)}명`)),
    (e) => box.replaceChildren(h('p', {}, e.kind === 'denied' ? '주인 열쇠를 다시 넣어 주세요.' : why(e)), h('button', { class: 'btn', onclick: e.kind === 'denied' ? ownerSheet : peoplePage }, e.kind === 'denied' ? '열쇠 넣기' : '다시 시도')));
}

// ── 처음 온 사람, 설치, 알리기 ──
const HERE = where(navigator.userAgent, { standalone: N.native || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, touch: navigator.maxTouchPoints });
const HOME_URL = N.native ? N.WEB : new URL('./', location.href).href.split(/[?#]/)[0];
let installer = null, step = 0, greeted = '';
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installer = e; if (location.hash === '#settings') route(); });
addEventListener('appinstalled', () => { installer = null; });
const newcomer = () => !broken && !localStorage.getItem('vocab.welcomed') && !Object.keys(state.history).length && !Object.keys(state.cards).length;
const INTRO = () => ({ title: '단어의숲', text: '영어 단어를 심으면 공룡 마을이 자라요. 무료로 쓸 수 있어요!', url: HOME_URL });
async function share(x) {
  const data = x?.url ? x : INTRO();
  if (N.native) return N.share(data);
  if (navigator.share) { try { return await navigator.share(data); } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(`${data.text}\n${data.url}`); toast('주소를 복사했어요. 대화창에 붙여 넣어 보내 주세요.'); }
  catch { sheet(h('h2', {}, '이 주소를 보내 주세요'), h('p', { style: 'user-select:all;-webkit-user-select:all;word-break:break-all' }, data.url)); }
}
/** 폰에 맞는 설치 방법 */
function howInstall() {
  const li = (...x) => h('li', {}, ...x), b = (x) => h('b', {}, x);
  if (HERE.inapp) return outsideBox();
  if (HERE.os === 'ios') return h('ol', { class: 'how' }, li(b('공유 버튼'), '을 눌러요. 네모에서 화살표가 위로 나온 모양이에요. 안 보이면 ', b('···'), ' 메뉴 안에 있어요.'), li(b('홈 화면에 추가'), '를 눌러요.'), li('홈 화면에 생긴 ', b('단어의숲'), '을 열어요.'), invite && li('친구 리그에서 초대 코드 ', b(P.showCode(invite)), '를 넣어요.'));
  if (installer) return h('button', { class: 'btn primary block', onclick: async () => { const x = installer; installer = null; x.prompt(); const r = await x.userChoice; if (r.outcome === 'accepted') toast('홈 화면에 단어의숲이 생겨요.'); } }, '앱으로 설치하기');
  return h('ol', { class: 'how' }, li('크롬 오른쪽 위의 ', b('⋮'), ' 메뉴를 눌러요.'), li(b('홈 화면에 추가'), '나 ', b('앱 설치'), '를 눌러요.'), li('홈 화면에 생긴 ', b('단어의숲'), '을 열어요.'));
}
function outsideBox() {
  const here = HOME_URL + (invite && `?join=${invite}`), to = outside(HERE, here), name = HERE.os === 'ios' ? '사파리' : '크롬';
  return h('div', { class: 'note' }, h('b', {}, `${HERE.inapp} 안에서 열려 있어요`), h('p', {}, `여기서는 앱으로 설치할 수 없고 기록이 사라질 수 있어요. ${to ? '폰의 브라우저에서 열어 주세요.' : `메뉴에서 '${name}로 열기'나 '브라우저로 열기'를 눌러 주세요.`}`),
    to ? h('a', { class: 'btn primary block', href: to }, '브라우저에서 열기') : h('button', { class: 'btn primary block', onclick: async () => { try { await navigator.clipboard.writeText(here); toast(`주소를 복사했어요. ${name}에 붙여 넣어 주세요.`); } catch { toast(here); } } }, '주소 복사하기'));
}
const haveSheet = () => sheet(h('h2', {}, '쓰던 기록 이어 가기'), h('p', { class: 'dim small' }, '백업 파일을 복원하면 학습 기록과 캐릭터가 모두 돌아와요.'),
  h('div', { class: 'row', style: 'flex-wrap:wrap' }, fileButton('백업 복원', '.json,application/json', (f) => { $sheet.close(); return restore(f); }), fileButton('단어 파일 가져오기', '.csv,text/csv', (f) => { $sheet.close(); return importCsv(f); })));
/** 다 자란 마을. 공부하면 이렇게 된다는 걸 첫 화면에서 보여 준다. */
function dreamTown() {
  const pc = (x) => `${(x * 100).toFixed(2)}%`, spot = (x, y, w, hh) => `left:${pc(x)};top:${pc(y)};width:${pc(w)};height:${pc(hh)}`, img = (id) => h('img', { src: `${V.VIL}${id}.webp`, alt: '', style: spot(...V.BOX[id]) });
  const things = ['house0', 'fire', ...V.GROW.map((g) => g[1])].map((id) => [id, img(id)]);
  ['fire', 'leaf', 'water'].forEach((el, i) => { const [x, y] = V.AT[`r${i}`], k = i ? 0.16 : 0.2; things.push([`r${i}`, h('span', { class: 'folk', style: `left:${pc(x - k / 2)};top:${pc(y)};width:${pc(k)};--d:${-i * 0.7}s` }, buddy(svg, {}, i ? 'calm' : 'happy', el, i ? 0 : 1))]); });
  things.sort((a, b) => V.AT[a[0]][1] - V.AT[b[0]][1]);
  const [x, y] = V.AT.hub, [, , w, hh] = V.BOX.sail;
  return h('div', { class: 'stage', 'aria-hidden': 'true' }, img('land'), ...things.map((t) => t[1]), h('div', { class: 'sail', style: spot(x - w / 2, y - hh / 2, w, hh) }, h('img', { src: `${V.VIL}sail.webp`, alt: '' })));
}
/** 처음 온 사람에게 한 번만 보이는 안내 */
function welcome() {
  const list = steps(HERE, !!installer, N.native), name = list[step = Math.min(step, list.length - 1)], end = step === list.length - 1, st = state.settings;
  const finish = () => { localStorage.setItem('vocab.welcomed', '1'); step = 0; if (state.game.egg) state.game.egg.need = firstNeed(); persist(); if (C.counting()) { C.tell(); countMe(); } setTimeout(fetchMates, 500); go(invite ? '#friends' : '#study'); };
  const move = () => { persist(); if (end) finish(); else { step++; welcome(); } };
  const choice = (on, title, about, onclick, size) => h('button', { class: 'opt', 'aria-pressed': on, onclick: () => { onclick(); buzz(HAPTIC.tap); persist(); welcome(); } }, size !== undefined && treePic('', size, [0.9, 0.72, 0.6][size]), h('span', { class: 'txt' }, h('b', {}, title), h('span', {}, about)));
  const dinos = state.game.mates, picked = state.game.egg?.kind;
  const body = {
    hello: () => [dreamTown(), h('h1', {}, '단어의숲'), h('p', { class: 'lead2' }, invite ? '친구가 리그에 초대했어요' : '단어를 심으면 공룡 마을이 자라요'),
      HERE.inapp ? outsideBox() : h('ul', { class: 'why' }, ['문장 속 빈칸을 채워 단어를 심어요', '잊을 때쯤 다시 물어봐 줘요', '오래 기억하면 큰 나무가 돼요'].map((x, i) => h('li', {}, treePic('', i, [0.62, 0.5, 0.42][i]), x))),
      h('p', { class: 'dim small free0' }, '가입 없이 무료로 써요. 기록은 이 기기에만 저장돼요.', C.counting() && ' 몇 명이 쓰는지만 익명으로 세고, 설정에서 끌 수 있어요.')],
    install: () => [h('h1', {}, '홈 화면에 두면 편해요'), h('p', { class: 'dim' }, HERE.os === 'ios' ? '아이폰은 홈 화면에 추가한 앱에 기록이 따로 저장돼요. 그래서 시작하기 전에 먼저 추가하는 게 좋아요.' : '앱처럼 바로 열 수 있고, 인터넷이 없어도 공부할 수 있어요.'), howInstall()],
    level: () => [h('h1', {}, '어떤 단어부터 심을까요?'), h('p', { class: 'dim' }, '풀다 보면 실력에 맞게 저절로 바뀌어요.'), LEVELS.map((x, i) => choice(state.level.v === x.v, x.name, x.about, () => { state.level = { v: x.v, n: 0 }; }, i))],
    topics: () => [h('h1', {}, '어떤 영어가 필요해요?'), h('p', { class: 'dim' }, '여러 개를 골라도 돼요. 나중에 설정에서 바꿀 수 있어요.'), TOPICS.map((d) => choice(st.topics.includes(d.topic), d.name, d.about, () => {
      const next = TOPICS.map((x) => x.topic).filter((x) => (x === d.topic ? !st.topics.includes(x) : st.topics.includes(x)));
      if (next.length) st.topics = next; else toast('하나 이상 골라 주세요.');
    }))],
    amount: () => [h('h1', {}, '하루에 얼마나 심을까요?'), h('p', { class: 'dim' }, '처음 며칠은 복습할 단어가 적어서 더 금방 끝나요.'), AMOUNTS.map((x, i) => choice(st.newPerDay === x.newPerDay && st.reviewPerDay === x.reviewPerDay, x.name, `새 단어 ${x.newPerDay}개, 복습 ${x.reviewPerDay}개까지`, () => { st.newPerDay = x.newPerDay; st.reviewPerDay = x.reviewPerDay; }, i))],
    remind: () => { const r = N.reminder(), set = (on, at) => N.remind(on, at).then(() => { if (list[step] === 'remind') welcome(); });
      return [h('h1', {}, '언제 알려 드릴까요?'), h('p', { class: 'dim' }, '매일 그 시간에 알려 드려요. 이미 공부한 날에는 보내지 않아요.'), N.HOURS.map(([at, name]) => h('button', { class: 'opt', 'aria-pressed': r.on && r.at === at, onclick: () => { buzz(HAPTIC.tap); set(true, at); } }, h('span', { class: 'txt' }, h('b', {}, name)))),
        h('button', { class: 'opt', 'aria-pressed': r.asked && !r.on, onclick: () => { buzz(HAPTIC.tap); set(false, r.at); } }, h('span', { class: 'txt' }, h('b', {}, '알림 받지 않기'), h('span', {}, '나중에 설정에서 켤 수 있어요')))]; },
    mate: () => [h('h1', {}, '공룡알을 하나 골라요'), h('p', { class: 'dim' }, picked ? eggOdds(picked) : '어떤 공룡이 태어날지는 아무도 몰라요.'), eggCells(picked, (kind) => {
      for (const m of G.DINOS) delete dinos[m.id];
      state.game.mate = 'flame'; state.game.egg = null; G.takeEgg(state, kind, 1); // 시작하기 전에는 마음껏 바꿔 고른다
      buzz(HAPTIC.tap); persist(); welcome();
    }), h('p', { class: 'eggtip' }, me('happy'), h('span', {}, '공부할수록 알에 금이 가요. 첫 공부를 마치면 공룡이 태어나요!'))],
  }[name]();
  const later = name === 'install' || (name === 'hello' && HERE.inapp), stuck = name === 'mate' && !picked;
  shownPage = '';
  $app.replaceChildren(h('div', { class: `greet vil h-${name} ${greeted === name ? '' : 'in'}` },
    h('div', { class: 'top' }, step > 0 ? h('button', { onclick: () => { step--; welcome(); }, 'aria-label': '뒤로' }, svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: 'M15 5l-7 7 7 7' }))) : h('i'), step > 0 ? bar({ done: step, goal: list.length - 1 }) : h('i')),
    h('div', { class: 'mid' }, body),
    h('div', { class: 'foot' }, h('button', { class: `btn block ${later && !end ? '' : 'primary'}`, disabled: stuck, onclick: move }, stuck ? '알을 하나 골라 주세요' : end ? (invite ? '친구 리그로 가기' : '첫 단어 심기') : name === 'hello' ? (HERE.inapp ? '여기서 그냥 써 볼게요' : '시작하기') : later ? '설치하지 않고 써 볼게요' : '다음'),
      name === 'hello' && h('button', { class: 'plain', onclick: haveSheet }, '쓰던 기록이 있어요'))));
  greeted = name;
}

// ── 시작 ──
const routes = { '#home': home, '#study': study, '#words': wordbook, '#wrong': wrongNote, '#stats': stats, '#topics': topicsPage, '#level': levelPage, '#stars': starsPage, '#pairs': pairsPage, '#play': playPage, '#friends': () => friendsPage(true), '#people': peoplePage, '#dex': dexPage, '#settings': settings };
function route() { if (newcomer()) welcome(); else (routes[location.hash] ?? home)(); paintBars(); }
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
/** 화면 넘김. 안쪽 화면은 오른쪽에서 밀려 들어오고, 돌아갈 때는 오른쪽으로 빠진다. */
const depth = (hash) => ({ '#topics': 1, '#level': 1, '#stars': 1, '#play': 1, '#friends': 1, '#people': 1, '#dex': 2, '#study': 2 }[hash] ?? 0);
let lastHash = location.hash;
function slide(draw) {
  const d = depth(location.hash) - depth(lastHash);
  document.documentElement.dataset.bar = [location.hash, lastHash].includes('#study') ? 'move' : 'stay'; // 학습 화면에는 아래 메뉴가 없으므로 함께 밀려난다
  lastHash = location.hash;
  if (!document.startViewTransition || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return draw();
  document.documentElement.dataset.nav = d > 0 ? 'push' : d < 0 ? 'back' : 'tab';
  const v = document.startViewTransition(draw);
  v.ready.catch(() => {}); v.finished.catch(() => {});
}
addEventListener('hashchange', () => {
  // 뒤로 밀어서 나가도 이번에 공부한 것을 먼저 보여 준다
  if (lastHash === '#study' && location.hash !== '#study' && !drill && !asking && tried()) { history.pushState(null, '', '#study'); if ($sheet.open) $sheet.close(); return quit(); }
  if (asking) { asking = false; q = parked; parked = null; setTrip(null); }
  hush();
  stopListening(); window.speechSynthesis?.cancel();
  if (q?.phase === 'done' || q?.phase === 'copy') q = null;
  if (drill && location.hash !== '#study') drill = q = null;
  if ($sheet.open) $sheet.close();
  if (!applyUpdate()) slide(() => { scrollTo(0, 0); route(); });
});
document.addEventListener('click', (e) => { if (e.target.closest('input[type=checkbox], [aria-checked], nav a, .seg button, .stepper button, .pick button')) buzz(HAPTIC.tap); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && builtin.length && (location.hash !== '#study' || q?.phase === 'ask') && !$sheet.open) route(); });
addEventListener('storage', (e) => { if (e.key === 'vocab.v1') { state = load().state; q = null; reindex(); route(); } });
window.speechSynthesis?.addEventListener?.('voiceschanged', () => { if (location.hash === '#settings') route(); });

theme();
// 새 버전이 받아지면 저절로 다시 연다. 답을 쓰는 중이면 다음 문제로 넘어갈 때 연다.
let updated = false, reg;
function applyUpdate() {
  const busy = drill || $sheet.open || document.activeElement?.matches('input, textarea') || (location.hash === '#study' && q && (q.phase !== 'ask' || q.hinted || q.second || slotText(q.input)));
  if (!updated || busy) return false;
  updated = false; location.reload(); return true;
}
// 폰의 뒤로 버튼: 열린 창을 닫고, 안내는 한 단계 뒤로, 홈이 아니면 이전 화면으로. false를 돌려주면 앱을 내린다.
N.onBack(() => {
  if ($sheet.open) { $sheet.close(); return true; }
  if (newcomer()) { if (!step) return false; step--; welcome(); return true; }
  if (['', '#home'].includes(location.hash)) return false;
  if (depth(location.hash) && history.length > 1) history.back(); else go('#home');
  return true;
});
if (!N.native && 'serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { updated = true; applyUpdate(); } });
  navigator.serviceWorker.register('./sw.js').then((r) => { reg = r; }).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { reg?.update().catch(() => {}); applyUpdate(); } });
}
async function checkUpdate() {
  if (!reg) return toast('인터넷에 연결한 뒤 다시 열어 주세요.');
  try { await reg.update(); toast(reg.installing || reg.waiting ? '새 버전을 받는 중이에요. 곧 다시 열려요.' : '최신 버전이에요.'); } catch { toast('인터넷 연결을 확인해 주세요.'); }
}
navigator.storage?.persist?.();
try {
  const texts = await Promise.all(DECKS.map(async (d) => { const r = await fetch(d.file); if (!r.ok) throw new Error(d.file); return r.text(); }));
  builtin = DECKS.flatMap((d, i) => parseDeck(texts[i], d));
  reindex(); if (invite && !newcomer()) history.replaceState(null, '', '#friends');
  route();
  if (ownerKey) becomeOwner(ownerKey);
  setTimeout(countMe, 2500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && C.told()) countMe(); });
  setTimeout(() => { fetchMates(); F.loadPairs().catch(() => {}); }, 1500);
} catch (e) {
  $app.replaceChildren(h('div', { class: 'page' }, h('p', {}, '단어 파일을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.'), h('p', { class: 'dim small' }, e.message)));
}
