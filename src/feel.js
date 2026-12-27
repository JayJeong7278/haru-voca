// 키감과 손맛: 키보드 소리, 진동 세기, 말풍선 모양, 창 끌어 내리기.

/** 진동(ms, 울림과 쉼을 번갈아). 탭은 한 번, 성공은 두 번, 실패는 세 번 울린다. 20ms보다 짧으면 못 느끼는 폰이 많다. */
export const HAPTIC = { tap: [30], ok: [30, 80, 45], bad: [35, 60, 35, 60, 50] };
export const vibeLevel = (v) => (v === false ? 'off' : { off: 'off', soft: 'soft', strong: 'strong' }[v] ?? 'normal'); // 예전 설정은 켬/끔뿐이었다
/** 설정한 세기에 맞춘 진동. 웹에서는 세기를 못 바꾸므로 울리는 길이로 조절한다. */
export const vibration = (pattern, v) => { const k = { off: 0, soft: 0.65, normal: 1, strong: 1.7 }[vibeLevel(v)]; return k ? pattern.map((ms, i) => (i % 2 ? ms : Math.round(ms * k))) : null; };

/** 소리는 직접 만든 짧은 울림이다. 글자, 지우기, 띄어쓰기·확인이 서로 조금씩 다르다. */
const TONES = { key: [1750, 3100, 0.0065], back: [1300, 2350, 0.008], mod: [980, 1900, 0.0095] };
export function tick(kind, rate) {
  const [low, high, fade] = TONES[kind], n = Math.round(rate * 0.06), d = new Float32Array(n);
  let peak = 0, smooth = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate, w = 2 * Math.PI * t;
    smooth += 0.35 * (Math.random() * 2 - 1 - smooth); // 손톱이 유리에 닿는 듯한 첫 소리
    d[i] = Math.min(1, t / 0.0004) * (0.75 * Math.sin(w * low) * Math.exp(-t / fade) + 0.3 * Math.sin(w * high) * Math.exp(-t / (fade * 0.45)) + 0.5 * smooth * Math.exp(-t / 0.0016));
    peak = Math.max(peak, Math.abs(d[i]));
  }
  return d.map((x) => x / peak);
}
let audio;
const made = {};
export function playKey(key, volume) {
  if (!volume) return;
  try {
    audio ??= new AudioContext({ latencyHint: 'interactive' });
    if (audio.state === 'suspended') audio.resume();
    const kind = key === 'back' ? 'back' : key === 'enter' || key === ' ' ? 'mod' : 'key';
    if (!made[kind]) { made[kind] = audio.createBuffer(1, Math.round(audio.sampleRate * 0.06), audio.sampleRate); made[kind].getChannelData(0).set(tick(kind, audio.sampleRate)); }
    const src = audio.createBufferSource(), gain = audio.createGain();
    src.buffer = made[kind]; gain.gain.value = volume;
    src.connect(gain).connect(audio.destination); src.start();
  } catch { /* 소리를 못 내도 입력은 계속된다 */ }
}

/** 달성 효과음(4초). 잎이 확 펴지는 바람 소리 → 올라가는 종소리 → 오늘 잎이 다 펴질 때 맑은 종 한 번 */
export const FILLED = 1.75; // 오늘 잎이 다 펴지는 때(초). style.css의 움직임과 맞춘다
export function fanfare(rate, big = false) {
  const n = Math.round(rate * 4), d = new Float32Array(n);
  let low = 0, lower = 0;
  for (let i = 0; i < rate * 1.1; i++) {
    const t = i / rate, open = 0.02 + 0.16 * Math.exp(-(((t - 0.16) / 0.16) ** 2));
    low += open * (Math.random() * 2 - 1 - low); lower += 0.004 * (low - lower);
    d[i] += (low - lower) * 1.5 * Math.min(1, t / 0.09) * Math.exp(-t / 0.26);
  }
  const bell = (at, hz, vol, long) => {
    for (let i = Math.round(at * rate); i < n; i++) {
      const t = i / rate - at, w = 2 * Math.PI * hz * t;
      d[i] += vol * Math.min(1, t / 0.004) * (Math.sin(w) * Math.exp(-t / long) + 0.35 * Math.sin(2 * w) * Math.exp(-t / (long * 0.5)) + 0.14 * Math.sin(3.01 * w) * Math.exp(-t / (long * 0.25)));
    }
  };
  [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => bell(0.28 + i * 0.105, hz, 0.24, i === 3 ? 0.75 : 0.4));
  bell(FILLED, 1567.98, 0.17, 0.5); bell(FILLED + 0.07, 2093, 0.13, 0.6);
  if (big) [1046.5, 1318.5, 1567.98].forEach((hz) => bell(FILLED + 0.2, hz, 0.14, 0.7));
  let peak = 0;
  for (let i = 0; i < n; i++) { d[i] *= Math.min(1, (n - i) / (rate * 0.4)); peak = Math.max(peak, Math.abs(d[i])); }
  return d.map((x) => x / peak);
}
export function playFanfare(big) {
  try {
    audio ??= new AudioContext({ latencyHint: 'interactive' });
    if (audio.state === 'suspended') audio.resume();
    const wave = fanfare(audio.sampleRate, big), buf = audio.createBuffer(1, wave.length, audio.sampleRate), src = audio.createBufferSource(), gain = audio.createGain();
    buf.getChannelData(0).set(wave); src.buffer = buf; gain.gain.value = 0.5;
    src.connect(gain).connect(audio.destination); src.start();
  } catch { /* 소리를 못 내도 화면은 나온다 */ }
}

