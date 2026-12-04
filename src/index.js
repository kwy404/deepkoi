/**
 * deepkoi: deep equality for everything structuredClone can copy.
 *
 * One recursive comparison powers equal, strictEqual and diff. In diff mode
 * the same walk records the failing path while it unwinds, so the fast
 * boolean path pays nothing for it.
 *
 * @module deepkoi
 */

const ObjectProto = Object.prototype;
const getProto = Object.getPrototypeOf;
const objectKeys = Object.keys;
const ownSymbols = Object.getOwnPropertySymbols;
const isArray = Array.isArray;
const toTag = ObjectProto.toString;
const hasOwn = ObjectProto.hasOwnProperty;
const isEnum = ObjectProto.propertyIsEnumerable;
const isView = ArrayBuffer.isView;

/** @param {object} proto @param {string} key */
const getter = (proto, key) => /** @type {Function} */ (Object.getOwnPropertyDescriptor(proto, key).get);

// Brand checked accessors: they work across realms, ignore overridden
// methods on subclasses, and throw on objects that only fake a tag.
const dateTime = Date.prototype.getTime;
const regexSource = getter(RegExp.prototype, 'source');
const regexFlags = getter(RegExp.prototype, 'flags');
const MapProto = Map.prototype;
const SetProto = Set.prototype;
const mapSize = getter(Map.prototype, 'size');
const mapHas = Map.prototype.has;
const mapGet = Map.prototype.get;
const mapKeys = Map.prototype.keys;
const setSize = getter(Set.prototype, 'size');
const setHas = Set.prototype.has;
const setValues = Set.prototype.values;
const bufferLength = getter(ArrayBuffer.prototype, 'byteLength');
const numberValue = Number.prototype.valueOf;
const stringValue = String.prototype.valueOf;
const booleanValue = Boolean.prototype.valueOf;
const symbolValue = Symbol.prototype.valueOf;
const bigintValue = typeof BigInt === 'function' ? BigInt.prototype.valueOf : undefined;

// The names structuredClone keeps (HTML, StructuredSerializeInternal). Any
// other name is serialized as "Error".
const ERROR_NAMES = new Set(['Error', 'EvalError', 'RangeError', 'ReferenceError', 'SyntaxError', 'TypeError', 'URIError']);

const USED = {};

/** @type {any} */
const NativeBuffer = (() => {
  const B = /** @type {any} */ (globalThis).Buffer;
  return typeof B === 'function' && typeof B.compare === 'function' ? B : null;
})();

/**
 * @typedef {import('../index.d.ts').EqualOptions} EqualOptions
 * @typedef {import('../index.d.ts').PathSegment} PathSegment
 * @typedef {import('../index.d.ts').Difference} Difference
 */

/**
 * Internal comparison state.
 * @typedef {object} Ctx
 * @property {boolean} strict
 * @property {boolean} signedZero
 * @property {boolean} symbols
 * @property {boolean} holes
 * @property {boolean} topology
 * @property {boolean} prototypes
 * @property {boolean} lastIndex
 * @property {boolean} trace
 * @property {boolean} fast
 * @property {boolean} slow
 * @property {boolean} busy
 * @property {number} depth
 * @property {object[]} sa
 * @property {object[]} sb
 * @property {Map<object, object>} ab
 * @property {Map<object, object>} ba
 * @property {object[]} log
 * @property {PathSegment[]} path
 * @property {string} reason
 * @property {unknown} a
 * @property {unknown} b
 */

/**
 * @param {EqualOptions | undefined} options
 * @param {boolean} strictDefault
 * @returns {Ctx}
 */
