// Page runtime. The build inlines this after the deepkoi source and the
// highlighter, so equal, strictEqual, diff, formatPath and highlight are in
// scope. Everything the Voodoo.js islands call is registered as a global.
const RT = JSON.parse(document.getElementById('rt').textContent);
const store = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* storage may be blocked: the choice just is not remembered */
    }
  },
};

/* ---------- playground: evaluating the editors ---------- */

function evaluate(src) {
  const registry = new Map();
  const helpers = {
    // cycle(obj, 'self') sets obj.self = obj and returns obj.
    cycle(obj, key = 'self') {
      obj[key] = obj;
      return obj;
    },
    // ref('id', value) remembers value; ref('id') returns the same object.
    ref(id, value) {
      if (arguments.length > 1) registry.set(id, value);
      if (!registry.has(id)) throw new Error('ref("' + id + '") used before it was given a value');
      return registry.get(id);
    },
    // bytes(1, 2, 3) is a short Uint8Array.
    bytes: (...list) => new Uint8Array(list),
  };
  try {
    const fn = new Function(...Object.keys(helpers), '"use strict";\nreturn (\n' + src + '\n);');
    return { ok: true, value: fn(...Object.values(helpers)) };
  } catch (err) {
    return { ok: false, error: String((err && err.message) || err) };
  }
}

const crumb = (seg) => {
  const s = formatPath([seg]).slice(1);
  return s.startsWith('.') ? s.slice(1) : s;
};

function jsonVerdict(a, b) {
  try {
    return JSON.stringify(a) === JSON.stringify(b) ? 'equal' : 'different';
  } catch {
    return 'throws';
  }
}

let memoKey = '';
let memoValue = null;

function compute(left, right, mode, opts) {
  const key = JSON.stringify([left, right, mode, opts]);
  if (key === memoKey) return memoValue;
  const options = { strict: mode === 'strict', ...opts };
  const a = evaluate(left);
  const b = evaluate(right);
  let result;
  if (!a.ok || !b.ok) {
    result = {
      state: 'error',
      title: RT.parseError,
      message: (!a.ok ? RT.left + ': ' + a.error : '') + (!a.ok && !b.ok ? '\n' : '') + (!b.ok ? RT.right + ': ' + b.error : ''),
      crumbs: [],
      loose: '',
      strict: '',
      json: '',
    };
  } else {
    let d;
    let threw = '';
    try {
      d = diff(a.value, b.value, options);
    } catch (err) {
      threw = String(err && err.message);
    }
    const yes = (v) => (v ? RT.equal : RT.notEqual);
    let loose = '';
    let strict = '';
    try {
      loose = yes(equal(a.value, b.value));
      strict = yes(strictEqual(a.value, b.value));
    } catch {
      loose = strict = RT.throws;
    }
    const json = jsonVerdict(a.value, b.value);
    result = threw
      ? { state: 'error', title: RT.throws, message: threw, crumbs: [], loose, strict, json: RT['json_' + json] }
      : {
          state: d ? 'diff' : 'equal',
          title: d ? RT.notEqual : RT.equal,
          message: d ? d.message : RT.equalHint,
          crumbs: d ? ['$', ...d.path.map(crumb)].map((label, i, all) => ({ label, last: i === all.length - 1 })) : [],
          reason: d ? d.reason : '',
          loose,
          strict,
          json: RT['json_' + json],
        };
  }
  memoKey = key;
  memoValue = result;
  return result;
}

const lines = (text) => Array.from({ length: Math.max(1, String(text).split('\n').length) }, (_, i) => i + 1);
const cols = (text) => Math.max(20, ...String(text).split('\n').map((l) => l.length)) + 2;

function insert(el, value, snippet) {
  const start = el && typeof el.selectionStart === 'number' ? el.selectionStart : value.length;
  const end = el && typeof el.selectionEnd === 'number' ? el.selectionEnd : value.length;
  const next = value.slice(0, start) + snippet + value.slice(end);
  const caret = start + snippet.length;
  setTimeout(() => {
    if (!el) return;
    el.focus();
    el.setSelectionRange(caret, caret);
  });
  return next;
}

