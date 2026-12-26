import test from 'node:test';
import assert from 'node:assert/strict';
import { AMOUNTS, outside, steps, where } from '../src/start.js';
import { newState } from '../src/srs.js';
const A = 'Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36', I = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', M = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15', U = 'https://a.io/b/';
test('폰과 앱 안의 화면을 알아본다', () => {
  assert.deepEqual([A, I, M].map((u) => where(u).os), ['android', 'ios', 'desktop']); assert.equal(where(M, { touch: 5 }).os, 'ios');
  assert.equal(where(A).inapp, ''); assert.equal(where(`${A} KAKAOTALK 11.0`).inapp, '카카오톡'); assert.equal(where(`${I} KAKAOTALK 11.0`, { standalone: true }).inapp, '');
  assert.match(outside(where(`${I} KAKAOTALK 11.0`), U), /^kakaotalk:\/\/web\/openExternal\?url=https%3A/);
  assert.equal(outside(where(`${A} Instagram 300`), U), 'intent://a.io/b/#Intent;scheme=https;package=com.android.chrome;end');
  assert.equal(outside(where(`${I} Instagram 300`), U), ''); assert.equal(outside(where(A), U), '');
});
test('아이폰은 설치부터, 안드로이드는 마지막에, 설치한 앱에서는 묻지 않는다', () => {
  assert.equal(steps(where(I))[1], 'install'); assert.equal(steps(where(A)).at(-1), 'install');
  assert.ok(!steps(where(I, { standalone: true })).includes('install')); assert.ok(!steps(where(M)).includes('install')); assert.equal(steps(where(M), true).at(-1), 'install');
  const { newPerDay, reviewPerDay } = newState().settings; assert.ok(AMOUNTS.some((x) => x.newPerDay === newPerDay && x.reviewPerDay === reviewPerDay));
});
