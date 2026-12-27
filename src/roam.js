// 마을 화면에서 공룡을 걷게 하고 일을 시킨다. 화면이 바뀌면(요소가 떨어지면) 저절로 멈춘다.
import { FRUIT, SPOTS, along, chores, curve, heading, pick, route, row, sizeAt, turn } from './walk.js';
import { ROWS, SEQ, onStage } from './acts.js';
import { MOVES } from './pal.js';
const pc = (x) => `${(x * 100).toFixed(2)}%`;
let here = 'fire', last = '';
const PACE = 0.12, STRIDE = 0.1; // 1초에 가는 거리와 두 걸음의 거리(마을 너비에 대한 비율)
/** 처음 놓을 자리와 크기 */
export const place = () => { const [x, y] = SPOTS[here], k = sizeAt(y); return `left:${pc(x)};top:${pc(y)};width:${pc(k)};z-index:${Math.round(y * 1000)}`; };
/** stage: 마을, el: 공룡, parts: { body(좌우), step(몸짓), pic(표정) }, art: 그림 폴더, h: 요소 만들기 */
export function roam({ stage, el, parts: { body, step, pic }, art, h, have, fire, strides, acts, hold }) {
  const alive = () => el.isConnected, img = (name, cls = '') => h('img', { src: `${art}p-${name}.webp`, alt: '', class: `prop ${cls}` });
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  const face = (side) => { body.style.transform = side > 0 ? 'scaleX(-1)' : ''; };
  const mood = (m) => { pic.dataset.mood = m; };
  const move = (name) => step.animate(MOVES[name][0], { duration: MOVES[name][1], easing: 'ease-in-out' }).finished.catch(() => {});
  const seen = () => { const r = stage.getBoundingClientRect(); return !document.hidden && r.bottom > 0 && r.top < innerHeight; };
  const hum = (text, ms = 1900) => { el.querySelector('.hum')?.remove(); const b = h('span', { class: 'hum' }, text); el.append(b); setTimeout(() => b.remove(), ms); };
  /** 마을 위에 놓이는 물건. a에서 b로 포물선을 그리며 간다. 자리는 마을 크기에 대한 비율 */
  const toss = async (thing, a, b, ms, { up = 0.05, w = 0.045, spin = 0, z = 950 } = {}) => {
    const { width: W, height: H } = stage.getBoundingClientRect();
    thing.style.cssText = `position:absolute;left:${pc(a[0])};top:${pc(a[1])};width:${pc(w)};z-index:${z}`; stage.append(thing);
    const at = (k) => `translate(-50%,-50%) translate(${(b[0] - a[0]) * W * k}px,${((b[1] - a[1]) * k - up * 4 * k * (1 - k)) * H}px) rotate(${spin * k}deg)`;
    await thing.animate([0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => ({ transform: at(k) })), { duration: ms, fill: 'forwards' }).finished.catch(() => {});
  };
  const hands = (side, y) => { const [x, foot] = SPOTS[here], k = sizeAt(foot); return [x + side * k * 0.34, foot - k * y]; };
  // 걷는 그림: 방향마다 한 줄, 걸음마다 한 칸. 다 받은 뒤에만 쓰고, 그 전에는 서 있는 그림으로 걷는다.
  let legs = null, hand = null, dir = 1, cell = 0;
  const sheet = (files, cls, done) => files && Promise.all(files.map((src) => { const i = new Image(); i.src = src; return i.decode(); })).then(() => {
    const x = h('span', { class: cls }); x.style.backgroundImage = [...files].reverse().map((f) => `url("${f}")`).join(','); step.append(x); body.style.transition = 'none'; done(x);
  }, () => {});
  const ready = Promise.all([sheet(strides, 'legs', (x) => { legs = x; }), hold && sheet(acts, 'legs hand', (x) => { hand = x; })]);
  const draw = () => { const [y, flip] = row(dir); legs.style.backgroundPosition = `${cell / 7 * 100}% ${y * 25}%`; legs.style.transform = `translate(-50%,-50%) scaleX(${flip})`; };
  const legsOn = (on) => { if (on && legs) { face(-1); draw(); } step.classList.toggle('going', on); };
  /** 제자리에서 그쪽으로 돌아선다 */
  const spin = async (to) => { while (dir !== to && alive()) { dir = turn(dir, to); cell = (cell + 1) % 8; draw(); await wait(85); } };
  const frame = () => new Promise((r) => { const t = setTimeout(() => r(performance.now()), 400); requestAnimationFrame((n) => { clearTimeout(t); r(n); }); }); // 화면이 꺼져 있어도 멈춰 서지 않는다
  /** 일을 할 쪽을 본다. 서 있는 그림은 비스듬히 앞을 본다. */
  async function settle(side) { if (legs && step.classList.contains('going')) { await spin(side > 0 ? 7 : 1); if (!hand) legsOn(false); } if (!hand) face(side); dir = side > 0 ? 7 : 1; }
  async function walk(to) {
    const way = route(here, to); if (!way.length) return;
    const ratio = stage.offsetHeight / stage.offsetWidth || 1.09, path = curve([here, ...way], ratio), all = path.at(-1)[2], ahead = (d, now) => { const a = along(path, d), b = along(path, Math.min(all, d + 0.02)); return heading(b[0] - a[0], (b[1] - a[1]) * ratio, now); };
    mood('calm'); here = to;
    const walked = !!legs; let sway = null;
    if (walked) { legsOn(true); await spin(ahead(0)); }
    else sway = step.animate([{ transform: 'rotate(-5deg)' }, { transform: 'translateY(-5%) rotate(0)' }, { transform: 'rotate(5deg)' }, { transform: 'translateY(-5%) rotate(0)' }, { transform: 'rotate(-5deg)' }], { duration: 620, iterations: Infinity });
    let d = 0, before = performance.now(), turned = 0;
    while (d < all && alive()) {
      const t = await frame(), dt = Math.min(0.1, Math.max(0, t - before) / 1000); before = t;
      d = Math.min(all, d + PACE * dt * Math.min(1, 0.3 + d / 0.04, 0.3 + (all - d) / 0.04)); // 천천히 출발하고 천천히 선다
      const [x, y] = along(path, d); el.style.left = pc(x); el.style.top = pc(y); el.style.width = pc(sizeAt(y)); el.style.zIndex = Math.round(y * 1000);
      const want = d < all - 0.012 ? ahead(d, dir) : dir;
      if (walked) { if (want !== dir && t - turned > 85) { dir = turn(dir, want); turned = t; } cell = Math.floor(d / STRIDE * 8) % 8; draw(); }
      else if (want % 4) face(want > 4 ? 1 : -1);
    }
    sway?.cancel();
  }
  /** 장작을 받은 모닥불이 커지고 불티가 튄다 */
  function blaze() {
    const flame = stage.querySelector('.flame');
    flame?.animate([{ scale: getComputedStyle(flame).scale }, { scale: 1.5, offset: 0.12 }, { scale: 1.3, offset: 0.4 }, { scale: 1.45, offset: 0.75 }, { scale: getComputedStyle(flame).scale }].map((k) => ({ ...k, scale: k.scale === 'none' ? 1 : k.scale })), { duration: 5200, easing: 'ease-in-out' });
    for (let i = 0; i < 7; i++) { const s = h('i', { class: 'spark' }); toss(s, [0.512, 0.6], [0.512 + (i - 3) * 0.02, 0.5 - (i % 3) * 0.02], 700 + i * 90, { up: 0.02, w: 0.01 }).then(() => s.remove()); }
  }
  async function ripples() { for (let i = 0; i < 3; i++) { const r = h('i', { class: 'ripple' }); r.style.cssText = `left:${pc(0.3 - i * 0.012)};top:${pc(0.625)}`; stage.append(r); setTimeout(() => r.remove(), 1500); await wait(420); } }
  const act = {
    /** 장작을 던져 넣으면 불이 커진다 */
    async fire() {
      const log = img('log'); mood('happy');
      await toss(log, hands(-1, 1.05), hands(-1, 0.55), 300, { up: 0, w: 0.07 }); await wait(350); move('lean');
      await toss(log, hands(-1, 0.55), [0.512, 0.628], 620, { up: 0.07, w: 0.07, spin: -300 }); log.remove();
      blaze();
      mood('wow'); await move('hop'); mood('happy'); hum('따뜻해요'); await wait(2600);
    },
    async cold() { mood('sad'); hum('불씨가 필요해요'); for (let i = 0; i < 4; i++) await step.animate([{ transform: 'none' }, { transform: 'translateX(-3%)' }, { transform: 'translateX(3%)' }, { transform: 'none' }], { duration: 180, iterations: 2 }).finished.catch(() => {}); await wait(1300); },
    /** 나무를 흔들어 떨어진 열매를 먹는다 */
    async eat({ at, side }) {
      const [color] = FRUIT[at], tree = stage.querySelector(`[data-id=${at}]`), [x, y] = SPOTS[at], fruit = img(color);
      mood('wow'); await move('hop');
      tree?.animate([0, -3, 3, -2, 2, 0].map((d) => ({ transform: `rotate(${d}deg)` })), { duration: 520 });
      await toss(fruit, [x + side * 0.075, y - 0.13], [x + side * 0.055, y - 0.01], 480, { up: 0 }); await wait(250); mood('happy');
      const mouth = hands(side, 0.33); await toss(fruit, [x + side * 0.055, y - 0.01], mouth, 360, { up: 0.03 }); hum('냠냠');
      for (const k of [0.72, 0.42, 0]) { if (!alive()) return; mood('blink'); move('nod'); await wait(280); fruit.style.scale = k; mood('happy'); await wait(380); }
      fruit.remove(); await move('squish'); await wait(700);
    },
    /** 밭에 물을 준다 */
    async water() {
      const can = img('can', 'can'); const hold = hands(-1.7, 0.36); mood('happy'); await toss(can, hands(-1.7, 0.8), hold, 260, { up: 0, w: 0.095 }); hum('쑥쑥 자라라');
      const [cx, cy] = hold; can.animate([{ rotate: '0deg' }, { rotate: '-24deg' }], { duration: 300, fill: 'forwards' });
      for (let i = 0; i < 14; i++) { if (!alive()) return; const d = h('i', { class: 'drop' }); toss(d, [cx - 0.045, cy + 0.005], [cx - 0.06 - (i % 4) * 0.014, cy + 0.05], 480, { up: 0.004, w: 0.009 }).then(() => d.remove()); await wait(130); }
      can.remove(); await move('nod'); await wait(600);
    },
    async fish() {
      mood('wow'); await move('lean'); hum('물고기다!');
      await ripples();
      mood('happy'); await move('leap'); await wait(1100);
    },
    async play() { mood('wow'); hum('신난다!'); await move('leap'); await move('spin'); mood('happy'); await wait(1000); },
    async wind() { mood('blink'); hum('바람이 시원해요'); for (let i = 0; i < 2; i++) await step.animate([{ transform: 'none' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'none' }], { duration: 1500, easing: 'ease-in-out' }).finished.catch(() => {}); mood('happy'); await wait(500); },
    async nap() { mood('blink'); hum('쿨쿨…', 4800); await step.animate([{ transform: 'none' }, { transform: 'rotate(-8deg) scale(1.06,.9)', offset: 0.12 }, { transform: 'rotate(-8deg) scale(1.03,.95)', offset: 0.5 }, { transform: 'rotate(-8deg) scale(1.06,.9)', offset: 0.88 }, { transform: 'none' }], { duration: 5200, easing: 'ease-in-out' }).finished.catch(() => {}); mood('wow'); await move('hop'); mood('happy'); },
  };
  /** 행동 그림으로 하는 일. 손에 든 물건은 그림에 있고, 손을 떠난 물건만 마을 위에 따로 놓는다. */
  async function perform({ do: what, at, side }) {
    const spot = SPOTS[at], k = sizeAt(spot[1]), ratio = stage.offsetHeight / stage.offsetWidth || 1.09, from = (name) => onStage(hold[name], spot, k, ratio, side);
    const show = (name, c) => { hand.style.backgroundPosition = `${c / 7 * 100}% ${ROWS.indexOf(name) / (ROWS.length - 1) * 100}%`; hand.style.transform = `translate(-50%,-50%) scaleX(${-side})`; step.classList.add('acting'); step.classList.remove('going'); };
    const play = async (seq, name = seq[0]) => { for (const [c, ms] of seq.filter(Array.isArray)) { if (!alive()) return; show(name, c); await wait(ms); } };
    face(-1);
    if (what === 'fire') {
      const log = img('log'); await play(SEQ.lift); if (!alive()) return;
      const flying = toss(log, from('log'), [0.512, 0.628], 560, { up: 0.05, w: k * 0.3, spin: 300 * side }).then(() => { log.remove(); blaze(); });
      await play(SEQ.fling); await flying; await play(SEQ.cheer); hum('따뜻해요', 2600); await play(SEQ.warm);
    } else if (what === 'cold') { hum('불씨가 필요해요', 2600); await play(SEQ.cold); }
    else if (what === 'eat') {
      const [color] = FRUIT[at], tree = stage.querySelector(`[data-id=${at}]`), fruit = img(color);
      const shaking = wait(300).then(() => tree?.animate([0, -3, 3, -3, 3, -2, 0].map((d) => ({ transform: `rotate(${d}deg)` })), { duration: 760 }));
      await play(SEQ.shove); await shaking; if (!alive()) return;
      const falling = toss(fruit, [spot[0] + side * 0.075, spot[1] - 0.14], from('fruit'), 520, { up: 0.02, w: k * 0.175 });
      await play(SEQ.gaze); await falling; fruit.remove(); await play(SEQ.caught); await play(SEQ.taste, color); hum('냠냠', 2600); await play(SEQ.chew, color);
    } else if (what === 'water') {
      await play(SEQ.raise); hum('쑥쑥 자라라'); let on = true; const [x, y] = from('spout');
      (async () => { for (let i = 0; on && alive(); i++) { const d = h('i', { class: 'drop' }); toss(d, [x, y], [x + side * (0.008 + (i % 4) * 0.011), y + 0.075], 460, { up: 0.004, w: 0.009 }).then(() => d.remove()); await wait(110); } })();
      await play(SEQ.pour); on = false; await play(SEQ.lower);
    } else if (what === 'fish') { hum('물고기다!'); ripples(); await play(SEQ.peek); await play(SEQ.glad); }
    else if (what === 'play') {
      hum('신난다!'); for (let i = 0; i < 2; i++) { await play(SEQ.crouch); step.animate([{ transform: 'none' }, { transform: 'translateY(-34%)', offset: 0.45, easing: 'ease-in' }, { transform: 'none' }], { duration: 480, easing: 'ease-out' }); await play(SEQ.leap); }
      await play(SEQ.dance);
    } else if (what === 'nap') { await play(SEQ.doze); hum('쿨쿨…', 4600); await play(SEQ.sleep); await play(SEQ.wake); }
    else if (what === 'wind') { hum('바람이 시원해요', 2600); await play(SEQ.breeze); }
  }
  /** 이름표가 공룡을 가리면 잠깐 옅어진다 */
  const clear = setInterval(() => {
    if (!alive()) return clearInterval(clear);
    const a = body.getBoundingClientRect();
    for (const t of stage.querySelectorAll('.tagv')) { const b = t.getBoundingClientRect(); t.classList.toggle('thin', a.left + 6 < b.right && a.right - 6 > b.left && a.top + 6 < b.bottom && a.bottom - 4 > b.top); }
  }, 200);
  (async () => {
    await Promise.all([wait(900), Promise.race([ready, wait(4000)])]); // 그림이 오면 시작하고, 늦으면 서 있는 그림으로 먼저 움직인다
    while (alive()) {
      if (!seen()) { await wait(700); continue; } // 안 보일 때는 쉰다
      const list = chores({ have, fire, hour: new Date().getHours() }), job = (!last && list[0]) || pick(list, last);
      last = job.do;
      await walk(job.at); if (!alive()) break;
      await settle(job.side); await wait(200);
      if (hand && legs) { await perform(job); step.classList.remove('acting', 'going'); face(job.side); } else { legsOn(false); face(job.side); await act[job.do](job); }
      mood('calm'); await wait(500 + Math.random() * 900);
    }
  })();
}
