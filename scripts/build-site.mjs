// Builds the landing page in four languages from site/template.html, the
// strings in site/i18n/*.json and the real library source, so the
// playground always runs the code in src/. Also writes 404.html, robots.txt,
// sitemap.xml and .nojekyll. Run: node scripts/build-site.mjs
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { highlight } from '../site/highlight.js';
import { strip } from './size.mjs';
import * as art from '../site/art.mjs';

const root = new URL('../', import.meta.url);
const read = (p) => readFile(new URL(p, root), 'utf8');
const SITE = 'https://kwy404.github.io/deepkoi/';

const LANGS = [
  { code: 'en', path: '', og: 'en_US', name: 'English' },
  { code: 'pt', path: 'pt/', og: 'pt_BR', name: 'Português (Brasil)' },
  { code: 'es', path: 'es/', og: 'es_ES', name: 'Español' },
  { code: 'ja', path: 'ja/', og: 'ja_JP', name: '日本語' },
];

const [template, css, app, hlSource, libSource, logoSvg, icons, bench, stats] = await Promise.all([
  read('site/template.html'),
  read('site/style.css'),
  read('site/app.js'),
  read('site/highlight.js'),
  read('src/index.js'),
  read('assets/logo.svg'),
  read('site/icons.json').then(JSON.parse),
  read('site/bench.json').then(JSON.parse),
  read('site/stats.json').then(JSON.parse),
]);
const strings = Object.fromEntries(
  await Promise.all(LANGS.map(async (l) => [l.code, JSON.parse(await read(`site/i18n/${l.code}.json`))])),
);

