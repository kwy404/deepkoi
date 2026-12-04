// Throughput benchmark: warmup, then several timed runs; the median is kept.
import os from 'node:os';
import { loadLibs } from './libs.mjs';

const record = (i) => ({
  id: i,
  name: 'user' + i,
  active: i % 2 === 0,
  score: i * 1.5,
  tags: ['a', 'b', 'c' + (i % 5)],
  address: { city: 'Porto Alegre', zip: '9000' + (i % 10), geo: [-30.03, -51.23] },
  created: '2026-01-' + String((i % 28) + 1).padStart(2, '0'),
});

const cases = [
  ['small object', () => record(1), () => record(1)],
  ['1,000 records (JSON-like)', () => Array.from({ length: 1000 }, (_, i) => record(i)), () => Array.from({ length: 1000 }, (_, i) => record(i))],
  ['Map + Set + Date', () => mixed(), () => mixed()],
  ['Float64Array 64k', () => new Float64Array(8192).map((_, i) => i / 3), () => new Float64Array(8192).map((_, i) => i / 3)],
  ['1,000 records, one differs (index 500)', () => Array.from({ length: 1000 }, (_, i) => record(i)), () => Object.assign(Array.from({ length: 1000 }, (_, i) => record(i)), { 500: record(0) })],
];

function mixed() {
  const m = new Map();
  for (let i = 0; i < 50; i++) m.set('k' + i, { at: new Date(1e12 + i), set: new Set([i, i + 1, 'x' + i]) });
  return { m, re: /koi/g, list: [1, 2, 3] };
}

const libs = loadLibs();
const RUNS = Number(process.env.RUNS || 7);
const TARGET_MS = Number(process.env.TARGET_MS || 150);

function measure(fn, a, b) {
  // Calibrate the batch size so one run lasts about TARGET_MS.
  let n = 1;
  for (;;) {
    const t = performance.now();
    for (let i = 0; i < n; i++) fn(a, b);
    const dt = performance.now() - t;
    if (dt > 20) {
      n = Math.max(1, Math.round((n * TARGET_MS) / dt));
      break;
    }
    n *= 4;
  }
  const rates = [];
  for (let r = 0; r < RUNS; r++) {
    const t = performance.now();
    for (let i = 0; i < n; i++) fn(a, b);
    rates.push((n * 1000) / (performance.now() - t));
  }
  rates.sort((x, y) => x - y);
  return rates[rates.length >> 1];
}

const fmt = (x) => (x >= 1e6 ? (x / 1e6).toFixed(2) + 'M' : x >= 1e3 ? (x / 1e3).toFixed(1) + 'k' : x.toFixed(0));

console.log(`Node ${process.version}, ${os.cpus()[0].model.trim()}, ${os.platform()} ${os.arch()}`);
console.log(`median of ${RUNS} runs, ops/s (higher is better)\n`);
const results = {};
const header = ['case', ...libs.map((l) => l.name)];
const rows = [];
for (const [name, makeA, makeB] of cases) {
  const a = makeA();
  const b = makeB();
  const expected = libs[0].fn(a, b);
  const row = [name];
  results[name] = {};
  for (const lib of libs) {
    let cell;
    if (lib.fn(a, b) !== expected) cell = 'wrong';
    else {
      const ops = measure(lib.fn, a, b);
      results[name][lib.name] = Math.round(ops);
      cell = fmt(ops);
    }
    row.push(cell);
  }
  rows.push(row);
}
console.log('| ' + header.join(' | ') + ' |');
console.log('|' + header.map(() => ' --- ').join('|') + '|');
for (const r of rows) console.log('| ' + r.join(' | ') + ' |');
if (process.env.BENCH_JSON) console.log('\n' + JSON.stringify(results));
