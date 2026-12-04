// Hand drawn ink illustrations for the site, as SVG strings. Colours come from
// CSS variables (--ink, --shu, --paper, --pond, --gold, --moon), so every
// drawing follows the theme. Each function takes an id prefix so filters stay
// unique on the page.

const f = (n) => Number(n.toFixed(1));

/** Feathered brush edge: displaces the drawing a little with paper noise. */
const brush = (id, scale = 2.2, freq = 0.06) =>
  `<filter id="${id}-brush" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="${scale}"/></filter>`;

/**
 * A brushed enso: a ring whose width swells and tapers, open at one end.
 * Built as one filled outline so the stroke can thin out like a real brush.
 */
export function ensoPath(cx, cy, r, { a0 = -100, sweep = 330, width = 14, steps = 120 } = {}) {
  const outer = [];
  const inner = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = ((a0 + sweep * t) * Math.PI) / 180;
    // heavy at the start, a long thin dry tail at the end
    const w = width * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.04)), 0.6) * (1 - 0.55 * t) + 0.6;
    const wobble = Math.sin(t * 19) * 0.6 + Math.sin(t * 7) * 0.9;
    outer.push([cx + Math.cos(a) * (r + w / 2 + wobble), cy + Math.sin(a) * (r + w / 2 + wobble)]);
    inner.push([cx + Math.cos(a) * (r - w / 2 + wobble), cy + Math.sin(a) * (r - w / 2 + wobble)]);
  }
  const pts = [...outer, ...inner.reverse()];
  return 'M' + pts.map(([x, y]) => f(x) + ' ' + f(y)).join('L') + 'Z';
}

/** A horizontal brush stroke, used as the section divider. */
export function strokePath(w = 600, h = 18) {
  const top = [];
  const bottom = [];
  const n = 60;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = t * w;
    const thick = h * (0.25 + 0.75 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.1)), 0.5)) * (1 - 0.6 * t);
    const mid = h / 2 + Math.sin(t * 5) * 1.2;
    top.push([x, mid - thick / 2]);
    bottom.push([x, mid + thick / 2 + Math.sin(t * 23) * 0.5]);
  }
  return 'M' + [...top, ...bottom.reverse()].map(([x, y]) => f(x) + ' ' + f(y)).join('L') + 'Z';
}

export function divider(id = 'dv') {
  return `<svg class="ink-stroke" viewBox="0 0 600 18" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs>${brush(id, 3, 0.09)}</defs><path d="${strokePath()}" fill="var(--ink)" filter="url(#${id}-brush)"/></svg>`;
}

/** A square vermilion seal with one or two characters cut out of it. */
export function seal(text, id = 'sl', size = 64) {
  const chars = [...text];
  const fs = chars.length > 1 ? 24 : 40;
  const glyphs =
    chars.length > 1
      ? `<text x="32" y="29" text-anchor="middle" font-size="${fs}">${chars[0]}</text><text x="32" y="55" text-anchor="middle" font-size="${fs}">${chars[1]}</text>`
      : `<text x="32" y="46" text-anchor="middle" font-size="${fs}">${chars[0]}</text>`;
  return `<svg class="seal" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" focusable="false"><defs>${brush(id, 2.4, 0.11)}<mask id="${id}-m"><rect width="64" height="64" fill="#fff"/><g fill="#000" font-family="'Shippori Mincho', serif" font-weight="800">${glyphs}</g></mask></defs><rect x="4" y="4" width="56" height="56" rx="5" fill="var(--shu)" mask="url(#${id}-m)" filter="url(#${id}-brush)"/></svg>`;
}

/* ---------- the koi ---------- */

// A koi seen from above, head to the right, in a 120 by 48 box.
const KOI_BODY = 'M20 24 C27 12 50 8 74 10 C92 11 106 16 113 24 C106 32 92 37 74 38 C50 40 27 36 20 24 Z';
const KOI_TAIL = 'M24 24 C16 18 9 9 1 6 C6 15 6 33 1 42 C9 39 16 30 24 24 Z';
const KOI_FINS = 'M78 13 C74 4 66 0 60 1 C64 6 68 11 70 14 Z M78 35 C74 44 66 48 60 47 C64 42 68 37 70 34 Z M44 13 C42 8 38 6 34 6 C37 9 38 12 39 14 Z M44 35 C42 40 38 42 34 42 C37 39 38 36 39 34 Z';

