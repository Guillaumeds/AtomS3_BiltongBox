import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBacklog, liveAge } from './backlog.js';

test('backlog rows are dated by their age, oldest first, other keys kept raw', () => {
  const b = { qk: ['age', 't_front', 'h_front', 'cloud'], q: [[60, 20.5, 61.25, 1], [180, 20.1, null, null]] };
  const rows = parseBacklog(b, 1000000);
  assert.deepEqual(rows.map((r) => r.ts), [999820, 999940]);
  assert.deepEqual(rows[0].v, { t_front: 20.1, h_front: null, cloud: null });
  assert.deepEqual(rows[1].v, { t_front: 20.5, h_front: 61.25, cloud: 1 });
});

test('backlog: malformed input gives no rows', () => {
  assert.deepEqual(parseBacklog({}, 1), []);
  assert.deepEqual(parseBacklog({ qk: ['t_front'], q: [[1]] }, 1), [], 'no age key');
  const b = { qk: ['age', 't_front'], q: [[60], 'x', [-5, 20], [1e9, 20], ['60', 20], [null, 20], [30, 21]] };
  assert.deepEqual(parseBacklog(b, 1000).map((r) => r.ts), [970], 'only the well-formed row');
  assert.equal(parseBacklog({ qk: ['age'], q: Array.from({ length: 500 }, (_, i) => [i]) }, 1e6).length, 100, 'capped');
});

test('live reading age: bounded, 0 when absent', () => {
  assert.equal(liveAge({}), 0);
  assert.equal(liveAge({ age: 42.4 }), 42);
  assert.equal(liveAge({ age: 5000 }), 600);
  assert.equal(liveAge({ age: -3 }), 0);
  assert.equal(liveAge({ age: '9' }), 0);
});
