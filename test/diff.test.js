import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diff, formatPath } from '../src/index.js';

const where = (a, b, o) => {
  const d = diff(a, b, o);
  return d && { at: formatPath(d.path), reason: d.reason };
};

test('equal values give undefined', () => {
  assert.equal(diff({ a: [1, new Map([[{}, 1]])] }, { a: [1, new Map([[{}, 1]])] }), undefined);
  assert.equal(diff(NaN, NaN), undefined);
  const x = {};
  assert.equal(diff(x, x), undefined);
});

test('paths to nested values', () => {
  const a = { users: [{ name: 'Ann', tags: ['a'] }, { name: 'Bo', tags: ['b'] }] };
  const b = structuredClone(a);
  b.users[1].tags[0] = 'c';
  const d = diff(a, b);
  assert.deepEqual(d.path, ['users', 1, 'tags', 0]);
  assert.equal(d.reason, 'value');
  assert.equal(d.a, 'b');
  assert.equal(d.b, 'c');
  assert.equal(d.message, '$.users[1].tags[0]: "b" differs from "c"');
});

test('first difference in visit order', () => {
  assert.deepEqual(diff({ a: 1, b: 2 }, { a: 9, b: 9 }).path, ['a']);
  assert.deepEqual(diff([1, 2, 3], [1, 9, 9]).path, [1]);
});

test('reasons', () => {
  assert.deepEqual(where({ a: 1 }, { a: '1' }), { at: '$.a', reason: 'type' });
  assert.deepEqual(where({ a: 1 }, {}), { at: '$.a', reason: 'missing' });
  assert.deepEqual(where({}, { b: 1 }), { at: '$.b', reason: 'extra' });
  assert.deepEqual(where({ a: 1, b: 2 }, { a: 1, c: 2 }), { at: '$.b', reason: 'missing' });
  assert.deepEqual(where([1, 2], [1, 2, 3]), { at: '$', reason: 'length' });
  assert.deepEqual(where([1, 2], [9]), { at: '$[0]', reason: 'value' });
  assert.deepEqual(where([, 1], [undefined, 1], { strict: true }), { at: '$[0]', reason: 'hole' });
  assert.deepEqual(where([1, , 3], [1, 2, 3], { holes: true }), { at: '$[1]', reason: 'hole' });
  assert.deepEqual(where(new Set([1]), new Set([1, 2])), { at: '$', reason: 'size' });
  assert.deepEqual(where(new Set([1]), new Set([2])), { at: '$', reason: 'member' });
  assert.deepEqual(where(new Set([{}]), new Set([[]])), { at: '$', reason: 'member' });
  assert.deepEqual(where(new Map([[1, 1]]), new Map([[2, 1]])), { at: '$', reason: 'entry' });
  assert.deepEqual(where(new Map([[{}, 1]]), new Map([[[], 1]])), { at: '$', reason: 'entry' });
  assert.deepEqual(where(new Map([['k', { v: 1 }]]), new Map([['k', { v: 2 }]])), { at: '$.get("k").v', reason: 'value' });
  assert.deepEqual(where(() => 1, () => 1), { at: '$', reason: 'reference' });
  assert.deepEqual(where(new WeakMap(), new WeakMap()), { at: '$', reason: 'reference' });
  assert.deepEqual(where(new Date(1), new Date(2)), { at: '$', reason: 'value' });
  assert.deepEqual(where(/a/, /b/), { at: '$', reason: 'value' });
  assert.deepEqual(where(new Number(1), new Number(2)), { at: '$', reason: 'value' });
  assert.deepEqual(where(0, -0, { strict: true }), { at: '$', reason: 'value' });
  assert.deepEqual(where([0], [-0], { signedZero: true }), { at: '$[0]', reason: 'value' });
  assert.deepEqual(where(new (class A {})(), {}, { strict: true }), { at: '$', reason: 'prototype' });
  assert.deepEqual(where([], {}), { at: '$', reason: 'type' });
  assert.deepEqual(where({}, []), { at: '$', reason: 'type' });
  assert.deepEqual(where(new Map(), new Set()), { at: '$', reason: 'type' });
  assert.deepEqual(where(1, null), { at: '$', reason: 'type' });
  const s = {};
  assert.deepEqual(where([s, s], [{}, {}], { strict: true }), { at: '$[1]', reason: 'topology' });
  assert.deepEqual(where({ [Symbol.for('k')]: 1 }, {}, { symbols: true }), { at: '$[Symbol(k)]', reason: 'missing' });
  assert.deepEqual(where(Object.assign([1], { x: 1 }), [1], { strict: true }), { at: '$.x', reason: 'missing' });
});

