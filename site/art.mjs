// Hand built SVG illustrations for the site. Koi bodies are generated along a
// curved spine so they bend naturally while circling. Colors that depend on
// the theme use CSS variables (--pond-*, --ill-*) defined in site/style.css.

const f = (n) => Math.round(n * 10) / 10;

/**
 * A koi seen from above, swimming along a circle of radius r around (cx, cy).
 * a0: angle of the head (radians), span: arc covered by the body.
 * scheme: 'kohaku' (cream with orange patches) or 'sumi' (ink with cream).
 */
export function koi(id, { cx, cy, r, a0, span, width, scheme }) {
  const N = 48;
  const P = (t) => {
    const a = a0 - t * span;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a), tx: Math.sin(a), ty: -Math.cos(a) };
  };
  const w = (t) => (t < 0.28 ? width * Math.sqrt(1 - ((0.28 - t) / 0.28) ** 2) : width * (1 - 0.86 * ((t - 0.28) / 0.72) ** 1.35));
  const left = [];
  const right = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = P(t);
    left.push([p.x + p.nx * w(t), p.y + p.ny * w(t)]);
    right.push([p.x - p.nx * w(t), p.y - p.ny * w(t)]);
  }
  const body = 'M' + left.map(([x, y]) => f(x) + ' ' + f(y)).join('L') + 'L' + right.reverse().map(([x, y]) => f(x) + ' ' + f(y)).join('L') + 'Z';

  // Tail: two soft lobes past the end of the spine.
  const end = P(1);
  const past = P(1.22);
  const tw = width * 1.15;
  const tail =
    `M${f(end.x + end.nx * width * 0.12)} ${f(end.y + end.ny * width * 0.12)}` +
    `Q${f(past.x + past.nx * tw * 0.5)} ${f(past.y + past.ny * tw * 0.5)} ${f(past.x + past.nx * tw)} ${f(past.y + past.ny * tw)}` +
    `Q${f(past.x + past.nx * tw * 0.15)} ${f(past.y + past.ny * tw * 0.15)} ${f(P(1.08).x)} ${f(P(1.08).y)}` +
    `Q${f(past.x - past.nx * tw * 0.15)} ${f(past.y - past.ny * tw * 0.15)} ${f(past.x - past.nx * tw)} ${f(past.y - past.ny * tw)}` +
    `Q${f(past.x - past.nx * tw * 0.5)} ${f(past.y - past.ny * tw * 0.5)} ${f(end.x - end.nx * width * 0.12)} ${f(end.y - end.ny * width * 0.12)}Z`;

  // Pectoral fins, swept back from the shoulders.
  const fin = (t, side, len) => {
    const p = P(t);
    const q = P(t + 0.12);
    const bx = p.x + side * p.nx * w(t) * 0.9;
    const by = p.y + side * p.ny * w(t) * 0.9;
    const tipx = q.x + side * q.nx * (w(t) + len);
    const tipy = q.y + side * q.ny * (w(t) + len);
    const back = P(t + 0.07);
    return `M${f(bx)} ${f(by)}Q${f(p.x + side * p.nx * (w(t) + len * 0.9))} ${f(p.y + side * p.ny * (w(t) + len * 0.9))} ${f(tipx)} ${f(tipy)}Q${f(back.x + side * back.nx * w(t) * 1.1)} ${f(back.y + side * back.ny * w(t) * 1.1)} ${f(back.x + side * back.nx * w(t) * 0.7)} ${f(back.y + side * back.ny * w(t) * 0.7)}Z`;
  };

  // Patches along the back.
  const patch = (t, rx, ry, offset) => {
    const p = P(t);
    const ang = (Math.atan2(p.ty, p.tx) * 180) / Math.PI;
    return `<ellipse cx="${f(p.x + p.nx * offset)}" cy="${f(p.y + p.ny * offset)}" rx="${f(rx)}" ry="${f(ry)}" transform="rotate(${f(ang)} ${f(p.x + p.nx * offset)} ${f(p.y + p.ny * offset)})"/>`;
  };

  const head = P(0.1);
  const eye = (side) => {
    const ex = head.x + side * head.nx * width * 0.55;
    const ey = head.y + side * head.ny * width * 0.55;
    return `<circle cx="${f(ex)}" cy="${f(ey)}" r="${f(width * 0.14)}" fill="#0b1226"/><circle cx="${f(ex + width * 0.04)}" cy="${f(ey - width * 0.05)}" r="${f(width * 0.05)}" fill="#fff"/>`;
  };
  const ridge = 'M' + Array.from({ length: 20 }, (_, i) => P(0.12 + i * 0.04)).map((p) => f(p.x) + ' ' + f(p.y)).join('L');

  const k = scheme === 'kohaku';
  const base = k ? `url(#${id}-cream)` : `url(#${id}-ink)`;
  const spots = k ? `url(#${id}-orange)` : '#f6efe4';
  const finFill = k ? 'rgba(255,230,210,0.72)' : 'rgba(170,190,230,0.55)';
  const tailFill = k ? `url(#${id}-tailk)` : `url(#${id}-tails)`;
  const shadowShift = width * 0.5;

  return `<g class="koi">
  <defs>
    <linearGradient id="${id}-cream" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffaf2"/><stop offset="1" stop-color="#f1e2cf"/></linearGradient>
    <linearGradient id="${id}-ink" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b3d6b"/><stop offset="1" stop-color="#0e1730"/></linearGradient>
    <linearGradient id="${id}-orange" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8a4c"/><stop offset="1" stop-color="#e8431f"/></linearGradient>
    <linearGradient id="${id}-tailk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb08a" stop-opacity="0.95"/><stop offset="1" stop-color="#ff6a3d" stop-opacity="0.55"/></linearGradient>
    <linearGradient id="${id}-tails" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4b5f92" stop-opacity="0.95"/><stop offset="1" stop-color="#1b2a4a" stop-opacity="0.5"/></linearGradient>
    <clipPath id="${id}-clip"><path d="${body}"/></clipPath>
    <filter id="${id}-blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${f(width * 0.35)}"/></filter>
  </defs>
  <g transform="translate(${f(shadowShift)} ${f(shadowShift * 1.3)})" opacity="0.28" filter="url(#${id}-blur)" fill="var(--pond-shadow)">
    <path d="${body}"/><path d="${tail}"/>
  </g>
  <path d="${fin(0.27, 1, width * 1.25)}" fill="${finFill}"/>
  <path d="${fin(0.27, -1, width * 1.25)}" fill="${finFill}"/>
  <path d="${fin(0.6, 1, width * 0.6)}" fill="${finFill}"/>
  <path d="${fin(0.6, -1, width * 0.6)}" fill="${finFill}"/>
  <path d="${tail}" fill="${tailFill}"/>
  <path d="${body}" fill="${base}"/>
  <g clip-path="url(#${id}-clip)" fill="${spots}">
    ${k ? patch(0.06, width * 0.9, width * 0.7, 0) + patch(0.42, width * 1.0, width * 0.55, width * 0.25) + patch(0.7, width * 0.6, width * 0.4, -width * 0.2) : patch(0.2, width * 0.5, width * 0.35, width * 0.45) + patch(0.52, width * 0.7, width * 0.3, -width * 0.4) + patch(0.04, width * 0.45, width * 0.4, 0)}
    <path d="${ridge}" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="${f(width * 0.22)}" stroke-linecap="round"/>
  </g>
  ${eye(1)}${eye(-1)}
</g>`;
}

