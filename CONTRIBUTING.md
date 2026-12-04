# Contributing

Thanks for helping. Bug reports with a small reproduction are the most useful
thing you can send: two values, what deepkoi answers, and what you expected.

## Setup

```sh
git clone https://github.com/kwy404/deepkoi.git
cd deepkoi
npm test
```

There are no dependencies to install. Node 18 or later is enough.

## Rules for changes

- Keep zero runtime dependencies.
- Every behavior change needs a test. Run `npm run coverage` and keep line
  coverage of `src/index.js` at 100 percent.
- If you change what deepkoi answers for some value, explain why in the pull
  request, update the Behavior notes in the README, and update
  `INTENTIONAL` in `test/node-util.test.js` if it affects the comparison with
  `node:util`.
- Run `node scripts/smoke.mjs` (and `bun scripts/smoke.mjs` or
  `deno run scripts/smoke.mjs` if you have them).
- Plain ASCII prose in comments and docs.

## Benchmarks

The other libraries are not dev dependencies. Install them in a scratch folder
and point the scripts at it:

```sh
mkdir ../deepkoi-bench && cd ../deepkoi-bench
npm i dequal fast-deep-equal lodash.isequal
cd ../deepkoi
DEEPKOI_BENCH_DEPS=../deepkoi-bench npm run bench
DEEPKOI_BENCH_DEPS=../deepkoi-bench node bench/correctness.mjs
```

## Website and artwork

- `npm run site` rebuilds `docs/` from `site/` (template, styles, strings in
  `site/i18n/`). `npm run serve` previews it at http://localhost:4173/deepkoi/.
- Strings for every language live in `site/i18n/*.json`; all files must have
  the same keys, and the build checks title and description lengths.
- Icons are inlined from glyphfox at build time:
  `npm i --no-save glyphfox@1.3.1 && node scripts/icons.mjs`.
- `node scripts/assets.mjs` regenerates the banners, `docs/og.svg` and the
  favicon from `assets/logo.svg`; `node scripts/og-png.mjs` renders
  `docs/og.png` with a locally installed Chrome or Edge.