test('errors', () => {
  assert.deepEqual(where(new Error('a'), new Error('b')), { at: '$.message', reason: 'value' });
  assert.deepEqual(where(new TypeError('a'), new RangeError('a')), { at: '$.name', reason: 'value' });
  assert.deepEqual(where(new TypeError('a'), new RangeError('a'), { strict: true }), { at: '$', reason: 'prototype' });
  const named = Object.assign(new Error('a'), { name: 'X' });
  assert.deepEqual(where(named, Object.assign(new Error('a'), { name: 'Y' }), { strict: true }), { at: '$.name', reason: 'value' });
  assert.deepEqual(where(new Error('a', { cause: 1 }), new Error('a')), { at: '$.cause', reason: 'missing' });
  assert.deepEqual(where(new Error('a'), new Error('a', { cause: 1 })), { at: '$.cause', reason: 'extra' });
  assert.deepEqual(where(new Error('a', { cause: [1] }), new Error('a', { cause: [2] })), { at: '$.cause[0]', reason: 'value' });
  assert.deepEqual(where(new AggregateError([1], 'm'), new AggregateError([2], 'm'), { strict: true }), { at: '$.errors[0]', reason: 'value' });
});

test('binary data points at the element', () => {
  const d = diff(new Uint16Array([1, 2, 3]), new Uint16Array([1, 2, 4]));
  assert.deepEqual([d.path, d.reason, d.a, d.b], [[2], 'bytes', 3, 4]);
  assert.deepEqual(where(new Float32Array(2), new Float32Array(3)), { at: '$', reason: 'length' });
  assert.deepEqual(where(new DataView(new ArrayBuffer(2)), new DataView(new Uint8Array([0, 5]).buffer)), { at: '$[1]', reason: 'bytes' });
  assert.deepEqual(where(new Uint8Array([1, 7]).buffer, new Uint8Array([1, 8]).buffer), { at: '$[1]', reason: 'bytes' });
  assert.deepEqual(where(new ArrayBuffer(1), new ArrayBuffer(2)), { at: '$', reason: 'length' });
  const r = new ArrayBuffer(1, { maxByteLength: 2 });
  if (r.resizable) assert.deepEqual(where(r, new ArrayBuffer(1), { strict: true }), { at: '$', reason: 'value' });
});

test('a key shared by two maps with a different value', () => {
  const k = { id: 1 };
  const d = diff(new Map([[k, { v: 1 }]]), new Map([[k, { v: 2 }]]));
  assert.deepEqual(d.path, [{ mapKey: k }, 'v']);
  assert.equal(d.message, '$.get({ id: 1 }).v: 1 differs from 2');
  const s = diff(new Map([[k, 1]]), new Map([[k, 2]]), { strict: true });
  assert.deepEqual(s.path, [{ mapKey: k }]);
});

test('failed trial matches inside sets do not leak into the path', () => {
  const d = diff({ s: new Set([{ a: 1 }, { b: 2 }]) }, { s: new Set([{ a: 1 }, { b: 3 }]) });
  assert.deepEqual(d.path, ['s']);
  assert.equal(d.reason, 'member');
});