function makeCtx(options, strictDefault) {
  if (options !== undefined && (typeof options !== 'object' || options === null)) {
    throw new TypeError('deepkoi: options must be an object or undefined');
  }
  const o = options || {};
  const strict = pick(o.strict, strictDefault);
  const signedZero = pick(o.signedZero, strict);
  const topology = pick(o.topology, strict);
  return {
    strict,
    signedZero,
    symbols: pick(o.symbols, strict),
    holes: pick(o.holes, strict),
    topology,
    prototypes: pick(o.prototypes, strict),
    lastIndex: pick(o.lastIndex, false),
    // Loose key checks (turned off while tracing a diff).
    fast: !strict,
    // Identical values still need a closer look: -0 or shared references.
    slow: signedZero || topology,
    trace: false,
    busy: false,
    depth: 0,
    sa: [],
    sb: [],
    ab: new Map(),
    ba: new Map(),
    log: [],
    path: [],
    reason: '',
    a: undefined,
    b: undefined,
  };
}

/** @param {unknown} v @param {boolean} fallback */
const pick = (v, fallback) => (v === undefined ? fallback : !!v);

const LOOSE = makeCtx(undefined, false);
const STRICT = makeCtx(undefined, true);

/**
 * @param {EqualOptions | undefined} options
 * @param {boolean} strictDefault
 * @returns {Ctx}
 */
function acquire(options, strictDefault) {
  if (options === undefined) {
    const shared = strictDefault ? STRICT : LOOSE;
    // A getter may call back into deepkoi while a comparison runs: give the
    // nested call its own state instead of sharing the cached one.
    if (!shared.busy) return shared;
  }
  return makeCtx(options, strictDefault);
}

/** @param {Ctx} c */
function reset(c) {
  c.busy = false;
  c.trace = false;
  c.depth = 0;
  c.sa.length = 0;
  c.sb.length = 0;
  if (c.log.length) {
    c.ab.clear();
    c.ba.clear();
    c.log.length = 0;
  }
  c.path = [];
  c.a = c.b = undefined;
}

/**
 * Records why a comparison failed (diff mode only) and returns false.
 * @param {Ctx} c @param {string} reason @param {unknown} a @param {unknown} b
 * @returns {false}
 */
function no(c, reason, a, b) {
  if (c.trace) {
    c.reason = reason;
    c.a = a;
    c.b = b;
  }
  return false;
}

/**
 * Adds a path segment while a failure unwinds (diff mode only).
 * @param {Ctx} c @param {PathSegment} segment
 * @returns {false}
 */
function at(c, segment) {
  if (c.trace) c.path.push(segment);
  return false;
}

/** @param {unknown} v @returns {v is object} */
const isObject = (v) => typeof v === 'object' && v !== null;

/**
 * Primitive comparison: Object.is for NaN, +0 and -0 equal unless signedZero.
 * @param {unknown} a @param {unknown} b @param {Ctx} c
 */
function samePrimitive(a, b, c) {
  if (a === b) return a !== 0 || !c.signedZero || 1 / /** @type {number} */ (a) === 1 / /** @type {number} */ (b);
  return a !== a && b !== b;
}

/**
 * @param {unknown} a @param {unknown} b @param {Ctx} c
 * @returns {boolean}
 */
function eq(a, b, c) {
  if (a === b) {
    if (typeof a === 'object' && a !== null) return c.topology ? enter(a, /** @type {object} */ (b), c) : true;
    if (a === 0 && c.signedZero && 1 / a !== 1 / /** @type {number} */ (b)) return no(c, 'value', a, b);
    return true;
  }
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    if (a !== a && b !== b) return true;
    return no(c, typeof a === typeof b ? (typeof a === 'function' ? 'reference' : 'value') : 'type', a, b);
  }
  return enter(a, b, c);
}

/**
 * Cycle and shared reference bookkeeping around compare().
 * @param {object} a @param {object} b @param {Ctx} c
 */
