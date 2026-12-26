import test from 'node:test';
import assert from 'node:assert/strict';
import { newId, visit } from '../src/count.js';
test('하루에 한 번, 같은 번호로 처음 쓴 날과 마지막에 쓴 날만 보낸다', () => {
  const a = visit({}, '2026-12-27'); assert.match(a.id, /^[a-z0-9]{24}$/); assert.deepEqual(Object.keys(a).sort(), ['first', 'id', 'last']);
  assert.equal(visit(a, '2026-12-27'), null); assert.equal(visit(a, '2026-12-26'), null);
  assert.deepEqual(visit(a, '2026-12-30'), { id: a.id, first: '2026-12-27', last: '2026-12-30' }); assert.notEqual(newId(), newId());
});
