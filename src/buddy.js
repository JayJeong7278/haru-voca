// 캐릭터 그림. 3D로 빚어 미리 뽑아 둔 그림(mon/)에 옷 그림을 같은 자리에 겹친다.
// 그림을 새로 뽑으면 폴더 번호를 올린다. sw.js의 MON도 함께 바꾼다.
export const MON = 'mon/1/';
const SLOT = { scarf: 'body', bow: 'body', star: 'body', cape: 'body', glasses: 'face', shades: 'face', starry: 'face', cap: 'head', phones: 'head', grad: 'head', crown: 'head', blue: 'color', violet: 'color' };
/** 겹칠 그림 파일들. mood: calm(기본), happy(활짝), wow(반짝), sad(걱정), blink(눈 감음). kind와 stage: 캐릭터와 진화 단계 */
export function layers(wear = {}, mood = 'calm', kind = 'flame', stage = 0) {
  const form = `${kind}${stage}`, paint = wear.color ? `-${wear.color}` : '';
  return [`${form}${paint}-${mood}`, ...['body', 'face', 'head'].filter((s) => wear[s]).map((s) => `${form}_${wear[s]}`)].map((n) => `${MON}${n}.webp`);
}
/** svg는 요소를 만드는 함수 */
export const buddy = (svg, wear, mood = 'calm', kind = 'flame', stage = 0) =>
  svg('svg', { viewBox: '0 0 400 425', 'aria-hidden': 'true', class: `buddy ${mood}` }, ...layers(wear, mood, kind, stage).map((href) => svg('image', { href, width: 400, height: 425 })));
export const itemPic = (svg, id, kind, stage) => buddy(svg, { [SLOT[id]]: id }, 'calm', kind, stage);
export const MOODS = ['calm', 'happy', 'wow', 'sad', 'blink'];
/** 표정이 바뀌는 캐릭터. 표정을 모두 겹쳐 두고 data-mood로 하나만 보여 줘서 바뀔 때 깜빡이지 않는다. */
export const live = (svg, wear, kind, stage, mood = 'calm') =>
  svg('svg', { viewBox: '0 0 400 425', 'aria-hidden': 'true', class: 'buddy live', 'data-mood': mood },
    ...MOODS.map((m) => svg('image', { href: layers(wear, m, kind, stage)[0], width: 400, height: 425, class: `m m-${m}` })),
    ...layers(wear, 'calm', kind, stage).slice(1).map((href) => svg('image', { href, width: 400, height: 425 })));
/** 여덟 방향 걷는 그림과 행동 그림이 있는 캐릭터 */
export const WALKS = ['steel0', 'steel1', 'steel2', 'fire0', 'water0', 'wind0', 'fire1', 'water1', 'wind1', 'fire2', 'water2', 'wind2', 'leaf0', 'stone0', 'lava0', 'leaf1', 'stone1', 'lava1', 'leaf2', 'stone2', 'lava2'];
/** 움직이는 그림 파일들(몸, 옷). part: w 걷기, a 행동. 없으면 null */
export function strides(wear = {}, kind, stage, part = 'w') {
  const form = `${kind}${stage}`; if (!WALKS.includes(form)) return null;
  return [`${part}-${form}${wear.color ? `-${wear.color}` : ''}`, ...['body', 'face', 'head'].filter((s) => wear[s]).map((s) => `${part}-${form}_${wear[s]}`)].map((n) => `${MON}${n}.webp`);
}