// Every language must have exactly the English keys.
const keysOf = (o, prefix = '') =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keysOf(v, prefix + k + '.') : [prefix + k]));
const enKeys = keysOf(strings.en).sort().join();
for (const l of LANGS) {
  if (keysOf(strings[l.code]).sort().join() !== enKeys) throw new Error(`site: ${l.code}.json keys differ from en.json`);
  const text = JSON.stringify(strings[l.code]);
  if (/[\u2013\u2014]/.test(text)) throw new Error(`site: ${l.code}.json contains an en or em dash`);
  if (/\p{Extended_Pictographic}/u.test(text)) throw new Error(`site: ${l.code}.json contains an emoji`);
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The logo appears several times: drop ids and the title, hide it from
// assistive technology (the surrounding link or text names it).
const logo = logoSvg
  .replace(/<title[^>]*>[\s\S]*?<\/title>\s*/, '')
  .replace(/ id="[^"]*"/g, '')
  .replace(/ role="img" aria-labelledby="t"/, ' aria-hidden="true" focusable="false"')
  .replace(/ width="64" height="64"/, '')
  .trim();

const icon = (name) => {
  if (!icons[name]) throw new Error('site: unknown icon ' + name);
  return icons[name];
};

/* ---------- code samples ---------- */

const CODE = {
  hero: `equal(value, structuredClone(value))`,
  errors: `equal(
  new TypeError('dry', { cause: 1 }),
  new TypeError('dry', { cause: 2 }),
) // false`,
  esm: `import { equal, strictEqual, diff } from 'deepkoi';

const a = { tags: new Set(['koi']), at: new Date(0), bytes: new Uint8Array([1, 2]) };
const b = structuredClone(a);

equal(a, b);        // true
strictEqual(a, b);  // true

b.bytes[1] = 3;
diff(a, b)?.message; // '$.bytes[1]: 2 differs from 3'`,
  cjs: `const { equal, formatPath, diff } = require('deepkoi');

const cache = new Map([[{ user: 1 }, { hits: 2 }]]);
equal(cache, new Map([[{ user: 1 }, { hits: 2 }]])); // true

const d = diff([{ a: 1 }], [{ a: 2 }]);
formatPath(d.path); // '$[0].a'`,
  test: `import test from 'node:test';
import assert from 'node:assert/strict';
import { diff } from 'deepkoi';

test('render keeps the model', () => {
  const d = diff(render(model), expected);
  assert.equal(d, undefined, d?.message);
});`,
  opts: `equal(0, -0);                          // true
equal(0, -0, { signedZero: true });    // false
strictEqual(0, -0, { signedZero: false }); // true

const s = { v: 1 };
equal([s, s], [{ v: 1 }, { v: 1 }]);       // true
strictEqual([s, s], [{ v: 1 }, { v: 1 }]); // false (topology)

equal(/a/g, Object.assign(/a/g, { lastIndex: 2 }), { lastIndex: true }); // false`,
  how1: `import { equal } from 'deepkoi';

equal({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] });
// true
equal({ a: 1 }, { a: 1, b: undefined });
// false: b is missing on the left`,
  how2: `equal(
  new Map([[{ id: 1 }, 'a'], [{ id: 2 }, 'b']]),
  new Map([[{ id: 2 }, 'b'], [{ id: 1 }, 'a']]),
); // true

equal(new Set([[1], [2]]), new Set([[2], [1]]));
// true`,
  how3: `import { diff, formatPath } from 'deepkoi';

const d = diff(
  { users: [{ tags: ['a'] }] },
  { users: [{ tags: ['b'] }] },
);
formatPath(d.path); // '$.users[0].tags[0]'
d.reason;           // 'value'`,
  how4: `const state = { at: new Date(), seen: new Set([1]) };
state.self = state;

equal(state, structuredClone(state)); // true`,
};
const HOWTO = ['how1', 'how2', 'how3', 'how4'];
const code = Object.fromEntries(Object.entries(CODE).map(([k, v]) => [k, highlight(v)]));

/** A code block with line numbers, for the tabbed code window. */
function codeWindow(name) {
  const lines = CODE[name].split('\n');
  const nums = lines.map((_, i) => '<span>' + (i + 1) + '</span>').join('');
  return `<div class="win-code"><div class="gutter" aria-hidden="true">${nums}</div><pre class="code" v-pre><code>${code[name]}</code></pre></div>`;
}

// Examples cycled in the hero window. Each one runs with the real library.
const DEMOS = [
  'equal(\n  new Map([[{ id: 1 }, "koi"]]),\n  new Map([[{ id: 1 }, "koi"]]),\n)',
  'equal(\n  new Set([{ a: 1 }, [2]]),\n  new Set([[2], { a: 1 }]),\n)',
  'equal(\n  new Float64Array([NaN]),\n  new Float64Array([NaN]),\n)',
  'strictEqual(\n  [ref, ref],\n  [{ ...ref }, { ...ref }],\n)',
  'diff(\n  { users: [{ tags: ["a"] }] },\n  { users: [{ tags: ["b"] }] },\n)?.message',
  'equal(\n  new Error("x", { cause: 1 }),\n  new Error("x", { cause: 2 }),\n)',
];

/* ---------- playground presets and helpers ---------- */

const PRESETS = [
  ['new Map([\n  [{ id: 1 }, "one"],\n  [{ id: 2 }, "two"],\n])', 'new Map([\n  [{ id: 2 }, "two"],\n  [{ id: 1 }, "one"],\n])'],
  ['new Set([{ koi: "orange" }, [1, 2], 3])', 'new Set([3, [1, 2], { koi: "ink" }])'],
  ['{\n  floats: new Float64Array([NaN, 1.5]),\n  buf: bytes(1, 2, 3).buffer,\n}', '{\n  floats: new Float64Array([NaN, 1.5]),\n  buf: bytes(1, 2, 4).buffer,\n}'],
  ['new TypeError("pond is dry", {\n  cause: { depth: 0 },\n})', 'new TypeError("pond is dry", {\n  cause: { depth: -0 },\n})'],
  ['[ref("fish", { name: "koi" }), ref("fish")]', '[{ name: "koi" }, { name: "koi" }]'],
  ['cycle({ name: "koi", friends: [] })', 'cycle({ name: "koi", friends: [] })'],
  ['{\n  users: [\n    { name: "Ann", tags: ["a"] },\n    { name: "Bo", tags: ["b"] },\n  ],\n}', '{\n  users: [\n    { name: "Ann", tags: ["a"] },\n    { name: "Bo", tags: ["c"] },\n  ],\n}'],
];
const HELPERS = [
  ['Map', 'new Map([["k", 1]])'],
  ['Set', 'new Set([1, 2])'],
  ['Date', 'new Date(0)'],
  ['RegExp', '/koi/g'],
  ['Uint8Array', 'new Uint8Array([1, 2])'],
  ['Float64Array', 'new Float64Array([NaN])'],
  ['DataView', 'new DataView(bytes(1, 2).buffer)'],
  ['Error', 'new Error("oops", { cause: 1 })'],
  ['BigInt', '10n'],
  ['-0', '-0'],
  ['NaN', 'NaN'],
  ['hole', '[1, , 3]'],
  ['cycle', 'cycle({ v: 1 })'],
  ['ref', 'ref("x", { v: 1 })'],
  ['Symbol key', '{ [Symbol.for("s")]: 1 }'],
];
// Values listed in the bento round trip card: each is checked live with
// equal(x, structuredClone(x)) in the browser.
const ROUNDTRIP = ['new Map([[{ id: 1 }, "koi"]])', 'new Set([{ a: 1 }, [2]])', 'new Date(0)', 'new Float64Array([NaN, -0])', 'new TypeError("x", { cause: 1 })', 'new (class Koi { constructor() { this.v = 1; } })()', 'cycle({ name: "self" })'];
const OPTS = ['signedZero', 'symbols', 'holes', 'topology', 'prototypes', 'lastIndex'];

/* ---------- verified comparison table (bench/correctness.mjs) ---------- */

// Answers recorded from bench/correctness.mjs with dequal 2.0.3,
// fast-deep-equal 3.1.3, lodash.isequal 4.5.0 and Node 24.
const LIBS = ['deepkoi', 'node:util', 'dequal', 'fast-deep-equal', 'lodash.isequal'];
const WHY_ROWS = [
  ['row_mapkeys', 'eq', ['eq', 'eq', 'eq', 'ne', 'eq']],
  ['row_nan', 'eq', ['eq', 'eq', 'ne', 'ne', 'eq']],
  ['row_dataview', 'ne', ['ne', 'ne', 'ne', 'hangs', 'ne']],
  ['row_cause', 'ne', ['ne', 'ne', 'eq', 'eq', 'eq']],
  ['row_cycle', 'eq', ['eq', 'eq', 'overflow', 'overflow', 'eq']],
  ['row_weak', 'ne', ['ne', 'ne', 'eq', 'eq', 'ne']],
  ['row_class', 'eq', ['eq', 'ne', 'ne', 'ne', 'ne']],
];

function whyTable(t) {
  const word = { eq: t.v_equal, ne: t.v_notequal, hangs: t.v_hangs, overflow: t.v_overflow };
  const cell = (got, expected) =>
    got === expected
      ? `<span class="ok"><i class="mark-ok" aria-hidden="true"></i>${esc(word[got])}</span>`
      : `<span class="bad"><i class="mark-bad" aria-hidden="true"></i>${esc(word[got])}</span>`;
  let html = '<table><thead><tr><th scope="col">' + esc(t.why_case) + '</th><th scope="col">' + esc(t.why_expected) + '</th>';
  for (const lib of LIBS) html += '<th scope="col"' + (lib === 'deepkoi' ? ' class="hl-col"' : '') + '><code>' + lib + '</code></th>';
  html += '</tr></thead><tbody>';
  for (const [key, expected, answers] of WHY_ROWS) {
    html += '<tr><th scope="row">' + esc(t[key]) + '</th><td>' + esc(word[expected]) + '</td>';
    answers.forEach((a, i) => (html += '<td' + (i === 0 ? ' class="hl-col"' : '') + '>' + cell(a, expected) + '</td>'));
    html += '</tr>';
  }
  return html + '</tbody></table>';
}

/* ---------- benchmark chart ---------- */

const CASE_LABELS = Object.keys(bench.results);
const fmt = (x) => (x >= 1e6 ? (x / 1e6).toFixed(2) + 'M' : x >= 1e3 ? (x / 1e3).toFixed(1) + 'k' : String(x));

function chart(caseName) {
  const rows = Object.entries(bench.results[caseName]).sort((a, b) => b[1] - a[1]);
  const max = rows[0][1];
  const W = 720;
  const labelW = 230;
  const barW = W - labelW - 84;
  const rowH = 40;
  const H = rows.length * rowH + 8;
  const fid = 'bb' + CASE_LABELS.indexOf(caseName);
  let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(caseName)}">`;
  svg += `<defs><filter id="${fid}" x="-2%" y="-30%" width="104%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.08 0.5" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="4"/></filter></defs>`;
  rows.forEach(([lib, ops], i) => {
    const y = i * rowH + 6;
    const w = Math.max(4, (ops / max) * barW);
    const cls = lib === 'deepkoi equal' ? 'bar me' : lib === 'deepkoi strictEqual' ? 'bar me2' : 'bar';
    svg += `<text x="0" y="${y + 20}" class="${lib.startsWith('deepkoi') ? 'mine' : 'muted'}">${esc(lib)}</text>`;
    svg += `<path class="rule" d="M${labelW} ${y + 30}H${labelW + barW}"/>`;
    svg += `<rect class="${cls}" filter="url(#${fid})" x="${labelW}" y="${y + 7}" width="${w.toFixed(1)}" height="18" rx="2"/>`;
    svg += `<text class="val" x="${(labelW + w + 10).toFixed(1)}" y="${y + 21}">${fmt(ops)}</text>`;
  });
  return svg + '</svg>';
}

