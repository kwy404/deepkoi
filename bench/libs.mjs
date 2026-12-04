// Loads the comparison libraries. They are not dependencies of deepkoi:
// install them in any folder and point DEEPKOI_BENCH_DEPS at it, e.g.
//   mkdir ../bench-deps && cd ../bench-deps && npm i dequal fast-deep-equal lodash.isequal
//   DEEPKOI_BENCH_DEPS=../bench-deps npm run bench
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { isMainThread } from 'node:worker_threads';
import { equal, strictEqual } from '../src/index.js';

export function loadLibs() {
  const libs = [
    { name: 'deepkoi equal', fn: equal },
    { name: 'deepkoi strictEqual', fn: strictEqual },
    { name: 'node:util isDeepStrictEqual', fn: isDeepStrictEqual },
  ];
  const dir = process.env.DEEPKOI_BENCH_DEPS;
  if (!dir) {
    if (isMainThread) console.error('DEEPKOI_BENCH_DEPS not set: comparing with node:util only');
    return libs;
  }
  const req = createRequire(resolve(dir, 'package.json'));
  const version = (p) => req(p + '/package.json').version;
  const tryAdd = (name, load) => {
    try {
      libs.push({ name, fn: load() });
    } catch (err) {
      console.error('skipping ' + name + ': ' + err.message);
    }
  };
  tryAdd('dequal ' + safe(() => version('dequal')), () => req('dequal').dequal);
  tryAdd('fast-deep-equal/es6 ' + safe(() => version('fast-deep-equal')), () => req('fast-deep-equal/es6'));
  tryAdd('lodash.isequal ' + safe(() => version('lodash.isequal')), () => req('lodash.isequal'));
  return libs;
}

function safe(fn) {
  try {
    return fn();
  } catch {
    return '?';
  }
}
