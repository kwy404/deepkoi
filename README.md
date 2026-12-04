<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
    <img src="assets/banner-light.svg" alt="deepkoi: two koi circling each other. Deep equality for everything structuredClone can copy." width="840">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/kwy404/deepkoi/actions/workflows/ci.yml"><img src="https://github.com/kwy404/deepkoi/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.npmjs.com/package/deepkoi"><img src="https://img.shields.io/npm/v/deepkoi.svg" alt="npm version"></a>
  <img src="https://img.shields.io/badge/dependencies-0-2fb39b.svg" alt="zero dependencies">
  <a href="https://bundlephobia.com/package/deepkoi"><img src="https://img.shields.io/bundlephobia/minzip/deepkoi.svg" alt="bundle size"></a>
  <img src="https://img.shields.io/badge/coverage-100%25-2fb39b.svg" alt="100% line coverage">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT license"></a>
</p>

<p align="center">
  English | <a href="i18n/README.pt.md">Português</a> | <a href="i18n/README.es.md">Español</a> | <a href="i18n/README.ja.md">日本語</a>
</p>

**deepkoi** is a deep equality check for JavaScript and TypeScript that compares objects, arrays, `Map`, `Set`, typed arrays, `ArrayBuffer`, `DataView`, `Date`, `RegExp`, errors, circular references and shared references, following the same rules as `structuredClone`. It has zero dependencies, runs in Node, Bun, Deno and browsers, and its `diff` function tells you the exact path where two values differ.

The rule is simple: if `structuredClone` keeps a detail, deepkoi compares it. If a copy drops it, `equal` ignores it too. So `equal(x, structuredClone(x))` is `true` for every value the clone accepts, and `strictEqual` adds the details a copy cannot tell apart, such as prototypes, the sign of zero, array holes and how references are shared.

Website and playground: https://kwy404.github.io/deepkoi/

## Install

```sh
npm i deepkoi
```

```sh
bun add deepkoi
deno add npm:deepkoi
```

## Quick start

```js
import { equal, strictEqual, diff } from 'deepkoi';

const a = { tags: new Set(['koi']), at: new Date(0), bytes: new Uint8Array([1, 2]) };
const b = structuredClone(a);

equal(a, b);        // true
strictEqual(a, b);  // true

b.bytes[1] = 3;
diff(a, b)?.message; // '$.bytes[1]: 2 differs from 3'
```

CommonJS works too:

```js
const { equal } = require('deepkoi');

equal(new Map([[{ id: 1 }, 'one']]), new Map([[{ id: 1 }, 'one']])); // true
```

In a test:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { diff } from 'deepkoi';

