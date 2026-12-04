// Behavior per type. Section names refer to:
//   ECMA-262 SameValue (7.2.10), SameValueZero (7.2.11), Map and Set key
//   equality (24.1, 24.2: SameValueZero)
//   HTML StructuredSerializeInternal (structured-data.html), which decides
//   what structuredClone keeps.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { equal, strictEqual, diff } from '../src/index.js';

const both = (a, b) => [equal(a, b), strictEqual(a, b)];

describe('primitives (ECMA-262 SameValue / SameValueZero)', () => {
  test('identical primitives', () => {
    for (const v of [1, 'a', true, false, null, undefined, 10n, Infinity, '']) assert.deepEqual(both(v, v), [true, true]);
    const s = Symbol('x');
    assert.deepEqual(both(s, s), [true, true]);
  });
  test('NaN equals NaN (Object.is)', () => {
    assert.deepEqual(both(NaN, NaN), [true, true]);
    assert.deepEqual(both(NaN, 0 / 0), [true, true]);
    assert.deepEqual(both(NaN, 1), [false, false]);
    assert.deepEqual(both(1, NaN), [false, false]);
  });
  test('+0 and -0: equal in loose mode, distinct in strict mode', () => {
    assert.deepEqual(both(0, -0), [true, false]);
    assert.deepEqual(both(-0, -0), [true, true]);
    assert.deepEqual(both([0], [-0]), [true, false]);
    assert.equal(equal(0, -0, { signedZero: true }), false);
    assert.equal(strictEqual(0, -0, { signedZero: false }), true);
  });
  test('different values and types', () => {
    assert.deepEqual(both(1, 2), [false, false]);
    assert.deepEqual(both(1, '1'), [false, false]);
    assert.deepEqual(both(null, undefined), [false, false]);
    assert.deepEqual(both(1n, 1), [false, false]);
    assert.deepEqual(both(1n, 2n), [false, false]);
    assert.deepEqual(both(Symbol('a'), Symbol('a')), [false, false]);
    assert.deepEqual(both(null, {}), [false, false]);
    assert.deepEqual(both({}, null), [false, false]);
    assert.deepEqual(both(1, {}), [false, false]);
    assert.deepEqual(both(1, new Number(1)), [false, false]);
  });
});

describe('plain objects', () => {
  test('own enumerable string keys, any order', () => {
    assert.ok(equal({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 }));
    assert.ok(!equal({ a: 1 }, { a: 2 }));
    assert.ok(!equal({ a: 1 }, { a: 1, b: 2 }));
    assert.ok(!equal({ a: 1, b: 2 }, { a: 1 }));
    assert.ok(!equal({ a: 1, b: 2 }, { a: 1, c: 2 }));
  });
  test('an undefined value is not a missing key', () => {
    assert.deepEqual(both({ a: undefined }, {}), [false, false]);
    assert.deepEqual(both({}, { a: undefined }), [false, false]);
    assert.deepEqual(both({ a: undefined }, { a: undefined }), [true, true]);
  });
  test('non enumerable properties are ignored', () => {
    const a = Object.defineProperty({ x: 1 }, 'hidden', { value: 1, enumerable: false });
    assert.deepEqual(both(a, { x: 1 }), [true, true]);
    // Same key count, but the key is not enumerable on one side.
    const b = Object.defineProperty({ y: 1 }, 'x', { value: 1, enumerable: false });
    assert.deepEqual(both({ x: 1, y: 1 }, Object.assign(b, { z: 1 })), [false, false]);
  });
  test('getters are read like structuredClone reads them', () => {
    assert.deepEqual(both({ get x() { return 1; } }, { x: 1 }), [true, true]);
  });
  test('symbol keys: ignored in loose mode, compared in strict mode', () => {
    const s = Symbol('s');
    assert.deepEqual(both({ [s]: 1 }, {}), [true, false]);
    assert.deepEqual(both({ [s]: 1 }, { [s]: 1 }), [true, true]);
    assert.deepEqual(both({ [s]: 1 }, { [s]: 2 }), [true, false]);
    assert.equal(equal({ [s]: 1 }, {}, { symbols: true }), false);
    const hidden = Object.defineProperty({}, s, { value: 1, enumerable: false });
    assert.equal(strictEqual(hidden, {}), true);
  });
  test('prototypes: ignored in loose mode, compared in strict mode', () => {
    class Point {
      constructor(x) {
        this.x = x;
      }
    }
    assert.deepEqual(both(new Point(1), { x: 1 }), [true, false]);
    assert.deepEqual(both(new Point(1), new Point(1)), [true, true]);
    assert.deepEqual(both(new Point(1), new Point(2)), [false, false]);
    assert.deepEqual(both(Object.create(null), {}), [true, false]);
    assert.equal(equal(new Point(1), { x: 1 }, { prototypes: true }), false);
    assert.equal(strictEqual(new Point(1), { x: 1 }, { prototypes: false }), true);
    // structuredClone turns a class instance into a plain object.
    assert.ok(equal(new Point(3), structuredClone(new Point(3))));
  });
  test('arguments objects compare like plain objects', () => {
    const args = (function () {
      return arguments;
    })(1, 2);
    assert.ok(equal(args, { 0: 1, 1: 2 }));
    assert.ok(strictEqual(args, { 0: 1, 1: 2 }));
  });
  test('objects with an unknown toStringTag compare by reference, like host objects', () => {
    class Tagged {
      get [Symbol.toStringTag]() {
        return 'Tagged';
      }
    }
    const a = Object.assign(new Tagged(), { v: 1 });
    assert.ok(equal(a, a));
    assert.ok(!equal(a, Object.assign(new Tagged(), { v: 1 })));
    assert.ok(!equal(a, { v: 1 }));
  });
});