const pondDefs = (id) => `<defs>
    <radialGradient id="${id}-water" cx="0.42" cy="0.38" r="0.7"><stop offset="0" stop-color="var(--pond-1)"/><stop offset="0.65" stop-color="var(--pond-2)"/><stop offset="1" stop-color="var(--pond-3)"/></radialGradient>
    <radialGradient id="${id}-shine" cx="0.3" cy="0.25" r="0.5"><stop offset="0" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <linearGradient id="${id}-pad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fd39a"/><stop offset="1" stop-color="#1f8f6a"/></linearGradient>
    <clipPath id="${id}-wclip"><circle cx="240" cy="240" r="214"/></clipPath>
    <linearGradient id="${id}-rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--pond-rim-1)"/><stop offset="1" stop-color="var(--pond-rim-2)"/></linearGradient>
  </defs>`;

const lilyPad = (id, x, y, r, rot) =>
  `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M0 0L${f(r * Math.cos(-0.25))} ${f(r * Math.sin(-0.25))}A${r} ${r} 0 1 1 ${f(r * Math.cos(0.25))} ${f(r * Math.sin(0.25))}Z" fill="url(#${id}-pad)"/><path d="M0 0L${f(-r * 0.8)} 0M0 0L${f(-r * 0.5)} ${f(-r * 0.6)}M0 0L${f(-r * 0.5)} ${f(r * 0.6)}" stroke="#fff" stroke-opacity="0.25" stroke-width="1.5"/></g>`;