function enter(a, b, c) {
  if (c.topology) {
    // Structure aware: objects must pair up one to one, so a value shared
    // in one graph must be shared in the same places in the other.
    const ma = c.ab.get(a);
    const mb = c.ba.get(b);
    if (ma !== undefined || mb !== undefined) {
      return ma === b && mb === a ? true : no(c, 'topology', a, b);
    }
    c.ab.set(a, b);
    c.ba.set(b, a);
    c.log.push(a);
    return compare(a, b, c);
  }
  // Coinductive cycle handling: a pair already being compared further up
  // the current path is assumed equal. Every infinite descent revisits a
  // pair, so the first few levels skip the bookkeeping (cheap for shallow
  // data) and the cost of a cycle is at most a few extra levels.
  const depth = c.depth;
  if (depth < 4) {
    c.depth = depth + 1;
    const r = compare(a, b, c);
    c.depth = depth;
    return r;
  }
  const sa = c.sa;
  const sb = c.sb;
  const n = sa.length;
  for (let i = n - 1; i >= 0; i--) if (sa[i] === a && sb[i] === b) return true;
  sa.push(a);
  sb.push(b);
  const r = compare(a, b, c);
  sa.length = n;
  sb.length = n;
  return r;
}

/**
 * @param {object} a @param {object} b @param {Ctx} c
 * @returns {boolean}
 */
function compare(a, b, c) {
  const pa = getProto(a);
  const pb = getProto(b);
  if (pa !== pb && c.prototypes) return no(c, 'prototype', a, b);
  if (isArray(a)) return isArray(b) ? compareArrays(a, b, c) : no(c, 'type', a, b);
  if (isArray(b)) return no(c, 'type', a, b);
  if ((pa === ObjectProto || pa === null) && (pb === ObjectProto || pb === null)) return compareKeys(a, b, c);
  // Map and Set prototypes carry their own toStringTag, so this shortcut
  // gives the same answer as Object.prototype.toString, only faster.
  let tag = pa === pb ? (pa === MapProto ? '[object Map]' : pa === SetProto ? '[object Set]' : '') : '';
  if (tag === '') {
    tag = toTag.call(a);
    if (tag !== toTag.call(b)) return no(c, 'type', a, b);
  }
  switch (tag) {
    case '[object Object]':
    case '[object Arguments]':
      return compareKeys(a, b, c);
    case '[object Date]':
      return samePrimitive(dateTime.call(a), dateTime.call(b), STRICT_NAN) || no(c, 'value', a, b);
    case '[object RegExp]':
      return (
        (regexSource.call(a) === regexSource.call(b) &&
          regexFlags.call(a) === regexFlags.call(b) &&
          (!c.lastIndex || samePrimitive(/** @type {RegExp} */ (a).lastIndex, /** @type {RegExp} */ (b).lastIndex, c))) ||
        no(c, 'value', a, b)
      );
    case '[object Map]':
      return compareMaps(/** @type {Map<unknown, unknown>} */ (a), /** @type {Map<unknown, unknown>} */ (b), c);
    case '[object Set]':
      return compareSets(/** @type {Set<unknown>} */ (a), /** @type {Set<unknown>} */ (b), c);
    case '[object Error]':
      return compareErrors(/** @type {Error} */ (a), /** @type {Error} */ (b), c, !c.strict);
    case '[object DOMException]':
      return compareErrors(/** @type {Error} */ (a), /** @type {Error} */ (b), c, false);
    case '[object Number]':
      return samePrimitive(numberValue.call(a), numberValue.call(b), c) || no(c, 'value', a, b);
    case '[object String]':
      return stringValue.call(a) === stringValue.call(b) || no(c, 'value', a, b);
    case '[object Boolean]':
      return booleanValue.call(a) === booleanValue.call(b) || no(c, 'value', a, b);
    case '[object BigInt]':
      return /** @type {Function} */ (bigintValue).call(a) === /** @type {Function} */ (bigintValue).call(b) || no(c, 'value', a, b);
    case '[object Symbol]':
      return symbolValue.call(a) === symbolValue.call(b) || no(c, 'value', a, b);
    case '[object URL]':
      return String(a) === String(b) || no(c, 'value', a, b);
    case '[object ArrayBuffer]':
    case '[object SharedArrayBuffer]':
      return compareBuffers(/** @type {ArrayBuffer} */ (a), /** @type {ArrayBuffer} */ (b), c, tag);
  }
  if (isView(a) && isView(b)) return compareViews(/** @type {ArrayBufferView} */ (a), /** @type {ArrayBufferView} */ (b), c, tag);
  // Functions, Promise, WeakMap, WeakSet, WeakRef, Blob, iterators and any
  // other host object: nothing comparable is reachable, so only identity
  // counts (and identical references never get here).
  return no(c, 'reference', a, b);
}

