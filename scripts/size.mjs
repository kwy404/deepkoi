// Reports the minified + gzipped size of the ESM entry without a bundler:
// strips comments and indentation (a rough minifier that keeps the code
// valid), checks that the result still runs, then compresses it.
import { readFile } from 'node:fs/promises';
import { gzipSync, brotliCompressSync } from 'node:zlib';

/** Removes comments and leading whitespace, leaving strings and regexes alone. */
export function strip(code) {
  let out = '';
  let i = 0;
  const n = code.length;
  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];
    if (ch === '/' && next === '*') {
      i = code.indexOf('*/', i + 2) + 2;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < n && code[i] !== '\n') i++;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      let j = i + 1;
      while (j < n && code[j] !== ch) j += code[j] === '\\' ? 2 : 1;
      out += code.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    if (ch === '/' && /[(,=:!&|?{};\n]\s*$/.test(out)) {
      // A regular expression literal.
      let j = i + 1;
      let inClass = false;
      while (j < n && (code[j] !== '/' || inClass)) {
        if (code[j] === '\\') j++;
        else if (code[j] === '[') inClass = true;
        else if (code[j] === ']') inClass = false;
        j++;
      }
      while (/[a-z]/.test(code[j + 1] || '')) j++;
      out += code.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    out += ch;
    i++;
  }
  return out
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n');
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isMain) {
  const src = await readFile(new URL('../src/index.js', import.meta.url), 'utf8');
  const min = strip(src);
  // Make sure the stripped code is still a valid, working module.
  const mod = await import('data:text/javascript;base64,' + Buffer.from(min).toString('base64'));
  if (!mod.equal(new Map([[{ a: 1 }, 1]]), new Map([[{ a: 1 }, 1]]))) throw new Error('stripped build is broken');
  const kb = (x) => (x / 1024).toFixed(2) + ' kB';
  console.log('source             ' + kb(Buffer.byteLength(src)));
  console.log('stripped           ' + kb(Buffer.byteLength(min)));
  console.log('stripped + gzip    ' + kb(gzipSync(min, { level: 9 }).length));
  console.log('stripped + brotli  ' + kb(brotliCompressSync(min).length));
}
