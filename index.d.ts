/**
 * Options shared by equal, strictEqual and diff. Every flag except
 * `lastIndex` defaults to the value of `strict`: off for `equal` and `diff`,
 * on for `strictEqual`.
 */
export interface EqualOptions {
  /** Switch every other flag on (true) or off (false) at once. */
  strict?: boolean;
  /** Treat -0 and +0 as different numbers (Object.is). */
  signedZero?: boolean;
  /** Compare own enumerable symbol keys of objects and arrays. */
  symbols?: boolean;
  /** Treat an array hole as different from an undefined element. */
  holes?: boolean;
  /**
   * Require the same sharing structure: an object referenced twice on one
   * side must be matched by one object referenced twice on the other.
   */
  topology?: boolean;
  /** Require the same prototype on both sides. */
  prototypes?: boolean;
  /** Compare RegExp lastIndex. Off by default, even in strict mode. */
  lastIndex?: boolean;
}

/**
 * One step of a diff path: an object key or symbol, an array or byte index,
 * or the key of a Map entry.
 */
export type PathSegment = string | number | symbol | { readonly mapKey: unknown };

/** Why two values differ, at the end of the path. */
export type DifferenceReason =
  /** Different kinds of value, such as a number and a string, or a Map and a Set. */
  | 'type'
  /** Different prototypes (strict mode or `prototypes: true`). */
  | 'prototype'
  /** Different primitive, boxed, Date, RegExp, URL or error field values. */
  | 'value'
  /** The key exists only on the left side. */
  | 'missing'
  /** The key exists only on the right side. */
  | 'extra'
  /** An array hole on one side only (`holes: true`). */
  | 'hole'
  /** Different array, typed array or buffer lengths. */
  | 'length'
  /** Different Map or Set sizes. */
  | 'size'
  /** A Map entry on the left has no matching entry on the right. */
  | 'entry'
  /** A Set member on the left has no matching member on the right. */
  | 'member'
  /** Different bytes in binary data. */
  | 'bytes'
  /** Shared references are arranged differently (`topology: true`). */
  | 'topology'
  /** Two different references to values compared by identity, such as functions. */
  | 'reference';

/** The first difference found by {@link diff}. */
export interface Difference {
  /** Where the difference is, from the root. */
  path: PathSegment[];
  /** Why the values differ. */
  reason: DifferenceReason;
  /**
   * Left side detail: the differing value, the missing key or member, or a
   * length or size.
   */
  a: unknown;
  /** Right side detail, like `a`. */
  b: unknown;
  /** A one line summary such as `$.users[1].name: "Ann" differs from "Bo"`. */
  message: string;
}

/**
 * Deep equality with structuredClone semantics. In this default loose mode
 * `equal(x, structuredClone(x))` is true for every value structuredClone
 * accepts.
 * @throws {TypeError} when options is not an object.
 */
export function equal(a: unknown, b: unknown, options?: EqualOptions): boolean;

/**
 * Deep equality with every strict flag on: same prototypes, -0 differs from
 * 0, symbol keys, holes, shared reference structure, extra properties on
 * arrays and errors.
 * @throws {TypeError} when options is not an object.
 */
export function strictEqual(a: unknown, b: unknown, options?: EqualOptions): boolean;

/**
 * The first difference between two values, or undefined when they are
 * equal. Loose mode unless `options.strict` is true.
 * @throws {TypeError} when options is not an object.
 */
export function diff(a: unknown, b: unknown, options?: EqualOptions): Difference | undefined;

/**
 * Formats a path as an accessor chain, for example `$.users[2].tags` or
 * `$.cache.get("key")`.
 * @throws {TypeError} when path is not an array.
 */
export function formatPath(path: readonly PathSegment[]): string;