/** 누른 키에서 위로 이어지는 말풍선. key는 키의 { l, r, t, b }, width는 키보드 폭 */
export function balloon({ l, r, t, b }, width) {
  const w = r - l, wide = w * 1.6, L = Math.max(1, Math.min((l + r) / 2 - wide / 2, width - 1 - wide)), R = L + wide, top = t - (b - t) * 1.12 - 8;
  return { x: (L + R) / 2, y: (top + t - 10) / 2, d: `M${l} ${b - 6}V${t + 8}C${l} ${t - 4} ${L} ${t - 6} ${L} ${t - 20}V${top + 11}Q${L} ${top} ${L + 11} ${top}H${R - 11}Q${R} ${top} ${R} ${top + 11}V${t - 20}C${R} ${t - 6} ${r} ${t - 4} ${r} ${t + 8}V${b - 6}Q${r} ${b} ${r - 6} ${b}H${l + 6}Q${l} ${b} ${l} ${b - 6}Z` };
}

/** 아래에서 올라온 창을 손가락으로 끌어 내려 닫는다. */
export function dragToClose(el) {
  let from = null, y = 0, at = 0, pulling = false;
  el.addEventListener('touchstart', (e) => { from = e.touches.length === 1 && el.scrollTop <= 0 && !e.target.closest('input, textarea, select') ? e.touches[0].clientY : null; y = 0; pulling = false; at = Date.now(); }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (from == null) return;
    y = e.touches[0].clientY - from;
    if (!pulling && y < 6) { if (y < -4) from = null; return; }
    pulling = true;
    if (e.cancelable) e.preventDefault();
    el.style.transition = 'none'; el.style.transform = `translateY(${Math.max(0, y)}px)`;
  }, { passive: false });
  const end = (e) => {
    if (!pulling) return;
    pulling = false; from = null;
    el.style.transition = el.style.transform = '';
    if (e.type === 'touchend' && (y > 110 || (y > 40 && y / (Date.now() - at) > 0.5))) el.close();
  };
  el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
}

/** 짧은 종소리. 콤보가 이어질수록 음이 올라간다. */
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];
export const comboNotes = (n) => { const i = Math.min(n - 1, SCALE.length - 1); return n % 5 === 0 ? [SCALE[Math.max(0, i - 4)], SCALE[Math.max(0, i - 2)], SCALE[i]] : [SCALE[i]]; };
export const NOTES = { coin: [987.77, 1318.51], medal: [659.25, 783.99, 1046.5], level: [523.25, 659.25, 783.99, 1046.5, 1318.51] };
export function chime(notes, volume = 0.1) {
  try {
    audio ??= new AudioContext({ latencyHint: 'interactive' });
    if (audio.state === 'suspended') audio.resume();
    notes.forEach((hz, i) => [[1, volume], [2, volume * 0.3]].forEach(([k, v]) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + 0.01 + i * 0.085;
      o.frequency.value = hz * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38 / k);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.4);
    }));
  } catch { /* 소리를 못 내도 학습은 계속된다 */ }
}