describe('arrays', () => {
  test('elements in order', () => {
    assert.deepEqual(both([1, [2, [3]]], [1, [2, [3]]]), [true, true]);
    assert.deepEqual(both([1, 2], [2, 1]), [false, false]);
    assert.deepEqual(both([1], [1, 2]), [false, false]);
    assert.deepEqual(both([], {}), [false, false]);
    assert.deepEqual(both({}, []), [false, false]);
    assert.deepEqual(both({ length: 0 }, []), [false, false]);
  });
  test('holes: equal to undefined in loose mode, distinct in strict mode', () => {
    // eslint-disable-next-line no-sparse-arrays
    assert.deepEqual(both([, 1], [undefined, 1]), [true, false]);
    // eslint-disable-next-line no-sparse-arrays
    assert.deepEqual(both([, 1], [, 1]), [true, true]);
    assert.equal(equal([, 1], [undefined, 1], { holes: true }), false);
    assert.equal(strictEqual([, 1], [undefined, 1], { holes: false }), true);
    // structuredClone keeps holes.
    const sparse = [1, , 3];
    assert.ok(strictEqual(sparse, structuredClone(sparse)));
  });
  test('non index properties: ignored in loose mode, compared in strict mode', () => {
    const a = Object.assign([1], { tag: 'x' });
    assert.deepEqual(both(a, [1]), [true, false]);
    assert.deepEqual(both(a, Object.assign([1], { tag: 'x' })), [true, true]);
    assert.deepEqual(both(a, Object.assign([1], { tag: 'y' })), [true, false]);
    assert.ok(strictEqual(a, structuredClone(a)));
  });
  test('symbol keys on arrays in strict mode', () => {
    const s = Symbol('s');
    assert.deepEqual(both(Object.assign([1], { [s]: 1 }), [1]), [true, false]);
  });
  test('array subclasses', () => {
    class List extends Array {}
    assert.deepEqual(both(List.from([1, 2]), [1, 2]), [true, false]);
  });
});

