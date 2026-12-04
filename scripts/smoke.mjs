// Runtime smoke test for Bun and Deno: the same library, checked with
// node:assert only, no test runner needed.
// Run: node scripts/smoke.mjs | bun scripts/smoke.mjs | deno run scripts/smoke.mjs
import assert from 'node:assert/strict';
import { equal, strictEqual, diff, formatPath } from '../src/index.js';

const cyclic = () => {
  const o = { name: 'koi', at: new Date(0) };
  o.self = o;
  return o;
};

const sample = {
  map: new Map([[{ id: 1 }, 'one'], [2, new Set([[1], { a: 1 }])]]),
  bytes: new Float64Array([NaN, -0, 1.5]),
  view: new DataView(new Uint8Array([1, 2, 3]).buffer),
  error: new TypeError('dry'),
  re: /k(o)i/giu,
  boxed: [new String('s'), new Number(1), new Boolean(false)],
  cyc: cyclic(),
};

assert.equal(equal(sample, structuredClone(sample)), true);
assert.equal(strictEqual(sample, structuredClone(sample)), true);
assert.equal(equal(new Map([[{ id: 1 }, 1]]), new Map([[{ id: 2 }, 1]])), false);
assert.equal(equal(new Float64Array([NaN]), new Float64Array([NaN])), true);
assert.equal(equal(new Error('a', { cause: 1 }), new Error('a', { cause: 2 })), false);
assert.equal(equal(new Error('a', { cause: { n: 1 } }), new Error('a', { cause: { n: 1 } })), true);
// Some runtimes (Bun 1.3 at least) drop the cause when cloning an error, so
// the round trip check only applies where the platform keeps it.
const withCause = new RangeError('deep', { cause: { n: 1 } });
const cloned = structuredClone(withCause);
if ('cause' in cloned) assert.equal(equal(withCause, cloned), true);
else console.log('smoke: this runtime drops Error cause in structuredClone');
// BigInt is checked on its own: Bun 1.3 misplaces back references that come
// after a BigInt when cloning, which deepkoi would rightly report.
assert.equal(equal({ big: 10n ** 20n }, structuredClone({ big: 10n ** 20n })), true);
assert.equal(equal(1n, 2n), false);
assert.equal(equal(0, -0), true);
assert.equal(strictEqual(0, -0), false);
const s = {};
assert.equal(equal([s, s], [{}, {}]), true);
assert.equal(strictEqual([s, s], [{}, {}]), false);

const d = diff({ users: [{ tags: ['a'] }] }, { users: [{ tags: ['b'] }] });
assert.deepEqual(d.path, ['users', 0, 'tags', 0]);
assert.equal(formatPath(d.path), '$.users[0].tags[0]');
assert.equal(diff(sample, structuredClone(sample)), undefined);

console.log('smoke: ok');
