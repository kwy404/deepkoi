// Property style tests: random structures and their structuredClone copies
// must be equal, and a copy with one mutation must not be.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { equal, strictEqual, diff } from '../src/index.js';
import { makeGenerator, mutate } from './helpers/random.js';

const RUNS = 3000;

test('random values equal their structuredClone copy (loose and strict)', () => {
  const gen = makeGenerator(0xc0ffee);
  for (let i = 0; i < RUNS; i++) {
    const v = gen.value();
    const copy = structuredClone(v);
    assert.ok(equal(v, copy), 'loose #' + i);
    // Plain data keeps every strict detail through a clone: prototypes,
    // -0, holes, symbols (none generated) and the sharing structure.
    assert.ok(strictEqual(v, copy), 'strict #' + i);
    assert.equal(diff(v, copy), undefined);
    assert.equal(diff(v, copy, { strict: true }), undefined);
  }
});

test('a clone of a clone is still equal, in both directions', () => {
  const gen = makeGenerator(42);
  for (let i = 0; i < 300; i++) {
    const v = gen.value();
    const a = structuredClone(v);
    const b = structuredClone(a);
    assert.ok(equal(b, v) && equal(v, b) && strictEqual(a, b) && strictEqual(b, a));
  }
});

test('a mutated copy is unequal and diff reports it', () => {
  const gen = makeGenerator(7);
  let mutated = 0;
  for (let i = 0; i < RUNS; i++) {
    const v = gen.value();
    const copy = structuredClone(v);
    if (!mutate(copy, gen.r)) continue;
    mutated++;
    assert.equal(equal(v, copy), false, 'loose #' + i);
    assert.equal(equal(copy, v), false, 'loose reversed #' + i);
    assert.equal(strictEqual(v, copy), false, 'strict #' + i);
    const d = diff(v, copy);
    assert.ok(d, 'diff #' + i);
    assert.ok(Array.isArray(d.path) && typeof d.message === 'string');
  }
  assert.ok(mutated > RUNS / 2, 'enough structures were mutable: ' + mutated);
});

test('equality is symmetric on random pairs', () => {
  const gen = makeGenerator(99, { maxDepth: 2 });
  for (let i = 0; i < 2000; i++) {
    const a = gen.value();
    const b = gen.r.chance(0.5) ? gen.value() : structuredClone(a);
    assert.equal(equal(a, b), equal(b, a));
    assert.equal(strictEqual(a, b), strictEqual(b, a));
    assert.equal(diff(a, b) === undefined, equal(a, b));
  }
});
