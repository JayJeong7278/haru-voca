// 불꽃이: 연속 학습 불꽃에서 태어난 이 앱의 캐릭터. 옷은 겹쳐 그린다.
const FLAME = 'M17 2c1 6 11 10 11 20a12 12 0 0 1-24 0c0-5 3-8 5-11 1 2 2 3 3 4 3-4 5-8 5-13z';
const COLORS = { base: ['#ff5a1f', '#ff9a2e', '#ffc94d'], blue: ['#2b6df6', '#4fa8ff', '#a5dcff'], violet: ['#7a3ff2', '#b06bff', '#e2c2ff'] };
const star = (x, y, r) => `M${Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, k = i % 2 ? r * 0.5 : r; return `${(x + Math.cos(a) * k).toFixed(2)} ${(y + Math.sin(a) * k).toFixed(2)}`; }).join('L')}z`;
// [모양, 칠, 선, 선 굵기]
const WEAR = {
  cape: { back: [['M7 19C1 26-2 32-3 37.5c12 2.5 26 2.5 38 0C34 32 31 26 25 19z', '#6a3fd0'], ['M7 19C3 26 1 32 .5 37.8l5 .6C6 32 8 26 10 21z', '#8b62ea']], front: [['M5.5 28.3c6 3 15 3 21 0', 'none', '#ffd54a', 1.6]] },
  scarf: { front: [['M20.5 30.5l4.8 7.2 3.4-2.3-4.4-6.6z', '#c81e35'], ['M4.7 26.3c6.5 3.9 16 3.9 22.6 0 1 1.4.9 3.2-.3 4.2-6.5 3.8-15.5 3.8-22 0-1.2-1-1.3-2.8-.3-4.2z', '#ef3b52']] },
  bow: { front: [['M16 31.5l-6.2-3.6c-.9 2.3-.9 5 0 7.2zM16 31.5l6.2-3.6c.9 2.3.9 5 0 7.2z', '#2f6df0'], ['M14.3 29.8h3.4v3.4h-3.4z', '#1a4cc0']] },
  star: { front: [['M6 27.5c3 3.5 17 3.5 20 0', 'none', '#f0b400', 1], [star(16, 32, 3.8), '#ffd43b', '#e8a200', 0.7]] },
  glasses: { front: [['M12 18.7a3.9 3.9 0 1 1 0 7.8 3.9 3.9 0 0 1 0-7.8zM20.4 18.7a3.9 3.9 0 1 1 0 7.8 3.9 3.9 0 0 1 0-7.8z', 'rgba(255,255,255,.22)', '#3b2a20', 1.1], ['M15.7 22h1', 'none', '#3b2a20', 1.1]] },
  shades: { front: [['M7.2 19.8h8.3c.3 4.4-1.1 6.6-4 6.6-2.9 0-4.5-2.2-4.3-6.6zM16.9 19.8h8.3c.2 4.4-1.4 6.6-4.3 6.6-2.9 0-4.3-2.2-4-6.6z', '#1d2230'], ['M6 20h20.4', 'none', '#1d2230', 1.3], ['M9.4 21.5l1.8-.1M19 21.5l1.8-.1', 'none', '#8fa2c8', 0.9]] },
  starry: { front: [[`${star(11.8, 22.6, 5)}${star(20.6, 22.6, 5)}`, '#ff5fa2', '#fff', 0.7]], eyes: true },
  cap: { front: [['M7.7 14.5c0-5.5 3.8-8.5 8.5-8.5s8.5 3 8.5 8.5c-5 1.5-12 1.5-17 0z', '#2f7df6'], ['M16.5 13.2c6 .2 12 .7 14.5 3.2-4 1.4-10 .8-15-.9z', '#1b56c4'], ['M16.2 5.2a1 1 0 1 1 0 2 1 1 0 0 1 0-2z', '#1b56c4']] },
  phones: { front: [['M4 21C4 2 28 2 28 21', 'none', '#3a4256', 1.9], ['M1.8 18.5h3.4a1.4 1.4 0 0 1 1.4 1.4v5.2a1.4 1.4 0 0 1-1.4 1.4H1.8zM30.2 18.5h-3.4a1.4 1.4 0 0 0-1.4 1.4v5.2a1.4 1.4 0 0 0 1.4 1.4h3.4z', '#12b886']] },
  grad: { front: [['M9.5 10.5h13.5v4.3c-4 1.7-9.5 1.7-13.5 0z', '#2a3147'], ['M16.2 4.2l13.8 5-13.8 5-13.8-5z', '#3d4766'], ['M16.2 9.2l9.3 1.8v4.5', 'none', '#ffc83d', 0.9], ['M24.4 15h2.2l.4 3.5h-3z', '#ffc83d']] },
  crown: { front: [['M8.2 14.3L6.5 5.5l5.2 3.7L16.4 2.5l4.7 6.7 5.2-3.7-1.7 8.8c-5 1.3-11.4 1.3-16.4 0z', '#ffcf33', '#e9a400', 0.6], ['M16.4 9.7a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6z', '#f0476b']] },
};
let made = 0;
/** svg는 요소를 만드는 함수. mood: calm(기본), happy(활짝), wow(놀람) */
export function buddy(svg, wear = {}, mood = 'calm') {
  const id = `bd${(made += 1)}`, [a, b, c] = COLORS[wear.color] ?? COLORS.base, on = ['body', 'face', 'head'].map((s) => WEAR[wear[s]]).filter(Boolean);
  const draw = (list = []) => list.map(([d, fill, stroke, w]) => svg('path', { d, fill, ...(stroke && { stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) }));
  const eye = (x) => (mood === 'happy' ? [svg('path', { d: `M${x - 2} 23.4q2-3 4 0`, fill: 'none', stroke: '#3b1d0e', 'stroke-width': 1.3, 'stroke-linecap': 'round' })]
    : [svg('ellipse', { cx: x, cy: 22.5, rx: 1.55, ry: mood === 'wow' ? 2.3 : 1.95, fill: '#3b1d0e' }), svg('circle', { cx: x + 0.55, cy: 21.7, r: 0.6, fill: '#fff' })]);
  return svg('svg', { viewBox: '-5 -3 42 44', 'aria-hidden': 'true', class: `buddy ${mood}` },
    svg('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, 'stop-color': a }), svg('stop', { offset: 1, 'stop-color': b })),
    ...on.flatMap((x) => draw(x.back)), svg('path', { d: FLAME, fill: `url(#${id})` }),
    svg('path', { d: 'M16.6 13.5c.6 3.5 8 6 8 12.2a8.5 7.8 0 0 1-17 0c0-3.3 1.8-5.2 3.2-7 .7 1.2 1.4 1.8 2.1 2.3 1.9-2.2 3.5-4.3 3.7-7.5z', fill: c, opacity: 0.55 }),
    svg('ellipse', { cx: 8.6, cy: 26, rx: 1.7, ry: 1.1, fill: '#ff4f5e', opacity: 0.5 }), svg('ellipse', { cx: 23.8, cy: 26, rx: 1.7, ry: 1.1, fill: '#ff4f5e', opacity: 0.5 }),
    ...eye(12), ...eye(20.4),
    mood === 'calm' ? svg('path', { d: 'M14.2 25.6q2 2 4 0', fill: 'none', stroke: '#3b1d0e', 'stroke-width': 1.1, 'stroke-linecap': 'round' })
      : svg('path', { d: mood === 'happy' ? 'M13.6 25.2h5.2a2.6 2.9 0 0 1-5.2 0z' : 'M16.2 25a1.3 1.6 0 1 1 0 3.2 1.3 1.6 0 0 1 0-3.2z', fill: '#8c1f1f' }),
    ...on.flatMap((x) => draw(x.front)));
}
export function itemPic(svg, id) { return buddy(svg, id === 'blue' || id === 'violet' ? { color: id } : { [['scarf', 'bow', 'star', 'cape'].includes(id) ? 'body' : ['glasses', 'shades', 'starry'].includes(id) ? 'face' : 'head']: id }); }
