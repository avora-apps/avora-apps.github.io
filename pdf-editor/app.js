'use strict';
/* PDF Editörü — tamamen yerel çalışır (pdf.js + pdf-lib + fontkit) */
const { PDFDocument, rgb, degrees, BlendMode, LineCapStyle,
        PDFTextField, PDFCheckBox, PDFRadioGroup, PDFDropdown, PDFOptionList,
        PDFName, PDFDict, PDFArray, PDFRawStream, decodePDFRawStream } = PDFLib;
pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';

const $ = s => document.querySelector(s);
const DPR = Math.min(window.devicePixelRatio || 1, 2);
const LH = 1.2;
const ZOOMS = [0.3, 0.4, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4];
const FAM = {
  arial: { label: 'Sans (Arial)', css: '"PDFEd Sans", Arial', files: ['sans', 'sans-b', 'sans-i', 'sans-bi'] },
  times: { label: 'Serif (Times)', css: '"PDFEd Serif", "Times New Roman"', files: ['serif', 'serif-b', 'serif-i', 'serif-bi'] },
  cour:  { label: 'Mono (Courier)', css: '"PDFEd Mono", "Courier New"', files: ['mono', 'mono-b', 'mono-i', 'mono-bi'] },
};
const famFile = (f, b, i) => FAM[f].files[(b ? 1 : 0) + (i ? 2 : 0)];

const S = {
  sources: [], pages: [], cache: {}, els: {}, thumbs: {}, assets: {}, formVals: {},
  zoom: 1.25, tool: 'select', sel: null, cur: 0, fileName: T('defName'), pending: null,
  undo: [], redo: [], lastSnap: null, dirty: false,
  def: { color: '#000000', size: 12, fam: 'arial', bold: false, italic: false,
         stroke: '#d11a2a', lw: 2, fill: '', hl: '#ffe600', wo: '#ffffff' },
};
const FI = {}; // yazı tipi bilgileri (loadedName -> info)
let uidN = 1;
const nid = () => 'o' + (uidN++) + Date.now().toString(36);

/* ---------- yardımcılar ---------- */
function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), ms);
}
const pageById = id => S.pages.find(p => p.id === id);
const pageOfObj = oid => S.pages.find(p => p.objs.some(o => o.id === oid));
const findObj = oid => { for (const p of S.pages) { const o = p.objs.find(o => o.id === oid); if (o) return o; } return null; };
const hex2rgb = h => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const toHex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const fontLoads = {};
function fontBytes(file) {
  if (!fontLoads[file]) fontLoads[file] = (async () => {
    if (window.__FONTS && window.__FONTS[file]) return b64(window.__FONTS[file]);
    // web sürümü: fonts/<ad>.ttf ; masaüstü (file://): fonts/<ad>.js
    if (/^https?:$/.test(location.protocol)) {
      try { const r = await fetch('fonts/' + file + '.ttf'); if (r.ok) return new Uint8Array(await r.arrayBuffer()); } catch (e) {}
    }
    return await new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = 'fonts/' + file + '.js';
      s.onload = () => (window.__FONTS && window.__FONTS[file]) ? res(b64(window.__FONTS[file])) : rej(new Error(T('fontErr', { f: file })));
      s.onerror = () => rej(new Error(T('fontErr', { f: file })));
      document.head.appendChild(s);
    });
  })();
  return fontLoads[file];
}
function b64(str) { const bin = atob(str); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }

