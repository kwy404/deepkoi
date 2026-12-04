// Correctness table: what each library answers on cases where deep equality
// libraries disagree. "expected" is the structuredClone based answer (loose).
// Each answer runs in its own worker with a time limit, because some
// libraries never return on some inputs.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { loadLibs } from './libs.mjs';

const cyc = () => {
  const o = { v: 1 };
  o.self = o;
  return o;
};
class Point {
  constructor(x) {
    this.x = x;
  }
}

/** [case, a, b, expected] */
const cases = [
  ['NaN vs NaN', NaN, NaN, true],
  ['{ a: undefined } vs {}', { a: undefined }, {}, false],
  ['[1, 2] vs { 0: 1, 1: 2, length: 2 }', [1, 2], { 0: 1, 1: 2, length: 2 }, false],
  ['Map, object keys in other order', new Map([[{ id: 1 }, 'a'], [{ id: 2 }, 'b']]), new Map([[{ id: 2 }, 'b'], [{ id: 1 }, 'a']]), true],
  ['Set of objects, other order', new Set([{ a: 1 }, { b: 2 }]), new Set([{ b: 2 }, { a: 1 }]), true],
  ['Set of objects, different', new Set([{ a: 1 }]), new Set([{ a: 2 }]), false],
  ['Date, different time', new Date(1), new Date(2), false],
  ['RegExp, different flags', /a/g, /a/i, false],
  ['Uint8Array, different bytes', new Uint8Array([1, 2]), new Uint8Array([1, 3]), false],
  ['Float64Array [NaN] vs [NaN]', new Float64Array([NaN]), new Float64Array([NaN]), true],
  ['ArrayBuffer, different bytes', new Uint8Array([1]).buffer, new Uint8Array([2]).buffer, false],
  ['DataView, different bytes', new DataView(new Uint8Array([1]).buffer), new DataView(new Uint8Array([2]).buffer), false],
  ['Error, different message', new Error('a'), new Error('b'), false],
  ['Error, different cause', new Error('a', { cause: 1 }), new Error('a', { cause: 2 }), false],
  ['TypeError vs RangeError', new TypeError('a'), new RangeError('a'), false],
  ['new Number(1) vs new Number(2)', new Number(1), new Number(2), false],
  ['new String("a") vs new String("b")', new String('a'), new String('b'), false],
  ['circular, equal', cyc(), cyc(), true],
  ['class instance vs its structuredClone', new Point(1), structuredClone(new Point(1)), true],
  ['sparse [ , 1] vs [undefined, 1]', [, 1], [undefined, 1], true],
  ['two different functions', () => 1, () => 1, false],
  ['two WeakMaps', new WeakMap(), new WeakMap(), false],
];

const libs = loadLibs().filter((l) => !l.name.startsWith('deepkoi strictEqual'));

if (!isMainThread) {
  const { caseIndex, libIndex } = workerData;
  const [, a, b] = cases[caseIndex];
  let answer;
  try {
    answer = libs[libIndex].fn(a, b) ? 'equal' : 'not equal';
  } catch (err) {
    answer = err instanceof RangeError ? 'stack overflow' : 'throws';
  }
  parentPort.postMessage(answer);
} else {
  const ask = (caseIndex, libIndex) =>
    new Promise((resolve) => {
      const w = new Worker(new URL(import.meta.url), { workerData: { caseIndex, libIndex }, stderr: true });
      const timer = setTimeout(() => {
        w.terminate();
        resolve('hangs');
      }, 3000);
      w.once('message', (m) => {
        clearTimeout(timer);
        w.terminate();
        resolve(m);
      });
      w.once('error', () => {
        clearTimeout(timer);
        resolve('throws');
      });
    });

  console.log('| case | expected | ' + libs.map((l) => l.name).join(' | ') + ' |');
  console.log('| --- | --- |' + libs.map(() => ' --- ').join('|') + '|');
  const wrong = Object.fromEntries(libs.map((l) => [l.name, 0]));
  for (const [i, [name, , , expected]] of cases.entries()) {
    const exp = expected ? 'equal' : 'not equal';
    const cells = [];
    for (const [j, l] of libs.entries()) {
      const got = await ask(i, j);
      if (got !== exp) wrong[l.name]++;
      cells.push(got === exp ? got : '**' + got + '**');
    }
    console.log(`| ${name} | ${exp} | ${cells.join(' | ')} |`);
  }
  console.log("");
  console.log('answers that differ from expected: ' + JSON.stringify(wrong));
}
