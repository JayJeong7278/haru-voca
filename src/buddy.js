// 캐릭터 그림. 3D로 빚어 미리 뽑아 둔 그림(mon/)에 옷 그림을 같은 자리에 겹친다.
// 그림을 새로 뽑으면 폴더 번호를 올린다. sw.js의 MON도 함께 바꾼다.
export const MON = 'mon/1/';
const SLOT = { scarf: 'body', bow: 'body', star: 'body', cape: 'body', glasses: 'face', shades: 'face', starry: 'face', cap: 'head', phones: 'head', grad: 'head', crown: 'head', blue: 'color', violet: 'color' };
/** 겹칠 그림 파일들. mood: calm(기본), happy(활짝), wow(활짝과 같다). kind와 stage: 캐릭터와 진화 단계 */
export function layers(wear = {}, mood = 'calm', kind = 'flame', stage = 0) {
  const form = `${kind}${stage}`, paint = wear.color ? `-${wear.color}` : '';
  return [`${form}${paint}-${mood === 'calm' ? 'calm' : 'happy'}`, ...['body', 'face', 'head'].filter((s) => wear[s]).map((s) => `${form}_${wear[s]}`)].map((n) => `${MON}${n}.webp`);
}
/** svg는 요소를 만드는 함수 */
export const buddy = (svg, wear, mood = 'calm', kind = 'flame', stage = 0) =>
  svg('svg', { viewBox: '0 0 400 425', 'aria-hidden': 'true', class: `buddy ${mood}` }, ...layers(wear, mood, kind, stage).map((href) => svg('image', { href, width: 400, height: 425 })));
export const itemPic = (svg, id, kind, stage) => buddy(svg, { [SLOT[id]]: id }, 'calm', kind, stage);