/* CSS satır kutusunda taban çizgisinin üstten uzaklığı (line-height 1.2) */
const mctx = document.createElement('canvas').getContext('2d');
const blCache = {};
function blOff(css, size, bold, italic) {
  const k = css + bold + italic;
  if (blCache[k] == null) {
    mctx.font = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}100px ${css}`;
    const m = mctx.measureText('Hg');
    const a = m.fontBoundingBoxAscent ?? 90, d = m.fontBoundingBoxDescent ?? 22;
    blCache[k] = ((LH * 100 - (a + d)) / 2 + a) / 100;
  }
  return blCache[k] * size;
}

/* ---------- geçmiş (geri al / yinele) ---------- */
const snap = () => JSON.stringify({ pages: S.pages, formVals: S.formVals });
function commit() {
  const s = snap(); if (s === S.lastSnap) return;
  if (S.lastSnap) S.undo.push(S.lastSnap);
  if (S.undo.length > 150) S.undo.shift();
  S.redo = []; S.lastSnap = s; S.dirty = true; updButtons();
}
function restore(s) {
  const d = JSON.parse(s); S.pages = d.pages; S.formVals = d.formVals; S.sel = null; S.lastSnap = s;
  syncPages(); renderThumbs(); refreshFields(); buildProps(); updButtons();
}
function undo() { if (!S.undo.length) return; blurEdit(); S.redo.push(snap()); restore(S.undo.pop()); }
function redo() { if (!S.redo.length) return; blurEdit(); S.undo.push(snap()); restore(S.redo.pop()); }
function blurEdit() { const a = document.activeElement; if (a && a.classList && a.classList.contains('txt')) a.blur(); }
function updButtons() {
  const has = S.pages.length > 0;
  $('#btnSave').disabled = !has; $('#btnSafe').disabled = !has; $('#btnBlank').disabled = !has; $('#btnMerge').disabled = !has;
  $('#btnUndo').disabled = !S.undo.length; $('#btnRedo').disabled = !S.redo.length;
  $('#zoomLbl').textContent = Math.round(S.zoom * 100) + '%';
  $('#empty').classList.toggle('hidden', has);
}

/* ---------- PDF açma ---------- */
async function loadSource(bytes, name) {
  const task = pdfjsLib.getDocument({ data: bytes.slice(), fontExtraProperties: true, isEvalSupported: false });
  task.onPassword = (update, reason) => {
    const p = prompt(reason === 2 ? T('pwWrong') : T('pwAsk', { n: name }));
    if (p === null) task.destroy(); else update(p);
  };
  const pdf = await task.promise;
  let raster = false;
  try { await PDFDocument.load(bytes, { updateMetadata: false }); } catch (e) { raster = true; }
  const si = S.sources.length;
  S.sources.push({ name, bytes, pdf, raster });
  const list = [];
  for (let i = 0; i < pdf.numPages; i++) {
    const page = await pdf.getPage(i + 1);
    const vp = page.getViewport({ scale: 1 });
    const id = nid();
    S.cache[id] = { page, vp };
    list.push({ id, src: si, idx: i, w: vp.width, h: vp.height, rot0: page.rotate, rot: 0, objs: [] });
  }
  if (raster) toast(T('encrypted'), 6000);
  return list;
}
async function openFile(file) {
  if (S.dirty && !confirm(T('unsaved'))) return;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    for (const s of S.sources) s.pdf.destroy();
    Object.values(S.els).forEach(e => e.wrap.remove());
    Object.assign(S, { sources: [], pages: [], cache: {}, els: {}, thumbs: {}, formVals: {}, undo: [], redo: [], sel: null, cur: 0, dirty: false });
    S.pages = await loadSource(bytes, file.name);
    S.fileName = file.name; document.title = file.name + ' — ' + T('brand');
    S.lastSnap = snap();
    fitWidth(); syncPages(); renderThumbs(); updButtons(); setTool('select');
    $('#view').scrollTop = 0;
  } catch (e) { console.error(e); toast(T('openErr', { e: e.message }), 5000); }
}
async function mergeFiles(files) {
  for (const f of files) {
    try { const list = await loadSource(new Uint8Array(await f.arrayBuffer()), f.name); S.pages.push(...list); }
    catch (e) { toast(T('openErrF', { f: f.name, e: e.message }), 5000); }
  }
  commit(); syncPages(); renderThumbs(); toast(T('merged'));
}
function fitWidth() {
  if (!S.pages.length) return;
  const small = innerWidth < 760; // phones: fit the page to the screen, in 5% steps
  const avail = $('#view').clientWidth - (small ? 20 : 60), w = Math.max(...S.pages.slice(0, 5).map(p => p.w));
  const z = avail / w;
  S.zoom = small ? Math.max(0.3, Math.min(1.5, Math.floor(z * 20) / 20)) : Math.max(0.5, Math.min(1.5, Math.round(z * 4) / 4));
}

/* ---------- sayfa görünümü ---------- */
const io = new IntersectionObserver(ents => ents.forEach(en => { if (en.isIntersecting) renderPage(en.target.dataset.id); }),
  { root: $('#view'), rootMargin: '600px 0px' });

function makePageEl(p) {
  const z = S.zoom, W = p.w * z, H = p.h * z, r = p.rot;
  const wrap = document.createElement('div'); wrap.className = 'pwrap'; wrap.dataset.id = p.id;
  wrap.style.width = (r % 180 ? H : W) + 'px'; wrap.style.height = (r % 180 ? W : H) + 'px';
  const inner = document.createElement('div'); inner.className = 'page';
  inner.style.width = W + 'px'; inner.style.height = H + 'px';
  inner.style.transform = { 0: '', 90: `translate(${H}px,0) rotate(90deg)`, 180: `translate(${W}px,${H}px) rotate(180deg)`, 270: `translate(0,${W}px) rotate(270deg)` }[r];
  const canvas = document.createElement('canvas'); canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  const ovl = document.createElement('div'); ovl.className = 'ovl';
  const num = document.createElement('div'); num.className = 'pnum';
  inner.append(canvas, ovl); wrap.append(inner, num);
  const el = { wrap, inner, canvas, ovl, num, zoom: z, rot: r, rendered: false };
  ovl.addEventListener('pointerdown', e => onDown(e, p.id));
  io.observe(wrap);
  return el;
}
function syncPages() {
  const cont = $('#pages'), keep = new Set();
  S.pages.forEach((p, i) => {
    let el = S.els[p.id];
    if (!el || el.zoom !== S.zoom || el.rot !== p.rot) { if (el) { io.unobserve(el.wrap); el.wrap.remove(); } el = makePageEl(p); S.els[p.id] = el; }
    el.num.textContent = `${i + 1} / ${S.pages.length}`;
    if (cont.children[i] !== el.wrap) cont.insertBefore(el.wrap, cont.children[i] || null);
    keep.add(p.id); drawObjs(p);
  });
  for (const id in S.els) if (!keep.has(id)) { io.unobserve(S.els[id].wrap); S.els[id].wrap.remove(); delete S.els[id]; }
  updButtons();
}
async function renderPage(id) {
  const p = pageById(id), el = S.els[id];
  if (!p || !el || el.rendered) return;
  el.rendered = true;
  const ctx = el.canvas.getContext('2d', { willReadFrequently: true });
  if (p.blank) {
    el.canvas.width = p.w * S.zoom * DPR; el.canvas.height = p.h * S.zoom * DPR;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, el.canvas.width, el.canvas.height); return;
  }
  const c = S.cache[id];
  const vp = c.page.getViewport({ scale: S.zoom * DPR });
  el.canvas.width = Math.floor(vp.width); el.canvas.height = Math.floor(vp.height);
  const formsHere = p.src === 0 && !S.sources[0].raster;
  try {
    await c.page.render({ canvasContext: ctx, viewport: vp,
      annotationMode: formsHere ? pdfjsLib.AnnotationMode.ENABLE_FORMS : pdfjsLib.AnnotationMode.ENABLE }).promise;
  } catch (e) { console.warn(e); }
  if (S.els[id] !== el) return;
  if (!c.runs) await loadRuns(p);
  drawRuns(p, el);
  if (formsHere) await loadFields(p, el);
  drawObjs(p);
}

/* ---------- var olan metin: satırları çıkar ---------- */
async function loadRuns(p) {
  const c = S.cache[p.id];
  let tc; try { tc = await c.page.getTextContent(); } catch (e) { c.runs = []; return; }
  const items = [];
  for (const it of tc.items) {
    if (!it.str) continue;
    const t = pdfjsLib.Util.transform(c.vp.transform, it.transform);
    const size = Math.abs(t[3]);
    if (!size || Math.abs(t[1]) > size * 0.01 || Math.abs(t[2]) > size * 0.01 || t[0] <= 0 || t[3] >= 0) continue;
    items.push({ str: it.str, x: t[4], base: t[5], w: it.width * c.vp.scale, size, font: it.fontName });
  }
  // Bu editörün yedek fontları (Arimo/Tinos/Cousine): daha önce burada düzenlenmiş satırlarda
  // orijinal fontta olmayan harfler bunlarla yazılır; satırı parçalara bölmemek için birleştir.
  const fbCache = {};
  const isFb = f => fbCache[f] ?? (fbCache[f] = (() => {
    try { return c.page.commonObjs.has(f) && /^(?:[A-Z]{6}\+)?(?:Arimo|Tinos|Cousine)-/.test(c.page.commonObjs.get(f).name || ''); } catch (e) { return false; }
  })());
  const runs = [];
  for (const it of items) {
    const r = runs[runs.length - 1];
    if (r && Math.abs(r.base - it.base) < it.size * 0.15 && Math.abs(r.size - it.size) < it.size * 0.05) {
      const gap = it.x - (r.x + r.w), same = r.font === it.font;
      if (same ? gap > -it.size * 0.3 && gap < it.size * 0.9 : (r.fb || isFb(it.font)) && Math.abs(gap) < it.size * 0.15) {
        if (gap > it.size * 0.15 && !/\s$/.test(r.str) && !/^\s/.test(it.str)) r.str += ' ';
        r.str += it.str; r.w = Math.max(r.w, it.x + it.w - r.x);
        if (r.fb && !isFb(it.font)) { r.font = it.font; r.fb = false; }
        continue;
      }
    }
    if (!it.str.trim()) continue;
    runs.push({ ...it, fb: isFb(it.font) });
  }
  runs.forEach((r, i) => {
    r.id = p.id + '_r' + i;
    const lead = r.str.length - r.str.trimStart().length;
    if (lead) { const cw = r.w / r.str.length; r.x += cw * lead; r.w -= cw * lead; r.str = r.str.trimStart(); }
    r.str = r.str.trimEnd();
    r.fi = fontInfo(c.page, r.font);
    const fi = r.fi;
    r.asc = fi && fi.ascent > 0.5 && fi.ascent < 1.3 ? fi.ascent : 0.88;
    r.desc = fi && fi.descent < 0 && fi.descent > -0.6 ? -fi.descent : 0.22;
  });
  c.runs = runs.filter(r => r.str);
}
function drawRuns(p, el) {
  el.ovl.querySelectorAll('.run').forEach(n => n.remove());
  const z = S.zoom;
  for (const r of S.cache[p.id].runs || []) {
    const d = document.createElement('div'); d.className = 'run'; d.dataset.rid = r.id;
    d.style.left = (r.x - 1) * z + 'px'; d.style.top = (r.base - r.asc * r.size - 1) * z + 'px';
    d.style.width = (r.w + 2) * z + 'px'; d.style.height = ((r.asc + r.desc) * r.size + 2) * z + 'px';
    d.title = T('clickEdit');
    el.ovl.prepend(d);
  }
}

/* orijinal yazı tipini incele: hangi harfler var, unicode -> font karakteri eşlemesi */
function fontInfo(page, fname) {
  let f = null;
  try { if (page.commonObjs.has(fname)) f = page.commonObjs.get(fname); } catch (e) {}
  if (!f) return null;
  const key = f.loadedName;
  if (FI[key]) return FI[key];
  const name = (f.name || '').replace(/^[A-Z]{6}\+/, '');
  const ln = name.toLowerCase();
  let fam = 'arial';
  if (f.isMonospace || /courier|mono|consol/.test(ln)) fam = 'cour';
  else if ((f.isSerifFont || /times|serif|roman|georgia|garamond|cambria|book|minion|palatino|century/.test(ln)) && !/sans|arial|helv|calibri|verdana|tahoma/.test(ln)) fam = 'times';
  const info = {
    key, name: name || T('embedded'), fam,
    bold: !!(f.bold || f.black) || /bold|black|heavy|semibold|demi/.test(ln),
    italic: !!f.italic || /italic|oblique/.test(ln),
    ascent: f.ascent, descent: f.descent, usable: false, map: new Map(), data: f.data,
  };
  if (f.data && !f.isType3Font && !f.missingFile) {
    try {
      info.fk = fontkit.create(f.data);
      const tu = f.toUnicode, tfc = f.toFontChar;
      const getU = c => {
        if (!tu) return undefined;
        if (tu._map) return tu._map[c];
        if (typeof tu.firstChar === 'number') return c >= tu.firstChar && c <= tu.lastChar ? String.fromCharCode(c) : undefined;
      };
      if (tfc) for (const k in tfc) {
        const fc = tfc[k], u = getU(+k);
        if (typeof u === 'string' && [...u].length === 1 && typeof fc === 'number' && !info.map.has(u)) info.map.set(u, fc);
      }
      info.usable = true;
    } catch (e) { console.warn('font', name, e); }
  }
  FI[key] = info;
  return info;
}
function glyphOk(fi, cp, ch) {
  try {
    const g = fi.fk.glyphForCodePoint(cp); if (!g || g.id <= 0) return false;
    const bb = g.bbox; const ink = !!bb && bb.maxX > bb.minX && bb.maxY > bb.minY;
    return (ch || String.fromCodePoint(cp)).trim() === '' ? !ink : ink; // boşluk mürekkepsiz, harf mürekkepli olmalı
  } catch (e) { return false; }
}
function mapChar(fi, ch) {
  if (!fi || !fi.usable) return null;
  const fc = fi.map.get(ch);
  // Belgede kullanılmayan harfler orijinal fontta ya hiç yoktur ya da başka bir harfin yerindedir
  // (alt küme fontlar): onları yedek fontla yaz, yoksa harf boş ya da yanlış çıkar.
  if (fc != null && glyphOk(fi, fc, ch)) return String.fromCodePoint(fc);
  return null;
}
/* ekranda orijinal fontun özel kodlarıyla gösterilen harfleri gerçek harfe çevir */
function unPua(o, str) {
  const fi = o.type === 'edit' && o.fkey && FI[o.fkey];
  if (!fi || !/[\uE000-\uF8FF]/.test(str)) return str;
  if (!fi.rev) { fi.rev = new Map(); for (const [u, fc] of fi.map) if (!fi.rev.has(fc)) fi.rev.set(fc, u); }
  return [...str].map(ch => fi.rev.get(ch.codePointAt(0)) ?? ch).join('');
}
/* metni orijinal fontta bulunan / bulunmayan parçalara ayır */
function segments(o) {
  const fi = o.type === 'edit' && o.mode === 'orig' ? FI[o.fkey] : null;
  const out = [];
  for (const ch of o.text) {
    const m = fi ? mapChar(fi, ch) : null;
    const orig = m != null;
    const last = out[out.length - 1];
    if (last && last.orig === orig) { last.s += orig ? m : ch; last.raw += ch; }
    else out.push({ orig, s: orig ? m : ch, raw: ch });
  }
  return out;
}
const missingChars = o => [...new Set(segments(o).filter(s => !s.orig).map(s => s.raw).join('').replace(/\s/g, ''))].join(' ');

/* çalışma alanından arka plan ve yazı rengini örnekle */
function sampleColors(el, r) {
  const s = S.zoom * DPR, ctx = el.canvas.getContext('2d', { willReadFrequently: true });
  const x0 = Math.max(0, Math.floor((r.x - 3) * s)), y0 = Math.max(0, Math.floor((r.base - r.asc * r.size - 3) * s));
  const w = Math.min(el.canvas.width - x0, Math.ceil((r.w + 6) * s)), h = Math.min(el.canvas.height - y0, Math.ceil(((r.asc + r.desc) * r.size + 6) * s));
  if (w <= 2 || h <= 2) return { bg: '#ffffff', fg: '#000000' };
  const d = ctx.getImageData(x0, y0, w, h).data;
  const hist = new Map(); const px = (x, y) => { const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const vote = c => { const k = (c[0] >> 3) << 10 | (c[1] >> 3) << 5 | (c[2] >> 3); const e = hist.get(k) || { n: 0, c }; e.n++; hist.set(k, e); };
  for (let x = 0; x < w; x++) { vote(px(x, 0)); vote(px(x, h - 1)); vote(px(x, 1)); vote(px(x, h - 2)); }
  for (let y = 0; y < h; y++) { vote(px(0, y)); vote(px(w - 1, y)); }
  let best = null; for (const e of hist.values()) if (!best || e.n > best.n) best = e;
  const bg = best ? best.c : [255, 255, 255];
  const dist = c => Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]);
  const ink = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const c = px(x, y), dd = dist(c); if (dd > 90) ink.push([dd, c]); }
  let fg = [0, 0, 0];
  if (ink.length) {
    ink.sort((a, b) => b[0] - a[0]); const top = ink.slice(0, Math.max(1, Math.floor(ink.length * 0.3)));
    fg = [0, 1, 2].map(k => top.reduce((s, e) => s + e[1][k], 0) / top.length);
  }
  return { bg: toHex(...bg), fg: toHex(...fg) };
}

/* ---------- form alanları ---------- */
async function loadFields(p, el) {
  const c = S.cache[p.id];
  if (!c.anns) { try { c.anns = await c.page.getAnnotations({ intent: 'display' }); } catch (e) { c.anns = []; } }
  el.ovl.querySelectorAll('.fld').forEach(n => n.remove());
  const z = S.zoom;
  for (const a of c.anns) {
    if (a.subtype !== 'Widget' || !a.fieldName || a.hidden) continue;
    const name = a.fieldName; let inp;
    if (a.fieldType === 'Tx') {
      inp = document.createElement(a.multiLine ? 'textarea' : 'input');
      inp.value = S.formVals[name] ?? a.fieldValue ?? '';
      if (a.maxLen) inp.maxLength = a.maxLen;
      inp.dataset.kind = 'text';
    } else if (a.fieldType === 'Btn' && a.checkBox) {
      inp = document.createElement('input'); inp.type = 'checkbox'; inp.dataset.kind = 'check';
      inp.checked = name in S.formVals ? !!S.formVals[name] : (!!a.fieldValue && a.fieldValue !== 'Off');
    } else if (a.fieldType === 'Btn' && a.radioButton) {
      inp = document.createElement('input'); inp.type = 'radio'; inp.name = 'r_' + name; inp.value = a.buttonValue; inp.dataset.kind = 'radio';
      inp.checked = (name in S.formVals ? S.formVals[name] : a.fieldValue) === a.buttonValue;
    } else if (a.fieldType === 'Ch') {
      inp = document.createElement('select'); inp.dataset.kind = 'choice';
      inp.add(new Option('', ''));
      for (const o of a.options || []) inp.add(new Option(o.displayValue, o.exportValue));
      inp.value = S.formVals[name] ?? (Array.isArray(a.fieldValue) ? a.fieldValue[0] : a.fieldValue) ?? '';
    } else continue;
    const [x1, y1, x2, y2] = c.vp.convertToViewportRectangle(a.rect);
    const L = Math.min(x1, x2), T = Math.min(y1, y2), W = Math.abs(x2 - x1), H = Math.abs(y2 - y1);
    inp.className = 'fld'; inp.dataset.name = name; inp.title = a.alternativeText || name;
    if (a.readOnly) inp.disabled = true;
    Object.assign(inp.style, { left: L * z + 'px', top: T * z + 'px', width: W * z + 'px', height: H * z + 'px' });
    if (inp.dataset.kind === 'text' || inp.dataset.kind === 'choice') inp.style.fontSize = Math.max(8, Math.min(H * 0.65, 14)) * z + 'px';
    const upd = () => {
      const k = inp.dataset.kind;
      S.formVals[name] = k === 'check' ? inp.checked : k === 'radio' ? (inp.checked ? inp.value : S.formVals[name]) : inp.value;
    };
    inp.addEventListener('input', upd);
    inp.addEventListener('change', () => { upd(); commit(); });
    inp.addEventListener('pointerdown', e => e.stopPropagation());
    el.ovl.appendChild(inp);
  }
}
function refreshFields() {
  document.querySelectorAll('.fld').forEach(inp => {
    const n = inp.dataset.name; if (!(n in S.formVals)) return; const v = S.formVals[n], k = inp.dataset.kind;
    if (k === 'check') inp.checked = !!v; else if (k === 'radio') inp.checked = v === inp.value; else inp.value = v;
  });
}

/* ---------- nesneleri çiz ---------- */
function drawObjs(p) {
  const el = S.els[p.id]; if (!el) return;
  el.ovl.querySelectorAll('.obj, .ecover').forEach(n => n.remove());
  const edited = new Set(p.objs.filter(o => o.type === 'edit').map(o => o.rid));
  el.ovl.querySelectorAll('.run').forEach(n => n.style.visibility = edited.has(n.dataset.rid) ? 'hidden' : '');
  const z = S.zoom;
  for (const o of p.objs) if (o.type === 'edit') { // eski yazının üstünü örten kutu: yerinde kalır
    const c = document.createElement('div'); c.className = 'ecover';
    Object.assign(c.style, { left: o.cover.x * z + 'px', top: o.cover.y * z + 'px', width: o.cover.w * z + 'px', height: o.cover.h * z + 'px', background: o.bg });
    el.ovl.appendChild(c);
  }
  for (const o of p.objs) el.ovl.appendChild(objEl(p, o));
}
function txtFont(o) {
  if (o.type === 'edit' && o.mode === 'orig' && FI[o.fkey]) return { css: `"${o.fkey}"`, bold: false, italic: false };
  const fam = o.type === 'edit' ? (o.mode === 'orig' ? o.fam : o.mode) : o.fam;
  return { css: FAM[fam].css, bold: o.bold, italic: o.italic };
}
function fillTxt(span, o, editing) {
  const z = S.zoom, f = txtFont(o);
  span.style.fontFamily = f.css + (f.css.includes('Arial') ? '' : ', Arial');
  span.style.fontWeight = f.bold ? 'bold' : 'normal'; span.style.fontStyle = f.italic ? 'italic' : 'normal';
  span.style.fontSize = o.size * z + 'px'; span.style.color = o.color;
  if (editing || o.type !== 'edit' || o.mode !== 'orig') { span.textContent = o.text; return; }
  span.textContent = '';
  const fb = FAM[o.fam];
  for (const sg of segments(o)) {
    const s = document.createElement('span'); s.textContent = sg.s;
    if (!sg.orig) Object.assign(s.style, { fontFamily: fb.css, fontWeight: o.bold ? 'bold' : 'normal', fontStyle: o.italic ? 'italic' : 'normal', lineHeight: '0' });
    span.appendChild(s);
  }
}
function objEl(p, o) {
  const z = S.zoom, d = document.createElement('div');
  d.className = 'obj ' + o.type + (S.sel === o.id ? ' sel' : ''); d.dataset.id = o.id;
  const box = (x, y, w, h) => Object.assign(d.style, { left: x * z + 'px', top: y * z + 'px', width: w * z + 'px', height: h * z + 'px' });
  const svg = (w, h, inner) => { d.insertAdjacentHTML('beforeend', `<svg width="${w * z}" height="${h * z}" viewBox="0 0 ${w} ${h}">${inner}</svg>`); };
  switch (o.type) {
    case 'text': case 'edit': {
      const span = document.createElement('div'); span.className = 'txt';
      span.contentEditable = 'plaintext-only'; span.spellcheck = false;
      fillTxt(span, o, false);
      if (o.type === 'text') { d.style.left = o.x * z + 'px'; d.style.top = o.y * z + 'px'; }
      else {
        const f = txtFont(o);
        d.style.left = o.x * z + 'px';
        d.style.top = (o.base - blOff(f.css, o.size, f.bold, f.italic)) * z + 'px';
        if (o.mode === 'orig' && missingChars(o)) d.classList.add('fallback');
      }
      wireTxt(span, o);
      d.appendChild(span);
      const g = document.createElement('div'); g.className = 'grip'; g.title = T('dragMove'); g.textContent = '✥'; d.appendChild(g);
      break;
    }
    case 'whiteout': box(o.x, o.y, o.w, o.h); d.style.background = o.fill; break;
    case 'highlight': box(o.x, o.y, o.w, o.h); Object.assign(d.style, { background: o.color, opacity: .4, mixBlendMode: 'multiply' }); break;
    case 'rect': case 'ellipse':
      box(o.x, o.y, o.w, o.h);
      Object.assign(d.style, { border: `${o.lw * z}px solid ${o.stroke}`, background: o.fill || 'transparent', borderRadius: o.type === 'ellipse' ? '50%' : '0' });
      break;
    case 'line': {
      const x = Math.min(o.x1, o.x2) - 5, y = Math.min(o.y1, o.y2) - 5, w = Math.abs(o.x2 - o.x1) + 10, h = Math.abs(o.y2 - o.y1) + 10;
      box(x, y, w, h);
      svg(w, h, `<line x1="${o.x1 - x}" y1="${o.y1 - y}" x2="${o.x2 - x}" y2="${o.y2 - y}" stroke="${o.stroke}" stroke-width="${o.lw}" stroke-linecap="round"/>`);
      break;
    }
    case 'ink': {
      const xs = o.pts.map(q => q[0]), ys = o.pts.map(q => q[1]);
      const x = Math.min(...xs) - 4, y = Math.min(...ys) - 4, w = Math.max(...xs) - x + 4, h = Math.max(...ys) - y + 4;
      box(x, y, w, h);
      svg(w, h, `<polyline points="${o.pts.map(q => (q[0] - x) + ',' + (q[1] - y)).join(' ')}" fill="none" stroke="${o.stroke}" stroke-width="${o.lw}" stroke-linecap="round" stroke-linejoin="round"/>`);
      break;
    }
    case 'image': { box(o.x, o.y, o.w, o.h); const im = document.createElement('img'); im.src = S.assets[o.asset]; d.appendChild(im); break; }
  }
  const hd = document.createElement('div'); hd.className = 'handle'; d.appendChild(hd);
  return d;
}
function wireTxt(span, o) {
  span.addEventListener('focus', () => {
    if (S.sel !== o.id) select(o.id, true);
    if (o.type === 'edit' && o.mode === 'orig') { fillTxt(span, o, true); }
  });
  span.addEventListener('input', () => { o.text = unPua(o, span.innerText.replace(/\n$/, '')); if (o.type === 'edit') buildPropsWarn(o); });
  span.addEventListener('keydown', e => {
    if (e.key === 'Escape' || (o.type === 'edit' && e.key === 'Enter')) { e.preventDefault(); span.blur(); }
    e.stopPropagation();
  });
  span.addEventListener('blur', () => {
    const cur = findObj(o.id); if (!cur) return;
    fillTxt(span, o, false);
    if (o.type === 'edit') span.parentElement && span.parentElement.classList.toggle('fallback', o.mode === 'orig' && !!missingChars(o));
    if (!(o.type === 'text' && !o.text.trim()) && !(o.type === 'edit' && o.text === o.orig && !o.touched)) commit();
  });
}

/* ---------- seçim ---------- */
function select(id, keepFocus) {
  const prev = S.sel && findObj(S.sel);
  if (prev && prev.id !== id) {
    const p = pageOfObj(prev.id);
    const junk = (prev.type === 'text' && !prev.text.trim()) || (prev.type === 'edit' && prev.text === prev.orig && !prev.touched);
    if (junk) { p.objs = p.objs.filter(o => o !== prev); S.sel = null; drawObjs(p); }
  }
  S.sel = id;
  document.querySelectorAll('.obj.sel').forEach(n => n.classList.remove('sel'));
  if (id) { const n = document.querySelector(`.obj[data-id="${id}"]`); if (n) n.classList.add('sel'); }
  if (!keepFocus) blurEdit();
  buildProps();
}
function deleteSel() {
  const o = S.sel && findObj(S.sel); if (!o) return;
  const p = pageOfObj(o.id); p.objs = p.objs.filter(x => x !== o); S.sel = null;
  drawObjs(p); commit(); buildProps();
}
function duplicateSel() {
  const o = S.sel && findObj(S.sel); if (!o || o.type === 'edit') return;
  const p = pageOfObj(o.id); const c = JSON.parse(JSON.stringify(o)); c.id = nid(); moveObj(c, 12, 12);
  p.objs.push(c); drawObjs(p); select(c.id); commit();
}

/* ---------- etkileşim ---------- */
function pt(e, p) {
  const el = S.els[p.id], r = el.wrap.getBoundingClientRect(), z = S.zoom;
  const X = e.clientX - r.left, Y = e.clientY - r.top, W = p.w * z, H = p.h * z;
  let x, y;
  switch (p.rot) { case 90: x = Y; y = H - X; break; case 180: x = W - X; y = H - Y; break; case 270: x = W - Y; y = X; break; default: x = X; y = Y; }
  return { x: x / z, y: y / z };
}
function moveObj(o, dx, dy) {
  switch (o.type) {
    case 'edit': o.x += dx; o.base += dy; break;
    case 'line': o.x1 += dx; o.x2 += dx; o.y1 += dy; o.y2 += dy; break;
    case 'ink': o.pts = o.pts.map(q => [q[0] + dx, q[1] + dy]); break;
    default: o.x += dx; o.y += dy;
  }
}
function drag(e, p, onMove, onUp) {
  const ovl = S.els[p.id].ovl; ovl.setPointerCapture(e.pointerId);
  let raf = 0, last = null;
  const mv = ev => { last = ev; if (!raf) raf = requestAnimationFrame(() => { raf = 0; onMove(pt(last, p), last); }); };
  const up = ev => {
    ovl.removeEventListener('pointermove', mv); ovl.removeEventListener('pointerup', up); ovl.removeEventListener('pointercancel', up);
    cancelAnimationFrame(raf); if (last) onMove(pt(last, p), last); onUp && onUp(pt(ev, p), ev);
  };
  ovl.addEventListener('pointermove', mv); ovl.addEventListener('pointerup', up); ovl.addEventListener('pointercancel', up);
}
function onDown(e, pid) {
  if (e.button !== 0) return;
  const p = pageById(pid); if (!p) return;
  S.cur = S.pages.indexOf(p); markThumb();
  const P = pt(e, p), tgt = e.target, objDiv = tgt.closest('.obj'), o = objDiv && findObj(objDiv.dataset.id);
  const editingHere = tgt.closest('.txt') && document.activeElement === tgt.closest('.txt');
  const t = S.tool, d = S.def;

  if (t === 'select' || ((t === 'text' || t === 'edit') && o && (o.type === 'text' || o.type === 'edit'))) {
    if (!o) { select(null); return; }
    const isTxt = o.type === 'text' || o.type === 'edit', onGrip = tgt.classList.contains('grip');
    if (editingHere) return; // yazarken: imleç/metin seçimi
    // Metin araçlarında: tıklayınca yaz, sürükleyince taşı
    const typeOnClick = t !== 'select' && isTxt && !onGrip && !tgt.classList.contains('handle');
    e.preventDefault(); select(o.id, false);
    const start = JSON.parse(JSON.stringify(o)), el0 = objDiv.getBoundingClientRect();
    if (tgt.classList.contains('handle')) {
      const w0 = (o.type === 'text' || o.type === 'edit') ? (objDiv.querySelector('.txt').offsetWidth / S.zoom) : 0;
      drag(e, p, Q => {
        if (o.type === 'text' || o.type === 'edit') {
          const ox = o.type === 'text' ? start.x : start.x;
          const k = Math.max(0.2, (Q.x - ox) / Math.max(w0, 1)); o.size = Math.max(4, Math.round(start.size * k * 2) / 2); o.touched = true;
        } else if (o.type === 'line') { o.x2 = Q.x; o.y2 = Q.y; }
        else if (o.type === 'ink') {
          const xs = start.pts.map(q => q[0]), ys = start.pts.map(q => q[1]);
          const mx = Math.min(...xs), my = Math.min(...ys), sw = Math.max(...xs) - mx || 1, sh = Math.max(...ys) - my || 1;
          const kx = Math.max(0.05, (Q.x - mx) / sw), ky = e.shiftKey ? kx : Math.max(0.05, (Q.y - my) / sh);
          o.pts = start.pts.map(q => [mx + (q[0] - mx) * kx, my + (q[1] - my) * ky]);
        } else {
          o.w = Math.max(4, Q.x - o.x); o.h = Math.max(4, Q.y - o.y);
          if (o.type === 'image' && !e.shiftKey) o.h = o.w * start.h / start.w;
        }
        drawObjs(p);
      }, () => { commit(); buildProps(); });
    } else {
      let moved = false; const sx = e.clientX, sy = e.clientY;
      drag(e, p, (Q, ev) => {
        if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
        moved = true;
        Object.assign(o, JSON.parse(JSON.stringify(start))); moveObj(o, Q.x - P.x, Q.y - P.y);
        if (o.type === 'edit') o.touched = true;
        drawObjs(p);
      }, (Q, ev) => {
        if (moved) { commit(); buildProps(); }
        else if (typeOnClick) focusTxt(o.id, ev.clientX, ev.clientY);
      });
    }
    return;
  }
  if (t === 'text') {
    e.preventDefault();
    const no = { id: nid(), type: 'text', x: P.x, y: P.y - d.size * 0.6, text: '', size: d.size, fam: d.fam, bold: d.bold, italic: d.italic, color: d.color };
    p.objs.push(no); drawObjs(p); select(no.id, true);
    focusTxt(no.id); return;
  }
  if (t === 'edit') {
    const runEl = tgt.closest('.run'); if (!runEl) { select(null); return; }
    e.preventDefault();
    const run = (S.cache[p.id].runs || []).find(r => r.id === runEl.dataset.rid); if (!run) return;
    const col = sampleColors(S.els[p.id], run), fi = run.fi;
    const pad = Math.max(1, run.size * 0.06);
    const no = {
      id: nid(), type: 'edit', rid: run.id, x: run.x, base: run.base, text: run.str, orig: run.str, size: Math.round(run.size * 100) / 100,
      fkey: fi && fi.usable ? fi.key : null, fname: fi ? fi.name : '', mode: fi && fi.usable ? 'orig' : (fi ? fi.fam : 'arial'),
      fam: fi ? fi.fam : 'arial', bold: fi ? fi.bold : false, italic: fi ? fi.italic : false, color: col.fg, bg: col.bg,
      cover: { x: run.x - pad, y: run.base - run.asc * run.size - pad, w: run.w + 2 * pad, h: (run.asc + run.desc) * run.size + 2 * pad },
      src: { x: run.x, w: run.w, base: run.base, size: run.size },
    };
    p.objs.push(no); drawObjs(p); select(no.id, true);
    focusTxt(no.id, e.clientX, e.clientY); return;
  }
  if (t === 'place' && S.pending) {
    e.preventDefault();
    const pd = S.pending, w = Math.min(pd.w, p.w * 0.8), h = w * pd.nh / pd.nw;
    const no = { id: nid(), type: 'image', asset: pd.asset, x: P.x - w / 2, y: P.y - h / 2, w, h };
    p.objs.push(no); drawObjs(p); commit(); S.pending = null; setTool('select'); select(no.id); return;
  }
  if (t === 'draw') {
    e.preventDefault();
    const no = { id: nid(), type: 'ink', pts: [[P.x, P.y]], stroke: d.stroke, lw: d.lw };
    p.objs.push(no);
    drag(e, p, Q => { const l = no.pts[no.pts.length - 1]; if (Math.hypot(Q.x - l[0], Q.y - l[1]) > 0.8) { no.pts.push([Q.x, Q.y]); drawObjs(p); } },
      () => { if (no.pts.length < 2) no.pts.push([P.x + 0.5, P.y + 0.5]); drawObjs(p); commit(); });
    drawObjs(p); return;
  }
  if (['rect', 'ellipse', 'whiteout', 'highlight', 'line'].includes(t)) {
    e.preventDefault();
    let no;
    if (t === 'line') no = { id: nid(), type: 'line', x1: P.x, y1: P.y, x2: P.x, y2: P.y, stroke: d.stroke, lw: d.lw };
    else no = { id: nid(), type: t, x: P.x, y: P.y, w: 0, h: 0, stroke: d.stroke, lw: d.lw, fill: t === 'whiteout' ? d.wo : d.fill, color: d.hl };
    p.objs.push(no);
    drag(e, p, Q => {
      if (t === 'line') { no.x2 = Q.x; no.y2 = Q.y; }
      else { no.x = Math.min(P.x, Q.x); no.y = Math.min(P.y, Q.y); no.w = Math.abs(Q.x - P.x); no.h = Math.abs(Q.y - P.y); }
      drawObjs(p);
    }, () => {
      const tiny = t === 'line' ? Math.hypot(no.x2 - no.x1, no.y2 - no.y1) < 2 : (no.w < 2 || no.h < 2);
      if (tiny) { p.objs = p.objs.filter(x => x !== no); drawObjs(p); return; }
      commit(); select(no.id);
    });
  }
}
function focusTxt(id, cx, cy) {
  requestAnimationFrame(() => {
    const span = document.querySelector(`.obj[data-id="${id}"] .txt`); if (!span) return;
    const o = findObj(id); if (o && o.type === 'edit' && o.mode === 'orig') fillTxt(span, o, true);
    span.focus();
    const sel = window.getSelection();
    let range = null;
    if (cx != null && document.caretRangeFromPoint) { range = document.caretRangeFromPoint(cx, cy); if (range && !span.contains(range.startContainer)) range = null; }
    if (!range) { range = document.createRange(); range.selectNodeContents(span); range.collapse(false); }
    sel.removeAllRanges(); sel.addRange(range);
  });
}

/* ---------- özellik çubuğu ---------- */
function buildProps() {
  const bar = $('#props'), o = S.sel && findObj(S.sel), t = o ? o.type : S.tool, d = S.def;
  const v = k => (o ? o[k] : d[k]);
  let h = '';
  const color = (k, lbl) => `<label>${lbl} <input type="color" data-k="${k}" value="${v(k) || '#ffffff'}"></label>`;
  const textCtl = isEdit => {
    let fsel = `<select data-k="${isEdit ? 'mode' : 'fam'}">`;
    if (isEdit && o.fkey) fsel += `<option value="orig">${esc(T('orig', { n: o.fname }))}</option>`;
    for (const f in FAM) fsel += `<option value="${f}">${FAM[f].label}</option>`;
    fsel += '</select>';
    return `<label>${T('font')} ${fsel}</label><label>${T('size')} <input type="number" min="4" max="200" step="0.5" data-k="size" value="${v('size')}"></label>
      <button data-tog="bold" class="${v('bold') ? 'on' : ''}" title="${T('boldT')}"><b>${T('boldL')}</b></button>
      <button data-tog="italic" class="${v('italic') ? 'on' : ''}" title="${T('italT')}"><i>${T('italL')}</i></button>${color('color', T('color'))}`;
  };
  switch (t) {
    case 'text': h = textCtl(false) + (o ? '' : `<span class="hint">${T('hText')}</span>`); break;
    case 'edit':
      if (o) h = textCtl(true) + color('bg', T('bg')) + '<span id="warnSlot"></span>';
      else {
        const p = S.pages[S.cur], runs = p && S.cache[p.id] && S.cache[p.id].runs;
        h = `<span class="hint">${T('hEdit')}</span>`;
        if (runs && !runs.length) h += `<span class="warn">${esc(T('noText'))}</span>`;
      }
      break;
    case 'draw': case 'line': case 'ink': h = color('stroke', T('color')) + `<label>${T('width')} <input type="number" min="0.5" max="30" step="0.5" data-k="lw" value="${v('lw')}"></label>`; break;
    case 'rect': case 'ellipse':
      h = color('stroke', T('stroke')) + `<label>${T('width')} <input type="number" min="0" max="30" step="0.5" data-k="lw" value="${v('lw')}"></label>`
        + color('fill', T('fill')) + `<label><input type="checkbox" data-nofill ${v('fill') ? '' : 'checked'}> ${T('noFill')}</label>`; break;
    case 'highlight': h = o ? color('color', T('color')) : `<label>${T('color')} <input type="color" data-k="hl" value="${d.hl}"></label><span class="hint">${T('hHl')}</span>`; break;
    case 'whiteout': h = o ? color('fill', T('color')) : `<label>${T('color')} <input type="color" data-k="wo" value="${d.wo}"></label><span class="hint">${esc(T('hWo'))}</span>`; break;
    case 'image': h = `<span class="hint">${T('hImg')}</span>`; break;
    case 'place': h = `<span class="hint">${T('hPlace')}</span>`; break;
    default: h = `<span class="hint">${T('hDefault')}</span>`;
  }
  if (o) h += `<span class="sep"></span>${o.type !== 'edit' ? `<button data-act="dup">${T('dup')}</button>` : `<button data-act="revert">${T('revert')}</button>`}<button data-act="del">${T('del')}</button>`;
  bar.innerHTML = h;
  if (o && o.type === 'edit') { const s = bar.querySelector('select[data-k=mode]'); if (s) s.value = o.mode; buildPropsWarn(o); }
  else { const s = bar.querySelector('select[data-k=fam]'); if (s) s.value = v('fam'); }
}
function buildPropsWarn(o) {
  const slot = $('#warnSlot'); if (!slot) return;
  const m = o.mode === 'orig' ? missingChars(o) : '';
  slot.innerHTML = m ? `<span class="warn" title="${esc(T('missingT'))}">${esc(T('missing', { m }))}</span>`
    : (o.mode === 'orig' ? `<span class="hint">${T('origUsed')}</span>` : '');
}
function applyProp(k, val, final) {
  const o = S.sel && findObj(S.sel);
  if (o) { o[k] = val; o.touched = true; drawObjs(pageOfObj(o.id)); if (final) commit(); if (o.type === 'edit') buildPropsWarn(o); }
  else S.def[k] = val;
}
$('#props').addEventListener('input', e => {
  const k = e.target.dataset.k; if (!k) return;
  let val = e.target.value; if (e.target.type === 'number') { val = parseFloat(val); if (!(val >= 0)) return; }
  applyProp(k, val, false);
});
$('#props').addEventListener('change', e => {
  if (e.target.dataset.nofill !== undefined) { applyProp('fill', e.target.checked ? '' : '#ffffff', true); buildProps(); return; }
  const k = e.target.dataset.k; if (!k) return;
  let val = e.target.value; if (e.target.type === 'number') { val = parseFloat(val); if (!(val >= 0)) return; }
  applyProp(k, val, true); if (k === 'mode' || k === 'fam') buildProps();
});
$('#props').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tog) { const k = b.dataset.tog, o = S.sel && findObj(S.sel); applyProp(k, !(o ? o[k] : S.def[k]), true); buildProps(); }
  if (b.dataset.act === 'del') deleteSel();
  if (b.dataset.act === 'dup') duplicateSel();
  if (b.dataset.act === 'revert') deleteSel();
});

/* ---------- araçlar ---------- */
function setTool(t) {
  if (t === 'sign') { if (S.pages.length) openSig(); return; }
  if (t === 'image') { if (S.pages.length) $('#fileImage').click(); return; }
  if (t !== 'place') S.pending = null;
  blurEdit();
  S.tool = t;
  $('#pages').className = 't-' + t;
  document.querySelectorAll('#tools button').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  if (S.sel) select(null); else buildProps();
}
$('#tools').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setTool(b.dataset.tool); });
document.querySelectorAll('#pages .obj');

/* ---------- resim ekleme ---------- */
function addAsset(dataUrl) { const id = 'a' + nid(); S.assets[id] = dataUrl; return id; }
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function pickImage(file) {
  const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
  let img = await loadImg(url), data = url;
  if (!/^data:image\/(png|jpeg)/.test(url)) { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); data = c.toDataURL('image/png'); }
  startPlace(data, img.naturalWidth, img.naturalHeight, 220);
}
function startPlace(data, nw, nh, w) {
  S.pending = { asset: addAsset(data), nw, nh, w };
  setTool('place'); toast(T('placeToast'));
}
$('#fileImage').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) pickImage(f); });

/* ---------- imza ---------- */
const SIGFONTS = [];
const SIG_CANDIDATES = ['Dancing Script', 'Great Vibes', 'Caveat', 'Sacramento', 'Allura', 'Homemade Apple',
  'Segoe Script', 'Ink Free', 'MV Boli', 'Lucida Handwriting', 'Brush Script MT', 'Gabriola'];
function fontAvailable(f) {
  const c = mctx, txt = 'Ağğşİımwl123';
  return ['monospace', 'serif', 'sans-serif'].some(b => {
    c.font = `40px ${b}`; const w0 = c.measureText(txt).width;
    c.font = `40px "${f}", ${b}`; return c.measureText(txt).width !== w0;
  });
}
let sigFontsP = null;
const sigFontsReady = () => sigFontsP || (sigFontsP = (async () => {
  await Promise.all(SIG_CANDIDATES.map(f => document.fonts.load(`40px "${f}"`, 'Ağ').catch(() => {})));
  for (const f of SIG_CANDIDATES) if (fontAvailable(f) && SIGFONTS.length < 8) SIGFONTS.push(f);
  if (!SIGFONTS.length) SIGFONTS.push('cursive');
  if (!SIGFONTS.includes(sigFont)) sigFont = SIGFONTS[0];
})());
let sigTab = 'draw', sigFont = 'Dancing Script', sigInk = false, sigUpload = null;
const sc = $('#sigCanvas'), sx = sc.getContext('2d');
function renderSigFonts() {
  $('#sigFonts').innerHTML = SIGFONTS.map(f => `<button data-f="${f}" style="font-family:'${f}'" class="${f === sigFont ? 'on' : ''}">${esc($('#sigName').value || T('sigTitle'))}</button>`).join('');
}
async function openSig() {
  $('#sigModal').classList.remove('hidden'); renderSaved();
  sx.clearRect(0, 0, sc.width, sc.height); sigInk = false;
  await sigFontsReady(); renderSigFonts();
}
function renderSaved() {
  const list = JSON.parse(localStorage.getItem('pdfed.sigs') || '[]');
  $('#sigSaved').innerHTML = list.length ? `<div style="width:100%;color:#5b6273">${T('savedSigs')}</div>` + list.map((s, i) => `<div class="sv" data-i="${i}"><img src="${s}"><button class="del" data-del="${i}" title="${T('delShort')}">✕</button></div>`).join('') : '';
}
$('#sigSaved').addEventListener('click', async e => {
  const list = JSON.parse(localStorage.getItem('pdfed.sigs') || '[]');
  if (e.target.dataset.del) { list.splice(+e.target.dataset.del, 1); localStorage.setItem('pdfed.sigs', JSON.stringify(list)); renderSaved(); return; }
  const sv = e.target.closest('.sv'); if (!sv) return;
  const img = await loadImg(list[+sv.dataset.i]); closeSig(); startPlace(img.src, img.naturalWidth, img.naturalHeight, 160);
});
function closeSig() { $('#sigModal').classList.add('hidden'); }
$('#sigModal').addEventListener('click', e => { if (e.target.dataset.close !== undefined || e.target.id === 'sigModal') closeSig(); });
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
  sigTab = b.dataset.tab;
  document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('hidden', x.dataset.tab !== sigTab));
}));
(() => {
  let drawing = false, lp = null;
  const pos = e => { const r = sc.getBoundingClientRect(); return [(e.clientX - r.left) * sc.width / r.width, (e.clientY - r.top) * sc.height / r.height]; };
  sc.addEventListener('pointerdown', e => { drawing = true; lp = pos(e); sc.setPointerCapture(e.pointerId); sx.beginPath(); sx.arc(lp[0], lp[1], $('#sigWidth').value / 2, 0, 7); sx.fillStyle = $('#sigColor').value; sx.fill(); sigInk = true; });
  sc.addEventListener('pointermove', e => {
    if (!drawing) return; const q = pos(e);
    sx.strokeStyle = $('#sigColor').value; sx.lineWidth = +$('#sigWidth').value; sx.lineCap = 'round'; sx.lineJoin = 'round';
    sx.beginPath(); sx.moveTo(lp[0], lp[1]); sx.quadraticCurveTo(lp[0], lp[1], (lp[0] + q[0]) / 2, (lp[1] + q[1]) / 2); sx.lineTo(q[0], q[1]); sx.stroke(); lp = q;
  });
  sc.addEventListener('pointerup', () => drawing = false);
})();
$('#sigClear').addEventListener('click', () => { sx.clearRect(0, 0, sc.width, sc.height); sigInk = false; });
$('#sigName').addEventListener('input', () => document.querySelectorAll('#sigFonts button').forEach(b => b.textContent = $('#sigName').value || T('sigTitle')));
$('#sigFonts').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; sigFont = b.dataset.f; document.querySelectorAll('#sigFonts button').forEach(x => x.classList.toggle('on', x === b)); });
async function processUpload() {
  if (!sigUpload) return null;
  const img = await loadImg(sigUpload), c = $('#sigPreview');
  const k = Math.min(1, 1600 / img.naturalWidth); c.width = img.naturalWidth * k; c.height = img.naturalHeight * k;
  const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  if ($('#sigRemoveBg').checked) {
    const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
    for (let i = 0; i < a.length; i += 4) { const l = (a[i] + a[i + 1] + a[i + 2]) / 3; if (l > 215) a[i + 3] = 0; else if (l > 170) a[i + 3] = Math.round(a[i + 3] * (215 - l) / 45); }
    x.putImageData(d, 0, 0);
  }
  return c;
}
$('#sigFile').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; const fr = new FileReader(); fr.onload = () => { sigUpload = fr.result; processUpload(); }; fr.readAsDataURL(f); });
$('#sigRemoveBg').addEventListener('change', processUpload);
function trim(c) {
  const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let X = 0; X < c.width; X++) if (d[(y * c.width + X) * 4 + 3] > 8) { if (X < x0) x0 = X; if (X > x1) x1 = X; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const pad = 8, o = document.createElement('canvas'); o.width = x1 - x0 + 1 + pad * 2; o.height = y1 - y0 + 1 + pad * 2;
  o.getContext('2d').drawImage(c, x0 - pad, y0 - pad, o.width, o.height, 0, 0, o.width, o.height);
  return o;
}
$('#sigUse').addEventListener('click', async () => {
  let src = null;
  if (sigTab === 'draw') { if (!sigInk) return toast(T('drawFirst')); src = sc; }
  else if (sigTab === 'type') {
    const name = $('#sigName').value.trim(); if (!name) return toast(T('typeName'));
    const c = document.createElement('canvas'); c.width = 1800; c.height = 360; const x = c.getContext('2d');
    x.font = `130px "${sigFont}"`; x.fillStyle = $('#sigColor2').value; x.textBaseline = 'middle'; x.fillText(name, 30, 180); src = c;
  } else { src = await processUpload(); if (!src) return toast(T('pickImg')); }
  const t = trim(src); if (!t) return toast(T('sigEmpty'));
  const data = t.toDataURL('image/png');
  if ($('#sigRemember').checked) {
    const list = JSON.parse(localStorage.getItem('pdfed.sigs') || '[]'); list.unshift(data);
    try { localStorage.setItem('pdfed.sigs', JSON.stringify(list.slice(0, 8))); } catch (e) {}
  }
  closeSig(); startPlace(data, t.width, t.height, 160);
});

/* ---------- küçük resimler / sayfa işlemleri ---------- */
const tio = new IntersectionObserver(ents => ents.forEach(en => { if (en.isIntersecting) renderThumb(en.target); }), { root: $('#thumbs'), rootMargin: '300px' });
function renderThumbs() {
  const box = $('#thumbs'); box.innerHTML = '';
  S.pages.forEach((p, i) => {
    const t = document.createElement('div'); t.className = 'thumb' + (i === S.cur ? ' cur' : ''); t.dataset.id = p.id;
    t.innerHTML = `<div class="tc"></div><div class="tn">${i + 1}</div><div class="tact">
      <button data-a="l" title="${T('rotL')}">⟲</button><button data-a="r" title="${T('rotR')}">⟳</button>
      <button data-a="u" title="${T('up')}">▲</button><button data-a="d" title="${T('down')}">▼</button><button data-a="x" title="${T('delPage')}">🗑</button></div>`;
    box.appendChild(t); tio.observe(t);
  });
}
async function renderThumb(t) {
  const p = pageById(t.dataset.id); if (!p) return;
  const key = p.id + '_' + p.rot, tc = t.querySelector('.tc');
  if (tc.firstChild && tc.firstChild.dataset.key === key) return;
  let c = S.thumbs[key];
  if (!c) {
    c = document.createElement('canvas'); c.dataset.key = key; S.thumbs[key] = c;
    const sc = 130 / Math.max(p.w, p.h) * 1.4;
    if (p.blank) { const sw = p.rot % 180 ? p.h : p.w, sh = p.rot % 180 ? p.w : p.h; c.width = sw * sc; c.height = sh * sc; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
    else {
      const pg = S.cache[p.id].page, vp = pg.getViewport({ scale: sc, rotation: (p.rot0 + p.rot) % 360 });
      c.width = vp.width; c.height = vp.height;
      pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.catch(() => {});
    }
  }
  c.style.width = c.width / 1.4 + 'px'; tc.innerHTML = ''; tc.appendChild(c);
}
function markThumb() { document.querySelectorAll('.thumb').forEach((t, i) => t.classList.toggle('cur', i === S.cur)); }
$('#thumbs').addEventListener('click', e => {
  const t = e.target.closest('.thumb'); if (!t) return;
  const i = S.pages.findIndex(p => p.id === t.dataset.id); if (i < 0) return;
  const p = S.pages[i], a = e.target.closest('button') && e.target.closest('button').dataset.a;
  if (!a) { S.cur = i; markThumb(); S.els[p.id].wrap.scrollIntoView({ block: 'start' }); return; }
  if (a === 'l' || a === 'r') p.rot = (p.rot + (a === 'r' ? 90 : 270)) % 360;
  if (a === 'u' && i > 0) { S.pages.splice(i, 1); S.pages.splice(i - 1, 0, p); S.cur = i - 1; }
  if (a === 'd' && i < S.pages.length - 1) { S.pages.splice(i, 1); S.pages.splice(i + 1, 0, p); S.cur = i + 1; }
  if (a === 'x') {
    if (S.pages.length === 1) return toast(T('lastPage'));
    S.pages.splice(i, 1); S.cur = Math.min(i, S.pages.length - 1); toast(T('pageDel'));
  }
  commit(); syncPages(); renderThumbs();
});
$('#btnBlank').addEventListener('click', () => {
  const cur = S.pages[S.cur] || S.pages[0];
  const w = cur ? (cur.rot % 180 ? cur.h : cur.w) : 595.28, h = cur ? (cur.rot % 180 ? cur.w : cur.h) : 841.89;
  const p = { id: nid(), blank: true, w, h, rot0: 0, rot: 0, objs: [] };
  S.pages.splice(S.cur + 1, 0, p); S.cur++; commit(); syncPages(); renderThumbs();
  S.els[p.id].wrap.scrollIntoView({ block: 'start' });
});
$('#btnMerge').addEventListener('click', () => $('#fileMerge').click());
$('#fileMerge').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) mergeFiles(f); });
$('#view').addEventListener('scroll', () => {
  clearTimeout(markThumb.h); markThumb.h = setTimeout(() => {
    const top = $('#view').getBoundingClientRect().top + 120; let best = 0;
    S.pages.forEach((p, i) => { const el = S.els[p.id]; if (el && el.wrap.getBoundingClientRect().top <= top) best = i; });
    if (best !== S.cur) { S.cur = best; markThumb(); const t = document.querySelectorAll('.thumb')[best]; if (t) t.scrollIntoView({ block: 'nearest' }); if (S.tool === 'edit' && !S.sel) buildProps(); }
  }, 80);
});

/* ---------- yakınlaştırma ---------- */
function setZoom(z) {
  const v = $('#view'), ratio = v.scrollTop / Math.max(1, v.scrollHeight);
  S.zoom = z; blurEdit(); syncPages(); v.scrollTop = ratio * v.scrollHeight; updButtons();
}
$('#btnZoomIn').addEventListener('click', () => setZoom(ZOOMS.find(z => z > S.zoom + 0.01) || S.zoom));
$('#btnZoomOut').addEventListener('click', () => setZoom([...ZOOMS].reverse().find(z => z < S.zoom - 0.01) || S.zoom));
$('#view').addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); (e.deltaY < 0 ? $('#btnZoomIn') : $('#btnZoomOut')).click(); }, { passive: false });

/* ---------- kaydetme ---------- */
async function rasterJpeg(page, rotation) {
  const vp = page.getViewport({ scale: 2, rotation }); const c = document.createElement('canvas');
  c.width = vp.width; c.height = vp.height; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: x, viewport: vp }).promise;
  return new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92))).arrayBuffer());
}
/* ---------- kaydederken: düzenlenen satırın eski yazısını sayfa içeriğinden sil ----------
   Sadece üstünü kapatmak yetmez: eski metin dosyada kalır, aranır/kopyalanır ve dosya
   yeniden açılıp düzenlenince geri gelir. Yazıyı gösteren komutu, aynı kaydırmayı yapan
   boş bir TJ ile değiştiririz; satırdaki diğer yazılar yerinden oynamaz. */
const CS_WS = new Set([0, 9, 10, 12, 13, 32]), CS_DEL = new Set([40, 41, 60, 62, 91, 93, 123, 125, 47, 37]);
const CS_ESC = { 110: 10, 114: 13, 116: 9, 98: 8, 102: 12 };
function csTokens(b) {
  const out = [], n = b.length; let i = 0;
  while (i < n) {
    const c = b[i];
    if (CS_WS.has(c)) { i++; continue; }
    if (c === 37) { while (i < n && b[i] !== 10 && b[i] !== 13) i++; continue; }
    const s = i;
    if (c === 40) {
      let d = 1; i++; const v = [];
      while (i < n) {
        let ch = b[i];
        if (ch === 92) {
          ch = b[++i];
          if (CS_ESC[ch] != null) { v.push(CS_ESC[ch]); i++; }
          else if (ch >= 48 && ch <= 55) { let x = 0, k = 0; while (k < 3 && b[i] >= 48 && b[i] <= 55) { x = x * 8 + b[i] - 48; i++; k++; } v.push(x & 255); }
          else if (ch === 13) { i++; if (b[i] === 10) i++; }
          else if (ch === 10) i++;
          else { v.push(ch); i++; }
          continue;
        }
        if (ch === 40) d++;
        else if (ch === 41 && !--d) { i++; break; }
        v.push(ch); i++;
      }
      out.push({ t: 'str', s, e: i, v }); continue;
    }
    if (c === 60 && b[i + 1] === 60) { i += 2; out.push({ t: '<<', s, e: i }); continue; }
    if (c === 62 && b[i + 1] === 62) { i += 2; out.push({ t: '>>', s, e: i }); continue; }
    if (c === 60) {
      i++; let h = '';
      while (i < n && b[i] !== 62) { if (!CS_WS.has(b[i])) h += String.fromCharCode(b[i]); i++; }
      i++; if (h.length % 2) h += '0';
      const v = []; for (let k = 0; k < h.length; k += 2) v.push(parseInt(h.substr(k, 2), 16) || 0);
      out.push({ t: 'str', s, e: i, v }); continue;
    }
    if (c === 91 || c === 93 || c === 123 || c === 125) { i++; out.push({ t: String.fromCharCode(c), s, e: i }); continue; }
    if (c === 47) { i++; while (i < n && !CS_WS.has(b[i]) && !CS_DEL.has(b[i])) i++; out.push({ t: 'name', s, e: i }); continue; }
    while (i < n && !CS_WS.has(b[i]) && !CS_DEL.has(b[i])) i++;
    if (i === s) { i++; continue; }
    const w = String.fromCharCode(...b.subarray(s, i));
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) { out.push({ t: 'num', s, e: i, v: parseFloat(w) }); continue; }
    out.push({ t: 'op', s, e: i, v: w });
    if (w === 'ID') { // satır içi resim verisi: EI'ye kadar atla
      let j = i + 1;
      while (j < n - 1 && !(CS_WS.has(b[j - 1]) && b[j] === 69 && b[j + 1] === 73 && (j + 2 >= n || CS_WS.has(b[j + 2])))) j++;
      i = j;
    }
  }
  return out;
}
function csOps(toks) {
  const ops = []; let args = [], depth = 0, start = -1;
  for (const tk of toks) {
    if (start < 0) start = tk.s;
    if (tk.t === '[' || tk.t === '<<') depth++;
    else if (tk.t === ']' || tk.t === '>>') depth = Math.max(0, depth - 1);
    if (tk.t === 'op' && !depth) { ops.push({ op: tk.v, args, s: start, e: tk.e }); args = []; start = -1; }
    else args.push(tk);
  }
  return ops;
}
const mMul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
const mPt = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
/* yazı tipi genişlikleri: basit fontlar ve Identity-H bileşik fontlar; diğerlerinde null (dokunma) */
function csFont(doc, fonts, name) {
  const num = v => (v && typeof v.asNumber === 'function' ? v.asNumber() : null);
  const f = fonts && fonts.lookupMaybe(PDFName.of(name), PDFDict); if (!f) return null;
  const sub = String(f.lookup(PDFName.of('Subtype')) || '');
  if (sub === '/Type0') {
    if (String(f.lookup(PDFName.of('Encoding')) || '') !== '/Identity-H') return null;
    const df = f.lookupMaybe(PDFName.of('DescendantFonts'), PDFArray), d = df && df.lookup(0, PDFDict); if (!d) return null;
    const dw = num(d.lookup(PDFName.of('DW'))) ?? 1000, W = new Map(), arr = d.lookupMaybe(PDFName.of('W'), PDFArray);
    if (arr) for (let i = 0; i < arr.size();) {
      const c1 = num(arr.lookup(i)), nx = arr.lookup(i + 1);
      if (nx instanceof PDFArray) { for (let k = 0; k < nx.size(); k++) W.set(c1 + k, num(nx.lookup(k)) ?? dw); i += 2; }
      else { const c2 = num(nx), w = num(arr.lookup(i + 2)) ?? dw; if (c1 == null || c2 == null || c2 - c1 > 70000) return null; for (let c = c1; c <= c2; c++) W.set(c, w); i += 3; }
    }
    return { two: true, w: c => W.get(c) ?? dw };
  }
  if (sub !== '/Type1' && sub !== '/TrueType' && sub !== '/MMType1') return null;
  const fc = num(f.lookup(PDFName.of('FirstChar'))), ws = f.lookupMaybe(PDFName.of('Widths'), PDFArray);
  if (fc == null || !ws) return null;
  const fd = f.lookupMaybe(PDFName.of('FontDescriptor'), PDFDict), mw = (fd && num(fd.lookup(PDFName.of('MissingWidth')))) || 0;
  const W = []; for (let k = 0; k < ws.size(); k++) W.push(num(ws.lookup(k)));
  return { two: false, w: c => (c >= fc && c - fc < W.length && W[c - fc] != null ? W[c - fc] : mw) };
}
function csDecode(s) {
  if (s instanceof PDFRawStream) return decodePDFRawStream(s).decode();
  if (s && typeof s.getUnencodedContents === 'function') return s.getUnencodedContents();
  throw new Error('stream');
}
function stripEdited(doc, pg, vp, edits) {
  const ctx = doc.context, node = pg.node, C = node.Contents(); if (!C) return 0;
  const parts = C instanceof PDFArray ? C.asArray().map(r => ctx.lookup(r)) : [C];
  const bufs = parts.map(csDecode), len = bufs.reduce((a, b) => a + b.length + 1, 0);
  const b = new Uint8Array(len); let at = 0;
  for (const u of bufs) { b.set(u, at); at += u.length; b[at++] = 10; }
  const res = node.Resources(), fonts = res && res.lookupMaybe(PDFName.of('Font'), PDFDict);
  const fcache = {}, getFont = n => (n in fcache ? fcache[n] : (fcache[n] = (() => { try { return csFont(doc, fonts, n); } catch (e) { return null; } })()));
  const zones = edits.map(o => {
    const g = o.src || { x: o.cover.x, w: o.cover.w, base: o.cover.y + o.cover.h * 0.78, size: o.size };
    return { x0: g.x - g.size * 0.5, x1: g.x + g.w + g.size * 0.5, base: g.base, tol: g.size * 0.35 };
  });
  const inZone = (p0, p1) => {
    const a = vp.convertToViewportPoint(p0[0], p0[1]), c = vp.convertToViewportPoint(p1[0], p1[1]);
    return zones.some(z => Math.abs(a[1] - z.base) < z.tol && Math.abs(c[1] - z.base) < z.tol
      && Math.min(a[0], c[0]) >= z.x0 && Math.max(a[0], c[0]) <= z.x1);
  };
  const nameOf = t => String.fromCharCode(...b.subarray(t.s + 1, t.e)).replace(/#([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  const fmt = v => (Math.round(v * 1000) / 1000).toString();
  const I = [1, 0, 0, 1, 0, 0], stack = [], reps = [];
  let ctm = I, tm = I, tlm = I, known = true, Tc = 0, Tw = 0, Th = 1, TL = 0, Tfs = 0, rise = 0, font = null;
  for (const o of csOps(csTokens(b))) {
    const a = o.args, n = k => (a[k] && a[k].t === 'num' ? a[k].v : 0);
    switch (o.op) {
      case 'q': stack.push([ctm, Tc, Tw, Th, TL, Tfs, rise, font]); break;
      case 'Q': if (stack.length) [ctm, Tc, Tw, Th, TL, Tfs, rise, font] = stack.pop(); break;
      case 'cm': if (a.length >= 6) ctm = mMul([n(0), n(1), n(2), n(3), n(4), n(5)], ctm); break;
      case 'BT': tm = tlm = I; known = true; break;
      case 'Tc': Tc = n(0); break;
      case 'Tw': Tw = n(0); break;
      case 'Tz': Th = n(0) / 100; break;
      case 'TL': TL = n(0); break;
      case 'Ts': rise = n(0); break;
      case 'Tf': font = a[0] && a[0].t === 'name' ? getFont(nameOf(a[0])) : null; Tfs = n(1); break;
      case 'TD': TL = -n(1); // eslint-disable-line no-fallthrough
      case 'Td': tlm = mMul([1, 0, 0, 1, n(0), n(1)], tlm); tm = tlm; known = true; break;
      case 'Tm': if (a.length >= 6) { tlm = tm = [n(0), n(1), n(2), n(3), n(4), n(5)]; known = true; } break;
      case 'T*': tlm = mMul([1, 0, 0, 1, 0, -TL], tlm); tm = tlm; known = true; break;
      case 'Tj': case 'TJ': case "'": case '"': {
        let pre = '';
        if (o.op === '"') { Tw = n(0); Tc = n(1); pre = `${fmt(Tw)} Tw ${fmt(Tc)} Tc `; }
        if (o.op === "'" || o.op === '"') { tlm = mMul([1, 0, 0, 1, 0, -TL], tlm); tm = tlm; known = true; pre += 'T* '; }
        const els = o.op === 'TJ' ? a.filter(t => t.t === 'str' || t.t === 'num') : a.filter(t => t.t === 'str').slice(-1);
        if (!font || !Tfs || !Th) { known = false; break; }
        let tx = 0;
        for (const el of els) {
          if (el.t === 'num') { tx -= el.v / 1000 * Tfs * Th; continue; }
          const v = el.v, step = font.two ? 2 : 1;
          for (let k = 0; k + step <= v.length; k += step) {
            const code = font.two ? (v[k] << 8) | v[k + 1] : v[k];
            tx += (font.w(code) / 1000 * Tfs + Tc + (!font.two && code === 32 ? Tw : 0)) * Th;
          }
        }
        const M = mMul(tm, ctm);
        if (known && els.some(el => el.t === 'str' && el.v.length) && inZone(mPt(M, 0, rise), mPt(M, tx, rise)))
          reps.push({ s: o.s, e: o.e, t: `${pre}[${fmt(-tx * 1000 / (Tfs * Th))}] TJ` });
        tm = mMul([1, 0, 0, 1, tx, 0], tm);
        break;
      }
    }
  }
  if (!reps.length) return 0;
  const enc = new TextEncoder(), chunks = []; let pos = 0;
  for (const r of reps) { chunks.push(b.subarray(pos, r.s), enc.encode(r.t)); pos = r.e; }
  chunks.push(b.subarray(pos));
  // yeni çizimler eski içeriğin bıraktığı dönüşümden etkilenmesin: q ... Q ile sar
  chunks.unshift(enc.encode('q\n')); chunks.push(enc.encode('\nQ\n'));
  const outB = new Uint8Array(chunks.reduce((x, c) => x + c.length, 0)); let o2 = 0;
  for (const c of chunks) { outB.set(c, o2); o2 += c.length; }
  node.set(PDFName.of('Contents'), ctx.register(ctx.flateStream(outB)));
  return reps.length;
}

async function buildPdf() {
  const src0 = S.sources[0];
  const out = src0.raster ? await PDFDocument.create() : await PDFDocument.load(src0.bytes, { updateMetadata: false });
  out.registerFontkit(fontkit);
  const fonts = {};
  const stdFont = async (fam, b, i) => { const f = famFile(fam, b, i); return fonts[f] || (fonts[f] = await out.embedFont(await fontBytes(f), { subset: false, features: { locl: false } })); };
  // subset: fontkit'in alt kümesi bu fontlarda harfleri bozuyor. locl: boşluğu PDF'te genişliği olmayan başka bir glife çeviriyor.
  const origFont = async fi => {
    if (fonts[fi.key]) return fonts[fi.key];
    const f = await out.embedFont(fi.data, { subset: false });
    // pdf.js harfleri özel alana taşıyabilir: aranabilir/kopyalanabilir metin için gerçek unicode'u geri yaz
    const rev = new Map(); for (const [u, fc] of fi.map) if (!rev.has(fc)) rev.set(fc, u.codePointAt(0));
    const fk = f.embedder && f.embedder.font;
    if (fk && rev.size) {
      const lay = fk.layout.bind(fk);
      fk.layout = (...a) => { const r = lay(...a); for (const g of r.glyphs) if (g.codePoints) g.codePoints = g.codePoints.map(cp => rev.get(cp) ?? cp); return r; };
    }
    return (fonts[fi.key] = f);
  };

  // formlar
  if (!src0.raster && Object.keys(S.formVals).length) {
    try {
      const form = out.getForm();
      for (const [name, v] of Object.entries(S.formVals)) {
        try {
          const f = form.getField(name);
          if (f instanceof PDFTextField) f.setText(String(v ?? ''));
          else if (f instanceof PDFCheckBox) v ? f.check() : f.uncheck();
          else if (f instanceof PDFRadioGroup) { if (v) f.select(v); }
          else if (f instanceof PDFDropdown || f instanceof PDFOptionList) { if (v) f.select(v); else f.clear(); }
        } catch (e) { console.warn('alan', name, e); }
      }
      form.updateFieldAppearances(await stdFont('arial', false, false));
    } catch (e) { console.warn(e); }
  }

  const base = src0.raster ? [] : out.getPages();
  const others = {}, final = [];
  for (const p of S.pages) {
    const c = S.cache[p.id]; let pg, conv, r0 = 0;
    const flat = (w, h) => { pg = out.addPage([w, h]); conv = (x, y) => [x, h - y]; };
    if (p.blank) flat(p.w, p.h);
    else {
      const s = S.sources[p.src];
      if (s.raster) { flat(p.w, p.h); const img = await out.embedJpg(await rasterJpeg(c.page, p.rot0)); pg.drawImage(img, { x: 0, y: 0, width: p.w, height: p.h }); }
      else {
        if (p.src === 0) pg = base[p.idx];
        else { if (!others[p.src]) others[p.src] = await PDFDocument.load(s.bytes, { updateMetadata: false }); [pg] = await out.copyPages(others[p.src], [p.idx]); }
        conv = (x, y) => c.vp.convertToPdfPoint(x, y); r0 = p.rot0;
      }
    }
    final.push({ p, pg, conv, r0 });
  }
  for (let i = out.getPageCount() - 1; i >= 0; i--) out.removePage(i);

  const imgCache = {};
  for (const { p, pg, conv, r0 } of final) {
    out.addPage(pg);
    pg.setRotation(degrees((r0 + p.rot) % 360));
    const R = degrees(r0);
    const edits = p.objs.filter(o => o.type === 'edit');
    if (edits.length && !p.blank && !S.sources[p.src].raster) {
      try { stripEdited(out, pg, S.cache[p.id].vp, edits); } catch (e) { console.warn('eski yazı silinemedi', e); }
    }
    const drawLine = async (o, text, xv, base, fam, bold, italic, useOrig) => {
      const segs = useOrig ? segments({ ...o, text }) : [{ orig: false, s: text }];
      for (const sg of segs) {
        if (!sg.s) continue;
        const font = sg.orig ? await origFont(FI[o.fkey]) : await stdFont(fam, bold, italic);
        const [x, y] = conv(xv, base);
        pg.drawText(sg.s, { x, y, size: o.size, font, color: hex2rgb(o.color), rotate: R });
        xv += font.widthOfTextAtSize(sg.s, o.size);
      }
    };
    for (const o of p.objs) {
      switch (o.type) {
        case 'whiteout': case 'highlight': case 'rect': {
          const [x, y] = conv(o.x, o.y + o.h);
          const opt = { x, y, width: o.w, height: o.h, rotate: R };
          if (o.type === 'whiteout') opt.color = hex2rgb(o.fill);
          else if (o.type === 'highlight') Object.assign(opt, { color: hex2rgb(o.color), opacity: 0.4, blendMode: BlendMode.Multiply });
          else { if (o.fill) opt.color = hex2rgb(o.fill); if (o.lw > 0) { opt.borderColor = hex2rgb(o.stroke); opt.borderWidth = o.lw; } }
          pg.drawRectangle(opt); break;
        }
        case 'ellipse': {
          const [x, y] = conv(o.x + o.w / 2, o.y + o.h / 2);
          const opt = { x, y, xScale: o.w / 2, yScale: o.h / 2, rotate: R };
          if (o.fill) opt.color = hex2rgb(o.fill); if (o.lw > 0) { opt.borderColor = hex2rgb(o.stroke); opt.borderWidth = o.lw; }
          pg.drawEllipse(opt); break;
        }
        case 'line': {
          const [x1, y1] = conv(o.x1, o.y1), [x2, y2] = conv(o.x2, o.y2);
          pg.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: o.lw, color: hex2rgb(o.stroke), lineCap: LineCapStyle.Round }); break;
        }
        case 'ink': {
          const [x, y] = conv(0, 0);
          const path = o.pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(2) + ' ' + q[1].toFixed(2)).join(' ');
          pg.drawSvgPath(path, { x, y, rotate: R, borderColor: hex2rgb(o.stroke), borderWidth: o.lw, borderLineCap: LineCapStyle.Round }); break;
        }
        case 'image': {
          const data = S.assets[o.asset];
          if (!imgCache[o.asset]) { const bytes = b64(data.split(',')[1]); imgCache[o.asset] = /^data:image\/png/.test(data) ? await out.embedPng(bytes) : await out.embedJpg(bytes); }
          const [x, y] = conv(o.x, o.y + o.h);
          pg.drawImage(imgCache[o.asset], { x, y, width: o.w, height: o.h, rotate: R }); break;
        }
        case 'text': {
          const css = FAM[o.fam].css, off = blOff(css, o.size, o.bold, o.italic);
          const lines = o.text.split('\n');
          for (let i = 0; i < lines.length; i++) await drawLine(o, lines[i], o.x, o.y + i * LH * o.size + off, o.fam, o.bold, o.italic, false);
          break;
        }
        case 'edit': {
          const cv = o.cover, [x, y] = conv(cv.x, cv.y + cv.h);
          pg.drawRectangle({ x, y, width: cv.w, height: cv.h, color: hex2rgb(o.bg), rotate: R });
          const useOrig = o.mode === 'orig' && FI[o.fkey] && FI[o.fkey].usable;
          const fam = useOrig ? o.fam : (o.mode === 'orig' ? o.fam : o.mode);
          await drawLine(o, o.text, o.x, o.base, fam, o.bold, o.italic, useOrig);
          break;
        }
      }
    }
  }
  return await out.save();
}
async function flatten(bytes) {
  const pdf = await pdfjsLib.getDocument({ data: bytes, isEvalSupported: false }).promise;
  const out = await PDFDocument.create();
  for (let i = 1; i <= pdf.numPages; i++) {
    const pg = await pdf.getPage(i), vp = pg.getViewport({ scale: 1 });
    const img = await out.embedJpg(await rasterJpeg(pg, pg.rotate));
    out.addPage([vp.width, vp.height]).drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height });
    toast(T('flattening', { i, n: pdf.numPages }), 60000);
  }
  pdf.destroy();
  return await out.save();
}
async function save(safe) {
  if (!S.pages.length) return;
  blurEdit(); select(null);
  const btns = [$('#btnSave'), $('#btnSafe')]; btns.forEach(b => b.disabled = true);
  toast(T('preparing'), 60000);
  try {
    let bytes = await buildPdf();
    if (safe) bytes = await flatten(bytes);
    const name = S.fileName.replace(/\.pdf$/i, '') + (safe ? T('sfxSafe') : T('sfxEdited')) + '.pdf';
    await writeFile(bytes, name);
    S.dirty = false;
  } catch (e) { console.error(e); toast(T('saveErr', { e: e.message }), 6000); }
  btns.forEach(b => b.disabled = false);
}
async function writeFile(bytes, name) {
  if (window.showSaveFilePicker) {
    try {
      const h = await showSaveFilePicker({ suggestedName: name, types: [{ description: 'PDF belgesi', accept: { 'application/pdf': ['.pdf'] } }] });
      const w = await h.createWritable(); await w.write(bytes); await w.close(); toast(T('saved', { n: h.name })); return;
    } catch (e) { if (e.name === 'AbortError') { toast(T('cancelled')); return; } console.warn(e); }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  toast(T('downloaded', { n: name }));
}
$('#btnSave').addEventListener('click', () => save(false));
$('#btnSafe').addEventListener('click', () => {
  if (confirm(T('safeConfirm'))) save(true);
});

/* ---------- dosya açma, sürükle-bırak, kısayollar ---------- */
$('#btnOpen').addEventListener('click', () => $('#fileOpen').click());
$('#btnOpen2').addEventListener('click', () => $('#fileOpen').click());
$('#fileOpen').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) openFile(f); });
$('#btnUndo').addEventListener('click', undo); $('#btnRedo').addEventListener('click', redo);
const view = $('#view');
view.addEventListener('dragover', e => { e.preventDefault(); document.querySelector('.drop').classList.add('over'); });
view.addEventListener('dragleave', () => document.querySelector('.drop').classList.remove('over'));
view.addEventListener('drop', e => {
  e.preventDefault(); document.querySelector('.drop').classList.remove('over');
  const files = [...e.dataTransfer.files];
  const pdfs = files.filter(f => /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)), imgs = files.filter(f => /^image\//.test(f.type));
  if (pdfs.length) {
    if (!S.pages.length) openFile(pdfs[0]);
    else if (confirm(T('dropConfirm'))) mergeFiles(pdfs); else openFile(pdfs[0]);
  } else if (imgs.length && S.pages.length) pickImage(imgs[0]);
});
document.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable;
  const k = e.key.toLowerCase();
  if (e.ctrlKey && k === 's') { e.preventDefault(); save(false); return; }
  if (e.ctrlKey && k === 'o') { e.preventDefault(); $('#fileOpen').click(); return; }
  if (typing) return;
  if (e.ctrlKey && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (e.ctrlKey && k === 'y') { e.preventDefault(); redo(); return; }
  if (e.ctrlKey && k === 'd') { e.preventDefault(); duplicateSel(); return; }
  if (k === 'delete' || k === 'backspace') { if (S.sel) { e.preventDefault(); deleteSel(); } return; }
  if (k === 'escape') { if (!$('#sigModal').classList.contains('hidden')) closeSig(); else if (S.sel) select(null); else setTool('select'); return; }
  if (e.ctrlKey || e.altKey || !S.pages.length) return;
  const map = { v: 'select', e: 'edit', t: 'text', d: 'draw', h: 'highlight', w: 'whiteout' };
  if (map[k]) setTool(map[k]);
  if (S.sel && ['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) {
    e.preventDefault(); const o = findObj(S.sel), st = e.shiftKey ? 10 : 1;
    moveObj(o, k === 'arrowleft' ? -st : k === 'arrowright' ? st : 0, k === 'arrowup' ? -st : k === 'arrowdown' ? st : 0);
    drawObjs(pageOfObj(o.id)); commit();
  }
});
document.addEventListener('dblclick', e => {
  const t = e.target.closest('.obj'); if (!t || S.tool !== 'select') return;
  const span = t.querySelector('.txt'); if (span) focusTxt(t.dataset.id, e.clientX, e.clientY);
});
window.addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
window.addEventListener('resize', () => { if (!S.pages.length) return; });

updButtons(); setTool('select');
// Test/otomasyon için
window.addEventListener('langchange', () => {
  buildProps();
  if (!$('#sigModal').classList.contains('hidden')) { renderSaved(); renderSigFonts(); }
  if (S.pages.length) {
    renderThumbs();
    document.querySelectorAll('.run').forEach(r => r.title = T('clickEdit'));
    S.pages.forEach(p => { if (S.els[p.id]) drawObjs(p); });
    document.title = S.fileName + ' — ' + T('brand');
  } else document.title = T('brand');
});
window.__ed = { S, openFile, buildPdf, flatten, FI, segments };