/** Date values compare with Object.is on NaN but ignore the sign option. */
const STRICT_NAN = /** @type {Ctx} */ (/** @type {unknown} */ ({ signedZero: false }));

/**
 * @param {unknown[]} a @param {unknown[]} b @param {Ctx} c
 */
function compareArrays(a, b, c) {
  const n = a.length;
  const nb = b.length;
  if (n !== nb && !c.trace) return false;
  const m = n < nb ? n : nb;
  const holes = c.holes;
  for (let i = 0; i < m; i++) {
    if (holes && (i in a) !== (i in b)) {
      no(c, 'hole', i in a ? a[i] : undefined, i in b ? b[i] : undefined);
      return at(c, i);
    }
    const x = a[i];
    const y = b[i];
    if ((x !== y || c.slow) && !eq(x, y, c)) return at(c, i);
  }
  if (n !== nb) return no(c, 'length', n, nb);
  if (c.strict && !compareExtraKeys(a, b, c)) return false;
  return !c.symbols || compareSymbols(a, b, c);
}

/** @param {string} k */
const isIndex = (k) => {
  const n = +k;
  return n >>> 0 === n && n !== 4294967295 && String(n) === k;
};

/**
 * Non index own enumerable string keys of two arrays.
 * @param {unknown[]} a @param {unknown[]} b @param {Ctx} c
 */
function compareExtraKeys(a, b, c) {
  const ea = extraKeys(a);
  const eb = extraKeys(b);
  return (ea.length === 0 && eb.length === 0) || compareKeyList(a, b, ea, eb, c);
}

/**
 * Own keys come back with array indices first, so when the last key is an
 * index there is nothing else to look at.
 * @param {unknown[]} a
 * @returns {string[]}
 */
function extraKeys(a) {
  const keys = objectKeys(a);
  const n = keys.length;
  return n === 0 || isIndex(keys[n - 1]) ? [] : keys.filter((k) => !isIndex(k));
}

/**
 * Own enumerable string keys (and symbols when enabled).
 * @param {object} a @param {object} b @param {Ctx} c
 */
function compareKeys(a, b, c) {
  if (c.fast) {
    // Loose fast path (see README, "Key checks"): own keys both ways and an
    // equal count, using hasOwnProperty, which is about twice as fast as
    // propertyIsEnumerable in current engines.
    let n = 0;
    for (const k in a) {
      if (hasOwn.call(a, k)) {
        n++;
        const x = /** @type {any} */ (a)[k];
        const y = /** @type {any} */ (b)[k];
        if ((x !== y || c.slow) && !eq(x, y, c)) return false;
        if (!hasOwn.call(b, k)) return false;
      }
    }
    let m = 0;
    for (const k in b) if (hasOwn.call(b, k) && (++m > n || !hasOwn.call(a, k))) return false;
    return m === n && (!c.symbols || compareSymbols(a, b, c));
  }
  const ka = objectKeys(a);
  const kb = objectKeys(b);
  if (ka.length !== kb.length && !c.trace) return false;
  return compareKeyList(a, b, ka, kb, c) && (!c.symbols || compareSymbols(a, b, c));
}

/**
 * @param {any} a @param {any} b
 * @param {PropertyKey[]} ka @param {PropertyKey[]} kb @param {Ctx} c
 */