/** Arrow, Home and End keys for listboxes and tabs; returns the new index. */
function listKey(event, index, count, horizontal) {
  const back = horizontal ? 'ArrowLeft' : 'ArrowUp';
  const fwd = horizontal ? 'ArrowRight' : 'ArrowDown';
  let next = index;
  if (event.key === fwd) next = (index + 1) % count;
  else if (event.key === back) next = (index - 1 + count) % count;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = count - 1;
  else return index;
  event.preventDefault();
  return next;
}

/** Moves focus to the tab at index inside the same tablist. */
function focusTab(el, index) {
  const list = el.closest('[role="tablist"]');
  const tabs = list ? list.querySelectorAll('[role="tab"]') : [];
  if (tabs[index]) tabs[index].focus();
  return index;
}

function focusEl(el) {
  if (el) setTimeout(() => el.focus());
  return true;
}

/* ---------- theme and language ---------- */

function applyTheme(dark) {
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.classList.toggle('light', !dark);
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  root.style.colorScheme = dark ? 'dark' : 'light';
  store.set('deepkoi-theme', dark ? 'dark' : 'light');
  return dark;
}

function goLang(code, href) {
  store.set('deepkoi-lang', code);
  location.href = href;
  return code;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

const defaults = (strict) => ({
  signedZero: strict,
  symbols: strict,
  holes: strict,
  topology: strict,
  prototypes: strict,
  lastIndex: false,
});

const pgState = () => ({
  left: RT.presets[0].left,
  right: RT.presets[0].right,
  preset: 0,
  presetOpen: false,
  presetActive: 0,
  mode: 'loose',
  focus: 'left',
  opts: defaults(false),
  optList: RT.optList,
  helpers: RT.helpers,
});

Object.assign(V.config.globals, {
  pgState,
  defaults,
  compute,
  lines,
  cols,
  hl: (s) => highlight(String(s)) + '\n',
  insert,
  listKey,
  focusTab,
  focusEl,
  applyTheme,
  goLang,
  copyText,
  presets: RT.presets,
  RT,
  isDark: () => document.documentElement.classList.contains('dark'),
});

for (const island of document.querySelectorAll('[data-island]')) V.start(island);

/* ---------- scroll reveal ---------- */

const reveal = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  reveal.forEach((el) => io.observe(el));
} else {
  reveal.forEach((el) => el.classList.add('in'));
}

/* ---------- hero: live examples run with the real library ---------- */

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const runDemo = (src) => {
  try {
    const fn = new Function('equal', 'strictEqual', 'diff', 'ref', '"use strict"; return (' + src + ');');
    return fn(equal, strictEqual, diff, { koi: 1 });
  } catch (err) {
    return String(err && err.message);
  }
};
const demoCode = document.getElementById('demo-code');
const demoValue = document.getElementById('demo-value');
if (demoCode && demoValue) {
  let i = 0;
  const show = () => {
    const src = RT.demos[i % RT.demos.length];
    const value = runDemo(src);
    demoCode.innerHTML = highlight(src);
    demoValue.textContent = typeof value === 'string' ? JSON.stringify(value) : String(value);
    demoValue.className = 'res-value ' + (value === true ? 'is-true' : value === false ? 'is-false' : 'is-text');
    demoCode.parentElement.parentElement.classList.remove('flash');
    void demoCode.offsetWidth;
    demoCode.parentElement.parentElement.classList.add('flash');
    i++;
  };
  show();
  if (!reduced) setInterval(show, 3600);
}

/* ---------- bento: structuredClone round trips, checked live ---------- */

const roundtrip = document.getElementById('roundtrip');
if (roundtrip) {
  for (const src of RT.roundtrip) {
    const made = evaluate(src);
    const ok = made.ok && equal(made.value, structuredClone(made.value));
    const li = document.createElement('li');
    li.innerHTML = '<code>' + highlight(src.length > 34 ? src.slice(0, 32) + '...' : src) + '</code><span class="' + (ok ? 'rt-ok' : 'rt-bad') + '">' + (ok ? 'true' : 'false') + '</span>';
    roundtrip.append(li);
  }
}