/** The hero illustration: a round pond with two koi circling, pads and bubbles. */
export function heroPond(id = 'hp') {
  const bubbles = [
    [128, 118, 5], [148, 96, 3], [372, 330, 6], [392, 352, 3.5], [300, 110, 4], [210, 380, 3], [96, 300, 4.5],
  ]
    .map(([x, y, r], i) => `<circle class="bubble" style="animation-delay:${-i * 0.9}s" cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="1.4"/>`)
    .join('');
  return `<svg viewBox="0 0 480 480" class="pond" aria-hidden="true" focusable="false">
  ${pondDefs(id)}
  <circle cx="240" cy="240" r="232" fill="url(#${id}-rim)"/>
  <circle cx="240" cy="240" r="214" fill="url(#${id}-water)"/>
  <g class="caustics" fill="none" stroke="#fff" stroke-opacity="0.12" stroke-width="2">
    <path d="M90 180q40-30 80 0t80 0 80 0 80 0"/><path d="M70 260q40-30 80 0t80 0 80 0 80 0 80 0"/><path d="M110 330q40-30 80 0t80 0 80 0 80 0"/>
  </g>
  <g class="ring-pulse" fill="none" stroke="#fff" stroke-opacity="0.35"><circle cx="240" cy="240" r="60"/><circle cx="240" cy="240" r="100" stroke-opacity="0.2"/></g>
  <g class="swim">
    ${koi(id + 'a', { cx: 240, cy: 240, r: 120, a0: -0.4, span: 1.75, width: 30, scheme: 'kohaku' })}
    ${koi(id + 'b', { cx: 240, cy: 240, r: 120, a0: Math.PI - 0.4, span: 1.75, width: 30, scheme: 'sumi' })}
  </g>
  <g clip-path="url(#${id}-wclip)">${lilyPad(id, 352, 140, 42, 20)}${lilyPad(id, 132, 352, 34, -140)}${lilyPad(id, 380, 318, 22, 70)}
  <g transform="translate(352 140)"><circle r="9" fill="#ffd6e2"/><circle r="4.5" fill="#ffb547"/></g></g>
  ${bubbles}
  <circle cx="240" cy="240" r="214" fill="url(#${id}-shine)"/>
</svg>`;
}

/** Spot: two Maps whose object keys pair up across the gap. */
export function spotMaps(id = 'sm') {
  const card = (x, rows) =>
    `<g transform="translate(${x} 20)"><rect width="120" height="130" rx="16" fill="var(--ill-card)" stroke="var(--ill-line)"/>` +
    rows.map(([y, c], i) => `<rect x="14" y="${18 + i * 36}" width="38" height="24" rx="7" fill="${c}"/><rect x="60" y="${24 + i * 36}" width="46" height="12" rx="6" fill="var(--ill-muted)"/>`).join('') +
    '</g>';
  return `<svg viewBox="0 0 320 170" class="spot" aria-hidden="true" focusable="false">
  ${card(10, [[0, '#ff6a3d'], [0, '#2ec4b6'], [0, '#ffb547']])}
  ${card(190, [[0, '#ffb547'], [0, '#ff6a3d'], [0, '#2ec4b6']])}
  <g fill="none" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="4 6" class="flow">
    <path d="M62 50C130 50 150 122 204 122" stroke="#ff6a3d"/><path d="M62 86C130 86 150 50 204 50" stroke="#2ec4b6"/><path d="M62 122C130 122 150 86 204 86" stroke="#ffb547"/>
  </g>
</svg>`;
}

/** Spot: a strip of bytes, one of them different. */
export function spotBytes() {
  const cells = ['3f', 'f0', '00', '00', '7f', 'f8', '01', '00'];
  return `<svg viewBox="0 0 320 120" class="spot" aria-hidden="true" focusable="false">
  ${cells
    .map(
      (b, i) =>
        `<g transform="translate(${8 + i * 38} 20)"><rect width="32" height="40" rx="8" fill="${i === 6 ? '#ff6a3d' : 'var(--ill-card)'}" stroke="${i === 6 ? 'none' : 'var(--ill-line)'}"/><text x="16" y="26" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="13" fill="${i === 6 ? '#fff' : 'var(--ill-text)'}">${b}</text></g>` +
        `<g transform="translate(${8 + i * 38} 70)"><rect width="32" height="40" rx="8" fill="var(--ill-card)" stroke="var(--ill-line)"/><text x="16" y="26" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="13" fill="var(--ill-text)">${i === 6 ? '00' : b}</text></g>`,
    )
    .join('')}
  <path d="M252 62v6" stroke="#ff6a3d" stroke-width="3" stroke-linecap="round"/>
</svg>`;
}