const benchTabs = CASE_LABELS.map(
  (name, i) =>
    `<button type="button" role="tab" id="btab-${i}" aria-controls="bpanel-${i}" :aria-selected="String(c === ${i})" :tabindex="c === ${i} ? 0 : -1" @click="c = ${i}">${esc(name)}</button>`,
).join('\n          ');
const benchPanels = CASE_LABELS.map(
  (name, i) =>
    `<div role="tabpanel" id="bpanel-${i}" aria-labelledby="btab-${i}" tabindex="0" v-show="c === ${i}"${i ? ' v-cloak' : ''}>${chart(name)}</div>`,
).join('\n        ');

/* ---------- stats ---------- */

const gz = gzipSync(strip(libSource), { level: 9 }).length;
const sizeText = (gz / 1024).toFixed(1) + ' kB';

/* ---------- page assembly ---------- */

const libModule = libSource.replace(/^export function /gm, 'function ');
const hlModule = hlSource.replace(/^export function /gm, 'function ');
const moduleCode = [libModule, hlModule, app].join('\n');
if (/<\/script/i.test(moduleCode)) throw new Error('site: inline module contains </script');

const urlOf = (l) => SITE + l.path;

const FAQ_COUNT = 7;

// Seal stamps: deep koi for the brand, done for copy feedback, koi in the footer.
const SEALS = { brand: '深鯉', copy: '済', foot: '鯉' };

