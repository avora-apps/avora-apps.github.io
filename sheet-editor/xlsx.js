'use strict';
/* Avora Spreadsheet: reads and writes .xlsx and .csv files inside the browser. Nothing is uploaded.
   Workbook in memory:
   { sheets: [{ name, cells: Map(key → { v, f?, s? }), cw: {col: px}, rh: {row: px}, dw, dh, hc: {}, hr: {}, merges: [[r1,c1,r2,c2]], fr, fc, state?, rtl?, noGrid? }],
     styles: [{}…], names: { NAME: 'Sheet1!$A$1' }, df: { fn, sz } } */
(function (root) {
  const C = root.Calc, key = C.key, MAXC = C.MAXC;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const LIMIT = 400 * 1024 * 1024; // unpacked size a file may have

  /* ---------- zip ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  async function pipe(bytes, stream, max) {
    const w = stream.writable.getWriter(); w.write(bytes).catch(() => {}); w.close().catch(() => {});
    const rd = stream.readable.getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (max && n > max) { rd.cancel().catch(() => {}); throw new Error('too big'); } parts.push(value); }
    const out = new Uint8Array(n); let p = 0; for (const x of parts) { out.set(x, p); p += x.length; } return out;
  }
  function unzip(buf) {
    const b = new Uint8Array(buf), d = new DataView(buf); let e = b.length - 22;
    while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('not a zip');
    const n = d.getUint16(e + 10, true), files = new Map(); let p = d.getUint32(e + 16, true), left = LIMIT;
    for (let i = 0; i < n && d.getUint32(p, true) === 0x02014b50; i++) {
      const m = d.getUint16(p + 10, true), cs = d.getUint32(p + 20, true), nl = d.getUint16(p + 28, true), xl = d.getUint16(p + 30, true), cl = d.getUint16(p + 32, true), at = d.getUint32(p + 42, true);
      files.set(dec.decode(b.subarray(p + 46, p + 46 + nl)).replace(/\\/g, '/').replace(/^\//, ''), { m, cs, at }); p += 46 + nl + xl + cl;
    }
    const low = new Map([...files.keys()].map((k) => [k.toLowerCase(), k]));
    return {
      names: [...files.keys()],
      async bytes(name) {
        const f = files.get(low.get(name.toLowerCase())); if (!f) return null;
        const s = f.at + 30 + d.getUint16(f.at + 26, true) + d.getUint16(f.at + 28, true), raw = b.subarray(s, s + f.cs);
        const r = f.m === 0 ? raw : await pipe(raw, new DecompressionStream('deflate-raw'), left); left -= r.length; if (left < 0) throw new Error('too big'); return r;
      },
      async xml(name) {
        const x = await this.bytes(name); if (!x) return null;
        const t = x[0] === 0xff && x[1] === 0xfe ? new TextDecoder('utf-16le').decode(x) : dec.decode(x);
        const doc = new DOMParser().parseFromString(t.replace(/^\ufeff/, ''), 'application/xml'); if (doc.getElementsByTagName('parsererror').length) throw new Error('bad xml ' + name); return doc;
      },
    };
  }
  async function zip(files) {
    const parts = [], dir = []; let at = 0;
    for (const [name, content] of files) {
      const raw = typeof content === 'string' ? enc.encode(content) : content, nm = enc.encode(name), crc = crc32(raw); let data = raw, m = 0;
      if (typeof CompressionStream !== 'undefined') { try { data = await pipe(raw, new CompressionStream('deflate-raw')); m = 8; } catch (e) { data = raw; m = 0; } }
      const h = new DataView(new ArrayBuffer(30)); [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x800, 2], [8, m, 2], [12, 0x21, 2], [14, crc, 4], [18, data.length, 4], [22, raw.length, 4], [26, nm.length, 2]].forEach(([o, v, z]) => (z === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true)));
      const c = new DataView(new ArrayBuffer(46)); [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x800, 2], [10, m, 2], [14, 0x21, 2], [16, crc, 4], [20, data.length, 4], [24, raw.length, 4], [28, nm.length, 2], [42, at, 4]].forEach(([o, v, z]) => (z === 4 ? c.setUint32(o, v, true) : c.setUint16(o, v, true)));
      parts.push(new Uint8Array(h.buffer), nm, data); dir.push(new Uint8Array(c.buffer), nm); at += 30 + nm.length + data.length;
    }
    const sz = dir.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22));
    [[0, 0x06054b50, 4], [8, files.length, 2], [10, files.length, 2], [12, sz, 4], [16, at, 4]].forEach(([o, v, z]) => (z === 4 ? e.setUint32(o, v, true) : e.setUint16(o, v, true)));
    return new Blob([...parts, ...dir, new Uint8Array(e.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  /* ---------- colours ---------- */
  const IDX = '000000FFFFFFFF000000FF000000FFFFFF00FF00FF00FFFF000000FFFFFFFF000000FF000000FFFFFF00FF00FF00FFFF800000008000000080808000800080008080C0C0C08080809999FF993366FFFFCCCCFFFF660066FF80800066CCCCCCFF000080FF00FFFFFF0000FFFF80008080000000808 0000FF00CCFFCCFFFFCCFFCCFFFF9999CCFFFF99CCCC99FFFFCC993366FF33CCCC99CC00FFCC00FF9900FF6600666699969696003366339966003300333300993300993366333399333333'.replace(/ /g, '');
  function tint(hex, t) {
    if (!t) return hex; const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.substr(i, 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let l = (mx + mn) / 2, h = 0; const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; l = t < 0 ? l * (1 + t) : l * (1 - t) + t;
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(h % 2 - 1)), m = l - c / 2, q = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h) % 6];
    return '#' + q.map((v) => Math.round(Math.min(1, Math.max(0, v + m)) * 255).toString(16).padStart(2, '0')).join('');
  }
  const kids = (n, name) => { const o = []; if (n) for (let c = n.firstElementChild; c; c = c.nextElementSibling) if (!name || c.localName === name) o.push(c); return o; };
  const kid = (n, name) => { if (n) for (let c = n.firstElementChild; c; c = c.nextElementSibling) if (c.localName === name) return c; return null; };
  const at = (n, a) => (n ? n.getAttribute(a) : null);
  const on = (n) => !!n && !['0', 'false', 'none'].includes(at(n, 'val'));
  const NUMFMT = { 0: 'General', 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 11: '0.00E+00', 12: '# ?/?', 13: '# ??/??', 14: 'mm-dd-yy', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy', 18: 'h:mm AM/PM', 19: 'h:mm:ss AM/PM', 20: 'h:mm', 21: 'h:mm:ss', 22: 'm/d/yy h:mm', 37: '#,##0 ;(#,##0)', 38: '#,##0 ;[Red](#,##0)', 39: '#,##0.00;(#,##0.00)', 40: '#,##0.00;[Red](#,##0.00)', 45: 'mm:ss', 46: '[h]:mm:ss', 47: 'mm:ss.0', 48: '##0.0E+0', 49: '@' };
  const w2px = (w) => Math.max(0, Math.round(w * 7)), px2w = (p) => +(p / 7).toFixed(4);
  const p2px = (h) => Math.round(h * 4 / 3), px2p = (p) => +(p * 0.75).toFixed(2);

  /* ---------- reading ---------- */
  function rich(n) { // text of <si> or <is>: plain <t> or runs, without phonetic hints
    let s = ''; for (const c of kids(n)) { if (c.localName === 't') s += c.textContent; else if (c.localName === 'r') s += (kid(c, 't') || { textContent: '' }).textContent; }
    return s.replace(/_x([0-9A-Fa-f]{4})_/g, (m, h) => String.fromCharCode(parseInt(h, 16))).replace(/\r\n?/g, '\n');
  }
  async function readStyles(z, path, themePath) {
    const theme = ['#ffffff', '#000000', '#e7e6e6', '#44546a', '#4472c4', '#ed7d31', '#a5a5a5', '#ffc000', '#5b9bd5', '#70ad47', '#0563c1', '#954f72'];
    try { const t = themePath && await z.xml(themePath), cs = t && t.getElementsByTagNameNS('*', 'clrScheme')[0]; if (cs) kids(cs).forEach((c, i) => { const q = c.firstElementChild, v = q && (at(q, 'lastClr') || at(q, 'val')); if (v && /^[0-9a-f]{6}$/i.test(v)) theme[[1, 0, 3, 2][i] ?? i] = '#' + v.toLowerCase(); }); } catch (e) { /* default colours */ }
    const x = path && await z.xml(path); if (!x) return { styles: [{}], df: { fn: 'Calibri', sz: 11 } };
    const top = x.documentElement; let idx = IDX; const own = kid(kid(top, 'colors'), 'indexedColors'); if (own) idx = kids(own).map((c) => (at(c, 'rgb') || '00000000').slice(-6)).join('');
    const color = (n) => { if (!n) return null; const rgb = at(n, 'rgb'), th = at(n, 'theme'), ix = at(n, 'indexed'), t = +at(n, 'tint') || 0; let h = null; if (rgb) h = '#' + rgb.slice(-6).toLowerCase(); else if (th !== null) h = theme[+th] || null; else if (ix !== null && +ix < 64) h = '#' + idx.substr(ix * 6, 6).toLowerCase(); return h && /^#[0-9a-f]{6}$/.test(h) ? tint(h, t) : null; };
    const fmts = Object.assign({}, NUMFMT); kids(kid(top, 'numFmts')).forEach((n) => { fmts[at(n, 'numFmtId')] = at(n, 'formatCode'); });
    const fonts = kids(kid(top, 'fonts')).map((n) => ({ fn: at(kid(n, 'name') || kid(n, 'rFont'), 'val') || 'Calibri', sz: +at(kid(n, 'sz'), 'val') || 11, b: on(kid(n, 'b')), i: on(kid(n, 'i')), u: on(kid(n, 'u')), st: on(kid(n, 'strike')), c: color(kid(n, 'color')) }));
    const df = fonts[0] ? { fn: fonts[0].fn, sz: fonts[0].sz } : { fn: 'Calibri', sz: 11 };
    const fills = kids(kid(top, 'fills')).map((n) => { const p = kid(n, 'patternFill'), g = kid(n, 'gradientFill'); if (g) return color(kid(kid(g, 'stop'), 'color')); const t = at(p, 'patternType'); return !p || !t || t === 'none' ? null : t === 'solid' ? color(kid(p, 'fgColor')) : color(kid(p, 'bgColor')); });
    const borders = kids(kid(top, 'borders')).map((n) => { const o = {}; [['left', 'bl'], ['start', 'bl'], ['right', 'br'], ['end', 'br'], ['top', 'bt'], ['bottom', 'bb']].forEach(([a, b]) => { const e = kid(n, a), s = at(e, 'style'); if (s && s !== 'none') o[b] = [s, color(kid(e, 'color')) || '#000000']; }); return o; });
    const styles = kids(kid(top, 'cellXfs')).map((n) => {
      const s = {}, f = fonts[+at(n, 'fontId')], bg = fills[+at(n, 'fillId')], a = kid(n, 'alignment'), nf = fmts[+at(n, 'numFmtId')];
      if (f) { ['b', 'i', 'u', 'st'].forEach((k) => { if (f[k]) s[k] = 1; }); if (f.c && f.c !== '#000000') s.c = f.c; if (f.fn !== df.fn) s.fn = f.fn; if (f.sz !== df.sz) s.sz = f.sz; }
      if (bg) s.bg = bg; Object.assign(s, borders[+at(n, 'borderId')]); if (nf && nf !== 'General') s.nf = nf;
      if (a) { const h = at(a, 'horizontal'), v = at(a, 'vertical'); if (['left', 'center', 'right'].includes(h)) s.ha = h; else if (h === 'centerContinuous') s.ha = 'center'; if (v === 'center' || v === 'top') s.va = v; if (['1', 'true'].includes(at(a, 'wrapText'))) s.wr = 1; const id = +at(a, 'indent'); if (id) s.id = id; }
      return s;
    });
    if (!styles.length) styles.push({}); return { styles, df };
  }
  const resolve = (base, t) => { if (t[0] === '/') return t.slice(1); const p = base.split('/').slice(0, -1); t.split('/').forEach((s) => { if (s === '..') p.pop(); else if (s !== '.') p.push(s); }); return p.join('/'); };
  async function rels(z, path) { const i = path.lastIndexOf('/'), x = await z.xml(path.slice(0, i + 1) + '_rels/' + path.slice(i + 1) + '.rels'), o = {}; if (x) kids(x.documentElement).forEach((r) => { o[at(r, 'Id')] = { type: (at(r, 'Type') || '').split('/').pop(), target: at(r, 'TargetMode') === 'External' ? null : resolve(path, at(r, 'Target') || '') }; }); return o; }

  /* returns { wb, lost: Set of things the editor cannot keep, frozen: number of formulas it can only show } */
  async function read(buf) {
    const z = unzip(buf), lost = new Set(); let main = 'xl/workbook.xml';
    try { const r = await z.xml('_rels/.rels'); const d = r && kids(r.documentElement).find((n) => /\/officeDocument$/.test(at(n, 'Type') || '')); if (d) main = at(d, 'Target').replace(/^\//, ''); } catch (e) { /* default */ }
    const W = await z.xml(main); if (!W) throw new Error('no workbook'); const R = await rels(z, main), byType = (t) => { const k = Object.values(R).find((r) => r.type === t); return k && k.target; };
    const { styles, df } = await readStyles(z, byType('styles'), byType('theme')), sst = [], sx = byType('sharedStrings') && await z.xml(byType('sharedStrings')); if (sx) for (const n of kids(sx.documentElement, 'si')) sst.push(rich(n));
    const wb = { sheets: [], styles, names: {}, df }, top = W.documentElement, d1904 = ['1', 'true'].includes(at(kid(top, 'workbookPr'), 'date1904')); let frozen = 0, active = +at(kid(kid(top, 'bookViews'), 'workbookView'), 'activeTab') || 0;
    if (z.names.some((n) => /vbaProject\.bin$/i.test(n))) lost.add('macros'); if (z.names.some((n) => /\/charts?(sheets)?\//i.test(n))) lost.add('charts'); if (z.names.some((n) => /\/media\//i.test(n))) lost.add('images'); if (z.names.some((n) => /pivotTables?\//i.test(n))) lost.add('pivots'); if (z.names.some((n) => /\/(comments|threadedComments)/i.test(n))) lost.add('comments');
    for (const S of kids(kid(top, 'sheets'))) {
      const rid = S.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || at(S, 'r:id') || [...S.attributes].filter((a) => a.localName === 'id').map((a) => a.value)[0], rel = R[rid];
      if (!rel || rel.type !== 'worksheet') { if (rel && wb.sheets.length <= active) active--; continue; } const X = await z.xml(rel.target); if (!X) continue; const sh = blank(at(S, 'name') || 'Sheet'); sh.dw = 64; sh.dh = 20; if (['hidden', 'veryHidden'].includes(at(S, 'state'))) sh.state = 'hidden'; wb.sheets.push(sh);
      const top2 = X.documentElement, fp = kid(top2, 'sheetFormatPr'); if (at(fp, 'defaultColWidth')) sh.dw = w2px(+at(fp, 'defaultColWidth')); else if (at(fp, 'baseColWidth')) sh.dw = w2px(+at(fp, 'baseColWidth') + 0.83) || 64; if (+at(fp, 'defaultRowHeight')) sh.dh = p2px(+at(fp, 'defaultRowHeight'));
      const view = kid(kid(top2, 'sheetViews'), 'sheetView'), pane = kid(view, 'pane'); if (pane && /^frozen/.test(at(pane, 'state') || '')) { sh.fr = Math.min(+at(pane, 'ySplit') || 0, 200); sh.fc = Math.min(+at(pane, 'xSplit') || 0, 50); } if (at(view, 'rightToLeft') === '1') sh.rtl = 1; if (at(view, 'showGridLines') === '0') sh.noGrid = 1;
      for (const c of kids(kid(top2, 'cols'))) { const a = +at(c, 'min') - 1, b = Math.min(+at(c, 'max') - 1, MAXC - 1), w = at(c, 'width'), h = ['1', 'true'].includes(at(c, 'hidden')); if (b - a > 1000 && w && !h) { sh.dw = w2px(+w); for (let i = a; i <= Math.min(b, a + 60); i++) sh.cw[i] = w2px(+w); continue; } for (let i = a; i <= Math.min(b, a + 2000); i++) { if (h) sh.hc[i] = 1; if (w && +w) sh.cw[i] = w2px(+w); } }
      const shared = {}; let row = -1;
      for (const r of kids(kid(top2, 'sheetData'), 'row')) {
        row = at(r, 'r') ? +at(r, 'r') - 1 : row + 1; if (at(r, 'ht') && Math.abs(p2px(+at(r, 'ht')) - sh.dh) > 0) { sh.rh[row] = p2px(+at(r, 'ht')); if (!['1', 'true'].includes(at(r, 'customHeight'))) sh.ar[row] = 1; } if (['1', 'true'].includes(at(r, 'hidden'))) sh.hr[row] = 1; let col = -1;
        for (let c = r.firstElementChild; c; c = c.nextElementSibling) {
          if (c.localName !== 'c') continue; const ref = at(c, 'r'); col = ref ? C.colNum(ref.replace(/\d+$/, '')) : col + 1; const t = at(c, 't'), si = +at(c, 's') || 0, vn = kid(c, 'v'), fn = kid(c, 'f'), raw = vn ? vn.textContent : null; let v = null;
          if (t === 's') v = sst[+raw] ?? ''; else if (t === 'inlineStr') v = rich(kid(c, 'is')); else if (raw !== null) v = t === 'b' ? raw === '1' : t === 'e' ? C.E(raw) : t === 'str' ? raw.replace(/_x([0-9A-Fa-f]{4})_/g, (m, h) => String.fromCharCode(parseInt(h, 16))) : t === 'd' ? isoDate(raw) : raw === '' ? null : +raw;
          if (d1904 && typeof v === 'number' && styles[si] && C.isDateFmt(styles[si].nf)) v += 1462;
          const cell = { v }; if (si && styles[si]) cell.s = si;
          if (fn) {
            let f = fn.textContent; const id = at(fn, 'si'), ft = at(fn, 't'); if (ft === 'shared') { if (f) shared[id] = [f, row, col]; else if (shared[id]) f = C.shift(shared[id][0], row - shared[id][1], col - shared[id][2]); }
            f = f.replace(/^=/, '').replace(/_xlfn\.(_xlws\.)?/g, ''); const bare = f.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'/g, '');
            if (ft === 'dataTable' || /\[/.test(bare) || /'[^']*\[[^']*'!/.test(f)) { lost.add('links'); f = ''; } // table names or other files: keep the last value
            if (f) { cell.f = f; if (ft === 'array' && at(fn, 'ref')) cell.a = at(fn, 'ref'); }
          }
          if (cell.v !== null || cell.f || cell.s) sh.cells.set(key(row, col), cell);
        }
      }
      for (const m of kids(kid(top2, 'mergeCells'))) { const f = C.readRef(at(m, 'ref') || ''); if (f && f.k === 'area') sh.merges.push([f.r1, f.c1, f.r2, f.c2]); }
      if (kid(top2, 'conditionalFormatting')) lost.add('cond'); if (kid(top2, 'dataValidations')) lost.add('valid'); if (kid(top2, 'hyperlinks')) lost.add('hyper'); if (kid(top2, 'autoFilter') || kid(top2, 'tableParts')) lost.add('filters');
    }
    if (!wb.sheets.length) throw new Error('no sheets');
    for (const n of kids(kid(top, 'definedNames'))) { const nm = at(n, 'name') || ''; if (/^_xl/.test(nm) || at(n, 'localSheetId') !== null || /[[]|#REF!/.test(n.textContent)) continue; wb.names[nm.toUpperCase()] = n.textContent.replace(/^=/, ''); }
    const eng = new C.Engine(wb); for (const s of wb.sheets) for (const c of s.cells.values()) if (c.f && !eng.knows(c.f)) frozen++;
    active = Math.max(0, Math.min(active, wb.sheets.length - 1)); if (wb.sheets[active].state) active = Math.max(0, wb.sheets.findIndex((s) => !s.state)); if (wb.sheets.every((s) => s.state)) delete wb.sheets[0].state;
    return { wb, lost, frozen, active };
  }
  const isoDate = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d):(\d\d))?/.exec(s); return m ? C.serial(+m[1], +m[2], +m[3]) + ((+m[4] || 0) * 3600 + (+m[5] || 0) * 60 + (+m[6] || 0)) / 86400 : s; };
  const blank = (name) => ({ name, cells: new Map(), cw: {}, rh: {}, dw: 91, dh: 25, hc: {}, hr: {}, ar: {}, merges: [], fr: 0, fc: 0 });

  /* ---------- writing ---------- */
  const X = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, (c) => '_x' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0') + '_').replace(/[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/g, '$1');
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', RN = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  function stylesXml(styles, df) {
    const pool = (first) => { const m = new Map(first.map((x, i) => [x, i])); return { id(x) { if (!m.has(x)) m.set(x, m.size); return m.get(x); }, all: () => [...m.keys()] }; }, rgb = (h) => `rgb="FF${h.slice(1).toUpperCase()}"`;
    const font = (s) => `<font>${s.b ? '<b/>' : ''}${s.i ? '<i/>' : ''}${s.st ? '<strike/>' : ''}${s.u ? '<u/>' : ''}<sz val="${s.sz || df.sz}"/><color ${rgb(s.c || '#000000')}/><name val="${X(s.fn || df.fn)}"/><family val="2"/></font>`;
    const fonts = pool([font({})]), fills = pool(['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>']), none = '<border><left/><right/><top/><bottom/><diagonal/></border>', borders = pool([none]), fm = new Map(Object.entries(NUMFMT).map(([k, v]) => [v, +k])); let next = 164; const extra = [];
    const xf = styles.map((s) => {
      const side = (n, k) => (s[k] ? `<${n} style="${s[k][0]}"><color ${rgb(s[k][1])}/></${n}>` : `<${n}/>`), nf = s.nf || 'General'; if (!fm.has(nf)) { fm.set(nf, next); extra.push(`<numFmt numFmtId="${next++}" formatCode="${X(nf)}"/>`); }
      const a = fonts.id(font(s)), b = s.bg ? fills.id(`<fill><patternFill patternType="solid"><fgColor ${rgb(s.bg)}/><bgColor indexed="64"/></patternFill></fill>`) : 0, c = borders.id(`<border>${side('left', 'bl')}${side('right', 'br')}${side('top', 'bt')}${side('bottom', 'bb')}<diagonal/></border>`), n = fm.get(nf);
      const al = [s.ha && `horizontal="${s.ha}"`, s.va && `vertical="${s.va}"`, s.wr && 'wrapText="1"', s.id && `indent="${s.id}"`].filter(Boolean).join(' ');
      return `<xf numFmtId="${n}" fontId="${a}" fillId="${b}" borderId="${c}" xfId="0"${n ? ' applyNumberFormat="1"' : ''}${a ? ' applyFont="1"' : ''}${b ? ' applyFill="1"' : ''}${c ? ' applyBorder="1"' : ''}${al ? ` applyAlignment="1"><alignment ${al}/></xf>` : '/>'}`;
    });
    const list = (t, l) => `<${t} count="${l.length}">${l.join('')}</${t}>`;
    return `${HEAD}<styleSheet xmlns="${NS}">${extra.length ? list('numFmts', extra) : ''}${list('fonts', fonts.all())}${list('fills', fills.all())}${list('borders', borders.all())}<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>${list('cellXfs', xf)}<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  }
  async function write(wb, active) {
    const eng = new C.Engine(wb), sst = new Map(), used = new Map([[0, 0]]), styles = [wb.styles[0] || {}], sid = (i) => { if (!used.has(i)) { used.set(i, styles.length); styles.push(wb.styles[i] || {}); } return used.get(i); }; let total = 0;
    const str = (s) => { total++; if (!sst.has(s)) sst.set(s, sst.size); return sst.get(s); }, files = [];
    wb.sheets.forEach((sh, si) => {
      const rows = new Map(); for (const [k, c] of sh.cells) { const r = Math.floor(k / MAXC); if (!rows.has(r)) rows.set(r, []); rows.get(r).push([k % MAXC, c]); } for (const r of [...Object.keys(sh.rh), ...Object.keys(sh.hr)]) if (!rows.has(+r)) rows.set(+r, []);
      let mr = 0, mc = 0; const body = [...rows.keys()].sort((a, b) => a - b).map((r) => {
        const cells = rows.get(r).sort((a, b) => a[0] - b[0]).map(([c, x]) => {
          mr = Math.max(mr, r); mc = Math.max(mc, c); const a = `<c r="${C.addr(r, c)}"${x.s ? ` s="${sid(x.s)}"` : ''}`; let v = x.f ? eng.value(si, r, c) : x.v; const f = x.f ? `<f${x.a ? ` t="array" ref="${X(x.a)}"` : ''}>${X(C.toFile(x.f))}</f>` : '';
          if (C.isErr(v) && !['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A'].includes(v.e)) v = null;
          if (v === null || v === undefined) return f ? `${a}>${f}</c>` : `${a}/>`; if (typeof v === 'number') return `${a}>${f}<v>${v}</v></c>`; if (typeof v === 'boolean') return `${a} t="b">${f}<v>${+v}</v></c>`; if (C.isErr(v)) return `${a} t="e">${f}<v>${v.e}</v></c>`;
          return f ? `${a} t="str">${f}<v>${X(v)}</v></c>` : `${a} t="s"><v>${str(v.slice(0, 32767))}</v></c>`;
        }).join('');
        return `<row r="${r + 1}"${sh.rh[r] !== undefined ? ` ht="${px2p(sh.rh[r])}"${sh.ar && sh.ar[r] ? '' : ' customHeight="1"'}` : ''}${sh.hr[r] ? ' hidden="1"' : ''}>${cells}</row>`;
      }).join('');
      const cs = [...new Set([...Object.keys(sh.cw), ...Object.keys(sh.hc)].map(Number))].sort((a, b) => a - b).map((c) => `<col min="${c + 1}" max="${c + 1}" width="${px2w(sh.cw[c] ?? sh.dw)}" customWidth="1"${sh.hc[c] ? ' hidden="1"' : ''}/>`).join('');
      const pane = sh.fr || sh.fc ? `<pane${sh.fc ? ` xSplit="${sh.fc}"` : ''}${sh.fr ? ` ySplit="${sh.fr}"` : ''} topLeftCell="${C.addr(sh.fr, sh.fc)}" activePane="${sh.fr && sh.fc ? 'bottomRight' : sh.fr ? 'bottomLeft' : 'topRight'}" state="frozen"/>` : '';
      files.push([`xl/worksheets/sheet${si + 1}.xml`, `${HEAD}<worksheet xmlns="${NS}"><dimension ref="A1${mr || mc ? ':' + C.addr(mr, mc) : ''}"/><sheetViews><sheetView${sh.noGrid ? ' showGridLines="0"' : ''}${sh.rtl ? ' rightToLeft="1"' : ''}${si === active ? ' tabSelected="1"' : ''} workbookViewId="0"${pane ? `>${pane}</sheetView>` : '/>'}</sheetViews><sheetFormatPr defaultColWidth="${px2w(sh.dw)}" defaultRowHeight="${px2p(sh.dh)}"${sh.dh === 20 ? '' : ' customHeight="1"'}/>${cs ? `<cols>${cs}</cols>` : ''}<sheetData>${body}</sheetData>${sh.merges.length ? `<mergeCells count="${sh.merges.length}">${sh.merges.map((m) => `<mergeCell ref="${C.addr(m[0], m[1])}:${C.addr(m[2], m[3])}"/>`).join('')}</mergeCells>` : ''}<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>`]);
    });
    const n = wb.sheets.length, nm = Object.entries(wb.names), T = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    files.unshift(['[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${T}sheet.main+xml"/>${wb.sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${T}worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="${T}styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${T}sharedStrings+xml"/></Types>`],
      ['_rels/.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RN}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${HEAD}<workbook xmlns="${NS}" xmlns:r="${RN}"><bookViews><workbookView activeTab="${active || 0}"/></bookViews><sheets>${wb.sheets.map((s, i) => `<sheet name="${X(s.name)}" sheetId="${i + 1}"${s.state ? ' state="hidden"' : ''} r:id="rId${i + 1}"/>`).join('')}</sheets>${nm.length ? `<definedNames>${nm.map(([k, v]) => `<definedName name="${X(k)}">${X(v)}</definedName>`).join('')}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wb.sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${RN}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="${RN}/styles" Target="styles.xml"/><Relationship Id="rId${n + 2}" Type="${RN}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`]);
    files.push(['xl/styles.xml', stylesXml(styles, wb.df)], ['xl/sharedStrings.xml', `${HEAD}<sst xmlns="${NS}" count="${total}" uniqueCount="${sst.size}">${[...sst.keys()].map((s) => `<si><t${/^\s|\s$|\n|  /.test(s) ? ' xml:space="preserve"' : ''}>${X(s)}</t></si>`).join('')}</sst>`]);
    return zip(files);
  }

  /* ---------- csv ---------- */
  function decodeText(buf) {
    const b = new Uint8Array(buf); if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b); if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder((navigator.language || '').startsWith('tr') ? 'windows-1254' : 'windows-1252').decode(b); }
  }
  function splitCsv(t, d) {
    const rows = [[]]; let cur = '', q = false, i = 0; const n = t.length, end = () => { rows[rows.length - 1].push(cur); cur = ''; };
    while (i < n) {
      const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"' && cur === '') q = true; else if (c === d) end(); else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; end(); rows.push([]); } else cur += c; i++;
    }
    end(); const l = rows[rows.length - 1]; if (l.length === 1 && l[0] === '') rows.pop(); return rows;
  }
  function sniff(t) { const head = t.slice(0, 20000); let best = ',', score = 0; for (const d of [',', ';', '\t', '|']) { const w = splitCsv(head, d).slice(0, 20).map((r) => r.length), m = Math.min(...w.slice(0, Math.max(1, w.length - 1))), s = m > 1 ? m * 10 + (w.every((x) => x === w[0]) ? 5 : 0) : 0; if (s > score) { score = s; best = d; } } return best; }
  function readCsv(buf, name, lang, us) {
    let t = decodeText(buf).replace(/^\ufeff/, ''); const s = /^sep=(.)\r?\n/i.exec(t); let d; if (s) { d = s[1]; t = t.slice(s[0].length); } else d = sniff(t); const sh = blank(name), wb = { sheets: [sh], styles: [{}], names: {}, df: { fn: 'Calibri', sz: 11 } }, sty = {}; let l = d === ',' ? 'en' : lang; if (d !== ',' && l === 'en' && /(^|[;\t|])-?\d+,\d+([;\t|\r\n]|$)/.test(t.slice(0, 50000))) l = 'de';
    splitCsv(t, d).forEach((r, y) => r.forEach((x, c) => { if (x === '') return; const p = x[0] === "'" || /^\+\d{5,}$/.test(x) ? { v: x } : C.parseInput(x, l, us); if (p.v === null) return; const cell = { v: p.v }; if (p.nf) { if (!sty[p.nf]) { sty[p.nf] = wb.styles.length; wb.styles.push({ nf: p.nf }); } cell.s = sty[p.nf]; } sh.cells.set(key(y, c), cell); })); return { wb, lost: new Set(), frozen: 0, active: 0 };
  }
  function writeCsv(wb, si, lang, us) {
    const eng = new C.Engine(wb), sh = wb.sheets[si], [er, ec] = eng.extent(si), d = lang === 'en' ? ',' : ';', out = [];
    for (let r = 0; r <= er; r++) { const row = []; for (let c = 0; c <= ec; c++) { const x = sh.cells.get(key(r, c)); let t = ''; if (x) { const v = eng.value(si, r, c), nf = (wb.styles[x.s || 0] || {}).nf; t = typeof v === 'number' && !C.isDateFmt(nf) && !(nf || '').includes('%') ? String(+v.toPrecision(15)).replace('.', lang === 'en' ? '.' : ',') : C.format(v, nf, lang, us).t; } row.push(/["\r\n]/.test(t) || t.includes(d) ? '"' + t.replace(/"/g, '""') + '"' : t); } out.push(row.join(d)); }
    return new Blob(['\ufeff' + out.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
  }
  root.Xlsx = { read, write, readCsv, writeCsv, splitCsv, blank };
})(window);
