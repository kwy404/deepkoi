// Generates the banners, the social card and the favicon from assets/logo.svg
// so every image shares one mascot. Run: node scripts/assets.mjs
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const logo = await readFile(new URL('assets/logo.svg', root), 'utf8');
// The drawing inside the root <svg>, without its title.
const inner = logo
  .replace(/^[\s\S]*?<title[^>]*>[\s\S]*?<\/title>/, '')
  .replace(/<\/svg>\s*$/, '')
  .trim();

const FONT = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const MONO = "ui-monospace, 'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', monospace";

const mark = (x, y, size) => `<g transform="translate(${x} ${y}) scale(${size / 64})">${inner}</g>`;

function grid(w, h, color, step = 40) {
  let d = '';
  for (let x = step; x < w; x += step) d += `M${x} 0V${h}`;
  for (let y = step; y < h; y += step) d += `M0 ${y}H${w}`;
  return `<path d="${d}" stroke="${color}" stroke-width="1" fill="none"/>`;
}

/** Concentric ripples behind the mascot, like rings on a pond. */
const ripples = (cx, cy, color) =>
  [150, 205, 265, 330]
    .map((r, i) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-opacity="${0.5 - i * 0.1}" stroke-width="1.5"/>`)
    .join('');

function banner(theme) {
  const dark = theme === 'dark';
  const bg1 = dark ? '#0B1226' : '#FFF8F0';
  const bg2 = dark ? '#16213F' : '#FFE9D6';
  const ink = dark ? '#FFF4E8' : '#14213D';
  const sub = dark ? '#B9C3DA' : '#4A5675';
  const accent = '#FF6A3D';
  const gridColor = dark ? 'rgba(255,244,232,0.05)' : 'rgba(20,33,61,0.06)';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="400" viewBox="0 0 1280 400" role="img" aria-labelledby="t">
  <title id="t">deepkoi: deep equality for everything structuredClone can copy</title>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${bg1}"/>
      <stop offset="1" stop-color="${bg2}"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.22" cy="0.5" r="0.45">
      <stop offset="0" stop-color="${accent}" stop-opacity="${dark ? 0.28 : 0.2}"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="frame"><rect width="1280" height="400" rx="28"/></clipPath>
  </defs>
  <g clip-path="url(#frame)">
    <rect width="1280" height="400" fill="url(#bg)"/>
    ${grid(1280, 400, gridColor)}
    <rect width="1280" height="400" fill="url(#glow)"/>
    ${ripples(270, 200, accent)}
    ${mark(150, 80, 240)}
    <text x="460" y="190" font-family="${FONT}" font-size="104" font-weight="800" letter-spacing="-3" fill="${ink}">deep<tspan fill="${accent}">koi</tspan></text>
    <text x="464" y="250" font-family="${FONT}" font-size="32" font-weight="500" fill="${sub}">Deep equality for everything structuredClone can copy.</text>
    <text x="464" y="312" font-family="${MONO}" font-size="24" fill="${sub}"><tspan fill="${accent}">equal</tspan>(a, b) <tspan fill="${accent}">strictEqual</tspan>(a, b) <tspan fill="${accent}">diff</tspan>(a, b)</text>
  </g>
</svg>
`;
}

function og() {
  const accent = '#FF6A3D';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="t">
  <title id="t">deepkoi: deep equality for everything structuredClone can copy</title>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0B1226"/>
      <stop offset="1" stop-color="#1A2850"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.36" r="0.5">
      <stop offset="0" stop-color="${accent}" stop-opacity="0.3"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  ${grid(1200, 630, 'rgba(255,244,232,0.05)', 45)}
  <rect width="1200" height="630" fill="url(#glow)"/>
  ${ripples(600, 220, accent)}
  ${mark(490, 110, 220)}
  <text x="600" y="430" text-anchor="middle" font-family="${FONT}" font-size="96" font-weight="800" letter-spacing="-3" fill="#FFF4E8">deep<tspan fill="${accent}">koi</tspan></text>
  <text x="600" y="490" text-anchor="middle" font-family="${FONT}" font-size="34" font-weight="500" fill="#B9C3DA">Deep equality for everything structuredClone can copy.</text>
  <text x="600" y="560" text-anchor="middle" font-family="${MONO}" font-size="26" fill="#FF8A63">npm i deepkoi</text>
</svg>
`;
}

await writeFile(new URL('assets/banner-light.svg', root), banner('light'));
await writeFile(new URL('assets/banner-dark.svg', root), banner('dark'));
await writeFile(new URL('docs/og.svg', root), og());
await writeFile(new URL('docs/favicon.svg', root), logo);
console.log('assets: banners, og card and favicon written');