function compareKeyList(a, b, ka, kb, c) {
  for (let i = 0; i < ka.length; i++) {
    const k = ka[i];
    if (!isEnum.call(b, k)) {
      no(c, 'missing', a[k], undefined);
      return at(c, k);
    }
    if (!eq(a[k], b[k], c)) return at(c, k);
  }
  if (ka.length !== kb.length) {
    for (let i = 0; i < kb.length; i++) {
      const k = kb[i];
      if (!isEnum.call(a, k)) {
        no(c, 'extra', undefined, b[k]);
        return at(c, k);
      }
    }
  }
  return true;
}

/** @param {object} o */
const enumSymbols = (o) => ownSymbols(o).filter((s) => isEnum.call(o, s));

/** @param {object} a @param {object} b @param {Ctx} c */
function compareSymbols(a, b, c) {
  if (ownSymbols(a).length === 0 && ownSymbols(b).length === 0) return true;
  return compareKeyList(a, b, enumSymbols(a), enumSymbols(b), c);
}

/**
 * Undo topology pairings made by a failed trial match.
 * @param {Ctx} c @param {number} mark
 */
function rollback(c, mark) {
  const log = c.log;
  for (let i = log.length - 1; i >= mark; i--) {
    const k = log[i];
    c.ba.delete(/** @type {object} */ (c.ab.get(k)));
    c.ab.delete(k);
  }
  log.length = mark;
}

/**
 * Finds an unused candidate deeply equal to item (and, for maps, with an
 * equal value). Diff tracing is paused because failed trials are expected.
 * @param {unknown} item @param {unknown[]} cand @param {Ctx} c
 * @param {((j: number) => boolean) | null} extra
 */
function matchOne(item, cand, c, extra) {
  const trace = c.trace;
  c.trace = false;
  let found = -1;
  for (let j = 0; j < cand.length; j++) {
    const other = cand[j];
    if (other === USED) continue;
    const mark = c.log.length;
    if (eq(item, other, c) && (extra === null || extra(j))) {
      found = j;
      break;
    }
    rollback(c, mark);
  }
  c.trace = trace;
  if (found >= 0) cand[found] = USED;
  return found;
}

/**
 * Maps: entries are matched by key identity (SameValueZero) first. Object
 * keys left over are paired by deep equality of key and value, which costs
 * O(n * m) on the leftovers only.
 * @param {Map<unknown, unknown>} a @param {Map<unknown, unknown>} b @param {Ctx} c
 */
function compareMaps(a, b, c) {
  const size = mapSize.call(a);
  if (size !== mapSize.call(b)) return no(c, 'size', size, mapSize.call(b));
  /** @type {unknown[] | null} */
  let pending = null;
  /** @type {unknown[] | null} */
  let reopened = null;
  for (const k of mapKeys.call(a)) {
    const v = mapGet.call(a, k);
    if (mapHas.call(b, k)) {
      if (!isObject(k) || c.topology) {
        if (c.topology && isObject(k) && !eq(k, k, c)) return at(c, { mapKey: k });
        if (!eq(v, mapGet.call(b, k), c)) return at(c, { mapKey: k });
        continue;
      }
      // Loose mode is purely structural: an object key shared by both maps
      // whose values differ may still pair with another deep equal key.
      if (quiet(v, mapGet.call(b, k), c)) continue;
      (reopened || (reopened = [])).push(k);
      (pending || (pending = [])).push(k);
    } else if (isObject(k)) {
      (pending || (pending = [])).push(k);
    } else {
      return no(c, 'entry', k, undefined);
    }
  }
  if (pending !== null) {
    /** @type {unknown[]} */
    const cand = reopened === null ? [] : reopened.slice();
    for (const k of mapKeys.call(b)) if (isObject(k) && !mapHas.call(a, k)) cand.push(k);
    const keysB = cand.slice();
    for (const k of pending) {
      const va = mapGet.call(a, k);
      const j = matchOne(k, cand, c, (i) => eq(va, mapGet.call(b, keysB[i]), c));
      if (j < 0) {
        if (mapHas.call(b, k)) return eq(va, mapGet.call(b, k), c) || at(c, { mapKey: k });
        return no(c, 'entry', k, undefined);
      }
    }
  }
  return true;
}

