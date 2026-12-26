// 캐릭터의 반응: 표정, 몸짓, 하는 말. 화면 없이 확인할 수 있게 계산만 둔다.
/** 맞히거나 틀렸을 때의 반응. burst는 튀어나오는 별이나 하트 수 */
export function reaction(what, combo = 0) {
  if (what === 'right') return combo >= 10 ? { mood: 'wow', move: 'spin', burst: 10 } : combo >= 5 ? { mood: 'wow', move: 'leap', burst: 6 } : combo >= 3 ? { mood: 'happy', move: 'leap', burst: 3 } : { mood: 'happy', move: 'hop', burst: 0 };
  return { wrong: { mood: 'sad', move: 'droop' }, almost: { mood: 'wow', move: 'lean' }, hint: { mood: 'happy', move: 'nod' }, copied: { mood: 'happy', move: 'nod' }, pet: { mood: 'happy', move: 'squish', burst: 3 }, thrilled: { mood: 'wow', move: 'leap', burst: 7 } }[what];
}
const SAY = {
  right: ['딱 맞아요!', '역시 잘하네요', '술술 나오네요', '기억하고 있었네요'],
  copied: ['좋아요, 이제 기억날 거예요', '틀린 단어가 더 오래 남아요', '다음엔 꼭 맞힐 거예요', '같이 한 번 더 해 봐요'],
};
/** n번째 차례의 말. 맞혔을 때는 네 번에 한 번만 말한다. */
export const line = (what, n) => (what === 'right' ? (n % 4 === 1 ? SAY.right[(n >> 2) % SAY.right.length] : '') : SAY[what][n % SAY[what].length]);
const OWN = {
  fire: '콧김이 뜨끈뜨끈해요', leaf: '햇볕을 쬐니 기분 좋아요', water: '물놀이하고 싶어요', stone: '등의 수정이 반짝이죠?', lava: '등이 따끈따끈해요', wind: '바람이 시원해요', steel: '투구를 반짝반짝 닦았어요',
  flame: '활활 타오르는 중이에요', bean: '새싹이 조금 자랐어요', drop: '퐁당퐁당!', cloud: '폭신폭신하죠?', spark: '오늘도 반짝여요', rock: '이래 봬도 단단해요', ghost: '깜짝 놀랐죠?', dragon: '불 뿜기 연습 중이에요',
};
/** 쓰다듬었을 때 하는 말. 첫 말은 오늘 공부 이야기다. */
export function petLine({ kind, hour, streak, left, done }, n) {
  const first = left > 0 ? (done ? `${left}문제만 더 하면 오늘은 끝이에요` : hour < 5 ? '늦은 밤이네요. 조금만 하고 자요' : hour < 11 ? '좋은 아침이에요! 같이 공부해요' : hour < 18 ? '왔어요? 기다리고 있었어요' : '오늘도 고생했어요. 같이 공부해요') : done ? '오늘 할 일을 다 했어요. 최고예요!' : '오늘은 푹 쉬어도 돼요';
  return [first, '헤헤, 간지러워요', OWN[kind], streak > 1 && `벌써 ${streak}일째예요!`, '또 쓰다듬어 주세요'].filter(Boolean)[n % (streak > 1 ? 5 : 4)];
}
/** 몸짓. 발을 붙이고 있도록 기준점은 바닥이다(style.css). */
export const MOVES = {
  tap: [[{}, { transform: 'scale(1.03,.96)' }, {}], 130],
  hop: [[{}, { transform: 'scale(1.1,.86)', offset: 0.18 }, { transform: 'translateY(-26%) scale(.95,1.08)', offset: 0.45 }, { transform: 'scale(1.1,.88)', offset: 0.75 }, {}], 560],
  leap: [[{}, { transform: 'scale(1.15,.8)', offset: 0.13 }, { transform: 'translateY(-42%) rotate(-8deg) scale(.94,1.1)', offset: 0.32 }, { transform: 'scale(1.12,.86)', offset: 0.52 }, { transform: 'translateY(-22%) rotate(7deg)', offset: 0.7 }, { transform: 'scale(1.06,.93)', offset: 0.87 }, {}], 950],
  spin: [[{}, { transform: 'scale(1.15,.8)', offset: 0.12 }, { transform: 'translateY(-46%) scale(-1,1.05)', offset: 0.32 }, { transform: 'translateY(-46%) scale(1,1.05)', offset: 0.5 }, { transform: 'scale(1.14,.84)', offset: 0.68 }, { transform: 'translateY(-16%)', offset: 0.83 }, {}], 1050],
  droop: [[{}, { transform: 'scale(1.06,.9)', offset: 0.2 }, { transform: 'rotate(-5deg) scale(1.04,.93)', offset: 0.45 }, { transform: 'rotate(4deg) scale(1.04,.93)', offset: 0.7 }, {}], 1100],
  lean: [[{}, { transform: 'rotate(-9deg) scale(1.05)', offset: 0.3 }, { transform: 'rotate(-9deg) scale(1.05)', offset: 0.7 }, {}], 800],
  nod: [[{}, { transform: 'scale(1.05,.92)' }, {}, { transform: 'scale(1.05,.92)' }, {}], 620],
  squish: [[{}, { transform: 'scale(1.16,.82)', offset: 0.25 }, { transform: 'scale(.94,1.08) rotate(-3deg)', offset: 0.55 }, { transform: 'scale(1.03,.97) rotate(3deg)', offset: 0.8 }, {}], 520],
};
