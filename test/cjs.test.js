import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as esm from '../src/index.js';

const require = createRequire(import.meta.url);

test('the CommonJS build exposes the same API', () => {
  const cjs = require('../dist/index.cjs');
  assert.deepEqual(Object.keys(cjs).sort(), Object.keys(esm).sort());
  const s = {};
  assert.equal(cjs.equal(new Map([[{ a: 1 }, 1]]), new Map([[{ a: 1 }, 1]])), true);
  assert.equal(cjs.strictEqual([s, s], [{}, {}]), false);
  assert.equal(cjs.diff({ a: 1 }, { a: 2 }).message, '$.a: 1 differs from 2');
});

test('the package resolves through its exports map', async () => {
  const viaRequire = require('deepkoi');
  const viaImport = await import('deepkoi');
  assert.equal(typeof viaRequire.equal, 'function');
  assert.equal(viaImport.equal, esm.equal);
});
