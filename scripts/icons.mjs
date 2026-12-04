// Extracts the glyphfox icons used by the site into site/icons.json, so the
// page inlines them and never requests an icon at runtime. glyphfox is not a
// dependency: install it without saving before running this script:
//   npm i --no-save glyphfox@1.3.1 && node scripts/icons.mjs
import { writeFile } from 'node:fs/promises';
import { toSvg } from 'glyphfox';

const NAMES = [
  'brand-github', 'package', 'copy', 'check', 'sun', 'moon', 'globe', 'zap', 'shield-check',
  'feather', 'layers', 'link', 'refresh', 'map', 'list', 'hash', 'triangle-alert', 'clock',
  'code', 'terminal', 'book-open', 'arrow-right', 'chevron-down', 'x', 'equal', 'not-equal',
  'fish', 'infinity', 'fingerprint', 'target', 'gauge', 'git-branch', 'test-tube', 'circle-check',
  'circle-x', 'external-link', 'ruler', 'sparkles', 'plus', 'braces', 'brackets', 'route', 'play',
  'cube', 'columns', 'heart', 'cpu',
];

const icons = {};
for (const name of NAMES) {
  icons[name] = toSvg(name, { size: 20 })
    .replace(/ width="20" height="20"/, ' width="1em" height="1em"')
    .replace(/ class="[^"]*"/, ' class="gf"');
}
await writeFile(new URL('../site/icons.json', import.meta.url), JSON.stringify(icons, null, 1) + '\n');
console.log('icons: ' + NAMES.length + ' written to site/icons.json');