test('render keeps the model', () => {
  const d = diff(render(model), expected);
  assert.equal(d, undefined, d?.message);
});
```

## API

### `equal(a, b, options?) => boolean`

Loose deep equality: `true` whenever one value could be a `structuredClone` copy of the other.

### `strictEqual(a, b, options?) => boolean`

The same walk with every strict flag on: prototypes, signed zero, symbol keys, holes, sharing shape, and extra own properties on arrays and errors. Options can still turn single flags off.

### `diff(a, b, options?) => Difference | undefined`

The first difference, or `undefined` when the values are equal under the same options as `equal` (pass `{ strict: true }` for the strict rules).

```ts
interface Difference {
  path: PathSegment[];        // e.g. ['users', 1, 'tags', 0]
  reason: DifferenceReason;   // 'type' | 'prototype' | 'value' | 'missing' | 'extra' | 'hole'
                              // | 'length' | 'size' | 'entry' | 'member' | 'bytes'
                              // | 'topology' | 'reference'
  a: unknown;                 // the left value at that path
  b: unknown;                 // the right value at that path
  message: string;            // '$.users[1].tags[0]: "b" differs from "c"'
}
type PathSegment = string | number | symbol | { readonly mapKey: unknown };
```

### `formatPath(path) => string`

Turns a path into an accessor chain: `formatPath(['cache', { mapKey: 'k' }, 'value'])` is `'$.cache.get("k").value'`.

### Errors

`equal`, `strictEqual` and `diff` throw a `TypeError` (`deepkoi: options must be an object or undefined`) when `options` is not an object or `undefined`. `formatPath` throws a `TypeError` (`deepkoi: formatPath expects an array`) for anything but an array. Comparing does not throw on its own, with two exceptions: a getter or `Proxy` trap in your data that throws, and acyclic nesting deeper than the call stack (somewhere between 1,000 and 10,000 levels on Node 24 with default settings) which ends in a `RangeError`, as with other recursive comparers.

### Options

Every option defaults to the value of `strict`, except `lastIndex`, which is always off unless you turn it on.

| option | default in `equal` | default in `strictEqual` | when on |
| --- | --- | --- | --- |
| `strict` | `false` | `true` | sets the default of every flag below |
| `signedZero` | `false` | `true` | `0` and `-0` differ |
| `symbols` | `false` | `true` | own enumerable symbol keys are compared |
| `holes` | `false` | `true` | an array hole differs from `undefined` |
| `topology` | `false` | `true` | shared references must be shared the same way on both sides |
| `prototypes` | `false` | `true` | prototypes must be identical; extra own properties on arrays and errors count |
| `lastIndex` | `false` | `false` | `RegExp` `lastIndex` is compared |

## Behavior notes

Primitives use `Object.is` (ECMA-262 SameValue), so `NaN` equals `NaN`. In loose mode `0` and `-0` are equal (SameValueZero), matching `Map` and `Set` keys. The object rules follow the HTML StructuredSerializeInternal algorithm.

| value | how it is compared |
| --- | --- |
| plain objects | own enumerable string keys, in any order; `{ a: undefined }` is not `{}` |
| arrays | length and every index; holes equal `undefined` unless `holes` is on |
| `Map` | same size, then each entry: primitive keys by SameValueZero, object keys paired by deep equality |
| `Set` | same size, members matched by identity first, then deep pairing only for the leftovers |
| `Date` | time value, so two invalid dates are equal |
| `RegExp` | `source` and `flags`; `lastIndex` only with `{ lastIndex: true }` |
| `ArrayBuffer`, typed arrays, `DataView` | type, length and the visible bytes, so `NaN` payloads and `-0` count |
| `Error` | `name`, `message` and `cause`; in loose mode names are normalized like `structuredClone` (`Error`, `EvalError`, `RangeError`, `ReferenceError`, `SyntaxError`, `TypeError`, `URIError`, anything else becomes `Error`) |
| boxed primitives | the wrapped value |
| `BigInt` | by value |
| cycles | always finish; a pair already being compared is assumed equal |
| class instances | by own keys in loose mode (a clone is a plain object); same prototype in strict mode |
| functions, `Promise`, `WeakMap`, `WeakSet`, unknown host objects | by reference |
| `URL` | by its string |

Array holes: `[ , 1]` and `[undefined, 1]` are equal in loose mode because `structuredClone` keeps the hole but most code cannot tell them apart; turn on `holes` to separate them.

Sharing: `[s, s]` (the same object twice) and `[{...}, {...}]` (two equal copies) are equal in loose mode. `strictEqual` checks that references are shared the same way, because `structuredClone` preserves that shape and mutating one slot changes the other.

Cycles: in loose mode two graphs are equal when their unrolled trees are equal, so a one step cycle can equal a two step cycle. Strict mode also requires the same shape.

Values are never mutated. Own getters are read, like any property access would.

Known edge in loose mode: to stay fast, the key check counts keys with `for...in` and `hasOwnProperty` on both sides. A non enumerable own key that has an enumerable twin with the same name on the other side can pass. `strictEqual` and `diff` use the exact check.

### Intentional differences from `node:util` `isDeepStrictEqual`

Each row is checked by a test (`test/node-util.test.js`) on Node 22 and later. Everywhere else, a randomized corpus must agree with Node.

| case | `isDeepStrictEqual` | `strictEqual` | `equal` |
| --- | --- | --- | --- |
| `[s, s]` vs two equal copies | `true` | `false` | `true` |
| extra own property on a `Map`, `Set`, `Date`, boxed primitive or typed array | `false` | `true` | `true` |
| `RegExp` with a different `lastIndex` | `false` | `true` | `true` |
| `arguments` object vs plain object with the same keys | `false` | `true` | `true` |
| resizable vs fixed `ArrayBuffer` with the same bytes | `true` | `false` | `true` |
| object keys shared by both maps, values swapped | `true` | `false` | `true` |
| cycles of different length | `false` | `false` | `true` |

Also: `URL` and unknown host objects are compared by reference or string, and errors in loose mode use normalized names. deepkoi runs outside Node and adds `diff`.

## Benchmarks

Operations per second, higher is better. Median of 7 runs on AMD Ryzen 7 7800X3D, Windows 10, Node v24.16.0. Your numbers will differ. Run it yourself with `npm run bench` after installing the other libraries in a scratch folder and pointing `DEEPKOI_BENCH_DEPS` at it.

| case | deepkoi `equal` | deepkoi `strictEqual` | node:util | dequal 2.0.3 | fast-deep-equal/es6 3.1.3 | lodash.isequal 4.5.0 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| small object | 2.73M | 671.5k | 1.63M | 4.32M | 3.58M | 999.3k |
| 1,000 records (JSON-like) | 3.0k | 663 | 1.6k | 3.9k | 3.3k | 1.0k |
| Map + Set + Date | 67.7k | 34.0k | 43.5k | 178.3k | 107.0k | 8.3k |
| Float64Array 64k | 427.6k | 386.4k | 463.7k | 5.3k | 182.1k | 17.6k |
| 1,000 records, one differs (index 500) | 6.6k | 1.4k | 2.7k | 7.0k | 5.8k | 1.9k |

The honest summary: dequal and fast-deep-equal are faster on plain data and on Maps and Sets, partly because they check less (see the next section). deepkoi `equal` beats `isDeepStrictEqual` on most cases here, by 1.6 to 1.9 times. `strictEqual` is slower than `equal` because it tracks how references are shared.

## Size

4.91 kB gzip (4.39 kB brotli) for the ESM build with comments and whitespace stripped and no name mangling, measured by `npm run size`. A real minifier will do better. Named exports are tree shakeable and `sideEffects` is `false`.

## Compatibility

| runtime | status |
| --- | --- |
| Node.js | 18, 20, 22 and 24 (tested in CI on Linux, plus Windows and macOS on 24) |
| Bun | tested in CI |
| Deno | tested in CI |
| browsers | any browser with `structuredClone` and ES2022 |

Bun 1.3.14 has two `structuredClone` quirks that deepkoi correctly reports as differences: it drops `Error` `cause`, and a back reference that comes after a `BigInt` in the same graph can point at the wrong value. `scripts/smoke.mjs` works around both.

ESM (`import`) and CommonJS (`require`) are both published, with hand written TypeScript types for each.

## Why not X?

Answers from each package on cases where libraries disagree, produced by `bench/correctness.mjs`. Expected answers follow deepkoi loose mode; bold marks an answer that differs.

| case | expected | deepkoi | node:util | dequal 2.0.3 | fast-deep-equal/es6 3.1.3 | lodash.isequal 4.5.0 |
| --- | --- | --- | --- | --- | --- | --- |
| Map, object keys in other order | equal | equal | equal | equal | **not equal** | equal |
| Set of objects, other order | equal | equal | equal | equal | **not equal** | equal |
| Float64Array [NaN] vs [NaN] | equal | equal | equal | **not equal** | **not equal** | equal |
| ArrayBuffer, different bytes | not equal | not equal | not equal | not equal | **equal** | not equal |
| DataView, different bytes | not equal | not equal | not equal | not equal | **hangs** | not equal |
| Error, different message | not equal | not equal | not equal | **equal** | not equal | not equal |
| Error, different cause | not equal | not equal | not equal | **equal** | **equal** | **equal** |
| new Number(1) vs new Number(2) | not equal | not equal | not equal | **equal** | not equal | not equal |
| circular, equal | equal | equal | equal | **stack overflow** | **stack overflow** | equal |
| class instance vs its structuredClone | equal | equal | **not equal** | **not equal** | **not equal** | **not equal** |
| sparse [ , 1] vs [undefined, 1] | equal | equal | **not equal** | equal | equal | equal |
| two different WeakMaps | not equal | not equal | not equal | **equal** | **equal** | not equal |

The full table has 22 cases; the ones where everyone agrees are left out here. The class instance row is a choice, not a bug in the others: node:util and lodash compare prototypes there, like deepkoi `strictEqual`.

- **node:util `isDeepStrictEqual`**: excellent and built in, but Node only, no diff path, and a few rules that differ from `structuredClone` (listed above).
- **dequal**: tiny and very fast on plain data. Skips error messages and causes, boxed values and cycles.
- **fast-deep-equal**: fast on JSON shaped data. Maps and Sets are compared in insertion order, and binary data needs care.
- **lodash.isequal**: thorough, but larger, and it ignores `Error` causes.

## FAQ

**Why does `equal()` say a class instance equals a plain object?**
Loose mode follows `structuredClone`, and a copy of a class instance is a plain object. Use `strictEqual`, or pass `{ prototypes: true }`, when the class matters.

**Why are `[s, s]` and two equal copies different in `strictEqual`?**
In the first array both slots hold the same object, so changing one changes the other. `structuredClone` keeps that sharing and `strictEqual` checks it. Pass `{ topology: false }` to turn it off.

**Is it safe with circular data?**
Yes. Cycles of any length finish, in both modes and in `diff`.

**How do I deep compare two objects in Node.js without dependencies?**
Install deepkoi, which has zero runtime dependencies, and call `equal(a, b)`. `util.isDeepStrictEqual` also works in Node; the table above lists where the two answer differently.

**Why are functions and Promises compared by reference?**
There is nothing inside them that can be compared reliably, and `structuredClone` refuses them too.

**Does it work in the browser?**
Yes. It uses no Node APIs (it only takes a faster path through `Buffer.compare` when `Buffer` exists).

## Website

The landing page in `docs/` is generated by `npm run site` from `site/`. It is built with [Monsoon](https://github.com/kwy404/monsoon), [Voodoo.js](https://github.com/kwy404/Voodoo.js) and [glyphfox](https://github.com/kwy404/glyphfox).

## License

[MIT](LICENSE), copyright 2026 Alexandre Kohler