/**
 * eq() without recording a diff path.
 * @param {unknown} a @param {unknown} b @param {Ctx} c
 */
function quiet(a, b, c) {
  const trace = c.trace;
  c.trace = false;
  const r = eq(a, b, c);
  c.trace = trace;
  return r;
}

/**
 * Sets: members found by identity (SameValueZero) first, leftover object
 * members are paired by deep equality.
 * @param {Set<unknown>} a @param {Set<unknown>} b @param {Ctx} c
 */
function compareSets(a, b, c) {
  const size = setSize.call(a);
  if (size !== setSize.call(b)) return no(c, 'size', size, setSize.call(b));
  /** @type {unknown[] | null} */
  let pending = null;
  for (const v of setValues.call(a)) {
    if (setHas.call(b, v)) {
      if (c.topology && isObject(v) && !eq(v, v, c)) return no(c, 'topology', v, v);
    } else if (isObject(v)) {
      (pending || (pending = [])).push(v);
    } else {
      return no(c, 'member', v, undefined);
    }
  }
  if (pending !== null) {
    /** @type {unknown[]} */
    const cand = [];
    for (const v of setValues.call(b)) if (isObject(v) && !setHas.call(a, v)) cand.push(v);
    for (const v of pending) if (matchOne(v, cand, c, null) < 0) return no(c, 'member', v, undefined);
  }
  return true;
}

/** @param {unknown} name */
const cloneName = (name) => (typeof name === 'string' && ERROR_NAMES.has(name) ? name : 'Error');

/**
 * Errors: name, message and cause, the fields structuredClone keeps. In
 * loose mode the name is normalized the way structuredClone does it.
 * @param {any} a @param {any} b @param {Ctx} c @param {boolean} normalize
 */
function compareErrors(a, b, c, normalize) {
  if (normalize ? cloneName(a.name) !== cloneName(b.name) : !eq(a.name, b.name, c)) {
    if (normalize) no(c, 'value', a.name, b.name);
    return at(c, 'name');
  }
  if (!eq(a.message, b.message, c)) return at(c, 'message');
  if (!compareOwnField(a, b, 'cause', c)) return false;
  if (c.strict) {
    if (!compareOwnField(a, b, 'errors', c)) return false;
    return compareKeys(a, b, c);
  }
  return true;
}

/**
 * @param {any} a @param {any} b @param {string} key @param {Ctx} c
 */
function compareOwnField(a, b, key, c) {
  const ha = hasOwn.call(a, key);
  if (ha !== hasOwn.call(b, key)) {
    no(c, ha ? 'missing' : 'extra', ha ? a[key] : undefined, ha ? undefined : b[key]);
    return at(c, key);
  }
  return !ha || eq(a[key], b[key], c) || at(c, key);
}

/**
 * @param {ArrayBuffer} a @param {ArrayBuffer} b @param {Ctx} c @param {string} tag
 */
function compareBuffers(a, b, c, tag) {
  const len = tag === '[object ArrayBuffer]' ? bufferLength : getter(SharedArrayBuffer.prototype, 'byteLength');
  const n = len.call(a);
  if (n !== len.call(b)) return no(c, 'length', n, len.call(b));
  if (n === 0) return true;
  if (c.strict && (a.resizable !== b.resizable || a.maxByteLength !== b.maxByteLength)) {
    return no(c, 'value', a, b);
  }
  const i = firstByteDiff(new Uint8Array(a), new Uint8Array(b));
  if (i < 0) return true;
  no(c, 'bytes', new Uint8Array(a)[i], new Uint8Array(b)[i]);
  return at(c, i);
}