function howto(t) {
  const mark = '問'; // the character for a question
  return HOWTO.map(
    (name, i) => `<article class="koan reveal">
          <p class="koan-mark" aria-hidden="true">${mark}<small>0${i + 1}</small></p>
          <div class="koan-text">
            <h3>${esc(t[name + '_t'])}</h3>
            <p>${esc(t[name + '_d'])}</p>
          </div>
          <div class="paper-code">
            <button type="button" class="stamp-copy" data-copy="${name}" aria-label="${esc(t.copy)}: ${esc(t[name + '_t'])}"><span>${esc(t.copy)}</span>${art.seal(SEALS.copy, 'koan-seal-' + i, 28)}</button>
            ${codeWindow(name)}
          </div>
        </article>`,
  ).join('\n        ');
}

function faq(t) {
  return Array.from({ length: FAQ_COUNT }, (_, i) => i + 1)
    .map(
      (n, i) => `<div class="faq-item">
          <h3><button type="button" class="faq-q" id="faq-q${i}" aria-controls="faq-a${i}" :aria-expanded="String(open === ${i})" @click="open = open === ${i} ? -1 : ${i}"><span>${esc(t['q' + n])}</span>${icon('chevron-down')}</button></h3>
          <div class="faq-a" id="faq-a${i}" role="region" aria-labelledby="faq-q${i}" v-show="open === ${i}"${i ? ' v-cloak' : ''}><p v-pre>${esc(t['a' + n])}</p></div>
        </div>`,
    )
    .join('\n        ');
}