test('messages', () => {
  const m = (a, b, o) => diff(a, b, o).message;
  assert.equal(m({ a: 1 }, { a: 'x' }), '$.a: type number differs from string');
  assert.equal(m({ a: 1 }, {}), '$.a: only the left side has this key');
  assert.equal(m({}, { 'b-c': 1 }), '$["b-c"]: only the right side has this key');
  assert.equal(m([1], [1, 2]), '$: length 1 differs from 2');
  assert.equal(m(new Set([1]), new Set()), '$: size 1 differs from 0');
  assert.equal(m(new Set(['x']), new Set(['y'])), '$: no matching member for "x"');
  assert.equal(m(new Map([[1n, 1]]), new Map([[2n, 1]])), '$: no matching entry for key 1n');
  assert.equal(m([, 1], [undefined, 1], { holes: true }), '$[0]: array hole on one side only');
  assert.equal(m(new (class Koi {})(), {}, { strict: true }), '$: prototypes differ (Koi vs Object)');
  assert.equal(m(Object.create(null), [], { strict: true }), '$: prototypes differ (Object(null prototype) vs Array)');
  const s = {};
  assert.equal(m([s, s], [{}, {}], { strict: true }), '$[1]: shared references are arranged differently');
  assert.equal(m(function named() {}, () => 1), '$: different references (function, compared by identity)');
  assert.equal(m(Promise.resolve(), Promise.resolve()), '$: different references (Promise, compared by identity)');
  assert.equal(m(-0, 0, { strict: true }), '$: -0 differs from 0');
  assert.equal(m(Symbol('a'), Symbol('b')), '$: Symbol(a) differs from Symbol(b)');
  assert.equal(m([null], [undefined]), '$[0]: type null differs from undefined');
  assert.equal(m(['x'.repeat(60)], ['y']), '$[0]: "' + 'x'.repeat(37) + '..." differs from "y"');
  assert.equal(m({ d: new Date(1) }, { d: new Date(2) }), '$.d: Date(1) differs from Date(2)');
  assert.equal(m([new Map()], [new Set()]), '$[0]: type Map differs from Set');
  assert.equal(m(new Set([new Map([[1, 1]])]), new Set([new Set([1])])), '$: no matching member for Map(1)');
  assert.equal(m(new Set([new Set([1])]), new Set([new Map()])), '$: no matching member for Set(1)');
  assert.equal(m(new Set([[1, 2]]), new Set([{}])), '$: no matching member for Array(2)');
  assert.equal(m(new Map([[{ id: 1, 'x-y': 's', o: {} }, 1]]), new Map([[{ id: 2 }, 1]])), '$: no matching entry for key { id: 1, "x-y": "s", o: Object }');
  assert.equal(m(new Set([{ a: 1, b: 2, c: 3, d: 4 }]), new Set([{}])), '$: no matching member for { a: 1, b: 2, c: 3, ... }');
  assert.equal(m(new Set([{}]), new Set([[]])), '$: no matching member for {}');
  const trap = { get boom() { throw new Error('no'); } };
  assert.equal(m(new Set([trap]), new Set([1])), '$: no matching member for Object');
  assert.equal(m([() => 1], [function () {}]), '$[0]: different references (function, compared by identity)');
  assert.equal(m(new Map([[() => 1, 1]]), new Map([[1, 1]])), '$: no matching entry for key [Function anonymous]');
  assert.equal(m(new Map([[function f() {}, 1]]), new Map([[1, 1]])), '$: no matching entry for key [Function f]');
  class FakeDate {
    get [Symbol.toStringTag]() {
      return 'Date';
    }
  }
  assert.equal(m(new Set([new FakeDate()]), new Set([{}])), '$: no matching member for FakeDate');
  const nullProtoKey = Object.create(null);
  assert.equal(m(new Map([[nullProtoKey, 1]]), new Map([[{}, 2]])), '$: no matching entry for key Object(null prototype)');
  const noCtor = Object.create(Object.create(null));
  assert.equal(m(new Set([noCtor]), new Set([1])), '$: no matching member for {}');
});

test('formatPath', () => {
  assert.equal(formatPath([]), '$');
  assert.equal(formatPath(['a', 0, 'b c', '_x$', '1a']), '$.a[0]["b c"]._x$["1a"]');
  assert.equal(formatPath([Symbol('s'), { mapKey: 'k' }, { mapKey: 2 }]), '$[Symbol(s)].get("k").get(2)');
  assert.throws(() => formatPath('a'), { name: 'TypeError', message: 'deepkoi: formatPath expects an array' });
});

test('diff validates options', () => {
  assert.throws(() => diff(1, 2, null), TypeError);
});
