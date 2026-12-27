// 연속 학습의 나뭇잎. 모두 잎자루가 (0,0)에 닿고 위로 자라는 모양이다.
export const LEAF = 'M0 0C-3-3-13-8-13-19C-13-27-5-33 1-37C7-32 13-26 12-17C11-8 3-3 0 0Z';
const HALF = 'M0 0C3-3 11-8 12-17C13-26 7-32 1-37C0-25 0-12 0 0Z', VEIN = 'M0-3C0-13 0-22 .8-30M0-11l-6-5M0-11l6-5M.2-19l-5-4.5M.2-19l5-4.5';
const MAPLE = 'M0-4L-9-3-7-8-16-13-12-16-15-24-8-22-6-19-7-29-3-27 1-36 4-27 8-29 6-19 8-22 15-24 12-16 16-13 7-8 9-3Z', MAPLE_VEIN = 'M0-4V-28M0-8L-10-13M0-8L10-13M0-11L-9-19M0-11L9-19';
const CELL = 48, HIGH = 104, SIZE = 1.06;
const bend = (x) => HIGH / 2 + 5 * Math.sin(x / 52 + 0.6);
/** 끝으로 갈수록 가늘어지는 가지 */
const BRANCH = (() => {
  const to = CELL * 7 - 5, at = Array.from({ length: 43 }, (_, i) => (i * to) / 42), half = (x) => 3.6 - (2.9 * x) / to, n = (v) => v.toFixed(1);
  return `M${at.map((x) => `${n(x)} ${n(bend(x) - half(x))}`).join('L')}L${at.toReversed().map((x) => `${n(x)} ${n(bend(x) + half(x))}`).join('L')}Z`;
})();
const flower = (svg, x, y, i) => svg('g', { transform: `translate(${x} ${y})` }, svg('g', { class: 'flower', style: `--i:${i}` },
  ...[0, 72, 144, 216, 288].map((a) => svg('ellipse', { cx: 0, cy: -4.6, rx: 3.7, ry: 4.5, transform: `rotate(${a})` })), svg('circle', { r: 2.7 })));
/** 가지 하나에 날마다 잎이 하나씩. days: 'on' 공부함, 'kept' 보호권, 'bud' 오늘 아직, '' 쉼 */
export function branch(svg, days, bloom) {
  return svg('svg', { viewBox: `0 0 ${CELL * 7} ${HIGH}`, class: 'branch', 'aria-hidden': 'true' }, svg('path', { d: BRANCH, class: 'wood0' }),
    ...days.map((kind, i) => {
      const x = CELL * (i + 0.5), up = i % 2 === 0, now = i === days.length - 1;
      const parts = kind === 'kept' ? [svg('path', { d: 'M0 0V-6', class: 'stalk' }), svg('path', { d: MAPLE, class: 'maple' }), svg('path', { d: MAPLE_VEIN, class: 'vein' })]
        : kind === 'on' ? [svg('path', { d: LEAF, class: 'leaf' }), svg('path', { d: HALF, class: 'half' }), svg('path', { d: VEIN, class: 'vein' })]
          : kind === 'bud' ? [svg('path', { d: LEAF, class: 'leaf', transform: 'rotate(-34) scale(.42)' }), svg('path', { d: LEAF, class: 'leaf', transform: 'rotate(30) scale(.5)' })] : [svg('path', { d: LEAF, class: 'leaf' })];
      return svg('g', { transform: `translate(${x} ${bend(x).toFixed(1)}) rotate(${up ? 14 : 166}) scale(${SIZE})`, class: `d-${kind || 'off'} ${now ? 'now' : ''}`, style: `--k:${40 + i * 10}%` }, svg('g', { class: 'grow1' }, ...parts));
    }),
    ...(bloom ? [1, 3, 5].map((k, i) => { const x = CELL * (k + 0.5) - 3; return flower(svg, x, (bend(x) - 7).toFixed(1), i); }).concat([2, 4].map((k, i) => { const x = CELL * (k + 0.5) + 3; return flower(svg, x, (bend(x) + 8).toFixed(1), i + 3); })) : []));
}
/** 끝낸 화면의 큰 새 가지. 아래부터 잎이 차례로 펴진다. */
export const sprig = (svg) => svg('svg', { viewBox: '0 0 120 150', class: 'sprig', 'aria-hidden': 'true' }, svg('g', { class: 'sway' },
  svg('path', { d: 'M56 149C60 120 55 92 60 66C62 54 62 46 61 38L58.5 38C58 48 57 56 55 66C49 92 53 120 50 149Z', class: 'wood0' }),
  ...[[53, 122, -62, 1.05], [55, 104, 58, 1.15], [54, 84, -54, 1.2], [58, 66, 50, 1.15], [58, 52, -40, 1], [60, 40, 6, 1.1]].map(([x, y, a, k], i) => svg('g', { transform: `translate(${x} ${y}) rotate(${a}) scale(${k})`, class: 'd-on', style: `--k:${60 + i * 8}%` },
    svg('g', { class: 'grow1', style: `--i:${i}` }, svg('path', { d: LEAF, class: 'leaf' }), svg('path', { d: HALF, class: 'half' }), svg('path', { d: VEIN, class: 'vein' }))))));