/* ---------- how to: copy buttons ---------- */

const howCode = JSON.parse(document.getElementById('howto-code').textContent);
for (const btn of document.querySelectorAll('[data-copy]')) {
  const label = btn.querySelector('span');
  const idle = label.textContent;
  btn.addEventListener('click', async () => {
    if (!(await copyText(howCode[btn.dataset.copy]))) return;
    btn.classList.add('done');
    label.textContent = RT.copied;
    setTimeout(() => {
      btn.classList.remove('done');
      label.textContent = idle;
    }, 1600);
  });
}

/* ---------- header condenses on scroll, parallax, counters ---------- */

const header = document.querySelector('.masthead');
const layers = [...document.querySelectorAll('.parallax')];
let ticking = false;
const onScroll = () => {
  ticking = false;
  header.classList.toggle('scrolled', scrollY > 12);
  if (!reduced && scrollY < 900) {
    for (const el of layers) el.style.translate = '0 ' + (scrollY * Number(el.dataset.depth) * 6).toFixed(1) + 'px';
  }
};
addEventListener('scroll', () => {
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(onScroll);
  }
}, { passive: true });
onScroll();

const countUp = (el) => {
  const target = Number(el.dataset.count);
  const decimals = Number(el.dataset.decimals || 0);
  const suffix = el.dataset.suffix || '';
  if (reduced || !target) return;
  const start = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - start) / 1200);
    const eased = 1 - (1 - p) ** 3;
    el.textContent = (target * eased).toFixed(decimals) + suffix;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};
if ('IntersectionObserver' in window) {
  const counters = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        countUp(e.target);
        counters.unobserve(e.target);
      }
    }
  });
  document.querySelectorAll('[data-count]').forEach((el) => counters.observe(el));
}

/* ---------- hero: two koi that notice the pointer ---------- */