/**
 * Typed arrays and DataView: same kind, same visible bytes. Floats are
 * compared by bit pattern, so NaN equals the same NaN and -0 differs from 0.
 * @param {any} a @param {any} b @param {Ctx} c @param {string} tag
 */
function compareViews(a, b, c, tag) {
  const isDataView = tag === '[object DataView]';
  const la = isDataView ? a.byteLength : a.length;
  const lb = isDataView ? b.byteLength : b.length;
  if (la !== lb) return no(c, 'length', la, lb);
  if (la === 0) return true;
  const ua = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  const ub = new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
  const i = firstByteDiff(ua, ub);
  if (i < 0) return true;
  if (isDataView) {
    no(c, 'bytes', ua[i], ub[i]);
    return at(c, i);
  }
  const index = Math.floor(i / a.BYTES_PER_ELEMENT);
  no(c, 'bytes', a[index], b[index]);
  return at(c, index);
}

/**
 * Index of the first differing byte, or -1. Compares 32 bit words when
 * both views are aligned.
 * @param {Uint8Array} ua @param {Uint8Array} ub
 */
function firstByteDiff(ua, ub) {
  const n = ua.length;
  // Native comparison where available (Node, Bun, Deno): only used to
  // confirm equality, the index still comes from the loop below.
  if (n >= 512 && NativeBuffer !== null && NativeBuffer.compare(ua, ub) === 0) return -1;
  let i = 0;
  if (n >= 32 && (ua.byteOffset & 3) === 0 && (ub.byteOffset & 3) === 0) {
    const words = n >>> 2;
    const wa = new Uint32Array(ua.buffer, ua.byteOffset, words);
    const wb = new Uint32Array(ub.buffer, ub.byteOffset, words);
    while (i < words && wa[i] === wb[i]) i++;
    i <<= 2;
  }
  for (; i < n; i++) if (ua[i] !== ub[i]) return i;
  return -1;
}

/**
 * @param {unknown} a @param {unknown} b @param {Ctx} c
 */
function run(a, b, c) {
  c.busy = true;
  try {
    return eq(a, b, c);
  } finally {
    reset(c);
  }
}

/**
 * Deep equality with structuredClone semantics. By default (loose mode)
 * `equal(x, structuredClone(x))` is true for every value structuredClone
 * accepts: prototypes, symbol keys, the sign of zero, array holes and
 * reference sharing are ignored unless enabled through options.
 *
 * @param {unknown} a
 * @param {unknown} b
 * @param {EqualOptions} [options]
 * @returns {boolean}
 * @throws {TypeError} when options is not an object.
 */
export function equal(a, b, options) {
  if (a === b && options === undefined) return true;
  return run(a, b, acquire(options, false));
}

/**
 * Strict deep equality: like {@link equal} with every option of
 * {@link EqualOptions} switched on by default (except lastIndex): same
 * prototypes, -0 differs from 0, enumerable symbol keys, holes differ from
 * undefined, shared references must have the same shape, and extra own
 * properties on arrays and errors count.
 *
 * @param {unknown} a
 * @param {unknown} b
 * @param {EqualOptions} [options]
 * @returns {boolean}
 * @throws {TypeError} when options is not an object.
 */
export function strictEqual(a, b, options) {
  if (a === b && options === undefined && a !== 0) return true;
  return run(a, b, acquire(options, true));
}

/**
 * Finds the first difference between two values, in the order the
 * comparison visits them. Returns undefined when the values are equal.
 * Uses loose mode unless `options.strict` is true.
 *
 * @param {unknown} a
 * @param {unknown} b
 * @param {EqualOptions} [options]
 * @returns {Difference | undefined}
 * @throws {TypeError} when options is not an object.
 */
export function diff(a, b, options) {
  const c = makeCtx(options, false);
  c.trace = true;
  c.fast = false;
  if (eq(a, b, c)) return undefined;
  const path = c.path.reverse();
  const result = { path, reason: /** @type {Difference['reason']} */ (c.reason || 'value'), a: c.a, b: c.b, message: '' };
  result.message = formatPath(path) + ': ' + explain(result);
  return result;
}

