// Generates the README banners, the social card and the favicon in the site's
// ink style (washi paper, sumi ink, a vermilion seal), reusing the drawings in
// site/art.mjs. Run: node scripts/assets.mjs, then node scripts/og-png.mjs.
import { readFile, writeFile } from 'node:fs/promises';
import { ensoPath, koiGroup, seal, strokePath } from '../site/art.mjs';

const root = new URL('../', import.meta.url);
const logo = await readFile(new URL('assets/logo.svg', root), 'utf8');

const SERIF = "'Shippori Mincho', 'Yu Mincho', 'Hiragino Mincho ProN', 'Noto Serif JP', Georgia, 'Times New Roman', serif";
const MONO = "'Fragment Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace";

const PALETTE = {
  light: { paper: '#F3EDE0', ink: '#1D1C1A', soft: '#5B574F', shu: '#C8361D', white: '#FBF8F1', sumi: '#1D1C1A', eye: '#1D1C1A', glow: '#E8C98A' },
  dark: { paper: '#0C1316', ink: '#ECE6D6', soft: '#A3ACA5', shu: '#E2553C', white: '#E9E4D6', sumi: '#2B3D42', eye: '#0C1316', glow: '#CFE3DA' },
};

// The drawings use CSS variables; a <style> block inside each file sets them.
const vars = (p) =>
  `<style>svg{--ink:${p.ink};--shu:${p.shu};--paper:${p.paper};--koi-white:${p.white};--koi-sumi:${p.sumi};--ink-eye:${p.eye};--moon-glow:${p.glow}}</style>`;

const brush = (id) =>
  `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter>`;

const glow = (id) =>
  `<radialGradient id="${id}-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="var(--moon-glow)" stop-opacity=".5"/><stop offset="1" stop-color="var(--moon-glow)" stop-opacity="0"/></radialGradient>`;

/** Enso with the two koi, centred on (cx, cy) with radius r. */
function pond(id, cx, cy, r) {
  const s = r / 246;
  return `<g transform="translate(${(cx - 300 * s).toFixed(1)} ${(cy - 300 * s).toFixed(1)}) scale(${s.toFixed(4)})">
    <circle cx="300" cy="300" r="270" fill="url(#${id}-glow)"/>
    <g fill="none" stroke="var(--ink)" stroke-opacity=".14"><circle cx="300" cy="300" r="150"/><circle cx="300" cy="300" r="196"/></g>
    <path d="${ensoPath(300, 300, 246, { width: 22 })}" fill="var(--ink)" filter="url(#${id}-brush)"/>
    ${koiGroup(id, { x: 400, y: 262, rot: 120, scale: 1.7, scheme: 'kohaku' })}
    ${koiGroup(id, { x: 200, y: 338, rot: -60, scale: 1.7, scheme: 'sumi' })}
  </g>`;
}

function banner(theme) {
  const p = PALETTE[theme];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="400" viewBox="0 0 1280 400" role="img" aria-labelledby="t">
  <title id="t">deepkoi: deep equality for everything structuredClone can copy</title>
  ${vars(p)}
  <defs>${brush('kb-brush')}${glow('kb')}</defs>
  <rect width="1280" height="400" fill="${p.paper}"/>
  ${pond('kb', 250, 200, 150)}
  <text x="500" y="178" font-family="${SERIF}" font-size="104" font-weight="800" fill="${p.ink}">deepkoi</text>
  <path d="${strokePath(260, 12)}" transform="translate(504 204)" fill="${p.shu}" filter="url(#kb-brush)"/>
  <text x="504" y="268" font-family="${SERIF}" font-size="30" font-weight="500" fill="${p.soft}">Deep equality for everything structuredClone can copy.</text>
  <text x="504" y="322" font-family="${MONO}" font-size="22" fill="${p.soft}"><tspan fill="${p.shu}">equal</tspan>(a, b)   <tspan fill="${p.shu}">strictEqual</tspan>(a, b)   <tspan fill="${p.shu}">diff</tspan>(a, b)</text>
  <g transform="translate(1150 60)">${seal('深鯉', 'bs', 72)}</g>
</svg>
`;
}

function og() {
  const p = PALETTE.light;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="t">
  <title id="t">deepkoi: deep equality for everything structuredClone can copy</title>
  ${vars(p)}
  <defs>${brush('og-brush')}${glow('og')}</defs>
  <rect width="1200" height="630" fill="${p.paper}"/>
  <rect x="24" y="24" width="1152" height="582" fill="none" stroke="${p.ink}" stroke-opacity=".18"/>
  ${pond('og', 900, 315, 220)}
  <text x="90" y="250" font-family="${SERIF}" font-size="120" font-weight="800" fill="${p.ink}">deepkoi</text>
  <path d="${strokePath(300, 14)}" transform="translate(94 282)" fill="${p.shu}" filter="url(#og-brush)"/>
  <text x="94" y="360" font-family="${SERIF}" font-size="34" font-weight="500" fill="${p.soft}">Deep equality for everything</text>
  <text x="94" y="406" font-family="${SERIF}" font-size="34" font-weight="500" fill="${p.soft}"><tspan font-family="${MONO}" fill="${p.shu}">structuredClone</tspan> can copy.</text>
  <text x="94" y="520" font-family="${MONO}" font-size="28" fill="${p.ink}"><tspan fill="${p.shu}">$</tspan> npm i deepkoi</text>
  <text x="94" y="566" font-family="${MONO}" font-size="18" fill="${p.soft}">Map, Set, typed arrays, errors, cycles. Zero dependencies.</text>
  <g transform="translate(1080 60)">${seal('深鯉', 'os', 64)}</g>
</svg>
`;
}

await writeFile(new URL('assets/banner-light.svg', root), banner('light'));
await writeFile(new URL('assets/banner-dark.svg', root), banner('dark'));
await writeFile(new URL('docs/og.svg', root), og());
await writeFile(new URL('docs/favicon.svg', root), logo);
console.log('assets: banners, og card and favicon written');