const pondCanvas = document.getElementById('pond');
if (pondCanvas && pondCanvas.getContext) {
  const wrap = pondCanvas.parentElement;
  const ctx = pondCanvas.getContext('2d');
  const C = 300; // the drawing works in the 600 by 600 space of the hero SVG
  let scale = 1;
  let colors = {};
  const readColors = () => {
    const css = getComputedStyle(document.documentElement);
    const v = (name) => css.getPropertyValue(name).trim();
    colors = { ink: v('--ink'), shu: v('--shu'), white: v('--koi-white'), sumi: v('--koi-sumi'), eye: v('--ink-eye') };
  };
  readColors();
  new MutationObserver(() => {
    readColors();
    if (reduced) draw(performance.now());
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  const SEG = 16;
  const makeKoi = (scheme, phase) => {
    const a = phase;
    const x = C + Math.cos(a) * 95;
    const y = C + Math.sin(a) * 95;
    const heading = a + Math.PI / 2;
    const pts = Array.from({ length: SEG }, (_, i) => ({ x: x - Math.cos(heading) * i * 7, y: y - Math.sin(heading) * i * 7 }));
    return { scheme, phase, heading, speed: 1.1, pts, wiggle: Math.random() * 6 };
  };
  const fish = [makeKoi('kohaku', 0), makeKoi('sumi', Math.PI)];
  const ripples = [];
  let pointer = null;
  let flee = null;
  let orbit = 0;

  const toLocal = (e) => {
    const r = pondCanvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 600, y: ((e.clientY - r.top) / r.height) * 600 };
  };
  wrap.addEventListener('pointermove', (e) => (pointer = toLocal(e)));
  wrap.addEventListener('pointerleave', () => (pointer = null));
  wrap.addEventListener('pointerdown', (e) => {
    const p = toLocal(e);
    ripples.push({ ...p, t: performance.now() });
    flee = { ...p, until: performance.now() + 1400 };
    if (reduced) draw(performance.now());
  });

  const resize = () => {
    const r = wrap.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    pondCanvas.width = Math.round(r.width * dpr);
    pondCanvas.height = Math.round(r.height * dpr);
    scale = (r.width * dpr) / 600;
    if (reduced) draw(performance.now());
  };
  new ResizeObserver(resize).observe(wrap);

  const clampToPond = (p, max = 205) => {
    const dx = p.x - C;
    const dy = p.y - C;
    const d = Math.hypot(dx, dy);
    return d > max ? { x: C + (dx / d) * max, y: C + (dy / d) * max } : p;
  };

  const step = (now) => {
    orbit += 0.0045;
    for (const k of fish) {
      const a = orbit + k.phase;
      let target = { x: C + Math.cos(a) * 100, y: C + Math.sin(a) * 100 };
      let pace = 1.1;
      if (pointer) {
        const p = clampToPond(pointer, 190);
        const side = k.scheme === 'kohaku' ? 1 : -1;
        target = { x: p.x + Math.cos(a) * 38 * side, y: p.y + Math.sin(a) * 38 * side };
        pace = 1.5;
      }
      if (flee && now < flee.until) {
        const dx = k.pts[0].x - flee.x;
        const dy = k.pts[0].y - flee.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 170) {
          target = clampToPond({ x: k.pts[0].x + (dx / d) * 160, y: k.pts[0].y + (dy / d) * 160 });
          pace = 3.2;
        }
      }
      const head = k.pts[0];
      const want = Math.atan2(target.y - head.y, target.x - head.x);
      let turn = want - k.heading;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      k.heading += Math.max(-0.06, Math.min(0.06, turn)) + Math.sin(now / 340 + k.wiggle) * 0.012;
      k.speed += (pace - k.speed) * 0.04;
      head.x += Math.cos(k.heading) * k.speed;
      head.y += Math.sin(k.heading) * k.speed;
      const kept = clampToPond(head, 225);
      head.x = kept.x;
      head.y = kept.y;
      for (let i = 1; i < SEG; i++) {
        const prev = k.pts[i - 1];
        const cur = k.pts[i];
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const d = Math.hypot(dx, dy) || 1;
        cur.x = prev.x + (dx / d) * 8.6;
        cur.y = prev.y + (dy / d) * 8.6;
      }
    }
  };

  // half width of the body at spine index i: a koi is widest just behind the head
  const width = (i) => {
    const t = i / (SEG - 1);
    return 4 + 20 * Math.sin(Math.PI * Math.min(1, (t + 0.1) * 1.05)) * (1 - t * 0.75);
  };
  const sides = (k) => {
    const left = [];
    const right = [];
    k.pts.forEach((p, i) => {
      const q = k.pts[Math.min(SEG - 1, i + 1)];
      const r0 = k.pts[Math.max(0, i - 1)];
      const ang = Math.atan2(r0.y - q.y, r0.x - q.x) + Math.PI / 2;
      const w = width(i);
      left.push({ x: p.x + Math.cos(ang) * w, y: p.y + Math.sin(ang) * w });
      right.push({ x: p.x - Math.cos(ang) * w, y: p.y - Math.sin(ang) * w });
    });
    return { left, right };
  };
  const smooth = (points) => {
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++) {
      const mx = (points[i].x + points[i + 1].x) / 2;
      const my = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, mx, my);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
  };
  const blob = (k, i, rw, color) => {
    const p = k.pts[i];
    const q = k.pts[i + 1];
    const ang = Math.atan2(p.y - q.y, p.x - q.x);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, width(i) * rw, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  };
  const drawKoi = (k, now) => {
    const body = k.scheme === 'kohaku' ? colors.white : colors.sumi;
    const { left, right } = sides(k);
    const tail = k.pts[SEG - 1];
    const before = k.pts[SEG - 3];
    const ta = Math.atan2(tail.y - before.y, tail.x - before.x);
    const flick = Math.sin(now / 160 + k.wiggle) * 0.35;
    // tail fin
    ctx.beginPath();
    ctx.moveTo(tail.x, tail.y);
    ctx.quadraticCurveTo(tail.x + Math.cos(ta + 0.6 + flick) * 26, tail.y + Math.sin(ta + 0.6 + flick) * 26, tail.x + Math.cos(ta + 0.45 + flick) * 30, tail.y + Math.sin(ta + 0.45 + flick) * 30);
    ctx.quadraticCurveTo(tail.x + Math.cos(ta + flick) * 16, tail.y + Math.sin(ta + flick) * 16, tail.x + Math.cos(ta - 0.45 + flick) * 30, tail.y + Math.sin(ta - 0.45 + flick) * 30);
    ctx.quadraticCurveTo(tail.x + Math.cos(ta - 0.6 + flick) * 20, tail.y + Math.sin(ta - 0.6 + flick) * 20, tail.x, tail.y);
    ctx.fillStyle = body;
    ctx.globalAlpha = 0.8;
    ctx.fill();
    // pectoral fins
    for (const s of [1, -1]) {
      const p = k.pts[4];
      const q = k.pts[5];
      const ang = Math.atan2(p.y - q.y, p.x - q.x);
      const sweep = Math.sin(now / 260 + k.wiggle + s) * 0.25;
      ctx.beginPath();
      ctx.ellipse(p.x + Math.cos(ang + s * 1.6) * 20, p.y + Math.sin(ang + s * 1.6) * 20, 15, 6.5, ang + s * (2.3 + sweep), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // body
    ctx.beginPath();
    smooth(left);
    const rr = [...right].reverse();
    for (const p of rr) ctx.lineTo(p.x, p.y);
    const h = k.pts[0];
    const h1 = k.pts[1];
    const ha = Math.atan2(h.y - h1.y, h.x - h1.x);
    ctx.quadraticCurveTo(h.x + Math.cos(ha) * 9, h.y + Math.sin(ha) * 9, left[0].x, left[0].y);
    ctx.closePath();
    ctx.fillStyle = body;
    ctx.fill();
    if (k.scheme === 'kohaku') {
      ctx.save();
      ctx.clip();
      blob(k, 1, 0.75, colors.shu);
      blob(k, 5, 1.05, colors.shu);
      blob(k, 9, 0.8, colors.shu);
      ctx.restore();
      ctx.strokeStyle = colors.ink;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      ctx.save();
      ctx.clip();
      blob(k, 6, 0.6, colors.white);
      ctx.restore();
    }
    // eyes
    ctx.fillStyle = colors.eye;
    for (const s of [1, -1]) {
      ctx.beginPath();
      ctx.arc(h.x - Math.cos(ha) * 4 + Math.cos(ha + s * Math.PI / 2) * 6, h.y - Math.sin(ha) * 4 + Math.sin(ha + s * Math.PI / 2) * 6, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  const drawRipples = (now) => {
    for (let i = ripples.length - 1; i >= 0; i--) {
      const age = (now - ripples[i].t) / 2600;
      if (age > 1) {
        ripples.splice(i, 1);
        continue;
      }
      for (let j = 0; j < 3; j++) {
        const a = age - j * 0.12;
        if (a <= 0) continue;
        ctx.beginPath();
        ctx.arc(ripples[i].x, ripples[i].y, 6 + a * 120, 0, Math.PI * 2);
        ctx.strokeStyle = colors.ink;
        ctx.globalAlpha = (1 - a) * 0.5;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  };
  function draw(now) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, 600, 600);
    drawRipples(now);
    // shadows under the fish, a hint of depth
    ctx.save();
    ctx.translate(6, 9);
    ctx.globalAlpha = 0.12;
    const keep = colors;
    colors = { ...colors, white: keep.ink, sumi: keep.ink, shu: keep.ink, eye: keep.ink };
    for (const k of fish) drawKoi(k, now);
    colors = keep;
    ctx.restore();
    ctx.globalAlpha = 1;
    for (const k of fish) drawKoi(k, now);
  }

  wrap.classList.add('js-pond');
  if (reduced) {
    for (let i = 0; i < 40; i++) step(0);
    resize();
  } else {
    let visible = true;
    let raf = 0;
    const loop = (now) => {
      step(now);
      draw(now);
      raf = visible ? requestAnimationFrame(loop) : 0;
    };
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    }).observe(wrap);
    for (let i = 0; i < 40; i++) step(0);
    resize();
    raf = requestAnimationFrame(loop);
  }
}