describe('Map (keys matched by SameValueZero, then deeply)', () => {
  test('primitive keys', () => {
    assert.ok(equal(new Map([[1, 'a'], ['b', 2]]), new Map([['b', 2], [1, 'a']])));
    assert.ok(!equal(new Map([[1, 'a']]), new Map([[1, 'b']])));
    assert.ok(!equal(new Map([[1, 'a']]), new Map([[2, 'a']])));
    assert.ok(!equal(new Map([[1, 'a']]), new Map([[1, 'a'], [2, 'b']])));
    assert.ok(equal(new Map([[NaN, 1]]), new Map([[NaN, 1]])));
    assert.ok(strictEqual(new Map([[-0, 1]]), new Map([[0, 1]])), 'Map normalizes -0 keys');
  });
  test('object keys are compared deeply', () => {
    const a = new Map([[{ id: 1 }, 'one'], [{ id: 2 }, 'two']]);
    const b = new Map([[{ id: 2 }, 'two'], [{ id: 1 }, 'one']]);
    assert.deepEqual(both(a, b), [true, true]);
    assert.ok(!equal(a, new Map([[{ id: 1 }, 'one'], [{ id: 2 }, 'TWO']])));
    assert.ok(!equal(a, new Map([[{ id: 1 }, 'one'], [{ id: 3 }, 'two']])));
    assert.ok(equal(a, structuredClone(a)));
  });
  test('duplicate deep equal keys pair up one to one', () => {
    const a = new Map([[{}, 1], [{}, 2]]);
    assert.ok(equal(a, new Map([[{}, 2], [{}, 1]])));
    assert.ok(!equal(a, new Map([[{}, 1], [{}, 1]])));
  });
  test('an object key present in both maps', () => {
    const k = { k: 1 };
    assert.deepEqual(both(new Map([[k, 1]]), new Map([[k, 1]])), [true, true]);
    assert.deepEqual(both(new Map([[k, 1]]), new Map([[k, 2]])), [false, false]);
    const k1 = {};
    const k2 = {};
    // Loose mode is structural, strict mode keeps identity pairing.
    assert.deepEqual(both(new Map([[k1, 1], [k2, 2]]), new Map([[k1, 2], [k2, 1]])), [true, false]);
    assert.ok(!equal(new Map([[k1, 1], [k2, 2]]), new Map([[k1, 3], [k2, 1]])));
  });
  test('function keys compare by reference', () => {
    const f = () => 1;
    assert.ok(equal(new Map([[f, 1]]), new Map([[f, 1]])));
    assert.ok(!equal(new Map([[f, 1]]), new Map([[() => 1, 1]])));
  });
  test('Map vs other types', () => {
    assert.ok(!equal(new Map(), new Set()));
    assert.ok(!equal(new Map(), {}));
    assert.ok(!equal(new Map([[1, 2]]), [[1, 2]]));
  });
});

describe('Set (members by SameValueZero, then deeply)', () => {
  test('primitive members', () => {
    assert.ok(equal(new Set([1, 2, 3]), new Set([3, 2, 1])));
    assert.ok(!equal(new Set([1, 2]), new Set([1, 3])));
    assert.ok(!equal(new Set([1]), new Set([1, 2])));
    assert.ok(equal(new Set([NaN]), new Set([NaN])));
  });
  test('object members are matched deeply', () => {
    assert.deepEqual(both(new Set([{ a: 1 }, [2]]), new Set([[2], { a: 1 }])), [true, true]);
    assert.ok(!equal(new Set([{ a: 1 }]), new Set([{ a: 2 }])));
    assert.ok(!equal(new Set([{}, {}]), new Set([{}, []])));
    assert.ok(equal(new Set([{}, {}]), new Set([{}, {}])));
    const shared = { s: 1 };
    assert.ok(equal(new Set([shared, { t: 1 }]), new Set([{ t: 1 }, shared])));
  });
  test('primitive member missing while an object is left over', () => {
    assert.ok(!equal(new Set([1, {}]), new Set([{}, {}])));
  });
});

describe('Date, RegExp, URL', () => {
  test('Date by time value', () => {
    assert.deepEqual(both(new Date(5), new Date(5)), [true, true]);
    assert.deepEqual(both(new Date(5), new Date(6)), [false, false]);
    assert.deepEqual(both(new Date(NaN), new Date(NaN)), [true, true]);
    assert.ok(!equal(new Date(0), 0));
    assert.ok(!equal(new Date(0), {}));
  });
  test('RegExp by source and flags, lastIndex ignored by default', () => {
    assert.ok(equal(/a/gi, /a/gi));
    assert.ok(equal(/a/gi, new RegExp('a', 'ig')));
    assert.ok(!equal(/a/g, /a/i));
    assert.ok(!equal(/a/, /b/));
    const r = /a/g;
    r.lastIndex = 3;
    assert.deepEqual(both(r, /a/g), [true, true]);
    assert.equal(equal(r, /a/g, { lastIndex: true }), false);
    assert.equal(strictEqual(r, /a/g, { lastIndex: true }), false);
    const r2 = /a/g;
    r2.lastIndex = 3;
    assert.equal(equal(r, r2, { lastIndex: true }), true);
  });
  test('URL by href', () => {
    assert.ok(equal(new URL('https://example.com/a?b'), new URL('https://example.com/a?b')));
    assert.ok(!equal(new URL('https://example.com/a'), new URL('https://example.com/b')));
  });
});