function page(lang) {
  const t = strings[lang.code];
  const base = lang.path ? '../' : '';
  const langsLiteral =
    '[' +
    LANGS.map((l) => `{ code: '${l.code}', name: '${l.name}', href: '${base}${l.path || './'}' }`).join(', ') +
    ']';
  const alternates = [
    ...LANGS.map((l) => `<link rel="alternate" hreflang="${l.code === 'pt' ? 'pt-BR' : l.code}" href="${urlOf(l)}">`),
    `<link rel="alternate" hreflang="x-default" href="${SITE}">`,
  ].join('\n');
  // Only the English root page redirects, and only on a first visit.
  const redirect =
    lang.code === 'en'
      ? `    var chosen = null;
    try { chosen = localStorage.getItem('deepkoi-lang'); } catch (e) {}
    if (!chosen) {
      var nav = (navigator.languages && navigator.languages[0]) || navigator.language || '';
      var pick = /^pt/i.test(nav) ? 'pt' : /^es/i.test(nav) ? 'es' : /^ja/i.test(nav) ? 'ja' : '';
      try { localStorage.setItem('deepkoi-lang', pick || 'en'); } catch (e) {}
      if (pick) location.replace(pick + '/' + location.hash);
    }`
      : '';
  const rt = {
    ...t.rt,
    copied: t.copied,
    presets: PRESETS.map(([left, right], i) => ({ name: t.rt.presetNames[i], left, right })),
    optList: OPTS.map((key) => ({ key, label: t['opt_' + key] })),
    helpers: HELPERS.map(([label, c]) => ({ label, code: c })),
    demos: DEMOS,
    roundtrip: ROUNDTRIP,
  };
  delete rt.presetNames;
  for (const [key, max] of [['title', 60], ['description', 155]]) {
    if ([...t[key]].length > max) throw new Error(`site: ${key} longer than ${max} characters (${lang.code})`);
  }
  const graph = [
    {
      '@type': 'SoftwareSourceCode',
      name: 'deepkoi',
      description: t.description,
      url: urlOf(lang),
      image: SITE + 'og.png',
      codeRepository: 'https://github.com/kwy404/deepkoi',
      programmingLanguage: 'JavaScript',
      runtimePlatform: 'Node.js, Bun, Deno, browsers',
      license: 'https://opensource.org/licenses/MIT',
      inLanguage: lang.code,
      version: '0.1.1',
      author: { '@type': 'Person', name: 'Alexandre Kohler', url: 'https://github.com/kwy404' },
    },
    {
      '@type': 'FAQPage',
      inLanguage: lang.code,
      mainEntity: Array.from({ length: FAQ_COUNT }, (_, i) => ({
        '@type': 'Question',
        name: t['q' + (i + 1)],
        acceptedAnswer: { '@type': 'Answer', text: t['a' + (i + 1)] },
      })),
    },
  ];
  if (lang.path) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'deepkoi', item: SITE },
        { '@type': 'ListItem', position: 2, name: t.langName, item: urlOf(lang) },
      ],
    });
  }
  const jsonld = { '@context': 'https://schema.org', '@graph': graph };

  const values = {
    lang: lang.code,
    base,
    url: urlOf(lang),
    ogLocale: lang.og,
    alternates,
    redirect,
    css,
    jsonld: JSON.stringify(jsonld).replace(/</g, '\\u003c'),
    langIndex: String(LANGS.indexOf(lang)),
    langs: langsLiteral,
    langCode: lang.code,
    langPath: lang.path,
    logo,
    whyTable: whyTable(t),
    benchTabs,
    benchPanels,
    benchCount: String(CASE_LABELS.length),
    benchMachine: esc(bench.machine + ', ' + bench.unit),
    faq: faq(t),
    howto: howto(t),
    howtoCode: JSON.stringify(Object.fromEntries(HOWTO.map((n) => [n, CODE[n]]))).replace(/</g, '\\u003c'),
    rt: JSON.stringify(rt).replace(/</g, '\\u003c'),
    module: moduleCode,
  };

  let dividers = 0;
  const html = template.replace(/\{\{([a-z]+)(?::([\w-]+))?\}\}/gi, (whole, kind, arg) => {
    if (kind === 'divider') return art.divider('dv' + dividers++);
    if (kind === 'seal') {
      if (!(arg in SEALS)) throw new Error('site: unknown seal ' + arg);
      return art.seal(SEALS[arg], 'seal-' + arg);
    }
    if (kind === 't') {
      if (!(arg in t)) throw new Error(`site: missing string ${arg} (${lang.code})`);
      return esc(t[arg]);
    }
    if (kind === 'tr') {
      if (!(arg in t)) throw new Error(`site: missing string ${arg} (${lang.code})`);
      return t[arg];
    }
    if (kind === 'icon') return icon(arg);
    if (kind === 'code') return code[arg];
    if (kind === 'codewin') return codeWindow(arg);
    if (kind === 'art') {
      if (typeof art[arg] !== 'function') throw new Error('site: unknown art ' + arg);
      return art[arg]();
    }
    if (kind === 'stat') return arg === 'size' ? sizeText : arg === 'sizeNum' ? (gz / 1024).toFixed(1) : esc(stats[arg]);
    if (arg === undefined && kind in values) return values[kind];
    throw new Error('site: unknown placeholder ' + whole);
  });
  if (/\{\{/.test(html.replace(/<script type="module">[\s\S]*?<\/script>/, ''))) throw new Error('site: unreplaced placeholder');
  return html;
}

for (const lang of LANGS) {
  const dir = new URL('docs/' + lang.path, root);
  await mkdir(dir, { recursive: true });
  await writeFile(new URL('index.html', dir), page(lang));
}

const notFound = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Not found | deepkoi</title>
<meta name="robots" content="noindex">
<link rel="icon" href="/deepkoi/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@700&family=Zen+Kaku+Gothic+New:wght@400;500&display=swap">
<style>
  :root { --paper: #F3EDE0; --ink: #1D1C1A; --soft: #5B574F; --shu: #C8361D; color-scheme: only light; }
  @media (prefers-color-scheme: dark) { :root { --paper: #0C1316; --ink: #ECE6D6; --soft: #A3ACA5; --shu: #E2553C; color-scheme: only dark; } }
  body { min-height: 100vh; margin: 0; display: grid; place-items: center; text-align: center; padding: 1.5rem; background: var(--paper); color: var(--ink); font-family: 'Zen Kaku Gothic New', system-ui, sans-serif; }
  .logo { width: min(300px, 70vw); margin: 0 auto; }
  .logo svg { width: 100%; height: auto; display: block; }
  .ring-pulse circle { transform-origin: 240px 240px; animation: ring 5s ease-out infinite; }
  .ring-pulse circle + circle { animation-delay: 2.5s; }
  @keyframes ring { from { transform: scale(.4); opacity: 1; } to { transform: scale(2.6); opacity: 0; } }
  h1 { font-family: 'Shippori Mincho', serif; font-size: clamp(2rem, 6vw, 3rem); margin: 2rem 0 .5rem; letter-spacing: -.01em; }
  p { color: var(--soft); margin: 0 0 2rem; }
  a { color: var(--paper); background: var(--ink); padding: .8rem 1.5rem; text-decoration: none; font-weight: 500; }
  a:hover { background: var(--shu); }
  a:focus-visible { outline: 2px solid var(--shu); outline-offset: 4px; }
  @media (prefers-reduced-motion: reduce) { .ring-pulse circle { animation: none; } }
</style>
</head>
<body>
<main>
  <div class="logo">${art.emptyPond()}</div>
  <h1>${esc(strings.en.nf_title)}</h1>
  <p>${esc(strings.en.nf_text)}</p>
  <a href="/deepkoi/">${esc(strings.en.nf_back)}</a>
</main>
</body>
</html>
`;
await writeFile(new URL('docs/404.html', root), notFound);
await writeFile(new URL('docs/.nojekyll', root), '');
await writeFile(new URL('docs/robots.txt', root), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
// The day the site was built, or SOURCE_DATE_EPOCH for reproducible builds.
const LASTMOD = new Date(process.env.SOURCE_DATE_EPOCH ? Number(process.env.SOURCE_DATE_EPOCH) * 1000 : Date.now()).toISOString().slice(0, 10);
const sitemap =
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
  LANGS.map(
    (l) =>
      `  <url>\n    <loc>${urlOf(l)}</loc>\n    <lastmod>${LASTMOD}</lastmod>\n` +
      LANGS.map((o) => `    <xhtml:link rel="alternate" hreflang="${o.code === 'pt' ? 'pt-BR' : o.code}" href="${urlOf(o)}"/>\n`).join('') +
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}"/>\n  </url>\n`,
  ).join('') +
  '</urlset>\n';
await writeFile(new URL('docs/sitemap.xml', root), sitemap);
console.log('site: ' + LANGS.map((l) => 'docs/' + l.path + 'index.html').join(', ') + ' (library ' + sizeText + ' gzip)');
