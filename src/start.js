// 처음 온 사람을 맞는 일: 어떤 폰과 앱에서 열었는지, 하루 분량과 시작 수준.
/** 지금 열린 곳. inapp은 카카오톡처럼 앱 안에서 연 화면 */
export function where(ua, { standalone = false, touch = 0 } = {}) {
  const os = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1) ? 'ios' : /Android/.test(ua) ? 'android' : 'desktop';
  const app = [[/KAKAOTALK/i, '카카오톡'], [/NAVER\(inapp/i, '네이버'], [/Instagram/i, '인스타그램'], [/FBAN|FBAV/, '페이스북'], [/ Line\//, '라인'], [/DaumApps/i, '다음'], [/; wv\)/, '이 앱']].find(([r]) => r.test(ua));
  return { os, standalone, inapp: standalone ? '' : app?.[1] ?? '' };
}
/** 앱 안의 화면에서 폰의 기본 브라우저로 넘기는 주소. 방법이 없으면 빈 글 */
export function outside({ os, inapp }, url) {
  if (inapp === '카카오톡') return `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
  if (inapp && os === 'android') return `intent://${url.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;end`;
  return '';
}
/** 안내 순서. 아이폰은 홈 화면에 추가하면 기록이 따로 저장되므로 설치부터 한다. */
export function steps({ os, standalone }, canInstall, alarm) {
  const pick = ['level', 'topics', 'amount', ...(alarm ? ['remind'] : []), 'mate'];
  if (standalone) return ['hello', ...pick];
  return os === 'ios' ? ['hello', 'install', ...pick] : os === 'android' || canInstall ? ['hello', ...pick, 'install'] : ['hello', ...pick];
}
export const LEVELS = [
  { v: 2, name: '쉬운 단어부터', about: '학교에서 배운 단어도 가물가물해요' },
  { v: 3, name: '보통', about: '쉬운 문장은 읽을 수 있어요' },
  { v: 4, name: '어려운 단어부터', about: '영어 글을 자주 읽어요' },
];
export const AMOUNTS = [
  { newPerDay: 5, reviewPerDay: 10, name: '가볍게' },
  { newPerDay: 10, reviewPerDay: 20, name: '적당히' },
  { newPerDay: 20, reviewPerDay: 40, name: '열심히' },
];