describe('Error (name, message, cause)', () => {
  test('same kind and message', () => {
    assert.deepEqual(both(new Error('x'), new Error('x')), [true, true]);
    assert.deepEqual(both(new Error('x'), new Error('y')), [false, false]);
    assert.deepEqual(both(new TypeError('x'), new RangeError('x')), [false, false]);
    assert.deepEqual(both(new Error('x'), { message: 'x' }), [false, false]);
  });
  test('cause is compared when present on either side', () => {
    assert.ok(equal(new Error('x', { cause: { a: 1 } }), new Error('x', { cause: { a: 1 } })));
    assert.ok(!equal(new Error('x', { cause: { a: 1 } }), new Error('x', { cause: { a: 2 } })));
    assert.ok(!equal(new Error('x', { cause: undefined }), new Error('x')));
    assert.ok(!equal(new Error('x'), new Error('x', { cause: undefined })));
  });
  test('loose mode normalizes names like structuredClone does', () => {
    class AppError extends Error {
      constructor(m) {
        super(m);
        this.name = 'AppError';
        this.code = 42;
      }
    }
    const e = new AppError('boom');
    const clone = structuredClone(e);
    assert.equal(clone.name, 'Error');
    assert.deepEqual(both(e, clone), [true, false]);
    assert.deepEqual(both(e, new AppError('boom')), [true, true]);
    const renamed = new Error('x');
    renamed.name = 'TypeError';
    assert.deepEqual(both(renamed, new TypeError('x')), [true, false]);
  });
  test('strict mode compares own enumerable properties and AggregateError errors', () => {
    const a = Object.assign(new Error('x'), { code: 1 });
    assert.deepEqual(both(a, Object.assign(new Error('x'), { code: 2 })), [true, false]);
    assert.deepEqual(both(new AggregateError([1], 'm'), new AggregateError([2], 'm')), [true, false]);
    assert.deepEqual(both(new AggregateError([1], 'm'), new AggregateError([1], 'm')), [true, true]);
  });
  test('DOMException keeps its exact name', { skip: typeof DOMException !== 'function' }, () => {
    assert.ok(equal(new DOMException('m', 'AbortError'), new DOMException('m', 'AbortError')));
    assert.ok(!equal(new DOMException('m', 'AbortError'), new DOMException('m', 'DataCloneError')));
  });
});

describe('boxed primitives', () => {
  test('compared by value', () => {
    assert.deepEqual(both(new Number(1), new Number(1)), [true, true]);
    assert.deepEqual(both(new Number(1), new Number(2)), [false, false]);
    assert.deepEqual(both(new Number(NaN), new Number(NaN)), [true, true]);
    assert.deepEqual(both(new Number(0), new Number(-0)), [true, false]);
    assert.deepEqual(both(new String('a'), new String('a')), [true, true]);
    assert.deepEqual(both(new String('a'), new String('b')), [false, false]);
    assert.deepEqual(both(new Boolean(true), new Boolean(false)), [false, false]);
    assert.deepEqual(both(new Boolean(true), new Boolean(true)), [true, true]);
    assert.deepEqual(both(Object(1n), Object(1n)), [true, true]);
    assert.deepEqual(both(Object(1n), Object(2n)), [false, false]);
    const s = Symbol('s');
    assert.deepEqual(both(Object(s), Object(s)), [true, true]);
    assert.deepEqual(both(Object(s), Object(Symbol('s'))), [false, false]);
    assert.deepEqual(both(new Number(1), new String('1')), [false, false]);
  });
});