/** A static koi. scheme: kohaku (white with vermilion) or sumi (ink). */
export function koiGroup(id, { x = 0, y = 0, rot = 0, scale = 1, scheme = 'kohaku' } = {}) {
  const sumi = scheme === 'sumi';
  const body = sumi ? 'var(--koi-sumi)' : 'var(--koi-white)';
  const patch = sumi
    ? `<path d="M58 14 C66 18 70 26 64 33 C58 30 54 22 58 14 Z" fill="var(--koi-white)" opacity=".85"/>`
    : `<path d="M86 14 C96 16 104 20 108 24 C100 25 92 23 86 14 Z M52 12 C62 14 66 22 60 30 C52 32 44 28 44 22 C44 16 47 13 52 12 Z" fill="var(--shu)"/>`;
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${rot}) scale(${scale}) translate(-60 -24)" filter="url(#${id}-brush)">
    <path d="${KOI_TAIL}" fill="${body}" opacity=".9"/>
    <path d="${KOI_FINS}" fill="${body}" opacity=".75"/>
    <path d="${KOI_BODY}" fill="${body}" stroke="var(--ink)" stroke-width="${sumi ? 0 : 1.4}"/>
    ${patch}
    <circle cx="104" cy="19" r="1.7" fill="var(--ink-eye)"/><circle cx="104" cy="29" r="1.7" fill="var(--ink-eye)"/>
  </g>`;
}

/** Hero: an enso around two koi circling each other. The canvas draws over it. */
export function heroPond(id = 'hp') {
  return `<svg class="hero-pond" viewBox="0 0 600 600" aria-hidden="true" focusable="false">
  <defs>${brush(id, 3, 0.05)}
    <radialGradient id="${id}-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="var(--moon-glow)" stop-opacity=".55"/><stop offset="1" stop-color="var(--moon-glow)" stop-opacity="0"/></radialGradient>
  </defs>
  <circle cx="300" cy="300" r="270" fill="url(#${id}-glow)"/>
  <g class="pond-rings" fill="none" stroke="var(--ink)" stroke-opacity=".12">
    <circle cx="300" cy="300" r="150"/><circle cx="300" cy="300" r="190"/><circle cx="300" cy="300" r="226" stroke-dasharray="2 7"/>
  </g>
  <path class="enso" d="${ensoPath(300, 300, 246, { width: 22 })}" fill="var(--ink)" filter="url(#${id}-brush)"/>
  <g class="static-koi">
    ${koiGroup(id, { x: 400, y: 262, rot: 120, scale: 1.6, scheme: 'kohaku' })}
    ${koiGroup(id, { x: 200, y: 338, rot: -60, scale: 1.6, scheme: 'sumi' })}
  </g>
</svg>`;
}

/* ---------- seven stones: small drawings for the features ---------- */

const spot = (id, body, vb = '0 0 200 140') =>
  `<svg class="spot" viewBox="${vb}" aria-hidden="true" focusable="false"><defs>${brush(id)}</defs><g filter="url(#${id}-brush)">${body}</g></svg>`;

/** 1. Clone: a koi and its reflection, the same fish twice. */
export function spotClone(id = 's1') {
  return spot(
    id,
    `<path d="M10 70 H190" stroke="var(--ink)" stroke-opacity=".35" stroke-width="1.2" stroke-dasharray="3 6"/>
    ${koiGroup(id, { x: 100, y: 44, scale: 1.05 })}
    <g opacity=".45" transform="translate(0 140) scale(1 -1)">${koiGroup(id, { x: 100, y: 44, scale: 1.05 })}</g>`,
  );
}

/** 2. Maps and Sets: stones paired across the water by threads, in any order. */
export function spotPairs() {
  const left = [[40, 34], [40, 70], [40, 106]];
  const target = [[160, 106], [160, 34], [160, 70]];
  const thread = left
    .map(([x, y], i) => `<path d="M${x + 13} ${y} C100 ${y} 100 ${target[i][1]} ${target[i][0] - 13} ${target[i][1]}" fill="none" stroke="var(--pond)" stroke-width="1.8" stroke-dasharray="1 5" stroke-linecap="round"/>`)
    .join('');
  const stones = (list, red) => list.map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="13" ry="10" fill="${i === red ? 'var(--shu)' : 'var(--ink)'}"/>`).join('');
  return spot('s2', thread + stones(left, 1) + stones(target, 1));
}