const IDENT = /^[A-Za-z_$][\w$]*$/;

/**
 * Formats a diff path as a readable accessor chain such as
 * `$.users[2].tags` or `$.cache.get("key").value`.
 *
 * @param {readonly PathSegment[]} path
 * @returns {string}
 * @throws {TypeError} when path is not an array.
 */
export function formatPath(path) {
  if (!isArray(path)) throw new TypeError('deepkoi: formatPath expects an array');
  let out = '$';
  for (const seg of path) {
    if (typeof seg === 'number') out += '[' + seg + ']';
    else if (typeof seg === 'symbol') out += '[' + String(seg) + ']';
    else if (typeof seg === 'string') out += IDENT.test(seg) ? '.' + seg : '[' + JSON.stringify(seg) + ']';
    else out += '.get(' + preview(seg.mapKey) + ')';
  }
  return out;
}

/** @param {Difference} d */
function explain(d) {
  switch (d.reason) {
    case 'type':
      return 'type ' + kind(d.a) + ' differs from ' + kind(d.b);
    case 'prototype':
      return 'prototypes differ (' + kind(d.a) + ' vs ' + kind(d.b) + ')';
    case 'missing':
      return 'only the left side has this key';
    case 'extra':
      return 'only the right side has this key';
    case 'hole':
      return 'array hole on one side only';
    case 'length':
      return 'length ' + d.a + ' differs from ' + d.b;
    case 'size':
      return 'size ' + d.a + ' differs from ' + d.b;
    case 'entry':
      return 'no matching entry for key ' + preview(d.a);
    case 'member':
      return 'no matching member for ' + preview(d.a);
    case 'topology':
      return 'shared references are arranged differently';
    case 'reference':
      return 'different references (' + kind(d.a) + ', compared by identity)';
    default:
      return preview(d.a) + ' differs from ' + preview(d.b);
  }
}

/** @param {unknown} v */
function kind(v) {
  if (v === null) return 'null';
  if (typeof v !== 'object') return typeof v;
  const tag = toTag.call(v).slice(8, -1);
  const proto = getProto(v);
  if (proto === null) return 'Object(null prototype)';
  const ctor = proto && hasOwn.call(proto, 'constructor') ? proto.constructor : null;
  return typeof ctor === 'function' && ctor.name ? ctor.name : tag;
}

/**
 * @param {unknown} v
 * @param {boolean} [nested]
 */
function preview(v, nested) {
  if (typeof v === 'string') return JSON.stringify(v.length > 40 ? v.slice(0, 37) + '...' : v);
  if (typeof v === 'bigint') return v + 'n';
  if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(v);
  if (typeof v === 'symbol' || typeof v !== 'object' || v === null) {
    return typeof v === 'function' ? '[Function ' + (v.name || 'anonymous') + ']' : String(v);
  }
  if (isArray(v)) return 'Array(' + v.length + ')';
  const name = kind(v);
  try {
    if (name === 'Date' || toTag.call(v) === '[object Date]') return 'Date(' + dateTime.call(v) + ')';
    if (toTag.call(v) === '[object Map]') return name + '(' + mapSize.call(v) + ')';
    if (toTag.call(v) === '[object Set]') return name + '(' + setSize.call(v) + ')';
    if (name === 'Object' && !nested) return shortObject(v);
  } catch {
    /* tag without the matching brand, or a throwing getter: fall through */
  }
  return name;
}

/**
 * A one line preview such as { id: 1, tags: Array(2) } for plain objects.
 * @param {object} v
 */
function shortObject(v) {
  const keys = Object.keys(v);
  if (keys.length === 0) return '{}';
  const parts = keys.slice(0, 3).map((k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)) + ': ' + preview(v[k], true));
  if (keys.length > 3) parts.push('...');
  return '{ ' + parts.join(', ') + ' }';
}
