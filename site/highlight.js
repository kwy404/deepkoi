// Minimal JavaScript highlighter for the site: comments, strings, numbers,
// keywords, function calls and properties. Used at build time for the code
// samples and inlined in the page for the playground editors.
const KEYWORDS = new Set([
  'import', 'from', 'export', 'const', 'let', 'var', 'new', 'return', 'function', 'if', 'else',
  'true', 'false', 'null', 'undefined', 'NaN', 'Infinity', 'class', 'extends', 'await', 'async',
  'require', 'typeof', 'of', 'for', 'this', 'test', 'assert',
]);

const TOKEN =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^'\\\n]|\\.)*'?|"(?:[^"\\\n]|\\.)*"?|`(?:[^`\\]|\\.)*`?)|(-?\b(?:0x[\da-f]+|\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?n?)\b)|([A-Za-z_$][\w$]*)|(\s+)|([\s\S])/gi;

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function highlight(code) {
  let out = '';
  let m;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(code)) !== null) {
    const [text, comment, string, number, word] = m;
    const e = escapeHtml(text);
    if (comment) out += '<span class="tk-c">' + e + '</span>';
    else if (string) out += '<span class="tk-s">' + e + '</span>';
    else if (number) out += '<span class="tk-n">' + e + '</span>';
    else if (word) {
      if (KEYWORDS.has(word)) out += '<span class="tk-k">' + e + '</span>';
      else if (code[TOKEN.lastIndex] === '(') out += '<span class="tk-f">' + e + '</span>';
      else if (/^[A-Z]/.test(word)) out += '<span class="tk-t">' + e + '</span>';
      else if (code[TOKEN.lastIndex] === ':') out += '<span class="tk-p">' + e + '</span>';
      else out += e;
    } else out += e;
  }
  return out;
}