/** 3. Bytes: go stones on a board, one stone that differs. */
export function spotBytes() {
  let lines = '';
  for (let i = 0; i < 5; i++) {
    lines += `<path d="M30 ${22 + i * 24} H170" stroke="var(--ink)" stroke-opacity=".4" stroke-width="1"/>`;
    lines += `<path d="M${30 + i * 35} 22 V118" stroke="var(--ink)" stroke-opacity=".4" stroke-width="1"/>`;
  }
  const stones = [[30, 46, 'ink'], [65, 46, 'paper'], [100, 70, 'ink'], [135, 70, 'paper'], [65, 94, 'ink'], [170, 94, 'shu'], [100, 22, 'paper']]
    .map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="10" fill="var(--${c})" stroke="var(--ink)" stroke-width="${c === 'paper' ? 1.4 : 0}"/>`)
    .join('');
  return spot('s3', lines + stones);
}

/** 4. Cycles: a koi chasing its own tail around an enso. */
export function spotCycle(id = 's4') {
  return spot(
    id,
    `<path d="${ensoPath(100, 70, 50, { width: 7, sweep: 300, a0: -60 })}" fill="var(--ink)" opacity=".85"/>
    ${koiGroup(id, { x: 100 + 50 * Math.cos(-1.2), y: 70 + 50 * Math.sin(-1.2), rot: 20, scale: 0.55 })}`,
  );
}

/** 5. Errors: a stone with a crack, and a small vermilion mark. */
export function spotError() {
  return spot(
    's5',
    `<path d="M50 104 C40 80 52 44 92 36 C134 28 160 56 154 86 C150 108 122 118 96 118 C74 118 56 114 50 104 Z" fill="var(--ink)"/>
    <path d="M100 37 L92 62 L108 74 L96 98 L104 118" fill="none" stroke="var(--paper)" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="164" cy="34" r="7" fill="var(--shu)"/>`,
  );
}

/** 6. diff: stepping stones across the pond, the last one is vermilion. */
export function spotPath() {
  const stones = [[22, 108, 14], [58, 92, 12], [92, 78, 13], [126, 62, 11], [162, 44, 14]];
  return spot(
    's6',
    `<path d="M10 120 C60 100 120 80 190 30" fill="none" stroke="var(--pond)" stroke-opacity=".5" stroke-width="1.4" stroke-dasharray="2 6"/>` +
      stones.map(([x, y, r], i) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${f(r * 0.62)}" fill="${i === stones.length - 1 ? 'var(--shu)' : 'var(--ink)'}"/>`).join(''),
  );
}

/** 7. Small: one ginkgo leaf. */
export function spotLeaf() {
  let veins = '';
  for (let i = 0; i < 9; i++) {
    const a = ((-150 + i * 15) * Math.PI) / 180;
    veins += `<path d="M100 104 L${f(100 + Math.cos(a) * 58)} ${f(104 + Math.sin(a) * 58)}" stroke="var(--paper)" stroke-opacity=".5" stroke-width="1"/>`;
  }
  return spot(
    's7',
    `<path d="M100 104 C82 98 46 78 42 52 C58 36 82 42 98 52 C100 46 101 46 102 52 C118 42 142 36 158 52 C154 78 118 98 100 104 Z" fill="var(--gold)"/>${veins}
    <path d="M100 104 C100 116 96 126 88 134" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round"/>`,
  );
}

/* ---------- closing scene and 404 ---------- */

/** The moon over the pond, a koi leaping through its reflection. */
export function moonPond(id = 'mp') {
  return `<svg class="moon-pond" viewBox="0 0 640 420" aria-hidden="true" focusable="false">
  <defs>${brush(id, 3, 0.05)}
    <radialGradient id="${id}-moon" cx="50%" cy="50%" r="50%"><stop offset=".6" stop-color="var(--moon-glow)" stop-opacity=".35"/><stop offset="1" stop-color="var(--moon-glow)" stop-opacity="0"/></radialGradient>
  </defs>
  <circle cx="420" cy="150" r="150" fill="url(#${id}-moon)"/>
  <circle cx="420" cy="150" r="92" fill="var(--moon)" stroke="var(--ink)" stroke-opacity=".25"/>
  <g fill="var(--moon)" opacity=".55">
    <rect x="370" y="300" width="100" height="4" rx="2"/><rect x="384" y="314" width="72" height="3" rx="1.5"/><rect x="398" y="326" width="44" height="3" rx="1.5"/><rect x="408" y="337" width="24" height="2" rx="1"/>
  </g>
  <path d="M20 290 H620" stroke="var(--ink)" stroke-opacity=".5" stroke-width="1.5"/>
  <g class="leap-rings" fill="none" stroke="var(--ink)" stroke-opacity=".35">
    <ellipse cx="236" cy="292" rx="60" ry="9"/><ellipse cx="236" cy="292" rx="96" ry="15" stroke-dasharray="2 6"/>
  </g>
  ${koiGroup(id, { x: 230, y: 210, rot: -58, scale: 1.7 })}
  <path d="${strokePath(200, 10)}" transform="translate(40 370)" fill="var(--ink)" opacity=".7" filter="url(#${id}-brush)"/>
</svg>`;
}

/** 404: an enso with no koi in it. */
export function emptyPond(id = 'ep') {
  return `<svg viewBox="0 0 480 480" aria-hidden="true" focusable="false">
  <defs>${brush(id, 3, 0.05)}</defs>
  <g class="ring-pulse" fill="none" stroke="var(--ink)" stroke-opacity=".35"><circle cx="240" cy="240" r="60"/><circle cx="240" cy="240" r="60"/></g>
  <path d="${ensoPath(240, 240, 190, { width: 18 })}" fill="var(--ink)" filter="url(#${id}-brush)"/>
</svg>`;
}
