// Seeded random structure generator for the property style tests.

/** mulberry32: small, fast, good enough for test data. */
export function rng(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (n) => Math.floor(next() * n);
  const pick = (list) => list[int(list.length)];
  return { next, int, pick, chance: (p) => next() < p };
}

const TYPED = [
  Int8Array,
  Uint8Array,
  Uint8ClampedArray,
  Int16Array,
  Uint16Array,
  Int32Array,
  Uint32Array,
  Float32Array,
  Float64Array,
  BigInt64Array,
  BigUint64Array,
];

const ERRORS = [Error, TypeError, RangeError, SyntaxError, ReferenceError, EvalError, URIError];

/**
 * Builds random values made only of things structuredClone copies.
 * Options:
 *   shared: reuse earlier objects (shared references)
 *   cycles: add back references to ancestors
 *   holes, negZero: include sparse arrays and -0
 */
export function makeGenerator(seed, opts = {}) {
  const r = rng(seed);
  const { shared = true, cycles = true, holes = true, negZero = true, maxDepth = 5 } = opts;
  const pool = [];
  let counter = 0;

  const primitive = () => {
    switch (r.int(12)) {
      case 0:
        return r.int(2000) - 1000;
      case 1:
        return r.next() * 1e6 - 5e5;
      case 2:
        return r.pick([NaN, Infinity, -Infinity, 0, negZero ? -0 : 0, Number.MAX_SAFE_INTEGER, Number.EPSILON]);
      case 3:
        return 's' + r.int(50);
      case 4:
        return r.pick(['', 'koi', 'café', '\ud83d', 'x'.repeat(r.int(30))]);
      case 5:
        return r.chance(0.5);
      case 6:
        return null;
      case 7:
        return undefined;
      case 8:
        return BigInt(r.int(1e6)) * (r.chance(0.5) ? -1n : 1n);
      default:
        return r.int(10);
    }
  };

  const typed = () => {
    const T = r.pick(TYPED);
    const n = r.int(40);
    const buf = new ArrayBuffer(n * T.BYTES_PER_ELEMENT + 8);
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.length; i++) bytes[i] = r.int(256);
    // Some views start at an offset inside a larger buffer.
    return r.chance(0.3) ? new T(buf, 8, n) : new T(buf, 0, n);
  };

  const value = (depth, ancestors) => {
    if (depth >= maxDepth || (depth > 0 && r.chance(0.3))) return primitive();
    if (shared && pool.length && r.chance(0.08)) return r.pick(pool);
    let out;
    switch (r.int(14)) {
      case 0:
      case 1:
      case 2: {
        out = {};
        const n = r.int(8);
        for (let i = 0; i < n; i++) out['k' + r.int(12)] = value(depth + 1, [...ancestors, out]);
        break;
      }
      case 3:
      case 4: {
        out = [];
        const n = r.int(8);
        for (let i = 0; i < n; i++) out.push(value(depth + 1, [...ancestors, out]));
        if (holes && r.chance(0.15)) out[out.length + 1] = 1; // leaves a hole
        break;
      }
      case 5: {
        out = new Map();
        const n = r.int(5);
        for (let i = 0; i < n; i++) {
          const key = r.chance(0.4) ? value(depth + 1, ancestors) : 'm' + r.int(20);
          out.set(key, value(depth + 1, [...ancestors, out]));
        }
        break;
      }
      case 6: {
        out = new Set();
        const n = r.int(5);
        for (let i = 0; i < n; i++) out.add(r.chance(0.5) ? value(depth + 1, [...ancestors, out]) : primitive());
        break;
      }
      case 7:
        out = new Date(r.chance(0.1) ? NaN : r.int(2e12));
        break;
      case 8:
        out = new RegExp(r.pick(['a+', '^x$', '[0-9]{2}', '\\d', '']), r.pick(['', 'g', 'gi', 'msu', 'y', 'd']));
        break;
      case 9:
        out = typed();
        break;
      case 10: {
        const t = typed();
        out = r.chance(0.5) ? new DataView(t.buffer, t.byteOffset, t.byteLength) : t.buffer.slice(0);
        break;
      }
      case 11: {
        const E = r.pick(ERRORS);
        out = r.chance(0.5) ? new E('msg' + r.int(9), { cause: value(depth + 1, ancestors) }) : new E('m' + r.int(9));
        break;
      }
      case 12:
        out = r.pick([Object(r.int(9)), Object('s' + r.int(9)), Object(r.chance(0.5)), Object(BigInt(r.int(9)))]);
        break;
      default:
        out = { id: ++counter };
    }
    pool.push(out);
    if (cycles && ancestors.length && r.chance(0.1) && Object.getPrototypeOf(out) === Object.prototype) {
      out.back = r.pick(ancestors);
    }
    return out;
  };

  return { value: () => value(0, []), r };
}

/** Every object reachable from v, each one once. */
export function reachable(v) {
  const seen = new Set();
  const walk = (x) => {
    if (typeof x !== 'object' || x === null || seen.has(x)) return;
    seen.add(x);
    if (x instanceof Map) {
      for (const [k, val] of x) {
        walk(k);
        walk(val);
      }
    } else if (x instanceof Set) {
      for (const val of x) walk(val);
    } else if (x instanceof Error) {
      if ('cause' in x) walk(x.cause);
    } else if (!ArrayBuffer.isView(x) && !(x instanceof ArrayBuffer)) {
      for (const k of Object.keys(x)) walk(x[k]);
    }
  };
  walk(v);
  return [...seen];
}

/**
 * Mutates one object reachable from v so that it can no longer be deep
 * equal to the original. Returns false when nothing mutable was found.
 */
export function mutate(v, r) {
  const objects = reachable(v).filter(
    (o) =>
      !(o instanceof RegExp) &&
      !(o instanceof Number || o instanceof String || o instanceof Boolean || o instanceof BigInt) &&
      !((ArrayBuffer.isView(o) || o instanceof ArrayBuffer) && o.byteLength === 0),
  );
  if (!objects.length) return false;
  const o = r.pick(objects);
  const fresh = 'mutated-' + r.int(1e9);
  if (o instanceof Map) o.set(fresh, 1);
  else if (o instanceof Set) o.add(fresh);
  else if (o instanceof Date) o.setTime(Number.isNaN(o.getTime()) ? 0 : o.getTime() + 1);
  else if (o instanceof Error) o.message += '!';
  else if (ArrayBuffer.isView(o) || o instanceof ArrayBuffer) {
    const bytes = o instanceof ArrayBuffer ? new Uint8Array(o) : new Uint8Array(o.buffer, o.byteOffset, o.byteLength);
    bytes[r.int(bytes.length)] ^= 1 << r.int(8);
  } else if (Array.isArray(o)) {
    if (o.length && r.chance(0.7)) o[r.int(o.length)] = fresh;
    else o.push(fresh);
  } else {
    const keys = Object.keys(o);
    if (keys.length && r.chance(0.4)) delete o[r.pick(keys)];
    else if (keys.length && r.chance(0.5)) o[r.pick(keys)] = fresh;
    else o[fresh] = 1;
  }
  return true;
}
