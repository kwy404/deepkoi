// Renders docs/og.svg to docs/og.png (1200x630) with a Chromium based
// browser that is already installed (Edge or Chrome, headless). Many
// platforms ignore SVG social images, so the PNG is committed.
// Run: node scripts/og-png.mjs [path-to-browser]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const candidates = [
  process.argv[2],
  process.env.CHROME_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/microsoft-edge',
].filter(Boolean);
const browser = candidates.find((p) => existsSync(p));
if (!browser) {
  console.error('og-png: no Chromium based browser found; pass its path as the first argument');
  process.exit(1);
}

const dir = mkdtempSync(join(tmpdir(), 'deepkoi-og-'));
const svg = readFileSync(join(root, 'docs/og.svg'), 'utf8');
const page = join(dir, 'og.html');
writeFileSync(page, `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:1200px;height:630px;overflow:hidden}svg{display:block;width:1200px;height:630px}</style></head><body>${svg}</body></html>`);
const out = join(root, 'docs/og.png');
try {
  execFileSync(browser, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--window-size=1200,630',
    `--user-data-dir=${join(dir, 'profile')}`,
    `--screenshot=${out}`,
    pathToFileURL(page).href,
  ], { stdio: 'ignore', timeout: 60000 });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
const png = readFileSync(out);
const width = png.readUInt32BE(16);
const height = png.readUInt32BE(20);
if (width !== 1200 || height !== 630) throw new Error(`og-png: got ${width}x${height}`);
console.log(`og-png: docs/og.png ${width}x${height}, ${(png.length / 1024).toFixed(1)} kB`);