/** Spot: a koi chasing its own tail, for cycles. */
export function spotCycle(id = 'sc') {
  return `<svg viewBox="0 0 200 200" class="spot spin-slow" aria-hidden="true" focusable="false">
  <circle cx="100" cy="100" r="78" fill="none" stroke="var(--ill-line)" stroke-width="2" stroke-dasharray="3 7"/>
  ${koi(id, { cx: 100, cy: 100, r: 62, a0: 0.2, span: 4.4, width: 13, scheme: 'kohaku' })}
</svg>`;
}

/** Spot: a breadcrumb path with a pin on the difference. */
export function spotPath() {
  const segs = [['$', 30], ['users', 66], ['[1]', 44], ['tags', 52], ['[0]', 44]];
  let x = 6;
  const parts = segs.map(([label, w], i) => {
    const last = i === segs.length - 1;
    const g = `<g transform="translate(${x} 60)"><rect width="${w}" height="30" rx="9" fill="${last ? '#ff6a3d' : 'var(--ill-card)'}" stroke="${last ? 'none' : 'var(--ill-line)'}"/><text x="${w / 2}" y="20" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="13" fill="${last ? '#fff' : 'var(--ill-text)'}">${label}</text></g>`;
    x += w + 8;
    return g;
  });
  return `<svg viewBox="0 0 290 110" class="spot" aria-hidden="true" focusable="false">
  ${parts.join('')}
  <g transform="translate(${x - 30} 12)" class="pin"><path d="M8 0a8 8 0 0 1 8 8c0 6-8 16-8 16S0 14 0 8a8 8 0 0 1 8-8z" fill="#ff6a3d"/><circle cx="8" cy="8" r="3" fill="#fff"/></g>
</svg>`;
}

/** Closing band: a koi leaping out of a ripple. */
export function leap(id = 'lp') {
  return `<svg viewBox="0 0 320 240" class="leap" aria-hidden="true" focusable="false">
  <defs><radialGradient id="${id}-glow" cx="0.5" cy="0.8" r="0.6"><stop offset="0" stop-color="#ff6a3d" stop-opacity="0.45"/><stop offset="1" stop-color="#ff6a3d" stop-opacity="0"/></radialGradient></defs>
  <ellipse cx="160" cy="200" rx="150" ry="40" fill="url(#${id}-glow)"/>
  <g fill="none" stroke="var(--ill-ripple)" stroke-width="2"><ellipse cx="160" cy="200" rx="60" ry="12"/><ellipse cx="160" cy="200" rx="100" ry="22" stroke-opacity="0.6"/><ellipse cx="160" cy="200" rx="140" ry="32" stroke-opacity="0.3"/></g>
  <g class="jump">${koi(id, { cx: 160, cy: 230, r: 140, a0: -2.05, span: 1.05, width: 20, scheme: 'kohaku' })}</g>
  <g fill="var(--ill-ripple)"><circle cx="110" cy="150" r="4"/><circle cx="214" cy="140" r="3"/><circle cx="236" cy="168" r="5"/><circle cx="96" cy="178" r="3"/></g>
</svg>`;
}

/** 404: an empty pond with a single ripple and a lily pad. */
export function emptyPond(id = 'ep') {
  return `<svg viewBox="0 0 480 480" class="pond" aria-hidden="true" focusable="false">
  ${pondDefs(id)}
  <circle cx="240" cy="240" r="232" fill="url(#${id}-rim)"/>
  <circle cx="240" cy="240" r="214" fill="url(#${id}-water)"/>
  <g class="ring-pulse" fill="none" stroke="#fff" stroke-opacity="0.35"><circle cx="240" cy="240" r="40"/><circle cx="240" cy="240" r="80" stroke-opacity="0.2"/><circle cx="240" cy="240" r="120" stroke-opacity="0.1"/></g>
  <g clip-path="url(#${id}-wclip)">${lilyPad(id, 340, 160, 44, 30)}${lilyPad(id, 150, 330, 30, -120)}</g>
  <text x="240" y="256" text-anchor="middle" font-family="Bricolage Grotesque, system-ui, sans-serif" font-weight="800" font-size="56" fill="#fff" fill-opacity="0.85">404</text>
  <circle cx="240" cy="240" r="214" fill="url(#${id}-shine)"/>
</svg>`;
}
