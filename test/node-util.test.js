// Differential tests against node:util isDeepStrictEqual. Every case where
// deepkoi answers differently on purpose is listed in INTENTIONAL and in the
// README; the random corpus must agree everywhere else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { equal, strictEqual } from '../src/index.js';
import { makeGenerator, mutate } from './helpers/random.js';

// Node changed isDeepStrictEqual several times (cause, lastIndex, resizable
// buffers, and cycle handling in later 22.x releases), so the comparison with
// it is pinned to Node 24 and later. deepkoi's own answers are checked on every version.
const MODERN = Number(process.versions.node.split('.')[0]) >= 24;
const opts = { skip: !MODERN && 'isDeepStrictEqual semantics differ before Node 24' };

const shared = {};
const withProp = (o) => Object.assign(o, { extra: 1 });
const re = /a/g;
re.lastIndex = 2;

/** [description, a, b, node, deepkoi strictEqual, deepkoi equal] */
export const INTENTIONAL = [
  ['shared references vs equal copies', [shared, shared], [{}, {}], true, false, true],
  ['own property on a Map', withProp(new Map()), new Map(), false, true, true],
  ['own property on a Set', withProp(new Set()), new Set(), false, true, true],
  ['own property on a Date', withProp(new Date(1)), new Date(1), false, true, true],
  ['own property on a boxed number', withProp(new Number(1)), new Number(1), false, true, true],
  ['own property on a typed array', withProp(new Uint8Array(1)), new Uint8Array(1), false, true, true],
  ['RegExp lastIndex', re, /a/g, false, true, true],
  ['arguments object vs plain object', (function () { return arguments; })(1), { 0: 1 }, false, true, true],
  ['resizable vs fixed ArrayBuffer', new ArrayBuffer(2, { maxByteLength: 4 }), new ArrayBuffer(2), true, false, true],
  [
    'object key shared by both maps, values swapped',
    ...(() => {
      const k1 = {};
      const k2 = {};
      return [new Map([[k1, 1], [k2, 2]]), new Map([[k1, 2], [k2, 1]])];
    })(),
    true,
    false,
    true,
  ],
  [
    'cycles of different length',
    ...(() => {
      const a = {};
      a.self = a;
      const b = { self: {} };
      b.self.self = b;
      return [a, b];
    })(),
    false,
    false,
    true,
  ],
];

test('intentional differences from isDeepStrictEqual are exactly as documented', () => {
  for (const [name, a, b, node, strict, loose] of INTENTIONAL) {
    if (MODERN) assert.equal(isDeepStrictEqual(a, b), node, 'node: ' + name);
    if (name.startsWith('resizable') && !new ArrayBuffer(1, { maxByteLength: 2 }).resizable) continue;
    assert.equal(strictEqual(a, b), strict, 'strictEqual: ' + name);
    assert.equal(equal(a, b), loose, 'equal: ' + name);
  }
});

function corpus(seed, opts, size) {
  const gen = makeGenerator(seed, opts);
  const pairs = [];
  for (let i = 0; i < size; i++) {
    const a = gen.value();
    const roll = gen.r.int(3);
    if (roll === 0) pairs.push([a, structuredClone(a)]);
    else if (roll === 1) {
      const b = structuredClone(a);
      mutate(b, gen.r);
      pairs.push([a, b]);
    } else pairs.push([a, gen.value()]);
  }
  return pairs;
}

test('strictEqual agrees with isDeepStrictEqual on a random corpus', opts, () => {
  // No shared references: that is the one structural difference (above).
  const pairs = corpus(2026, { shared: false }, 4000);
  let equalPairs = 0;
  for (const [i, [a, b]] of pairs.entries()) {
    const expected = isDeepStrictEqual(a, b);
    if (expected) equalPairs++;
    assert.equal(strictEqual(a, b), expected, 'pair #' + i);
  }
  assert.ok(equalPairs > 1000, 'corpus has both outcomes: ' + equalPairs);
});

test('equal agrees with isDeepStrictEqual on data without strict only details', opts, () => {
  // Without -0, holes or shared references, loose and strict coincide.
  const pairs = corpus(1234, { shared: false, negZero: false, holes: false }, 4000);
  for (const [i, [a, b]] of pairs.entries()) assert.equal(equal(a, b), isDeepStrictEqual(a, b), 'pair #' + i);
});
