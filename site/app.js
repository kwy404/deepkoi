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

const header = document.querySelector('.site-header');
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
