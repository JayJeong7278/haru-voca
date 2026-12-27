// 안드로이드 앱 안에서 열렸을 때만 쓰는 다리. 웹에서는 아무 일도 하지 않는다.
const A = globalThis.ForestApp;
export const native = !!A;
export const WEB = 'https://jayjeong7278.github.io/haru-voca/';
const waiting = new Map();
let serial = 0;
const ask = (kind, run) => new Promise((ok) => { const id = `${kind}${++serial}`; waiting.set(id, ok); run(id); });
export const HOURS = [['08:00', '아침 8시'], ['12:30', '점심 12시 30분'], ['20:00', '저녁 8시'], ['22:00', '밤 10시']];

/** 매일 알림 { on, at: 'HH:MM', asked, allowed } */
export const reminder = () => JSON.parse(A.reminder());
/** 알림을 켜거나 끈다. 폰이 허락을 물으면 답을 기다렸다가 지금 상태를 돌려준다. */
export const remind = async (on, at) => { await ask('remind', (id) => A.remind(id, on, at)); return reminder(); };
export const tryRemind = () => A.tryRemind();
export const openAlarmSettings = () => A.openAlarmSettings();
/** 오늘 공부했는지와 연속 학습일을 폰에 알려 둔다. 알림은 이것만 보고 보낼지 정한다. */
let told = '';
export function tell(day, streak) { const x = `${day} ${streak}`; if (x !== told) { told = x; A.progress(day, streak); } }
export const buzz = (pattern, level) => A.vibrate(pattern.join(','), level);
export const saveFile = (name, text) => ask('save', (id) => A.saveFile(id, name, text));
export const share = ({ title, text, url }) => A.share(title, `${text}\n${url}`);
export const bars = (top, bottom, dark) => A.bars(top, bottom, dark);
export const version = () => A.version();

if (native) {
  // 앱 안의 화면에는 웹 브라우저의 음성 기능이 없어서 폰의 음성으로 같은 모양을 만들어 준다
  let voices = [], now = null, onvoices = [];
  const fire = (u, type, extra) => { try { u?.[`on${type}`]?.({ type, ...extra }); } catch (e) { console.error(e); } };
  class Utterance { constructor(text) { this.text = text; this.lang = 'en-US'; this.rate = 1; this.voice = null; } }
  const synth = {
    getVoices: () => voices,
    cancel() { const u = now; now = null; A.hush(); if (u) fire(u.u, 'error', { error: 'interrupted' }); },
    speak(u) { now = { id: `s${++serial}`, u }; A.speak(now.id, u.text, u.lang, u.rate, u.voice?.voiceURI ?? ''); },
    addEventListener: (type, f) => { if (type === 'voiceschanged') onvoices.push(f); },
  };
  class Recognition {
    start() { this.id = `h${++serial}`; waiting.set(this.id, (r) => { if (this.dead) return; if (r.said?.length) this.onresult?.({ results: [r.said.map((transcript) => ({ transcript }))] }); else if (r.error) this.onerror?.({ error: r.error }); this.onend?.(); }); A.listen(this.id, this.lang ?? 'en-US'); }
    abort() { this.dead = true; waiting.delete(this.id); }
  }
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = Utterance;
  window.SpeechRecognition = window.webkitSpeechRecognition = A.canListen() ? Recognition : undefined;
  window.forest = {
    done(id, value) { const f = waiting.get(id); waiting.delete(id); f?.(value); },
    voices(list) { voices = list; onvoices.forEach((f) => f()); },
    speech(id, type) { if (now?.id !== id) return; const { u } = now; if (type !== 'start') now = null; fire(u, type, type === 'error' ? { error: 'synthesis-failed' } : {}); },
    back: () => false,
  };
  A.ready();
}
export const onBack = (f) => { if (native) window.forest.back = f; };
