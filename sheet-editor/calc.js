'use strict';
/* Avora Spreadsheet: formula engine and number formats. No dependencies, runs in the page and in Node (tests).
   Formulas are stored in the file format's own language: English names, "," between arguments, "." for decimals. */
(function (root) {
  const MAXR = 1048576, MAXC = 16384;
  const E = (c) => ({ e: c });
  const ERRS = ['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A', '#CIRC!'];
  const VALUE = E('#VALUE!'), DIV0 = E('#DIV/0!'), REFE = E('#REF!'), NAME = E('#NAME?'), NUM = E('#NUM!'), NA = E('#N/A'), CIRC = E('#CIRC!');
  const isErr = (v) => v !== null && typeof v === 'object' && 'e' in v;

  /* ---------- addresses ---------- */
  function colName(c) { let s = ''; for (c++; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s; }
  function colNum(s) { let n = 0; for (const ch of s.toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; }
  const addr = (r, c) => colName(c) + (r + 1);
  const quoteSheet = (n) => (/^[A-Za-z_\u00c0-\uffff][\w.\u00c0-\uffff]*$/.test(n) && !/^[A-Za-z]{1,3}\d+$/.test(n) && !/^(r|c|rc)$/i.test(n) ? n : "'" + n.replace(/'/g, "''") + "'");
  function refStr(f) {
    const C = (c, a) => (a ? '$' : '') + colName(c), R = (r, a) => (a ? '$' : '') + (r + 1);
    const p = f.sh === null ? '' : quoteSheet(f.sh) + '!';
    if (f.k === 'cols') return p + C(f.c1, f.ac1) + ':' + C(f.c2, f.ac2);
    if (f.k === 'rows') return p + R(f.r1, f.ar1) + ':' + R(f.r2, f.ar2);
    const a = C(f.c1, f.ac1) + R(f.r1, f.ar1);
    return p + (f.k === 'area' ? a + ':' + C(f.c2, f.ac2) + R(f.r2, f.ar2) : a);
  }

  /* ---------- tokens ---------- */
  const SHEET = "(?:('(?:[^']|'')+'|[A-Za-z_\\u00c0-\\uffff][\\w.\\u00c0-\\uffff]*)!)?";
  const reCell = new RegExp('^' + SHEET + '(\\$?)([A-Za-z]{1,3})(\\$?)(\\d{1,7})(?::(\\$?)([A-Za-z]{1,3})(\\$?)(\\d{1,7}))?(?![\\w.(\\u00c0-\\uffff])');
  const reCols = new RegExp('^' + SHEET + '(\\$?)([A-Za-z]{1,3}):(\\$?)([A-Za-z]{1,3})(?![\\w.(\\u00c0-\\uffff])');
  const reRows = new RegExp('^' + SHEET + '(\\$?)(\\d{1,7}):(\\$?)(\\d{1,7})(?![\\w.])');
  const reName = /^[A-Za-z_\\\u00c0-\uffff][\w.\\?\u00c0-\uffff]*/;
  const unq = (s) => (s === undefined ? null : s[0] === "'" ? s.slice(1, -1).replace(/''/g, "'") : s);
  function readRef(s) {
    let m = reCell.exec(s);
    if (m) {
      const f = { t: 'ref', len: m[0].length, sh: unq(m[1]), k: m[7] ? 'area' : 'cell', ac1: !!m[2], c1: colNum(m[3]), ar1: !!m[4], r1: m[5] - 1 };
      if (m[7]) { f.ac2 = !!m[6]; f.c2 = colNum(m[7]); f.ar2 = !!m[8]; f.r2 = m[9] - 1; } else { f.ac2 = f.ac1; f.c2 = f.c1; f.ar2 = f.ar1; f.r2 = f.r1; }
      if (f.r1 < 0 || f.r2 < 0 || f.r1 >= MAXR || f.r2 >= MAXR || f.c1 >= MAXC || f.c2 >= MAXC) return null;
      return norm(f);
    }
    if ((m = reCols.exec(s))) return norm({ t: 'ref', len: m[0].length, sh: unq(m[1]), k: 'cols', ac1: !!m[2], c1: colNum(m[3]), ac2: !!m[4], c2: colNum(m[5]), r1: 0, r2: MAXR - 1, ar1: true, ar2: true });
    if ((m = reRows.exec(s))) return norm({ t: 'ref', len: m[0].length, sh: unq(m[1]), k: 'rows', ar1: !!m[2], r1: m[3] - 1, ar2: !!m[4], r2: m[5] - 1, c1: 0, c2: MAXC - 1, ac1: true, ac2: true });
    return null;
  }
  function norm(f) {
    if (f.r1 > f.r2) { [f.r1, f.r2] = [f.r2, f.r1]; [f.ar1, f.ar2] = [f.ar2, f.ar1]; }
    if (f.c1 > f.c2) { [f.c1, f.c2] = [f.c2, f.c1]; [f.ac1, f.ac2] = [f.ac2, f.ac1]; }
    return f;
  }
  function tokens(src) {
    const out = []; let i = 0;
    while (i < src.length) {
      const ch = src[i], s = src.slice(i, i + 400);
      const push = (t, len, extra) => { out.push(Object.assign({ t, s: i, len }, extra)); i += len; };
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '"') { const m = /^"((?:[^"]|"")*)"/.exec(src.slice(i)); if (!m) throw new SyntaxError('string'); push('str', m[0].length, { v: m[1].replace(/""/g, '"') }); continue; }
      if (ch === '#') { const e = ERRS.find((x) => s.toUpperCase().startsWith(x)); if (!e) throw new SyntaxError('#'); push('err', e.length, { v: E(e) }); continue; }
      const f = /[A-Za-z$'_\d\u00c0-\uffff]/.test(ch) ? readRef(s) : null;
      if (f) { push('ref', f.len, f); continue; }
      let m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s);
      if (m) { push('num', m[0].length, { v: parseFloat(m[0]) }); continue; }
      if ((m = /^('(?:[^']|'')+'|[A-Za-z_\u00c0-\uffff][\w.\u00c0-\uffff]*)!#REF!/i.exec(s))) { push('err', m[0].length, { v: REFE }); continue; }
      if ((m = reName.exec(s))) { push(/^\s*\(/.test(src.slice(i + m[0].length)) ? 'fn' : 'name', m[0].length, { v: m[0] }); continue; }
      if ((m = /^(<=|>=|<>|[-+*/^&=<>%(),;{}:@])/.exec(s))) { push('op', m[0].length, { v: m[0] }); continue; }
      throw new SyntaxError(ch);
    }
    return out;
  }
  /* rewrite every reference in a formula; fn(ref) returns new text, or null to leave it as it is */
  function mapRefs(src, fn) {
    let toks; try { toks = tokens(src); } catch (e) { return src; }
    let out = '', p = 0;
    for (const k of toks) if (k.t === 'ref') { const n = fn(Object.assign({}, k)); if (n !== null) { out += src.slice(p, k.s) + n; p = k.s + k.len; } }
    return out + src.slice(p);
  }
  /* a formula that is copied or filled moves its relative references along */
  const shift = (src, dr, dc) => (dr || dc) ? mapRefs(src, (f) => {
    if (f.k !== 'cols') { if (!f.ar1) f.r1 += dr; if (!f.ar2) f.r2 += dr; }
    if (f.k !== 'rows') { if (!f.ac1) f.c1 += dc; if (!f.ac2) f.c2 += dc; }
    if (Math.min(f.r1, f.r2, f.c1, f.c2) < 0 || Math.max(f.r1, f.r2) >= MAXR || Math.max(f.c1, f.c2) >= MAXC) return '#REF!';
    return refStr(norm(f));
  }) : src;
  /* rows or columns were inserted (n > 0) or deleted (n < 0) at index `at` of sheet `name` */
  const moved = (src, own, name, axis, at, n) => mapRefs(src, (f) => {
    if ((f.sh === null ? own : f.sh).toLowerCase() !== name.toLowerCase()) return null;
    if (f.k === (axis === 'r' ? 'cols' : 'rows')) return null;
    const a = axis + '1', b = axis + '2', max = axis === 'r' ? MAXR : MAXC;
    if (n > 0) { if (f[a] >= at) f[a] += n; if (f[b] >= at) f[b] += n; if (f[b] >= max) return '#REF!'; } else {
      const end = at - n;
      if (f[a] >= at && f[b] < end) return '#REF!';
      f[a] = f[a] >= end ? f[a] + n : Math.min(f[a], at);
      f[b] = f[b] >= end ? f[b] + n : Math.min(f[b], at - 1);
    }
    return refStr(f);
  });

  /* ---------- parser ---------- */
  function parse(src) {
    const T = tokens(src); let p = 0;
    const is = (v) => p < T.length && T[p].t === 'op' && T[p].v === v;
    const need = (v) => { if (!is(v)) throw new SyntaxError('expected ' + v); p++; };
    const bin = (next, ops) => () => { let a = next(); while (p < T.length && T[p].t === 'op' && ops.includes(T[p].v)) { const o = T[p++].v; a = { t: 'bin', o, a, b: next() }; } return a; };
    function prim() {
      const k = T[p++]; if (!k) throw new SyntaxError('end');
      if (k.t === 'num' || k.t === 'str' || k.t === 'err') return { t: 'lit', v: k.v };
      if (k.t === 'ref') return k;
      if (k.t === 'name') { const u = k.v.toUpperCase(); if (u === 'TRUE') return { t: 'lit', v: true }; if (u === 'FALSE') return { t: 'lit', v: false }; return { t: 'name', v: k.v }; }
      if (k.t === 'fn') {
        need('('); const args = [];
        if (is(')')) p++; else for (;;) {
          if (is(',') || is(')') || is(';')) args.push({ t: 'lit', v: null, miss: true }); else args.push(expr());
          if (is(',') || is(';')) { p++; continue; }
          need(')'); break;
        }
        return { t: 'fn', n: k.v.toUpperCase().replace(/^(_XLFN\.|_XLWS\.)+/, ''), args };
      }
      if (k.v === '(') { const x = expr(); need(')'); return x; }
      if (k.v === '{') {
        const rows = [[]];
        for (;;) {
          let sg = 1; if (is('-')) { sg = -1; p++; } else if (is('+')) p++;
          const x = T[p++]; if (!x) throw new SyntaxError('array');
          let v = x.v; if (x.t === 'name') v = /^true$/i.test(v) ? true : /^false$/i.test(v) ? false : NAME;
          rows[rows.length - 1].push(sg < 0 ? -v : v);
          if (is(',')) p++; else if (is(';')) { p++; rows.push([]); } else { need('}'); break; }
        }
        return { t: 'arr', v: rows };
      }
      if (k.v === '@') return prim();
      throw new SyntaxError(k.v);
    }
    const post = () => { let a = prim(); while (is('%')) { p++; a = { t: 'pct', a }; } return a; };
    const un = () => { if (is('-')) { p++; return { t: 'neg', a: un() }; } if (is('+')) { p++; return un(); } return post(); };
    const pow = bin(un, ['^']), mul = bin(pow, ['*', '/']), add = bin(mul, ['+', '-']), cat = bin(add, ['&']), expr = bin(cat, ['=', '<>', '<', '>', '<=', '>=']);
    const x = expr(); if (p < T.length) throw new SyntaxError('extra'); return x;
  }

  /* ---------- dates (1900 system) ---------- */
  function serial(y, m, d) { if (y < 1900) y += 1900; const t = Date.UTC(y, m - 1, d) / 864e5 + 25569; return t < 61 ? t - 1 : t; }
  function ymd(n) { n = Math.floor(n); if (n === 60) return { y: 1900, m: 2, d: 29, w: 3 }; if (n < 60) n++; const t = new Date((n - 25569) * 864e5); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), w: t.getUTCDay() }; }
  const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  function addMonths(n, k, end) { const a = ymd(n), t = a.y * 12 + a.m - 1 + k, y = Math.floor(t / 12), m = t % 12 + 1; return serial(y, m, end ? daysIn(y, m) : Math.min(a.d, daysIn(y, m))); }
  const nowSerial = () => { const t = new Date(); return serial(t.getFullYear(), t.getMonth() + 1, t.getDate()) + (t.getHours() * 3600 + t.getMinutes() * 60 + t.getSeconds()) / 86400; };

  /* ---------- typed text → value ---------- */
  const COMMA = (l) => l !== 'en';
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function parseNum(s, lang) {
    s = s.trim().replace(/[\u00a0\u202f]/g, ' ');
    const cm = COMMA(lang), D = cm ? ',' : '.', G = cm ? '[. ]' : '[, ]';
    let m = new RegExp('^([-+]?)(\\d{1,3}(?:' + G + '\\d{3})+)(?:' + esc(D) + '(\\d+))?$').exec(s);
    if (m) return +(m[1] + m[2].replace(/[., ]/g, '') + '.' + (m[3] || '0'));
    m = new RegExp('^([-+]?)(\\d*)(?:[' + (cm ? '.,' : '.') + '](\\d*))?(e[-+]?\\d{1,3})?$', 'i').exec(s);
    if (m && (m[2] || m[3])) return +(m[1] + (m[2] || '0') + '.' + (m[3] || '0') + (m[4] || ''));
    return NaN;
  }
  const CUR = { '€': '€', $: '$', '£': '£', '₺': '₺', '¥': '¥', '₹': '₹' };
  function dateFmt(lang, us) { return lang === 'en' ? (us ? 'm/d/yyyy' : 'dd/mm/yyyy') : lang === 'tr' || lang === 'de' ? 'dd.mm.yyyy' : 'dd/mm/yyyy'; }
  function parseDate(s, lang, us) {
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s), y, mo, d;
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; } else {
      m = /^(\d{1,2})([./-])(\d{1,2})\2(\d{4}|\d{2})$/.exec(s); if (!m) return NaN;
      y = +m[4]; if (m[4].length === 2) y += y < 30 ? 2000 : 1900;
      if (us && m[2] === '/') { mo = +m[1]; d = +m[3]; } else { d = +m[1]; mo = +m[3]; }
    }
    if (y < 1900 || mo < 1 || mo > 12 || d < 1 || d > daysIn(y, mo)) return NaN;
    return serial(y, mo, d);
  }
  const BOOLS = { TRUE: true, FALSE: false, 'DOĞRU': true, 'YANLIŞ': false, WAHR: true, FALSCH: false, VRAI: true, FAUX: false, VERDADERO: true, FALSO: false };
  /* what a person typed → { v, nf? } */
  function parseInput(str, lang, us) {
    if (str === '') return { v: null };
    if (str[0] === "'") return { v: str.slice(1) };
    const s = str.trim(), u = s.toUpperCase();
    if (u in BOOLS) return { v: BOOLS[u] };
    if (ERRS.includes(u)) return { v: E(u) };
    if (!/\d/.test(s) || /^[-+]?0\d/.test(s)) { const t = parseDate(s, lang, us); if (t !== t && !/^\d{1,2}:/.test(s)) return { v: str }; }
    if (s.replace(/\D/g, '').length > 15) return { v: str };
    const c = /^([-+]?)([€$£₺¥₹])\s?(.+)$/.exec(s) || null, c2 = /^(.+?)\s?([€$£₺¥₹]|TL)$/.exec(s);
    if (c || c2) { const n = c ? parseNum(c[1] + c[3], lang) : parseNum(c2[1], lang); if (n === n) return { v: n, nf: curFmt(c ? c[2] : c2[2] === 'TL' ? '₺' : c2[2], lang) }; }
    if (/%$|^-?%/.test(s)) { const b = s.replace('%', '').trim(), n = parseNum(b, lang); if (n === n) return { v: +(n / 100).toPrecision(15), nf: /[.,]\d/.test(b) ? '0.00%' : '0%' }; }
    const n = parseNum(s, lang); if (n === n) return { v: n };
    const d = parseDate(s, lang, us); if (d === d) return { v: d, nf: 'mm-dd-yy' };
    let m = /^(\d{1,3}):([0-5]\d)(?::([0-5]\d))?$/.exec(s);
    if (m) return { v: (+m[1] * 3600 + +m[2] * 60 + +(m[3] || 0)) / 86400, nf: +m[1] > 23 ? '[h]:mm:ss' : m[3] ? 'h:mm:ss' : 'h:mm' };
    m = /^(\S+) (\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/.exec(s);
    if (m && m[2] < 24) { const x = parseDate(m[1], lang, us); if (x === x) return { v: x + (+m[2] * 3600 + +m[3] * 60 + +(m[4] || 0)) / 86400, nf: 'm/d/yy h:mm' }; }
    return { v: str };
  }
  const curFmt = (sym, lang) => (lang === 'en' || sym === '₺' && lang === 'tr' ? `[$${sym}]#,##0.00` : `#,##0.00\\ [$${sym}]`);

  /* ---------- number formats ---------- */
  const secCache = new Map();
  function sections(code) {
    let r = secCache.get(code); if (r) return r;
    r = []; let cur = '', q = false, b = false;
    for (let i = 0; i < code.length; i++) {
      const ch = code[i];
      if (q) { cur += ch; if (ch === '"') q = false; } else if (b) { cur += ch; if (ch === ']') b = false; } else if (ch === '\\') { cur += ch + (code[++i] || ''); } else if (ch === '"') { q = true; cur += ch; } else if (ch === '[') { b = true; cur += ch; } else if (ch === ';') { r.push(cur); cur = ''; } else cur += ch;
    }
    r.push(cur); r = r.map(compile); secCache.set(code, r); return r;
  }
  function compile(s) {
    const o = { items: [], color: null, cond: null, date: false, text: false, general: false }; let i = 0;
    const lit = (t) => { const l = o.items[o.items.length - 1]; if (l && l.k === 'lit') l.v += t; else o.items.push({ k: 'lit', v: t }); };
    while (i < s.length) {
      const ch = s[i], rest = s.slice(i); let m;
      if (ch === '"') { const j = s.indexOf('"', i + 1); lit(s.slice(i + 1, j < 0 ? s.length : j)); i = j < 0 ? s.length : j + 1; } else if (ch === '\\') { lit(s[i + 1] || ''); i += 2; } else if (ch === '_') { lit(' '); i += 2; } else if (ch === '*') { i += 2; } else if (ch === '[') {
        const j = s.indexOf(']', i), t = s.slice(i + 1, j < 0 ? s.length : j); i = j < 0 ? s.length : j + 1;
        if (/^h+$|^m+$|^s+$/i.test(t)) { o.date = true; o.items.push({ k: 'el', v: t.toLowerCase() }); } else if (t[0] === '$') lit(t.slice(1).split('-')[0]); else if ((m = /^(<=|>=|<>|=|<|>)(-?[\d.]+)$/.exec(t))) o.cond = [m[1], +m[2]]; else if (/^(black|blue|cyan|green|magenta|red|white|yellow)$/i.test(t)) o.color = { black: '#000000', blue: '#0000ff', cyan: '#00a0a0', green: '#008000', magenta: '#c000c0', red: '#d00000', white: '#ffffff', yellow: '#b08000' }[t.toLowerCase()];
      } else if ((m = /^general/i.exec(rest))) { o.general = true; o.items.push({ k: 'gen' }); i += 7; } else if ((m = /^(am\/pm|a\/p)/i.exec(rest))) { o.date = o.ap = true; o.items.push({ k: 'ap' }); i += m[0].length; } else if ((m = /^(y+|m+|d+|h+|s+(?:\.0+)?)/i.exec(rest))) { o.date = true; o.items.push({ k: 'dt', v: m[0].toLowerCase() }); i += m[0].length; } else if (ch === '@') { o.text = true; o.items.push({ k: 'at' }); i++; } else if ((m = /^E([+-])(0+)/i.exec(rest))) { o.exp = m[2].length; o.items.push({ k: 'exp', p: m[1] === '+' }); i += m[0].length; } else if ('0#?'.includes(ch)) { o.items.push({ k: 'd', v: ch }); i++; } else if (ch === '.') { o.items.push({ k: 'pt' }); i++; } else if (ch === ',') { o.items.push({ k: 'cm' }); i++; } else if (ch === '%') { o.pct = (o.pct || 0) + 1; lit('%'); i++; } else { lit(ch); i++; }
    }
    if (o.date) {
      const D = o.items.filter((x) => x.k !== 'lit');
      D.forEach((x, j) => { if (x.k === 'dt' && /^m{1,2}$/.test(x.v)) { const a = D[j - 1], b = D[j + 1]; if ((a && (a.k === 'dt' && a.v[0] === 'h' || a.k === 'el' && a.v[0] === 'h')) || (b && b.k === 'dt' && b.v[0] === 's')) x.min = true; } });
    } else {
      const D = o.items; let last = -1, first = -1; D.forEach((x, j) => { if (x.k === 'd') { last = j; if (first < 0) first = j; } });
      o.scale = 0; let pt = D.findIndex((x) => x.k === 'pt'); const intEnd = pt < 0 ? D.length : pt;
      D.forEach((x, j) => { if (x.k !== 'cm') return; if (j > last && last >= 0) o.scale++; else if (j > first && j < intEnd) { let nx = -1; for (let q = j + 1; q < intEnd; q++) if (D[q].k === 'd') { nx = q; break; } if (nx < 0) o.scale++; else o.group = true; } });
      o.items = D.filter((x) => x.k !== 'cm'); pt = o.items.findIndex((x) => x.k === 'pt');
      o.dec = pt < 0 ? 0 : o.items.filter((x, j) => x.k === 'd' && j > pt).length; o.hasNum = first >= 0;
      if (/\?+\s*\/\s*[?\d]+|#\s*\/\s*[#?\d]+/.test(s)) o.frac = true;
    }
    return o;
  }
  const isDateFmt = (nf) => !!nf && nf !== 'General' && sections(nf)[0].date;
  function roundTo(x, d) {
    if (!isFinite(x)) return x; const s = Math.abs(x) + '';
    if (s.includes('e')) { const p = Math.pow(10, d); return Math.sign(x) * Math.round(Math.abs(x) * p) / p; }
    return Math.sign(x) * +(Math.round(+(+Math.abs(x).toPrecision(15) + 'e' + d)) + 'e' + -d);
  }
  function general(v, lang) {
    const a = Math.abs(v); let s;
    if (a !== 0 && (a >= 1e11 || a < 1e-9)) { s = v.toExponential(5).replace(/\.?0+e/, 'e').replace(/e([+-])(\d)$/, 'E$10$2').replace('e', 'E'); } else { const k = a < 1 ? 0 : Math.floor(Math.log10(a)) + 1; s = String(+v.toFixed(Math.max(0, Math.min(9, 10 - k)))); if (s.includes('e')) s = v.toFixed(9).replace(/0+$/, ''); }
    return COMMA(lang) ? s.replace('.', ',') : s;
  }
  const SEP = { en: ',', tr: '.', de: '.', es: '.', fr: '\u202f' };
  const names = {};
  function dname(kind, i, lang) { const k = lang + kind; if (!names[k]) { const f = new Intl.DateTimeFormat(lang, { [kind[0] === 'm' ? 'month' : 'weekday']: kind[1] === 'l' ? 'long' : 'short', timeZone: 'UTC' }); names[k] = Array.from({ length: kind[0] === 'm' ? 12 : 7 }, (_, j) => f.format(new Date(Date.UTC(2023, kind[0] === 'm' ? j : 0, kind[0] === 'm' ? 15 : j + 1)))); } return names[k][i]; }
  function fmtDate(v, sec, lang) {
    if (v < 0 || v > 2958466) return '########';
    const fs = sec.items.find((x) => x.k === 'dt' && x.v[0] === 's' && x.v.includes('.')), dec = fs ? fs.v.split('.')[1].length : 0;
    let day = Math.floor(v), secs = roundTo((v - day) * 86400, dec); if (secs >= 86400) { secs -= 86400; day++; }
    const D = ymd(day), h = Math.floor(secs / 3600 + 1e-9), mi = Math.floor((secs - h * 3600) / 60 + 1e-9), s = secs - h * 3600 - mi * 60, p2 = (n) => String(n).padStart(2, '0');
    return sec.items.map((x) => {
      if (x.k === 'lit') return x.v; if (x.k === 'pt') return '.'; if (x.k === 'cm') return ','; if (x.k === 'ap') return h < 12 ? 'AM' : 'PM';
      if (x.k === 'el') { const n = x.v[0] === 'h' ? day * 24 + h : x.v[0] === 'm' ? (day * 24 + h) * 60 + mi : (day * 24 + h) * 3600 + mi * 60 + Math.floor(s); return String(n).padStart(x.v.length, '0'); }
      if (x.k !== 'dt') return ''; const n = x.v.length;
      switch (x.v[0]) {
        case 'y': return n <= 2 ? p2(D.y % 100) : String(D.y);
        case 'm': if (x.min) return n > 1 ? p2(mi) : String(mi); return n === 1 ? String(D.m) : n === 2 ? p2(D.m) : n === 3 ? dname('ms', D.m - 1, lang) : n === 5 ? dname('ml', D.m - 1, lang)[0] : dname('ml', D.m - 1, lang);
        case 'd': return n === 1 ? String(D.d) : n === 2 ? p2(D.d) : dname(n === 3 ? 'ds' : 'dl', D.w, lang);
        case 'h': { const q = sec.ap ? (h % 12 || 12) : h; return n > 1 ? p2(q) : String(q); }
        default: { const t = dec && x === fs ? s.toFixed(dec) : String(Math.floor(s + 1e-9)); const w = x.v.split('.')[0].length > 1 ? t.replace(/^\d(?=\D|$)/, '0$&') : t; return COMMA(lang) ? w.replace('.', ',') : w; }
      }
    }).join('');
  }
  function fmtNumber(x, sec, lang) {
    if (sec.general) return sec.items.map((i) => (i.k === 'gen' ? general(x, lang) : i.k === 'lit' ? i.v : '')).join('');
    if (sec.frac) return general(x, lang);
    if (!sec.hasNum) return sec.items.map((i) => (i.k === 'lit' ? i.v : i.k === 'at' ? general(x, lang) : '')).join('');
    x = x * Math.pow(100, sec.pct || 0) / Math.pow(1000, sec.scale); let ex = 0;
    if (sec.exp) { ex = x === 0 ? 0 : Math.floor(Math.log10(x)); x = roundTo(x / Math.pow(10, ex), sec.dec); if (x >= 10) { x /= 10; ex++; } }
    const f = Math.min(sec.dec, 20), t = roundTo(x, f).toFixed(f).split('.'), int = t[0] === '0' ? '' : t[0], fr = t[1] || '';
    const pt = sec.items.findIndex((i) => i.k === 'pt'), I = sec.items.map((i, j) => (i.k === 'd' && (pt < 0 || j < pt) ? j : -1)).filter((j) => j >= 0);
    const out = sec.items.map((i) => (i.k === 'lit' ? i.v : ''));
    let k = int.length, n = 0; const g = SEP[lang] || ',';
    for (let q = I.length - 1; q >= 0; q--) {
      let s = ''; const put = (d) => { if (sec.group && n && n % 3 === 0) s = g + s; s = d + s; n++; };
      if (k > 0) put(int[--k]); else if (sec.items[I[q]].v === '0') put('0'); else if (sec.items[I[q]].v === '?') s = ' ';
      if (q === 0) while (k > 0) put(int[--k]);
      out[I[q]] = s;
    }
    if (pt >= 0) {
      let j = 0, last = -1; const F = []; sec.items.forEach((i, z) => { if (i.k === 'd' && z > pt) F.push(z); });
      F.forEach((z, q) => { if (sec.items[z].v === '0' || +fr.slice(q) > 0) last = q; });
      F.forEach((z, q) => { out[z] = q <= last ? fr[j] : ''; j++; }); out[pt] = COMMA(lang) ? ',' : '.';
    }
    if (sec.exp) out[sec.items.findIndex((i) => i.k === 'exp')] = 'E' + (ex < 0 ? '-' : sec.items.find((i) => i.k === 'exp').p ? '+' : '') + String(Math.abs(ex)).padStart(sec.exp, '0');
    return out.join('');
  }
  /* value + format code → { t: text, c: colour or null } */
  function format(v, nf, lang, us) {
    if (v === null || v === undefined) return { t: '', c: null };
    if (isErr(v)) return { t: v.e, c: null };
    if (typeof v === 'boolean') return { t: v ? { tr: 'DOĞRU', de: 'WAHR', fr: 'VRAI', es: 'VERDADERO' }[lang] || 'TRUE' : { tr: 'YANLIŞ', de: 'FALSCH', fr: 'FAUX', es: 'FALSO' }[lang] || 'FALSE', c: null };
    if (!nf || nf === 'General') return { t: typeof v === 'number' ? general(v, lang) : String(v), c: null };
    if (nf === 'mm-dd-yy') nf = dateFmt(lang, us); else if (nf === 'm/d/yy h:mm') nf = dateFmt(lang, us) + (us && lang === 'en' ? ' h:mm AM/PM' : ' hh:mm');
    const S = sections(nf);
    if (typeof v === 'string') { const s = S.length > 3 ? S[3] : S.find((x) => x.text); return { t: s ? s.items.map((i) => (i.k === 'at' ? v : i.k === 'lit' ? i.v : '')).join('') : v, c: s ? s.color : null }; }
    let s, neg = v < 0; const test = (c) => ({ '<': v < c[1], '>': v > c[1], '<=': v <= c[1], '>=': v >= c[1], '=': v === c[1], '<>': v !== c[1] }[c[0]]);
    if (S[0].cond) { s = S.find((x) => x.cond && test(x.cond)) || S.find((x) => !x.cond) || S[0]; } else if (S.length === 1 || S.length === 2 && S[1].text) s = S[0]; else if (v > 0) s = S[0]; else if (v < 0) { s = S[1]; neg = false; } else s = S[2] && !S[2].text ? S[2] : S[0];
    if (s.text && !s.hasNum && !s.general) return { t: general(v, lang), c: s.color };
    if (s.date) return { t: fmtDate(v, s, lang), c: s.color };
    let t = fmtNumber(Math.abs(v), s, lang); if (neg && /[1-9]/.test(t)) t = '-' + t; if (lang === 'tr') t = t.replace(/^(-?)([\d.,]+)\s?%$/, '$1%$2'); return { t, c: s.color };
  }

  /* ---------- values ---------- */
  class Ref { constructor(s, r1, c1, r2, c2) { Object.assign(this, { s, r1, c1, r2, c2 }); } }
  class Arr { constructor(a) { this.a = a; } }
  const num = (v) => { if (typeof v === 'number') return v; if (v === null || v === undefined) return 0; if (typeof v === 'boolean') return v ? 1 : 0; if (isErr(v)) return v; const p = parseInput(String(v).trim(), 'en', false).v; return typeof p === 'number' && String(v).trim() !== '' ? p : VALUE; };
  const text = (v) => (v === null || v === undefined ? '' : isErr(v) ? v : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : typeof v === 'number' ? String(+v.toPrecision(15)).replace('e', 'E') : String(v));
  const bool = (v) => { if (typeof v === 'boolean') return v; if (v === null) return false; if (typeof v === 'number') return v !== 0; if (isErr(v)) return v; const u = v.toUpperCase(); return u === 'TRUE' ? true : u === 'FALSE' ? false : VALUE; };
  const rank = (v) => (typeof v === 'number' ? 1 : typeof v === 'string' ? 2 : 3);
  function cmp(a, b) {
    if (a === null) a = typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0; if (b === null) b = typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0;
    const x = rank(a), y = rank(b); if (x !== y) return x - y;
    if (x === 2) { const p = a.toLowerCase(), q = b.toLowerCase(); return p === q ? 0 : p < q ? -1 : 1; }
    if (x === 1 && a !== b && Math.abs(a - b) < Math.abs(a) * 1e-15) return 0; return a < b ? -1 : a > b ? 1 : 0;
  }
  function op(o, a, b) {
    if (isErr(a)) return a; if (isErr(b)) return b;
    if (o === '&') return text(a) + text(b);
    if ('=<>'.includes(o[0])) { const c = cmp(a, b); return o === '=' ? c === 0 : o === '<>' ? c !== 0 : o === '<' ? c < 0 : o === '>' ? c > 0 : o === '<=' ? c <= 0 : c >= 0; }
    a = num(a); b = num(b); if (isErr(a)) return a; if (isErr(b)) return b; let r;
    switch (o) {
      case '+': r = a + b; if (r && Math.abs(r) < Math.max(Math.abs(a), Math.abs(b)) * 2e-15) r = 0; break;
      case '-': r = a - b; if (r && Math.abs(r) < Math.max(Math.abs(a), Math.abs(b)) * 2e-15) r = 0; break;
      case '*': r = a * b; break; case '/': if (b === 0) return DIV0; r = a / b; break;
      default: if (a === 0 && b === 0) return NUM; if (a === 0 && b < 0) return DIV0; r = Math.pow(a, b);
    }
    return Number.isFinite(r) ? r : NUM;
  }
  function criteria(x) {
    if (isErr(x)) return (v) => isErr(v) && v.e === x.e;
    if (typeof x === 'string') {
      const m = /^(<=|>=|<>|=|<|>)?([\s\S]*)$/.exec(x), o = m[1] || '=', s = m[2], n = parseInput(s, 'en', false).v;
      if (typeof n === 'number' || typeof n === 'boolean') { const same = (v) => typeof v === typeof n || (typeof n === 'number' && typeof v === 'string' && typeof parseInput(v, 'en').v === 'number'); return (v) => { if (o === '<>') return !(same(v) && num(v) === num(n)); if (v === null || !same(v)) return false; return op(o, num(v), num(n)); }; }
      if (o === '=' || o === '<>') {
        if (s === '') return o === '=' ? (m[1] ? (v) => v === null : (v) => v === null || v === '') : (v) => v !== null;
        const re = wild(s); return (v) => { const h = typeof v === 'string' && re.test(v); return o === '=' ? h : !h; };
      }
      return (v) => typeof v === 'string' && op(o, v, s) === true;
    }
    if (x === null) x = 0; return (v) => typeof v === typeof x && cmp(v, x) === 0 || typeof x === 'number' && typeof v === 'string' && num(v) === x;
  }
  function wild(s, part) { let r = ''; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '~' && '*?~'.includes(s[i + 1] || ' ')) r += esc(s[++i]); else r += c === '*' ? '[\\s\\S]*' : c === '?' ? '[\\s\\S]' : esc(c); } return new RegExp(part ? r : '^' + r + '$', 'i'); }

  /* ---------- the engine ---------- */
  class Unsupported extends Error {}
  class Defer { constructor(s, r, c) { Object.assign(this, { s, r, c }); } }
  const key = (r, c) => r * MAXC + c;
  const astCache = new Map();
  function ast(f) { let a = astCache.get(f); if (a === undefined) { try { a = parse(f); } catch (e) { a = null; } if (astCache.size > 60000) astCache.clear(); astCache.set(f, a); } return a; }

  /* wb: { sheets: [{ name, cells: Map(key → {v, f}) }], names: { NAME: 'Sheet1!$A$1' } } */
  class Engine {
    constructor(wb) { this.wb = wb; this.reset(); }
    reset() { this.memo = []; this.busy = new Set(); this.mats = new Map(); this.ext = []; this.depth = 0; this.now = nowSerial(); this.rnd = new Map(); }
    sheet(n) { const u = n.toLowerCase(); return this.wb.sheets.findIndex((s) => s.name.toLowerCase() === u); }
    extent(s) { if (!this.ext[s]) { let r = -1, c = -1; for (const k of this.wb.sheets[s].cells.keys()) { const y = Math.floor(k / MAXC), x = k % MAXC; if (y > r) r = y; if (x > c) c = x; } this.ext[s] = [r, c]; } return this.ext[s]; }
    /* computed value of a cell */
    value(s, r, c) {
      const cell = this.wb.sheets[s].cells.get(key(r, c)); if (!cell) return null; if (!cell.f) return cell.v;
      const m = this.memo[s] && this.memo[s].get(key(r, c)); if (m !== undefined) return m;
      if (this.depth > 0) return this.calc(s, r, c, cell);
      const st = [[s, r, c]], on = new Set([s + ':' + key(r, c)]);
      while (st.length) {
        const [a, b, d] = st[st.length - 1];
        try { const x = this.wb.sheets[a].cells.get(key(b, d)); if (!(this.memo[a] && this.memo[a].has(key(b, d)))) this.calc(a, b, d, x); st.pop(); on.delete(a + ':' + key(b, d)); } catch (e) {
          this.depth = 0; this.busy.clear(); if (!(e instanceof Defer)) throw e;
          const id = e.s + ':' + key(e.r, e.c); if (on.has(id)) { this.put(e.s, e.r, e.c, CIRC); } else { on.add(id); st.push([e.s, e.r, e.c]); }
        }
      }
      return this.memo[s].get(key(r, c));
    }
    put(s, r, c, v) { (this.memo[s] || (this.memo[s] = new Map())).set(key(r, c), v); return v; }
    calc(s, r, c, cell) {
      const id = s + ':' + key(r, c); if (this.busy.has(id)) return CIRC; if (this.depth > 120) throw new Defer(s, r, c);
      this.busy.add(id); this.depth++; let v;
      try { const a = ast(cell.f); v = a ? this.scalar(this.ev(a, { s, r, c })) : NAME; if (v === null) v = 0; if (typeof v === 'number' && !Number.isFinite(v)) v = NUM; } catch (e) { if (!(e instanceof Unsupported)) throw e; v = cell.v !== undefined && cell.v !== null ? cell.v : NAME; }
      this.busy.delete(id); this.depth--; return this.put(s, r, c, v);
    }
    /* does this formula use something only the original program can calculate? */
    knows(f) { let ok = true; const a = ast(f); if (!a) return false; const w = (n) => { if (!n || typeof n !== 'object') return; if (n.t === 'fn') { if (!(n.n in FN)) ok = false; n.args.forEach(w); } if (n.t === 'name' && !this.name(n.v)) ok = false; if (n.t === 'ref' && n.sh !== null && this.sheet(n.sh) < 0) ok = false; w(n.a); w(n.b); }; w(a); return ok; }
    name(n) { const N = this.wb.names || {}, u = n.toUpperCase(); return N[u]; }
    mat(v) {
      if (v instanceof Arr) return v.a; if (!(v instanceof Ref)) return [[v]];
      const [er, ec] = this.extent(v.s), r2 = v.r2 === MAXR - 1 ? Math.max(v.r1, Math.min(v.r2, er)) : v.r2, c2 = v.c2 === MAXC - 1 ? Math.max(v.c1, Math.min(v.c2, ec)) : v.c2;
      const id = [v.s, v.r1, v.c1, r2, c2].join(); let m = this.mats.get(id); if (m) return m; m = [];
      if ((r2 - v.r1 + 1) * (c2 - v.c1 + 1) > 5e6) return [[NUM]];
      for (let r = v.r1; r <= r2; r++) { const row = []; for (let c = v.c1; c <= c2; c++) row.push(this.value(v.s, r, c)); m.push(row); } this.mats.set(id, m); return m;
    }
    scalar(v, x) {
      if (v instanceof Arr) return v.a[0] && v.a[0][0] !== undefined ? v.a[0][0] : null; if (!(v instanceof Ref)) return v;
      if (v.r1 === v.r2 && v.c1 === v.c2) return this.value(v.s, v.r1, v.c1);
      if (x) { if (v.c1 === v.c2 && x.r >= v.r1 && x.r <= v.r2) return this.value(v.s, x.r, v.c1); if (v.r1 === v.r2 && x.c >= v.c1 && x.c <= v.c2) return this.value(v.s, v.r1, x.c); }
      return this.value(v.s, v.r1, v.c1);
    }
    wide(v) { return v instanceof Arr || v instanceof Ref && (v.r1 !== v.r2 || v.c1 !== v.c2); }
    zip(a, b, f) {
      if (!this.wide(a) && !this.wide(b)) return f(this.scalar(a), this.scalar(b));
      const A = this.mat(a), B = this.mat(b), R = Math.max(A.length, B.length), C = Math.max(A[0].length, B[0].length), out = [];
      const at = (M, r, c) => { const y = M.length === 1 ? 0 : r, x = M[0].length === 1 ? 0 : c; return M[y] && M[y][x] !== undefined ? M[y][x] : NA; };
      for (let r = 0; r < R; r++) { const row = []; for (let c = 0; c < C; c++) row.push(f(at(A, r, c), at(B, r, c))); out.push(row); } return new Arr(out);
    }
    map(a, f) { return this.wide(a) ? new Arr(this.mat(a).map((r) => r.map(f))) : f(this.scalar(a)); }
    ev(n, x) {
      switch (n.t) {
        case 'lit': return n.v; case 'arr': return new Arr(n.v);
        case 'ref': { const s = n.sh === null ? x.s : this.sheet(n.sh); return s < 0 ? REFE : new Ref(s, n.r1, n.c1, n.r2, n.c2); }
        case 'name': { const d = this.name(n.v); if (!d) throw new Unsupported(n.v); const a = ast(d); if (!a || (x.nd || 0) > 8) return NAME; return this.ev(a, Object.assign({}, x, { nd: (x.nd || 0) + 1 })); }
        case 'neg': return this.map(this.ev(n.a, x), (v) => { v = num(v); return isErr(v) ? v : -v; });
        case 'pct': return this.map(this.ev(n.a, x), (v) => { v = num(v); return isErr(v) ? v : v / 100; });
        case 'bin': return this.zip(this.ev(n.a, x), this.ev(n.b, x), (a, b) => op(n.o, a, b));
        case 'fn': { const f = FN[n.n]; if (!f) throw new Unsupported(n.n); return f.lazy ? f.call(this, n.args, x) : f.apply(this, n.args.map((a) => (a.miss ? undefined : this.ev(a, x))).concat([])); }
      }
      return VALUE;
    }
    /* all numbers in the arguments, the way SUM reads them; returns an error value if one is found */
    nums(args, opt) {
      const out = [];
      for (const a of args) {
        if (a === undefined) { out.push(0); continue; }
        if (a instanceof Ref || a instanceof Arr) { for (const row of this.mat(a)) for (const v of row) { if (typeof v === 'number') out.push(v); else if (isErr(v)) { if (!(opt && opt.skip)) return v; } else if (opt && opt.all && v !== null) out.push(typeof v === 'boolean' ? +v : 0); } } else { const v = num(a); if (isErr(v)) return v; out.push(v); }
      }
      return out;
    }
  }

  /* ---------- functions ---------- */
  const FN = Object.create(null);
  const def = (names, f, lazy) => { if (lazy) f.lazy = true; names.split(' ').forEach((n) => { FN[n] = f; }); };
  /* element-wise maths on one to three scalars */
  const N1 = (names, f, d) => def(names, function (...a) { while (a.length < f.length) a.push(d); const go = (vals) => { const q = vals.map((v, i) => (v === undefined ? (d === undefined ? 0 : d) : num(v))); const e = q.find(isErr); if (e) return e; const r = f(...q); return typeof r === 'number' && !Number.isFinite(r) ? NUM : r; }; if (this.wide(a[0])) return this.map(a[0], (v) => go([v, ...a.slice(1).map((z) => this.scalar(z))])); return go(a.map((z) => (z === undefined ? undefined : this.scalar(z)))); });
  const A = (names, f, opt) => def(names, function (...a) { const q = this.nums(a, opt); return isErr(q) ? q : f(q); });
  const sum = (q) => { let s = 0, c = 0; for (const v of q) { const y = v - c, t = s + y; c = t - s - y; s = t; } return s; };
  const mean = (q) => sum(q) / q.length;
  const vari = (q, k) => { const m = mean(q); return sum(q.map((v) => (v - m) * (v - m))) / (q.length - k); };
  A('SUM', (q) => +sum(q).toPrecision(15)); A('PRODUCT', (q) => (q.length ? q.reduce((a, b) => a * b, 1) : 0)); A('SUMSQ', (q) => sum(q.map((v) => v * v)));
  A('AVERAGE', (q) => (q.length ? mean(q) : DIV0)); A('AVERAGEA', (q) => (q.length ? mean(q) : DIV0), { all: true });
  const mx = (q) => { let m = -Infinity; for (const v of q) if (v > m) m = v; return q.length ? m : 0; }, mn = (q) => { let m = Infinity; for (const v of q) if (v < m) m = v; return q.length ? m : 0; };
  A('MAX', mx); A('MIN', mn); A('MAXA', mx, { all: true }); A('MINA', mn, { all: true });
  const asc = (q) => q.slice().sort((a, b) => a - b);
  const med = (q) => { if (!q.length) return NUM; const s = asc(q), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
  A('MEDIAN', med); A('MODE MODE.SNGL', (q) => { const m = new Map(); let b = NA, n = 1; for (const v of q) m.set(v, (m.get(v) || 0) + 1); for (const [v, c] of m) if (c > n) { n = c; b = v; } return b; });
  A('STDEV STDEV.S', (q) => (q.length < 2 ? DIV0 : Math.sqrt(vari(q, 1)))); A('STDEVP STDEV.P', (q) => (q.length ? Math.sqrt(vari(q, 0)) : DIV0)); A('VAR VAR.S', (q) => (q.length < 2 ? DIV0 : vari(q, 1))); A('VARP VAR.P', (q) => (q.length ? vari(q, 0) : DIV0));
  A('GEOMEAN', (q) => (q.length && q.every((v) => v > 0) ? Math.exp(sum(q.map(Math.log)) / q.length) : NUM)); A('AVEDEV', (q) => { const m = mean(q); return mean(q.map((v) => Math.abs(v - m))); });
  const gcd = (a, b) => (b ? gcd(b, a % b) : a); A('GCD', (q) => q.map(Math.trunc).reduce(gcd, 0)); A('LCM', (q) => q.map(Math.trunc).reduce((a, b) => (a && b ? a * b / gcd(a, b) : 0), 1));
  def('COUNT', function (...a) { let n = 0; for (const x of a) { if (x instanceof Ref || x instanceof Arr) { for (const r of this.mat(x)) for (const v of r) if (typeof v === 'number') n++; } else if (x === undefined || !isErr(num(x))) n++; } return n; });
  def('COUNTA', function (...a) { let n = 0; for (const x of a) for (const r of this.mat(x === undefined ? 0 : x)) for (const v of r) if (v !== null) n++; return n; });
  def('COUNTBLANK', function (a) { let n = 0; if (a instanceof Ref) { n = (a.r2 - a.r1 + 1) * (a.c2 - a.c1 + 1); for (const r of this.mat(a)) for (const v of r) if (v !== null && v !== '') n--; } return n; });
  N1('ABS', (x) => Math.abs(x)); N1('INT', (x) => Math.floor(+x.toPrecision(15))); N1('SIGN', (x) => Math.sign(x)); N1('SQRT', (x) => (x < 0 ? NUM : Math.sqrt(x))); N1('EXP', (x) => Math.exp(x)); N1('LN', (x) => (x <= 0 ? NUM : Math.log(x))); N1('LOG10', (x) => (x <= 0 ? NUM : Math.log10(x)));
  N1('LOG', (x, b) => (x <= 0 || b <= 0 ? NUM : b === 1 ? DIV0 : b === 10 ? Math.log10(x) : b === 2 ? Math.log2(x) : Math.log(x) / Math.log(b)), 10); N1('POWER', (x, y) => op('^', x, y));
  for (const f of ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh']) N1(f.toUpperCase(), (x) => Math[f](x));
  N1('ATAN2', (x, y) => (x === 0 && y === 0 ? DIV0 : Math.atan2(y, x))); N1('DEGREES', (x) => x * 180 / Math.PI); N1('RADIANS', (x) => x * Math.PI / 180);
  const up = (x, d) => { const p = Math.pow(10, d); return Math.sign(x) * Math.ceil(+(Math.abs(x) * p).toPrecision(14)) / p; }, dn = (x, d) => { const p = Math.pow(10, d); return Math.sign(x) * Math.floor(+(Math.abs(x) * p).toPrecision(15)) / p; };
  N1('ROUND', (x, d) => (d < 0 ? roundTo(x / Math.pow(10, -d), 0) * Math.pow(10, -d) : roundTo(x, Math.min(15, Math.trunc(d))))); N1('ROUNDUP', (x, d) => up(x, Math.trunc(d))); N1('ROUNDDOWN TRUNC', (x, d) => dn(x, Math.trunc(d)));
  N1('MOD', (x, y) => { if (y === 0) return DIV0; const m = +(x - y * Math.floor(x / y)).toPrecision(14); return m === y ? 0 : m; }); N1('QUOTIENT', (x, y) => (y === 0 ? DIV0 : Math.trunc(x / y)));
  N1('MROUND', (x, m) => (m === 0 ? 0 : x * m < 0 ? NUM : +(Math.round(x / m) * m).toPrecision(14))); N1('CEILING CEILING.MATH CEILING.PRECISE', (x, m) => (m === 0 ? 0 : +(Math.ceil(+(x / m).toPrecision(14)) * m).toPrecision(14)), 1); N1('FLOOR FLOOR.MATH FLOOR.PRECISE', (x, m) => (m === 0 ? 0 : +(Math.floor(+(x / m).toPrecision(14)) * m).toPrecision(14)), 1);
  N1('EVEN', (x) => Math.sign(x) * Math.ceil(Math.abs(x) / 2) * 2); N1('ODD', (x) => (x === 0 ? 1 : Math.sign(x) * (Math.ceil((Math.abs(x) + 1) / 2) * 2 - 1)));
  const fact = (n) => { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }; N1('FACT', (x) => (x < 0 ? NUM : fact(Math.trunc(x)))); N1('COMBIN', (n, k) => { n = Math.trunc(n); k = Math.trunc(k); if (k < 0 || n < k) return NUM; let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); }); N1('PERMUT', (n, k) => (k < 0 || n < k ? NUM : Math.round(fact(n) / fact(n - k))));
  def('PI', () => Math.PI); def('NA', () => NA); def('TRUE', () => true); def('FALSE', () => false);
  def('RAND', function (a, x) { return this.random(x); }, true); def('RANDBETWEEN', function (a, x) { const l = Math.ceil(num(this.scalar(this.ev(a[0], x)))), h = Math.floor(num(this.scalar(this.ev(a[1], x)))); return l > h ? NUM : l + Math.floor(this.random(x) * (h - l + 1)); }, true);
  Engine.prototype.random = function () { return Math.random(); };
  def('SUMPRODUCT', function (...a) { const M = a.map((x) => this.mat(x)); if (M.some((m) => m.length !== M[0].length || m[0].length !== M[0][0].length)) return VALUE; let s = 0; for (let r = 0; r < M[0].length; r++) for (let c = 0; c < M[0][0].length; c++) { let p = 1; for (const m of M) { const v = m[r][c]; if (isErr(v)) return v; p *= typeof v === 'number' ? v : 0; } s += p; } return +s.toPrecision(15); });

  /* conditions */
  Engine.prototype.pick = function (pairs) { let hit = null; for (let i = 0; i < pairs.length; i += 2) { const m = this.mat(this.clip(pairs[i], pairs)), t = criteria(this.scalar(pairs[i + 1])); if (hit && (m.length !== hit.length || m[0].length !== hit[0].length)) return VALUE; hit = m.map((r, y) => r.map((v, x) => (!hit || hit[y][x]) && t(v))); } return hit; };
  Engine.prototype.clip = function (v, all) { if (!(v instanceof Ref) || v.r2 !== MAXR - 1) return v; const R = all.filter((x) => x instanceof Ref && x.r2 === MAXR - 1), e = Math.max(v.r1, ...R.map((x) => this.extent(x.s)[0])); return new Ref(v.s, v.r1, v.c1, Math.min(e, MAXR - 2), v.c2); };
  const chosen = (hit, m) => { const q = []; for (let r = 0; r < hit.length; r++) for (let c = 0; c < hit[0].length; c++) if (hit[r][c]) { const v = m[r] && m[r][c]; if (isErr(v)) return v; if (typeof v === 'number') q.push(v); } return q; };
  const like = (s, h) => (s instanceof Ref ? new Ref(s.s, s.r1, s.c1, s.r1 + h.length - 1, s.c1 + h[0].length - 1) : s);
  const IFS1 = (n, f) => def(n, function (rng, crit, s) { const h = this.pick([rng, crit]); if (isErr(h)) return h; const q = chosen(h, this.mat(s === undefined ? this.clip(rng, [rng]) : like(s, h))); return isErr(q) ? q : f(q); });
  const IFSN = (n, f) => def(n, function (s, ...p) { const h = this.pick(p.concat()); if (isErr(h)) return h; const q = chosen(h, this.mat(like(s, h))); return isErr(q) ? q : f(q); });
  IFS1('SUMIF', (q) => +sum(q).toPrecision(15)); IFS1('AVERAGEIF', (q) => (q.length ? mean(q) : DIV0)); IFSN('SUMIFS', (q) => +sum(q).toPrecision(15)); IFSN('AVERAGEIFS', (q) => (q.length ? mean(q) : DIV0)); IFSN('MAXIFS', mx); IFSN('MINIFS', mn);
  def('COUNTIF COUNTIFS', function (...p) { const h = this.pick(p); if (isErr(h)) return h; let n = 0; for (const r of h) for (const v of r) if (v) n++; const a = p[0]; if (p.length === 2 && a instanceof Ref && a.r2 !== MAXR - 1) return n; return n; });
  const SUBS = { 1: 'AVERAGE', 2: 'COUNT', 3: 'COUNTA', 4: 'MAX', 5: 'MIN', 6: 'PRODUCT', 7: 'STDEV', 8: 'STDEVP', 9: 'SUM', 10: 'VAR', 11: 'VARP' };
  def('SUBTOTAL', function (k, ...a) { const n = SUBS[num(this.scalar(k)) % 100]; if (!n) return VALUE; const skip = a.map((x) => { if (!(x instanceof Ref)) return x; const cells = this.wb.sheets[x.s].cells; return new Arr(this.mat(x).map((row, i) => row.map((v, j) => { const c = cells.get(key(x.r1 + i, x.c1 + j)); return c && c.f && /\bSUBTOTAL\(/i.test(c.f) ? null : v; }))); }); return FN[n].apply(this, skip); });

  /* logic */
  def('IF', function (a, x) { const c = this.ev(a[0], x); const br = (i, d) => (a[i] ? (a[i].miss ? 0 : this.ev(a[i], x)) : d); if (this.wide(c) && c instanceof Arr) { const t = br(1, true), f = br(2, false); return this.zip(this.zip(c, t, (p, q) => { const b = bool(p); return { p: b, q }; }), f, (p, q) => (isErr(p.p) ? p.p : p.p ? p.q : q)); } const b = bool(this.scalar(c, x)); return isErr(b) ? b : b ? br(1, true) : br(2, false); }, true);
  def('IFS', function (a, x) { for (let i = 0; i + 1 < a.length; i += 2) { const b = bool(this.scalar(this.ev(a[i], x))); if (isErr(b)) return b; if (b) return this.ev(a[i + 1], x); } return NA; }, true);
  def('SWITCH', function (a, x) { const v = this.scalar(this.ev(a[0], x)); if (isErr(v)) return v; let i = 1; for (; i + 1 < a.length; i += 2) if (cmp(v, this.scalar(this.ev(a[i], x))) === 0) return this.ev(a[i + 1], x); return i < a.length ? this.ev(a[i], x) : NA; }, true);
  def('CHOOSE', function (a, x) { const i = num(this.scalar(this.ev(a[0], x))); return isErr(i) ? i : i < 1 || i >= a.length ? VALUE : this.ev(a[Math.trunc(i)], x); }, true);
  const errIf = (t) => function (a, x) { const v = this.ev(a[0], x), alt = () => (a[1] && !a[1].miss ? this.ev(a[1], x) : 0); if (v instanceof Arr) return this.map(v, (q) => (t(q) ? this.scalar(alt()) : q)); return t(this.scalar(v)) ? alt() : v; };
  def('IFERROR', errIf(isErr), true); def('IFNA', errIf((v) => isErr(v) && v.e === '#N/A'), true);
  const bools = function (a) { const q = []; for (const x of a) { if (x instanceof Ref || x instanceof Arr) { for (const r of this.mat(x)) for (const v of r) { if (isErr(v)) return v; if (typeof v === 'boolean' || typeof v === 'number') q.push(!!v); } } else { const b = bool(x === undefined ? false : x); if (isErr(b)) return b; q.push(b); } } return q.length ? q : VALUE; };
  def('AND', function (...a) { const q = bools.call(this, a); return isErr(q) ? q : q.every(Boolean); }); def('OR', function (...a) { const q = bools.call(this, a); return isErr(q) ? q : q.some(Boolean); }); def('XOR', function (...a) { const q = bools.call(this, a); return isErr(q) ? q : q.filter(Boolean).length % 2 === 1; });
  def('NOT', function (a) { return this.map(a, (v) => { const b = bool(v); return isErr(b) ? b : !b; }); });
  const IS = (n, f) => def(n, function (a) { return this.map(a, f); });
  IS('ISBLANK', (v) => v === null); IS('ISNUMBER', (v) => typeof v === 'number'); IS('ISTEXT', (v) => typeof v === 'string'); IS('ISNONTEXT', (v) => typeof v !== 'string'); IS('ISLOGICAL', (v) => typeof v === 'boolean'); IS('ISERROR', isErr); IS('ISNA', (v) => isErr(v) && v.e === '#N/A'); IS('ISERR', (v) => isErr(v) && v.e !== '#N/A'); IS('ISEVEN', (v) => { v = num(v); return isErr(v) ? v : Math.trunc(Math.abs(v)) % 2 === 0; }); IS('ISODD', (v) => { v = num(v); return isErr(v) ? v : Math.trunc(Math.abs(v)) % 2 === 1; });
  def('ISFORMULA', function (a) { if (!(a instanceof Ref)) return VALUE; const c = this.wb.sheets[a.s].cells.get(key(a.r1, a.c1)); return !!(c && c.f); }); def('N', function (a) { const v = this.scalar(a); return typeof v === 'number' || isErr(v) ? v : v === true ? 1 : 0; }); def('T', function (a) { const v = this.scalar(a); return typeof v === 'string' || isErr(v) ? v : ''; });

  /* text; every function gets text, then numbers */
  const S = (names, kinds, f) => def(names, function (...a) { const go = (first) => { const q = []; for (let i = 0; i < Math.max(kinds.length, a.length); i++) { const k = kinds[i] || kinds[kinds.length - 1]; let v = i === 0 ? first : a[i] === undefined ? undefined : this.scalar(a[i]); if (v === undefined) { q.push(undefined); continue; } v = k === 's' ? text(v) : num(v); if (isErr(v)) return v; q.push(v); } return f(...q); }; return this.wide(a[0]) ? this.map(a[0], go) : go(a[0] === undefined ? '' : this.scalar(a[0])); });
  S('LEN', 's', (s) => s.length); S('LOWER', 's', (s) => s.toLowerCase()); S('UPPER', 's', (s) => s.toUpperCase()); S('TRIM', 's', (s) => s.replace(/ +/g, ' ').replace(/^ | $/g, '')); S('CLEAN', 's', (s) => s.replace(/[\x00-\x1f]/g, ''));
  S('PROPER', 's', (s) => s.toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())); S('LEFT', 'sn', (s, n = 1) => (n < 0 ? VALUE : s.slice(0, n))); S('RIGHT', 'sn', (s, n = 1) => (n < 0 ? VALUE : n ? s.slice(-n) : '')); S('MID', 'snn', (s, a, n) => (a < 1 || n < 0 ? VALUE : s.substr(Math.trunc(a) - 1, n)));
  S('REPT', 'sn', (s, n) => (n < 0 || s.length * n > 32767 ? VALUE : s.repeat(n))); S('EXACT', 'ss', (a, b) => a === b); S('REPLACE', 'snns', (s, a, n, t) => (a < 1 || n < 0 ? VALUE : s.slice(0, a - 1) + t + s.slice(a - 1 + n)));
  S('SUBSTITUTE', 'sssn', (s, a, b, n) => { if (a === '') return s; if (n === undefined) return s.split(a).join(b); let i = -1; for (let k = 0; k < n; k++) { i = s.indexOf(a, i + 1); if (i < 0) return s; } return s.slice(0, i) + b + s.slice(i + a.length); });
  S('FIND', 'ssn', (a, s, n = 1) => { const i = s.indexOf(a, n - 1); return i < 0 || n < 1 ? VALUE : i + 1; }); S('SEARCH', 'ssn', (a, s, n = 1) => { if (n < 1) return VALUE; const m = wild(a, true).exec(s.slice(n - 1)); return m ? m.index + n : VALUE; });
  S('CHAR UNICHAR', 'n', (n) => (n < 1 || n > 1114111 ? VALUE : String.fromCodePoint(n))); S('CODE UNICODE', 's', (s) => (s ? s.codePointAt(0) : VALUE)); S('VALUE NUMBERVALUE', 's', (s) => num(s)); S('CONCATENATE', 's', (...a) => a.join(''));
  def('CONCAT', function (...a) { let s = ''; for (const x of a) for (const r of this.mat(x === undefined ? '' : x)) for (const v of r) { if (isErr(v)) return v; s += text(v); } return s; });
  def('TEXTJOIN', function (d, e, ...a) { const D = text(this.scalar(d)), skip = bool(this.scalar(e)), q = []; for (const x of a) for (const r of this.mat(x)) for (const v of r) { if (isErr(v)) return v; const t = text(v); if (t !== '' || !skip) q.push(t); } return q.join(D); });
  def('TEXT', function (a, f) { return this.map(a, (v) => { if (isErr(v)) return v; const c = text(this.scalar(f)); if (typeof v === 'string') { const n = num(v); if (!isErr(n)) v = n; } return format(v === null ? 0 : v, c, this.lang || 'en', false).t; }); });
  S('FIXED', 'nn', (n, d = 2) => format(roundTo(n, d), '#,##0' + (d > 0 ? '.' + '0'.repeat(d) : ''), 'en').t); def('HYPERLINK', function (u, l) { return this.scalar(l === undefined ? u : l); });

  /* lookup */
  const eq = (a, b) => { if (typeof b === 'string' && /[*?]/.test(b)) { const re = wild(b); return typeof a === 'string' && re.test(a); } return a !== null && !isErr(a) && rank(a) === rank(b) && cmp(a, b) === 0; };
  function find(list, v, mode) { // 0 exact, 1 largest ≤ v (ascending), -1 smallest ≥ v (descending)
    if (v === null) v = 0; if (mode === 0) { const t = typeof v === 'string' && /[*?~]/.test(v) ? wild(v) : null; for (let i = 0; i < list.length; i++) if (t ? typeof list[i] === 'string' && t.test(list[i]) : eq(list[i], v)) return i; return -1; }
    let b = -1; for (let i = 0; i < list.length; i++) { const x = list[i]; if (x === null || isErr(x) || rank(x) !== rank(v)) continue; const c = cmp(x, v); if (mode > 0 ? c <= 0 : c >= 0) b = i; else break; } return b;
  }
  const flat = (m) => (m.length === 1 ? m[0] : m.map((r) => r[0]));
  def('MATCH', function (v, l, m) { v = this.scalar(v); if (isErr(v)) return v; const i = find(flat(this.mat(l)), v, m === undefined ? 1 : Math.sign(num(this.scalar(m)))); return i < 0 ? NA : i + 1; });
  const near = (list, v, mode, dir) => { const n = list.length; let b = -1; for (let k = 0; k < n; k++) { const i = dir < 0 ? n - 1 - k : k, x = list[i]; if (mode === 2 ? eq(x, v) : (x !== null && !isErr(x) && rank(x) === rank(v) && cmp(x, v) === 0)) return i; if ((mode === 1 || mode === -1) && x !== null && !isErr(x) && rank(x) === rank(v)) { const c = cmp(x, v); if (c * mode > 0 && (b < 0 || cmp(x, list[b]) * mode < 0)) b = i; } } return b; };
  def('XMATCH', function (v, l, m, d) { v = this.scalar(v); if (isErr(v)) return v; const i = near(flat(this.mat(l)), v === null ? '' : v, m === undefined ? 0 : num(this.scalar(m)), d === undefined ? 1 : num(this.scalar(d))); return i < 0 ? NA : i + 1; });
  def('XLOOKUP', function (v, l, ret, nf, m, d) { v = this.scalar(v); if (isErr(v)) return v; const L = this.mat(l), i = near(flat(L), v === null ? '' : v, m === undefined ? 0 : num(this.scalar(m)), d === undefined ? 1 : num(this.scalar(d))); if (i < 0) return nf === undefined ? NA : nf; const R = this.mat(ret); return L.length === 1 && L[0].length > 1 ? new Arr(R.map((r) => [r[i] === undefined ? null : r[i]])) : new Arr([R[i] || [NA]]); });
  const HV = (n, hor) => def(n, function (v, t, k, m) { v = this.scalar(v); if (isErr(v)) return v; k = num(this.scalar(k)); if (isErr(k)) return k; k = Math.trunc(k); const M = this.mat(t), w = t instanceof Ref ? (hor ? t.r2 - t.r1 : t.c2 - t.c1) + 1 : hor ? M.length : M[0].length; if (k < 1) return VALUE; if (k > w) return REFE; const list = hor ? M[0] : M.map((r) => r[0]), ap = m === undefined ? true : bool(this.scalar(m)); const i = find(list, v, ap ? 1 : 0); if (i < 0) return NA; const x = hor ? (M[k - 1] || [])[i] : M[i][k - 1]; return x === undefined ? null : x; });
  HV('VLOOKUP', false); HV('HLOOKUP', true);
  def('LOOKUP', function (v, l, r) { v = this.scalar(v); if (isErr(v)) return v; const L = this.mat(l); let i; if (r === undefined) { const wide = L[0].length > L.length; i = find(wide ? L[0] : L.map((x) => x[0]), v, 1); return i < 0 ? NA : wide ? L[L.length - 1][i] : L[i][L[0].length - 1]; } const q = flat(L); i = -1; q.forEach((x, j) => { if (x !== null && !isErr(x) && rank(x) === rank(v) && cmp(x, v) <= 0) i = j; }); return i < 0 ? NA : flat(this.mat(r))[i]; });
  def('INDEX', function (t, r, c) { r = r === undefined ? 0 : num(this.scalar(r)); c = c === undefined ? undefined : num(this.scalar(c)); if (isErr(r)) return r; if (isErr(c)) return c; r = Math.trunc(r); if (c !== undefined) c = Math.trunc(c); if (r < 0 || c < 0) return VALUE;
    if (t instanceof Ref) { const h = t.r2 - t.r1 + 1, w = t.c2 - t.c1 + 1; if (c === undefined) { if (h === 1 && w > 1) { c = r; r = 1; } else c = w === 1 ? 1 : 0; } if (r > h || c > w) return REFE; return new Ref(t.s, r ? t.r1 + r - 1 : t.r1, c ? t.c1 + c - 1 : t.c1, r ? t.r1 + r - 1 : t.r2, c ? t.c1 + c - 1 : t.c2); }
    const M = this.mat(t); if (c === undefined) { if (M.length === 1) { c = r; r = 1; } else c = 1; } if (r > M.length || c > M[0].length) return REFE; if (!r) return new Arr(M.map((x) => [x[Math.max(0, c - 1)]])); return c ? M[r - 1][c - 1] : new Arr([M[r - 1]]); });
  def('OFFSET', function (t, r, c, h, w) { if (!(t instanceof Ref)) return VALUE; const q = [r, c, h, w].map((x) => (x === undefined ? undefined : num(this.scalar(x)))); const e = q.find(isErr); if (e) return e; const r1 = t.r1 + Math.trunc(q[0] || 0), c1 = t.c1 + Math.trunc(q[1] || 0), H = q[2] === undefined ? t.r2 - t.r1 + 1 : q[2], W = q[3] === undefined ? t.c2 - t.c1 + 1 : q[3]; if (r1 < 0 || c1 < 0 || H < 1 || W < 1 || r1 + H > MAXR || c1 + W > MAXC) return REFE; return new Ref(t.s, r1, c1, r1 + H - 1, c1 + W - 1); });
  def('INDIRECT', function (a, x) { const s = text(this.scalar(this.ev(a[0], x))); if (isErr(s)) return s; const f = readRef(s); if (!f || f.len !== s.length) { const d = this.name(s); return d ? this.ev(ast(d) || { t: 'lit', v: REFE }, x) : REFE; } return this.ev(f, x); }, true);
  const pos = (n, a, b) => def(n, function (args, x) { if (!args.length) return x[a] + 1; const v = this.ev(args[0], x); if (!(v instanceof Ref)) return VALUE; if (v[a + '1'] === v[a + '2']) return v[a + '1'] + 1; const e = Math.min(v[a + '2'], v[a + '1'] + 1e5), q = []; for (let i = v[a + '1']; i <= e; i++) q.push(i + 1); return new Arr(a === 'r' ? q.map((i) => [i]) : [q]); }, true);
  pos('ROW', 'r'); pos('COLUMN', 'c'); def('ROWS', function (a) { return a instanceof Ref ? a.r2 - a.r1 + 1 : this.mat(a).length; }); def('COLUMNS', function (a) { return a instanceof Ref ? a.c2 - a.c1 + 1 : this.mat(a)[0].length; });
  def('ADDRESS', function (r, c, k, a1, sh) { r = num(this.scalar(r)); c = num(this.scalar(c)); k = k === undefined ? 1 : num(this.scalar(k)); if (isErr(r) || isErr(c)) return VALUE; return (sh === undefined ? '' : quoteSheet(text(this.scalar(sh))) + '!') + (k === 1 || k === 3 ? '$' : '') + colName(c - 1) + (k === 1 || k === 2 ? '$' : '') + r; });
  def('TRANSPOSE', function (a) { const M = this.mat(a); return new Arr(M[0].map((_, c) => M.map((r) => r[c]))); });

  /* ranking */
  const K = (n, f) => def(n, function (a, k) { const q = this.nums([a]); if (isErr(q)) return q; k = num(this.scalar(k)); return isErr(k) ? k : !q.length ? NUM : f(asc(q), k); });
  K('LARGE', (s, k) => (k < 1 || k > s.length ? NUM : s[s.length - Math.ceil(k)])); K('SMALL', (s, k) => (k < 1 || k > s.length ? NUM : s[Math.ceil(k) - 1])); const pc = (s, k) => { if (k < 0 || k > 1) return NUM; const p = k * (s.length - 1), i = Math.floor(p); return i + 1 < s.length ? s[i] + (p - i) * (s[i + 1] - s[i]) : s[i]; }; K('PERCENTILE PERCENTILE.INC', pc); K('QUARTILE QUARTILE.INC', (s, k) => pc(s, Math.trunc(k) / 4));
  def('RANK RANK.EQ', function (v, l, o) { v = num(this.scalar(v)); if (isErr(v)) return v; const q = this.nums([l]); if (isErr(q)) return q; if (!q.includes(v)) return NA; const up = o !== undefined && num(this.scalar(o)) !== 0; return 1 + q.filter((x) => (up ? x < v : x > v)).length; });
  const two = function (a, b) { const X = this.mat(a).flat(), Y = this.mat(b).flat(), p = []; if (X.length !== Y.length) return NA; for (let i = 0; i < X.length; i++) if (typeof X[i] === 'number' && typeof Y[i] === 'number') p.push([X[i], Y[i]]); const mx1 = mean(p.map((q) => q[0])), my = mean(p.map((q) => q[1])); return { n: p.length, mx: mx1, my, sxy: sum(p.map((q) => (q[0] - mx1) * (q[1] - my))), sxx: sum(p.map((q) => (q[0] - mx1) ** 2)), syy: sum(p.map((q) => (q[1] - my) ** 2)) }; };
  def('CORREL PEARSON', function (a, b) { const t = two.call(this, a, b); return isErr(t) ? t : t.sxx * t.syy ? t.sxy / Math.sqrt(t.sxx * t.syy) : DIV0; }); def('SLOPE', function (y, x) { const t = two.call(this, x, y); return isErr(t) ? t : t.sxx ? t.sxy / t.sxx : DIV0; }); def('INTERCEPT', function (y, x) { const t = two.call(this, x, y); return isErr(t) ? t : t.sxx ? t.my - t.sxy / t.sxx * t.mx : DIV0; });

  /* dates */
  def('TODAY', function () { return Math.floor(this.now); }); def('NOW', function () { return this.now; });
  N1('DATE', (y, m, d) => { m = Math.trunc(m); y = Math.trunc(y); if (y < 0 || y > 9999) return NUM; const n = serial(y, m, 1) + Math.trunc(d) - 1; return n < 0 ? NUM : n; }); N1('TIME', (h, m, s) => { const t = (h * 3600 + m * 60 + s) / 86400; return t < 0 ? NUM : t % 1; });
  const D1 = (n, f) => N1(n, (v) => (v < 0 ? NUM : f(v))); D1('YEAR', (v) => ymd(v).y); D1('MONTH', (v) => ymd(v).m); D1('DAY', (v) => ymd(v).d); const secs = (v) => Math.round((v - Math.floor(v)) * 86400) % 86400; D1('HOUR', (v) => Math.floor(secs(v) / 3600)); D1('MINUTE', (v) => Math.floor(secs(v) / 60) % 60); D1('SECOND', (v) => secs(v) % 60);
  N1('WEEKDAY', (v, t) => { const w = ymd(v).w; t = t || 1; return t === 1 ? w + 1 : t === 2 ? (w + 6) % 7 + 1 : t === 3 ? (w + 6) % 7 : t >= 11 && t <= 17 ? (w - (t - 10) + 7) % 7 + 1 : NUM; }, 1);
  const iso = (v) => { const w = (ymd(v).w + 6) % 7, th = Math.floor(v) - w + 3, y = ymd(th).y; return Math.floor((th - serial(y, 1, 1)) / 7) + 1; }; D1('ISOWEEKNUM', iso); N1('WEEKNUM', (v, t) => { if (t === 21) return iso(v); const j = serial(ymd(v).y, 1, 1), s = t === 2 || t === 11 ? 1 : 0; return Math.floor((Math.floor(v) - j + (ymd(j).w - s + 7) % 7) / 7) + 1; }, 1);
  N1('EDATE', (v, m) => addMonths(v, Math.trunc(m))); N1('EOMONTH', (v, m) => addMonths(v, Math.trunc(m), true)); N1('DAYS', (a, b) => Math.floor(a) - Math.floor(b)); S('DATEVALUE', 's', (s) => { const d = parseDate(s.trim(), 'en', false); return d === d ? d : VALUE; }); S('TIMEVALUE', 's', (s) => { const m = /^(\d{1,2}):(\d\d)(?::(\d\d))?$/.exec(s.trim()); return m ? (m[1] * 3600 + m[2] * 60 + +(m[3] || 0)) / 86400 : VALUE; });
  def('DATEDIF', function (a, b, u) { a = num(this.scalar(a)); b = num(this.scalar(b)); u = text(this.scalar(u)); if (isErr(a)) return a; if (isErr(b)) return b; if (a > b) return NUM; const x = ymd(a), y = ymd(b), mo = (y.y - x.y) * 12 + y.m - x.m - (y.d < x.d ? 1 : 0); switch (u.toUpperCase()) { case 'D': return Math.floor(b) - Math.floor(a); case 'M': return mo; case 'Y': return Math.floor(mo / 12); case 'YM': return mo % 12; case 'MD': return Math.floor(b) - addMonths(a, mo); case 'YD': return Math.floor(b) - addMonths(a, Math.floor(mo / 12) * 12); default: return NUM; } });
  N1('YEARFRAC', (a, b, k) => { if (a > b) [a, b] = [b, a]; const x = ymd(a), y = ymd(b); if (k === 3) return (b - a) / 365; if (k === 2) return (b - a) / 360; if (k === 1) { const n = y.y - x.y + 1; return (b - a) / ((serial(y.y + 1, 1, 1) - serial(x.y, 1, 1)) / n); } const d1 = Math.min(x.d, 30), d2 = y.d === 31 && d1 === 30 ? 30 : k === 4 ? Math.min(y.d, 30) : y.d; return ((y.y - x.y) * 360 + (y.m - x.m) * 30 + d2 - d1) / 360; }, 0);
  const hol = function (h) { return h === undefined ? new Set() : new Set(this.nums([h], { skip: true }).map(Math.floor)); }, off = (n, H) => { const w = ymd(n).w; return w === 0 || w === 6 || H.has(n); };
  def('NETWORKDAYS', function (a, b, h) { a = num(this.scalar(a)); b = num(this.scalar(b)); if (isErr(a)) return a; if (isErr(b)) return b; const H = hol.call(this, h), s = a <= b ? 1 : -1; let n = 0; for (let d = Math.floor(Math.min(a, b)); d <= Math.floor(Math.max(a, b)); d++) if (!off(d, H)) n++; return n * s; });
  def('WORKDAY', function (a, n, h) { a = num(this.scalar(a)); n = num(this.scalar(n)); if (isErr(a)) return a; if (isErr(n)) return n; const H = hol.call(this, h), s = Math.sign(n); let d = Math.floor(a), k = Math.min(Math.abs(Math.trunc(n)), 1e5); while (k > 0) { d += s; if (!off(d, H)) k--; } return d; });

  /* money */
  const pmt = (r, n, pv, fv, t) => (r === 0 ? -(pv + fv) / n : -(r * (fv + pv * Math.pow(1 + r, n))) / ((1 + r * t) * (Math.pow(1 + r, n) - 1))), fvv = (r, n, p, pv, t) => (r === 0 ? -(pv + p * n) : -(pv * Math.pow(1 + r, n) + p * (1 + r * t) * (Math.pow(1 + r, n) - 1) / r));
  N1('PMT', (r, n, pv, fv, t) => (n === 0 ? NUM : pmt(r, n, pv, fv, t ? 1 : 0)), 0); N1('FV', (r, n, p, pv, t) => fvv(r, n, p, pv, t ? 1 : 0), 0); N1('PV', (r, n, p, fv, t) => (r === 0 ? -(fv + p * n) : -(fv + p * (1 + r * (t ? 1 : 0)) * (Math.pow(1 + r, n) - 1) / r) / Math.pow(1 + r, n)), 0);
  N1('NPER', (r, p, pv, fv, t) => { t = t ? 1 : 0; if (r === 0) return p === 0 ? NUM : -(pv + fv) / p; const z = p * (1 + r * t) / r; return Math.log((z - fv) / (pv + z)) / Math.log(1 + r); }, 0);
  const ipmt = (r, k, n, pv, fv, t) => { const p = pmt(r, n, pv, fv, t); if (t && k === 1) return 0; const b = fvv(r, k - 1, p, pv, t) * r; return t ? b / (1 + r) : b; }; N1('IPMT', (r, k, n, pv, fv, t) => (k < 1 || k > n ? NUM : ipmt(r, k, n, pv, fv, t ? 1 : 0)), 0); N1('PPMT', (r, k, n, pv, fv, t) => (k < 1 || k > n ? NUM : pmt(r, n, pv, fv, t ? 1 : 0) - ipmt(r, k, n, pv, fv, t ? 1 : 0)), 0);
  const solve = (f, g) => { let r = g; for (let i = 0; i < 100; i++) { const y = f(r), d = (f(r + 1e-6) - y) / 1e-6, n = r - y / d; if (!Number.isFinite(n)) break; if (Math.abs(n - r) < 1e-10) return n; r = n <= -1 ? (r - 1) / 2 : n; } return NUM; };
  N1('RATE', (n, p, pv, fv, t, g) => solve((r) => fvv(r, n, p, pv, t ? 1 : 0) - fv, g || 0.1), 0); def('NPV', function (r, ...a) { r = num(this.scalar(r)); if (isErr(r)) return r; const q = this.nums(a); return isErr(q) ? q : sum(q.map((v, i) => v / Math.pow(1 + r, i + 1))); }); def('IRR', function (a, g) { const q = this.nums([a]); if (isErr(q)) return q; if (!q.some((v) => v > 0) || !q.some((v) => v < 0)) return NUM; return solve((r) => sum(q.map((v, i) => v / Math.pow(1 + r, i))), g === undefined ? 0.1 : num(this.scalar(g))); });
  N1('SLN', (c, s, l) => (l === 0 ? DIV0 : (c - s) / l)); N1('EFFECT', (r, n) => Math.pow(1 + r / n, n) - 1); N1('NOMINAL', (r, n) => n * (Math.pow(1 + r, 1 / n) - 1));

  /* ---------- how people write formulas in their own language ---------- */
  const ALIAS = {};
  [ // [English, Turkish, German, French, Spanish]
    'SUM TOPLA SUMME SOMME SUMA', 'AVERAGE ORTALAMA MITTELWERT MOYENNE PROMEDIO', 'COUNT BAĞ_DEĞ_SAY ANZAHL NB CONTAR', 'COUNTA BAĞ_DEĞ_DOLU_SAY ANZAHL2 NBVAL CONTARA', 'MAX MAK MAX MAX MAX', 'IF EĞER WENN SI SI', 'IFERROR EĞERHATA WENNFEHLER SIERREUR SI.ERROR', 'IFS ÇOKEĞER WENNS SI.CONDITIONS SI.CONJUNTO', 'AND VE UND ET Y', 'OR YADA ODER OU O', 'NOT DEĞİL NICHT NON NO',
    'SUMIF ETOPLA SUMMEWENN SOMME.SI SUMAR.SI', 'SUMIFS ÇOKETOPLA SUMMEWENNS SOMME.SI.ENS SUMAR.SI.CONJUNTO', 'COUNTIF EĞERSAY ZÄHLENWENN NB.SI CONTAR.SI', 'COUNTIFS ÇOKEĞERSAY ZÄHLENWENNS NB.SI.ENS CONTAR.SI.CONJUNTO', 'AVERAGEIF EĞERORTALAMA MITTELWERTWENN MOYENNE.SI PROMEDIO.SI', 'ROUND YUVARLA RUNDEN ARRONDI REDONDEAR', 'ROUNDUP YUKARIYUVARLA AUFRUNDEN ARRONDI.SUP REDONDEAR.MAS', 'ROUNDDOWN AŞAĞIYUVARLA ABRUNDEN ARRONDI.INF REDONDEAR.MENOS',
    'VLOOKUP DÜŞEYARA SVERWEIS RECHERCHEV BUSCARV', 'HLOOKUP YATAYARA WVERWEIS RECHERCHEH BUSCARH', 'XLOOKUP ÇAPRAZARA XVERWEIS RECHERCHEX BUSCARX', 'INDEX İNDİS INDEX INDEX INDICE', 'MATCH KAÇINCI VERGLEICH EQUIV COINCIDIR', 'TODAY BUGÜN HEUTE AUJOURDHUI HOY', 'NOW ŞİMDİ JETZT MAINTENANT AHORA', 'DATE TARİH DATUM DATE FECHA', 'YEAR YIL JAHR ANNEE AÑO', 'MONTH AY MONAT MOIS MES', 'DAY GÜN TAG JOUR DIA',
    'LEFT SOLDAN LINKS GAUCHE IZQUIERDA', 'RIGHT SAĞDAN RECHTS DROITE DERECHA', 'MID PARÇAAL TEIL STXT EXTRAE', 'LEN UZUNLUK LÄNGE NBCAR LARGO', 'CONCATENATE BİRLEŞTİR VERKETTEN CONCATENER CONCATENAR', 'TEXT METNEÇEVİR TEXT TEXTE TEXTO', 'UPPER BÜYÜKHARF GROSS MAJUSCULE MAYUSC', 'LOWER KÜÇÜKHARF KLEIN MINUSCULE MINUSC', 'TRIM KIRP GLÄTTEN SUPPRESPACE ESPACIOS', 'ABS MUTLAK ABS ABS ABS', 'PRODUCT ÇARPIM PRODUKT PRODUIT PRODUCTO', 'SUMPRODUCT TOPLA.ÇARPIM SUMMENPRODUKT SOMMEPROD SUMAPRODUCTO', 'MEDIAN ORTANCA MEDIAN MEDIANE MEDIANA', 'MOD MOD REST MOD RESIDUO', 'SQRT KAREKÖK WURZEL RACINE RAIZ', 'PMT DEVRESEL_ÖDEME RMZ VPM PAGO',
    'COUNTBLANK BOŞLUKSAY ANZAHLLEEREZELLEN NB.VIDE CONTAR.BLANCO', 'AVERAGEIFS ÇOKEĞERORTALAMA MITTELWERTWENNS MOYENNE.SI.ENS PROMEDIO.SI.CONJUNTO', 'MAXIFS ÇOKEĞERMAK MAXWENNS MAX.SI.ENS MAX.SI.CONJUNTO', 'MINIFS ÇOKEĞERMİN MINWENNS MIN.SI.ENS MIN.SI.CONJUNTO', 'MIN MİN MIN MIN MIN', 'INT TAMSAYI GANZZAHL ENT ENTERO', 'TRUNC NSAT KÜRZEN TRONQUE TRUNCAR', 'POWER KUVVET POTENZ PUISSANCE POTENCIA', 'SIGN İŞARET VORZEICHEN SIGNE SIGNO', 'EXP ÜS EXP EXP EXP', 'LARGE BÜYÜK KGRÖSSTE GRANDE.VALEUR K.ESIMO.MAYOR', 'SMALL KÜÇÜK KKLEINSTE PETITE.VALEUR K.ESIMO.MENOR', 'RANK RANK RANG RANG JERARQUIA', 'CHOOSE ELEMAN WAHL CHOISIR ELEGIR', 'SWITCH İLKEŞLEŞEN ERSTERWERT SI.MULTIPLE CAMBIAR', 'IFNA EĞERYOKSA WENNNV SI.NON.DISP SI.ND', 'ISBLANK EBOŞSA ISTLEER ESTVIDE ESBLANCO', 'ISNUMBER ESAYIYSA ISTZAHL ESTNUM ESNUMERO', 'ISTEXT EMETİNSE ISTTEXT ESTTEXTE ESTEXTO', 'ISERROR EHATALIYSA ISTFEHLER ESTERREUR ESERROR', 'ISEVEN ÇİFTMİ ISTGERADE EST.PAIR ES.PAR', 'ISODD TEKMİ ISTUNGERADE EST.IMPAIR ES.IMPAR', 'FIND BUL FINDEN TROUVE ENCONTRAR', 'SEARCH MBUL SUCHEN CHERCHE HALLAR', 'REPLACE DEĞİŞTİR ERSETZEN REMPLACER REEMPLAZAR', 'SUBSTITUTE YERİNEKOY WECHSELN SUBSTITUE SUSTITUIR', 'PROPER YAZIM.DÜZENİ GROSS2 NOMPROPRE NOMPROPIO', 'REPT YİNELE WIEDERHOLEN REPT REPETIR', 'EXACT ÖZDEŞ IDENTISCH EXACT IGUAL', 'CLEAN TEMİZ SÄUBERN EPURAGE LIMPIAR', 'CHAR DAMGA ZEICHEN CAR CARACTER', 'CODE KOD CODE CODE CODIGO', 'VALUE SAYIYAÇEVİR WERT CNUM VALOR', 'CONCAT ARALIKBİRLEŞTİR TEXTKETTE CONCAT CONCAT', 'TEXTJOIN METİNBİRLEŞTİR TEXTVERKETTEN JOINDRE.TEXTE UNIRCADENAS', 'LOOKUP ARA VERWEIS RECHERCHE BUSCAR', 'OFFSET KAYDIR BEREICH.VERSCHIEBEN DECALER DESREF', 'INDIRECT DOLAYLI INDIREKT INDIRECT INDIRECTO', 'ROW SATIR ZEILE LIGNE FILA', 'COLUMN SÜTUN SPALTE COLONNE COLUMNA', 'ROWS SATIRSAY ZEILEN LIGNES FILAS', 'COLUMNS SÜTUNSAY SPALTEN COLONNES COLUMNAS', 'ADDRESS ADRES ADRESSE ADRESSE DIRECCION', 'TIME ZAMAN ZEIT TEMPS NSHORA', 'HOUR SAAT STUNDE HEURE HORA', 'MINUTE DAKİKA MINUTE MINUTE MINUTO', 'SECOND SANİYE SEKUNDE SECONDE SEGUNDO', 'WEEKDAY HAFTANINGÜNÜ WOCHENTAG JOURSEM DIASEM', 'WEEKNUM HAFTASAY KALENDERWOCHE NO.SEMAINE NUM.DE.SEMANA', 'EDATE SERİTARİH EDATUM MOIS.DECALER FECHA.MES', 'EOMONTH SERİAY MONATSENDE FIN.MOIS FIN.MES', 'DAYS GÜNSAY TAGE JOURS DIAS', 'NETWORKDAYS TAMİŞGÜNÜ NETTOARBEITSTAGE NB.JOURS.OUVRES DIAS.LAB', 'WORKDAY İŞGÜNÜ ARBEITSTAG SERIE.JOUR.OUVRE DIA.LAB', 'DATEVALUE TARİHSAYISI DATWERT DATEVAL FECHANUMERO', 'RANDBETWEEN RASTGELEARADA ZUFALLSBEREICH ALEA.ENTRE.BORNES ALEATORIO.ENTRE', 'RAND S_SAYI_ÜRET ZUFALLSZAHL ALEA ALEATORIO', 'SUBTOTAL ALTTOPLAM TEILERGEBNIS SOUS.TOTAL SUBTOTALES', 'CEILING TAVANAYUVARLA OBERGRENZE PLAFOND MULTIPLO.SUPERIOR', 'FLOOR TABANAYUVARLA UNTERGRENZE PLANCHER MULTIPLO.INFERIOR', 'FV GD ZW VC VF', 'PV BD BW VA VA', 'NPER TAKSİT_SAYISI ZZR NPM NPER', 'RATE FAİZ_ORANI ZINS TAUX TASA', 'NPV NBD NBW VAN VNA', 'IRR İÇ_VERİM_ORANI IKV TRI TIR', 'STDEV STDSAPMA STABW ECARTYPE DESVEST', 'VAR VAR VARIANZ VAR VAR', 'TRANSPOSE DEVRİK_DÖNÜŞÜM MTRANS TRANSPOSE TRANSPONER', 'XOR ÖZELVEYA XODER OUX XO', 'FACT ÇARPINIM FAKULTÄT FACT FACT',
  ].forEach((l) => { const p = l.split(' '); ['tr', 'de', 'fr', 'es'].forEach((k, i) => { (ALIAS[k] || (ALIAS[k] = {}))[p[i + 1]] = p[0]; }); });
  const LOCAL = {}; for (const k in ALIAS) { LOCAL[k] = {}; for (const n in ALIAS[k]) if (!(ALIAS[k][n] in LOCAL[k])) LOCAL[k][ALIAS[k][n]] = n; }
  const localName = (n, lang) => (LOCAL[lang] && LOCAL[lang][n]) || n;
  /* typed formula (without "=") → stored form */
  function toStored(src, lang) {
    if (COMMA(lang)) {
      let out = '', q = 0, br = 0;
      for (let i = 0; i < src.length; i++) {
        const c = src[i];
        if (q) { out += c; if (c === q) q = 0; } else if (c === '"' || c === "'") { q = c; out += c; } else if (c === '{') { br++; out += c; } else if (c === '}') { br--; out += c; } else if (br) out += c;
        else if (c === ';') out += ','; else if (c === ',' && /(^|[^\w.$!:])\d+$/.test(src.slice(0, i)) && /\d/.test(src[i + 1] || '')) out += '.'; else out += c;
      }
      src = out;
    }
    let toks; try { toks = tokens(src); } catch (e) { return src; }
    let out = '', p = 0; const L = ALIAS[lang] || {};
    for (const k of toks) {
      let n = null;
      if (k.t === 'fn') { const u = k.v.toLocaleUpperCase(lang === 'tr' ? 'tr' : 'en'), v = k.v.toUpperCase(); n = v in FN ? v : L[u] || L[v] || v; } else if (k.t === 'ref') n = refStr(k); else if (k.t === 'name' && k.v.toUpperCase() in BOOLS) n = BOOLS[k.v.toUpperCase()] ? 'TRUE' : 'FALSE';
      if (n !== null) { out += src.slice(p, k.s) + n; p = k.s + k.len; }
    }
    return out + src.slice(p);
  }
  /* stored form → what is shown while editing */
  function toShown(src, lang) {
    if (!COMMA(lang)) return src; let toks; try { toks = tokens(src); } catch (e) { return src; }
    let out = '', p = 0, br = 0;
    for (const k of toks) { if (k.t === 'op' && k.v === '{') br++; if (k.t === 'op' && k.v === '}') br--; if (br) continue; let n = null; if (k.t === 'op' && k.v === ',') n = ';'; else if (k.t === 'num') n = src.substr(k.s, k.len).replace('.', ','); else if (k.t === 'fn') n = localName(k.v.toUpperCase(), lang); else if (k.t === 'name' && k.v.toUpperCase() in BOOLS) n = format(BOOLS[k.v.toUpperCase()], null, lang).t; if (n !== null) { out += src.slice(p, k.s) + n; p = k.s + k.len; } }
    return out + src.slice(p);
  }
  const valid = (f) => { try { parse(f); return true; } catch (e) { return false; } };

  /* functions newer than the original file format carry a prefix inside .xlsx files */
  const NEWER = new Set('CONCAT IFNA IFS ISFORMULA ISOWEEKNUM MAXIFS MINIFS NUMBERVALUE SWITCH TEXTJOIN UNICHAR UNICODE XLOOKUP XMATCH XOR DAYS CEILING.MATH FLOOR.MATH MODE.SNGL PERCENTILE.INC QUARTILE.INC RANK.EQ STDEV.P STDEV.S VAR.P VAR.S'.split(' '));
  const toFile = (f) => { let t; try { t = tokens(f); } catch (e) { return f; } let o = '', p = 0; for (const k of t) if (k.t === 'fn' && NEWER.has(k.v.toUpperCase())) { o += f.slice(p, k.s) + '_xlfn.' + k.v; p = k.s + k.len; } return o + f.slice(p); };

  root.Calc = { MAXR, MAXC, key, E, isErr, ERRS, colName, colNum, addr, refStr, readRef, quoteSheet, tokens, mapRefs, shift, moved, parse, valid, Engine, FN, format, isDateFmt, parseInput, parseNum, dateFmt, curFmt, serial, ymd, nowSerial, toStored, toShown, localName, toFile, roundTo, ALIAS };
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.Calc;