describe('binary data (by bytes)', () => {
  test('typed arrays of the same kind', () => {
    assert.ok(equal(new Uint8Array([1, 2]), new Uint8Array([1, 2])));
    assert.ok(!equal(new Uint8Array([1, 2]), new Uint8Array([1, 3])));
    assert.ok(!equal(new Uint8Array([1, 2]), new Uint8Array([1, 2, 3])));
    assert.ok(!equal(new Uint8Array([1]), new Int8Array([1])), 'kind matters');
    assert.ok(!equal(new Uint8Array([1]), [1]));
    assert.ok(equal(new BigInt64Array([1n, -1n]), new BigInt64Array([1n, -1n])));
  });
  test('floats compare by bit pattern', () => {
    assert.ok(equal(new Float64Array([NaN]), new Float64Array([NaN])));
    assert.ok(!equal(new Float64Array([0]), new Float64Array([-0])));
    const other = new Float64Array(new Uint8Array([1, 0, 0, 0, 0, 0, 248, 127]).buffer);
    assert.ok(!equal(new Float64Array([NaN]), other), 'different NaN payload');
  });
  test('only the visible bytes of a view count', () => {
    const big = new Uint8Array([9, 9, 1, 2, 9]);
    assert.ok(equal(new Uint8Array(big.buffer, 2, 2), new Uint8Array([1, 2])));
    assert.ok(equal(new DataView(big.buffer, 2, 2), new DataView(new Uint8Array([1, 2]).buffer)));
    assert.ok(!equal(new DataView(big.buffer, 1, 2), new DataView(new Uint8Array([1, 2]).buffer)));
    assert.ok(!equal(new DataView(new ArrayBuffer(1)), new DataView(new ArrayBuffer(2))));
  });
  test('long and unaligned buffers', () => {
    const a = new Uint8Array(1001).map((_, i) => i * 7);
    const b = a.slice();
    assert.ok(equal(a, b));
    b[1000] ^= 1;
    assert.ok(!equal(a, b));
    b[1000] ^= 1;
    b[3] ^= 1;
    assert.ok(!equal(a, b));
    const shifted = new Uint8Array(1002);
    shifted.set(a, 1);
    assert.ok(equal(a, shifted.subarray(1)));
  });
  test('ArrayBuffer and SharedArrayBuffer', () => {
    assert.ok(equal(new Uint8Array([1, 2]).buffer, new Uint8Array([1, 2]).buffer));
    assert.ok(!equal(new Uint8Array([1, 2]).buffer, new Uint8Array([1, 3]).buffer));
    assert.ok(!equal(new ArrayBuffer(1), new ArrayBuffer(2)));
    assert.ok(equal(new ArrayBuffer(0), new ArrayBuffer(0)));
    assert.ok(!equal(new ArrayBuffer(1), new Uint8Array(1)));
    if (typeof SharedArrayBuffer === 'function') {
      const s1 = new SharedArrayBuffer(4);
      const s2 = new SharedArrayBuffer(4);
      assert.ok(equal(s1, s2));
      new Uint8Array(s2)[0] = 1;
      assert.ok(!equal(s1, s2));
      assert.ok(!equal(s1, new ArrayBuffer(4)));
    }
  });
  test('resizable buffers: strict mode compares maxByteLength', () => {
    const a = new ArrayBuffer(2, { maxByteLength: 8 });
    if (!a.resizable) return;
    assert.deepEqual(both(a, new ArrayBuffer(2, { maxByteLength: 8 })), [true, true]);
    assert.deepEqual(both(a, new ArrayBuffer(2)), [true, false]);
  });
  test('detached and empty buffers', () => {
    const a = new ArrayBuffer(4);
    const view = new Uint8Array(a);
    structuredClone(a, { transfer: [a] });
    assert.equal(a.byteLength, 0);
    assert.ok(equal(a, new ArrayBuffer(0)));
    assert.ok(equal(view, new Uint8Array(0)));
  });
  test('Buffer is a Uint8Array subclass', () => {
    assert.deepEqual(both(Buffer.from([1, 2]), new Uint8Array([1, 2])), [true, false]);
  });
});

