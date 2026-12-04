// Builds dist/index.cjs (CommonJS) and dist/index.d.cts from the ESM source.
// No bundler: the source is a single module whose only exports are
// `export function` declarations.
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const src = await readFile(new URL('src/index.js', root), 'utf8');

const names = [...src.matchAll(/^export function (\w+)/gm)].map((m) => m[1]);
if (!names.length || /^export (?!function)/m.test(src) || /^import /m.test(src)) {
  throw new Error('build: unexpected module shape in src/index.js');
}

const body = src.replace(/^export function /gm, 'function ');
const cjs = "'use strict';\n" + body + '\nmodule.exports = { ' + names.join(', ') + ' };\n';

await mkdir(new URL('dist/', root), { recursive: true });
await writeFile(new URL('dist/index.cjs', root), cjs);
await copyFile(new URL('index.d.ts', root), new URL('dist/index.d.cts', root));
console.log('build: dist/index.cjs exports ' + names.join(', '));