describe('opaque values compare by reference', () => {
  test('functions, promises, weak collections', () => {
    const f = () => 1;
    assert.ok(equal(f, f));
    assert.ok(!equal(f, () => 1));
    assert.ok(!equal({ f }, { f: () => 1 }));
    const p = Promise.resolve(1);
    assert.ok(equal(p, p));
    assert.ok(!equal(p, Promise.resolve(1)));
    assert.ok(!equal(new WeakMap(), new WeakMap()));
    assert.ok(!equal(new WeakSet(), new WeakSet()));
    assert.ok(!equal(new WeakRef({}), new WeakRef({})));
    assert.ok(!equal([1].values(), [1].values()));
    if (typeof Blob === 'function') assert.ok(!equal(new Blob(['a']), new Blob(['a'])));
    const w = new WeakMap();
    assert.ok(equal({ w }, { w }));
  });
});

describe('cycles and shared references', () => {
  test('self references', () => {
    const a = { v: 1 };
    a.self = a;
    const b = { v: 1 };
    b.self = b;
    assert.deepEqual(both(a, b), [true, true]);
    b.v = 2;
    assert.deepEqual(both(a, b), [false, false]);
  });
  test('cycles through every container type', () => {
    const make = () => {
      const root = { list: [], map: new Map(), set: new Set() };
      root.list.push(root);
      root.map.set('root', root);
      root.set.add(root);
      root.err = new Error('e', { cause: root });
      return root;
    };
    const a = make();
    assert.deepEqual(both(a, make()), [true, true]);
    assert.deepEqual(both(a, structuredClone(a)), [true, true]);
  });
  test('deep cycles (past the cheap depth)', () => {
    const chain = (n) => {
      const head = { i: 0 };
      let cur = head;
      for (let i = 1; i < n; i++) cur = cur.next = { i };
      cur.next = head;
      return head;
    };
    assert.deepEqual(both(chain(50), chain(50)), [true, true]);
    assert.deepEqual(both(chain(50), chain(51)), [false, false]);
  });
  test('cycles of different length: loose compares the unrolled trees', () => {
    const a = {};
    a.next = a;
    const b = { next: {} };
    b.next.next = b;
    assert.deepEqual(both(a, b), [true, false]);
  });
  test('shared references must have the same shape in strict mode', () => {
    const s = { v: 1 };
    assert.deepEqual(both([s, s], [{ v: 1 }, { v: 1 }]), [true, false]);
    assert.deepEqual(both([{ v: 1 }, { v: 1 }], [s, s]), [true, false]);
    const t = { v: 1 };
    assert.deepEqual(both([s, s], [t, t]), [true, true]);
    assert.deepEqual(both([s, s], [s, t]), [true, false]);
    assert.equal(equal([s, s], [s, t], { topology: true }), false);
    assert.equal(strictEqual([s, s], [s, t], { topology: false }), true);
    const pair = [s, s];
    assert.ok(strictEqual(pair, structuredClone(pair)));
  });
  test('identical inner references are checked against the pairing', () => {
    const x = { v: 1 };
    const y = { v: 1 };
    const s = { o: x };
    // x pairs with y at index 0, then with itself inside s.
    assert.deepEqual(both([x, s], [y, s]), [true, false]);
  });
  test('shared references inside sets and maps', () => {
    const s = { v: 1 };
    const t = { v: 1 };
    assert.ok(strictEqual(new Set([s, [s]]), new Set([[t], t])));
    assert.ok(!strictEqual(new Set([s, [s]]), new Set([[{ v: 1 }], t])));
    const k = {};
    assert.ok(strictEqual(new Map([[k, k]]), new Map([[k, k]])));
    assert.ok(!strictEqual([k, new Map([[k, 1]])], [{}, new Map([[k, 1]])]));
    assert.ok(!strictEqual([s, new Set([s])], [t, new Set([s])]));
    assert.ok(!strictEqual(new Map([[{}, s], [{ a: 1 }, s]]), new Map([[{}, s], [{ a: 1 }, t]])));
  });
});

describe('other realms', () => {
  test('values from a vm context compare by structure', () => {
    const other = vm.runInNewContext(`({
      obj: { a: [1, 2] }, date: new Date(3), re: /x/g, map: new Map([[1, { b: 2 }]]),
      set: new Set([1]), err: new TypeError('t'), u8: new Uint8Array([1, 2]), num: new Number(4),
    })`);
    const local = {
      obj: { a: [1, 2] },
      date: new Date(3),
      re: /x/g,
      map: new Map([[1, { b: 2 }]]),
      set: new Set([1]),
      err: new TypeError('t'),
      u8: new Uint8Array([1, 2]),
      num: new Number(4),
    };
    assert.ok(equal(local, other));
    assert.ok(!strictEqual(local, other), 'prototypes differ across realms');
  });
});

describe('robustness', () => {
  test('a fake tag does not fool brand checks', () => {
    class FakeDate {
      get [Symbol.toStringTag]() {
        return 'Date';
      }
    }
    assert.throws(() => equal(new FakeDate(), new FakeDate()), TypeError);
  });
  test('overridden methods on subclasses are not used', () => {
    class OddMap extends Map {
      get size() {
        return 0;
      }
      has() {
        return true;
      }
    }
    assert.ok(!equal(new OddMap([[1, 2]]), new OddMap([[1, 3]])));
    assert.ok(equal(new OddMap([[1, 2]]), new Map([[1, 2]])));
  });
  test('a getter may call equal again while a comparison runs', () => {
    let inner;
    const a = {
      get x() {
        inner = equal({ q: 1 }, { q: 1 }) && strictEqual([1], [1]);
        return 1;
      },
    };
    assert.ok(equal(a, { x: 1 }));
    assert.ok(strictEqual(a, { x: 1 }));
    assert.equal(inner, true);
  });
  test('an exception inside a comparison leaves the shared state clean', () => {
    const bad = {
      get x() {
        throw new Error('getter failed');
      },
    };
    assert.throws(() => equal(bad, { x: 1 }), /getter failed/);
    assert.throws(() => strictEqual(bad, { x: 1 }), /getter failed/);
    assert.ok(equal({ a: [1] }, { a: [1] }));
    const s = {};
    assert.ok(!strictEqual([s, s], [{}, {}]));
    assert.ok(strictEqual([s, s], [s, s]));
  });
  test('identical references short circuit', () => {
    const big = { a: Array.from({ length: 10 }, (_, i) => ({ i })) };
    assert.ok(equal(big, big));
    assert.ok(strictEqual(big, big));
    assert.ok(strictEqual(-0, -0));
  });
});

describe('options', () => {
  test('rejects a non object', () => {
    for (const bad of [null, 1, 'strict', true]) {
      assert.throws(() => equal(1, 1, bad), { name: 'TypeError', message: 'deepkoi: options must be an object or undefined' });
      assert.throws(() => strictEqual(1, 2, bad), TypeError);
    }
  });
  test('strict: true turns equal into strictEqual', () => {
    assert.equal(equal(0, -0, { strict: true }), false);
    assert.equal(strictEqual(0, -0, { strict: false }), true);
  });
  test('an empty options object uses the defaults', () => {
    assert.equal(equal(0, -0, {}), true);
    assert.equal(strictEqual(0, -0, {}), false);
  });
});

describe('loose key checks', () => {
  test('inherited enumerable properties are not own keys', () => {
    const proto = { inherited: 1 };
    const a = Object.assign(Object.create(proto), { x: 1 });
    assert.ok(equal(a, { x: 1 }));
    assert.ok(!equal(a, { x: 1, inherited: 1 }));
    assert.ok(!equal({ x: 1, inherited: 1 }, a));
  });
  test('documented edge: mirrored non enumerable keys pass the loose check', () => {
    // a has k (enumerable) and j (hidden); b has j (enumerable) and k (hidden).
    const a = Object.defineProperty({ k: 1 }, 'j', { value: 2, enumerable: false });
    const b = Object.defineProperty({ j: 2 }, 'k', { value: 1, enumerable: false });
    assert.equal(equal(a, b), true);
    assert.equal(equal(a, b, { strict: false, prototypes: false }), true);
    assert.equal(strictEqual(a, b), false);
    assert.notEqual(diff(a, b), undefined, 'diff uses the exact check');
  });
  test('wide cycles stay fast', () => {
    const make = () => {
      const root = {};
      for (let i = 0; i < 12; i++) root['k' + i] = root;
      return root;
    };
    const t = performance.now();
    assert.ok(equal(make(), make()));
    assert.ok(performance.now() - t < 2000);
  });
});
