/* Avora Apps · free browser tools.
   Everything runs on the visitor's device: files are read with FileReader /
   createImageBitmap, changed with pdf-lib and pdf.js, and handed back as a
   download. Nothing is sent anywhere. */
(() => {
  'use strict';

  const root = document.getElementById('app');
  if (!root) return;
  const T = JSON.parse(document.getElementById('t').textContent);
  const LANG = document.documentElement.lang || 'en';
  const LIB = '/tools/lib/';
  const t = (k, v = {}) => String(T[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => (x in v ? v[x] : ''));

  /* ---------- small helpers ---------- */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'text') el.textContent = v;
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
    return el;
  }
  const ICON = {
    up: 'M12 19V5M5 12l7-7 7 7', down: 'M12 5v14M5 12l7 7 7-7', x: 'M6 6l12 12M18 6L6 18',
    left: 'M4 12a8 8 0 1 0 2.3-5.7M4 4v5h5', right: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5',
    drag: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01', dl: 'M12 4v11M7 10l5 5 5-5M5 20h14',
    file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5', plus: 'M12 5v14M5 12h14',
  };
  const icon = (n) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ic');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', ICON[n]); s.append(p); return s;
  };
  const iconBtn = (name, label, onclick, cls = '') =>
    h('button', { type: 'button', class: 'ib ' + cls, 'aria-label': label, title: label, onclick }, icon(name));

  const nf = (n, d = 0) => new Intl.NumberFormat(LANG, { maximumFractionDigits: d }).format(n);
  function size(b) {
    if (b < 1024) return nf(b) + ' B';
    if (b < 1024 * 1024) return nf(b / 1024, b < 10240 ? 1 : 0) + ' KB';
    return nf(b / 1048576, 1) + ' MB';
  }
  const baseName = (n) => n.replace(/\.[^.]+$/, '') || 'file';
  const sleep = () => new Promise((r) => setTimeout(r, 0));

  const scripts = {};
  function loadScript(src) {
    return (scripts[src] ||= new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => { delete scripts[src]; rej(new Error('load ' + src)); };
      document.head.append(s);
    }));
  }
  const pdfLib = () => loadScript(LIB + 'pdf-lib.min.js').then(() => window.PDFLib);
  const pdfJs = () => loadScript(LIB + 'pdf.min.js').then(() => {
    const p = window.pdfjsLib; p.GlobalWorkerOptions.workerSrc = LIB + 'pdf.worker.min.js'; return p;
  });
  async function openPdfJs(bytes) {
    const p = await pdfJs();
    return p.getDocument({ data: bytes.slice(0), isEvalSupported: false, disableFontFace: false,
      cMapUrl: LIB + 'cmaps/', cMapPacked: true }).promise;
  }

  function download(blob, name) {
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  const pdfBlob = (bytes) => new Blob([bytes], { type: 'application/pdf' });
  const readBytes = (file) => file.arrayBuffer().then((b) => new Uint8Array(b));
  const canvasBlob = (c, type, q) => new Promise((r) => c.toBlob(r, type, q));
  // write the print resolution into the JPEG header, so 35 × 45 mm also prints as 35 × 45 mm
  async function jpegDpi(blob, dpi) {
    const b = await readBytes(blob);
    if (b[0] === 0xFF && b[1] === 0xD8 && b[3] === 0xE0 && b[6] === 0x4A && b[7] === 0x46) { b[13] = 1; b[14] = b[16] = dpi >> 8; b[15] = b[17] = dpi & 255; }
    return new Blob([b], { type: 'image/jpeg' });
  }

  /* ---------- ZIP (stored, no compression: PDFs and images are compressed already) ---------- */
  const CRC = (() => { const tb = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; tb[n] = c >>> 0; } return tb; })();
  function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    const enc = new TextEncoder(); const parts = []; const central = []; let off = 0; const used = new Set();
    for (const f of files) {
      let nm = f.name, i = 2; while (used.has(nm)) nm = f.name.replace(/(\.[^.]+)?$/, `-${i++}$1`); used.add(nm);
      const name = enc.encode(nm); const d = f.data; const crc = crc32(d);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
      lh.setUint16(12, 0x21, true); lh.setUint32(14, crc, true); lh.setUint32(18, d.length, true);
      lh.setUint32(22, d.length, true); lh.setUint16(26, name.length, true);
      parts.push(lh.buffer, name, d);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
      ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true); ch.setUint32(20, d.length, true); ch.setUint32(24, d.length, true);
      ch.setUint16(28, name.length, true); ch.setUint32(42, off, true);
      central.push(ch.buffer, name); off += 30 + name.length + d.length;
    }
    const cd = central.reduce((s, p) => s + p.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cd, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
  }
  async function deliver(outs, zipName) { // outs: [{name, blob}]
    if (outs.length === 1) { download(outs[0].blob, outs[0].name); return; }
    const files = [];
    for (const o of outs) files.push({ name: o.name, data: new Uint8Array(await o.blob.arrayBuffer()) });
    download(zip(files), zipName);
  }

  /* ---------- shell: drop zone, options, action bar, messages ---------- */
  function shell({ accept, multiple, onFiles }) {
    const input = h('input', { type: 'file', accept, multiple, hidden: true,
      onchange: () => { if (input.files.length) onFiles([...input.files]); input.value = ''; } });
    const pick = () => input.click();
    const drop = h('div', { class: 'drop' },
      h('div', { class: 'drop-ic' }, icon('file')),
      h('p', { class: 'drop-t', text: multiple ? t('drop') : t('dropOne') }),
      h('p', { class: 'drop-or', text: t('or') }),
      h('button', { type: 'button', class: 'btn primary', onclick: pick, text: multiple ? t('choose') : t('chooseOne') }));
    const msg = h('div', { class: 'msg', role: 'status', 'aria-live': 'polite' });
    const work = h('div', { class: 'work', hidden: true });
    root.replaceChildren(input, drop, work, msg);
    let depth = 0;
    root.addEventListener('dragenter', (e) => { e.preventDefault(); depth++; root.classList.add('over'); });
    root.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; root.classList.remove('over'); } });
    root.addEventListener('dragover', (e) => e.preventDefault());
    root.addEventListener('drop', (e) => {
      e.preventDefault(); depth = 0; root.classList.remove('over');
      if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]);
    });
    const ui = {
      pick, drop, work, msg,
      show(on) { drop.hidden = on; work.hidden = !on; },
      say(text, kind = '') { msg.className = 'msg ' + kind; msg.textContent = text || ''; },
      err(text) { ui.say(text, 'bad'); },
      async busy(btn, fn) {
        const label = btn.textContent; btn.disabled = true; btn.classList.add('busy'); btn.textContent = t('working');
        ui.say('');
        try { await fn(); } catch (e) { console.error(e); ui.err(e.userMsg || t('errFailed')); }
        finally { btn.disabled = false; btn.classList.remove('busy'); btn.textContent = label; }
      },
    };
    return ui;
  }
  const userError = (m) => Object.assign(new Error(m), { userMsg: m });
  const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
  const isImg = (f) => /^image\/(jpeg|png|webp|gif|bmp|avif)$/.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name);

  async function loadPdf(file) {
    const { PDFDocument } = await pdfLib();
    const bytes = await readBytes(file);
    try {
      const doc = await PDFDocument.load(bytes, { updateMetadata: false });
      return { file, bytes, doc, pages: doc.getPageCount() };
    } catch (e) {
      if (/encrypt/i.test(String(e && (e.message || e.name)))) throw userError(t('errEncrypted', { f: file.name }));
      throw userError(t('errRead', { f: file.name }));
    }
  }

  const field = (label, control) => h('label', { class: 'field' }, h('span', { text: label }), control);
  const select = (opts, value) => {
    const s = h('select', {});
    for (const [v, l] of opts) s.append(h('option', { value: v, text: l, selected: v === value }));
    return s;
  };
  const actions = (...kids) => h('div', { class: 'actions' }, ...kids);
  const resetBtn = () => h('button', { type: 'button', class: 'btn ghost', text: t('startOver'), onclick: () => location.reload() });

  /* ---------- sortable list (files) ---------- */
  function fileList(items, render, onChange) {
    const ul = h('ul', { class: 'flist' });
    const draw = () => {
      ul.replaceChildren(...items.map((it, i) => {
        const li = h('li', { draggable: 'true' },
          h('span', { class: 'grip' }, icon('drag')), render(it),
          h('span', { class: 'row-btns' },
            iconBtn('up', t('moveUp'), () => move(i, i - 1)),
            iconBtn('down', t('moveDown'), () => move(i, i + 1)),
            iconBtn('x', t('remove'), () => { items.splice(i, 1); draw(); onChange(); })));
        li.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/x-idx', String(i)); e.dataTransfer.effectAllowed = 'move'; li.classList.add('lift'); });
        li.addEventListener('dragend', () => li.classList.remove('lift'));
        li.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('text/x-idx')) { e.preventDefault(); e.stopPropagation(); } });
        li.addEventListener('drop', (e) => {
          const from = e.dataTransfer.getData('text/x-idx'); if (from === '') return;
          e.preventDefault(); e.stopPropagation(); move(+from, i);
        });
        return li;
      }));
    };
    const move = (a, b) => { if (b < 0 || b >= items.length || a === b) return; items.splice(b, 0, items.splice(a, 1)[0]); draw(); onChange(); };
    draw();
    return { el: ul, draw };
  }

  /* ================================================================== */
  /*  PDF tools                                                          */
  /* ================================================================== */

  function mergePdf() {
    const items = [];
    const ui = shell({ accept: 'application/pdf,.pdf', multiple: true, onFiles: add });
    const btn = h('button', { type: 'button', class: 'btn primary', text: t('mergeBtn') });
    const list = fileList(items, (it) => h('span', { class: 'fmeta' },
      h('strong', { text: it.file.name }), h('small', { text: t('pages', { n: it.pages }) + ' · ' + size(it.file.size) })), update);
    const more = h('button', { type: 'button', class: 'btn ghost', onclick: () => ui.pick() }, icon('plus'), t('addMore'));
    ui.work.append(list.el, actions(more, btn));
    function update() { ui.show(items.length > 0); btn.disabled = items.length < 2; ui.say(items.length === 1 ? t('errNeedTwo') : ''); }
    async function add(files) {
      const bad = [];
      for (const f of files) {
        if (!isPdf(f)) { bad.push(t('errNotPdf', { f: f.name })); continue; }
        try { items.push(await loadPdf(f)); } catch (e) { bad.push(e.userMsg || t('errFailed')); }
      }
      list.draw(); update(); if (bad.length) ui.err(bad.join('\n'));
    }
    btn.onclick = () => ui.busy(btn, async () => {
      const { PDFDocument } = await pdfLib();
      const out = await PDFDocument.create();
      for (const it of items) {
        const pages = await out.copyPages(it.doc, it.doc.getPageIndices());
        pages.forEach((p) => out.addPage(p));
      }
      const bytes = await out.save();
      download(pdfBlob(bytes), 'merged.pdf');
      ui.say(t('resultSize', { b: size(bytes.length) }), 'good');
    });
  }

  /* one PDF in, options, button: shared by split / compress / to-jpg / page numbers */
  function singlePdf(build) {
    let cur = null;
    const ui = shell({ accept: 'application/pdf,.pdf', multiple: false, onFiles: async ([f]) => {
      if (!isPdf(f)) return ui.err(t('errNotPdf', { f: f.name }));
      try { cur = await loadPdf(f); } catch (e) { return ui.err(e.userMsg); }
      ui.say(''); head.replaceChildren(h('span', { class: 'fmeta' }, h('strong', { text: f.name }),
        h('small', { text: t('pages', { n: cur.pages }) + ' · ' + size(f.size) })));
      ui.show(true); api.onLoad && api.onLoad(cur);
    } });
    const head = h('div', { class: 'fhead' });
    const api = build(ui, () => cur) || {};
    ui.work.prepend(head);
    return ui;
  }

  function parseRanges(s, n) {
    const out = [];
    for (const part of s.split(/[,;\s]+/).filter(Boolean)) {
      const m = part.match(/^(\d+)?\s*[-–]\s*(\d+)?$|^(\d+)$/);
      if (!m) return null;
      let a, b;
      if (m[3]) a = b = +m[3]; else { a = m[1] ? +m[1] : 1; b = m[2] ? +m[2] : n; }
      if (a < 1 || b > n || a > b) return null;
      for (let i = a; i <= b; i++) out.push(i - 1);
    }
    return out.length ? out : null;
  }

  function splitPdf() {
    singlePdf((ui, cur) => {
      const mode = select([['range', t('splitRange')], ['each', t('splitEach')], ['every', t('splitEvery')]], 'range');
      const range = h('input', { type: 'text', inputmode: 'numeric', placeholder: '1-3, 5', value: '1' });
      const every = h('input', { type: 'number', min: '1', value: '2' });
      const fRange = field(t('splitRangeLabel'), range), fEvery = field(t('splitEveryLabel'), every);
      const sync = () => { fRange.hidden = mode.value !== 'range'; fEvery.hidden = mode.value !== 'every'; };
      mode.onchange = sync; sync();
      const btn = h('button', { type: 'button', class: 'btn primary', text: t('splitBtn') });
      ui.work.append(h('div', { class: 'opts' }, field(t('splitMode'), mode), fRange, fEvery), actions(resetBtn(), btn));
      btn.onclick = () => ui.busy(btn, async () => {
        const { PDFDocument } = await pdfLib(); const c = cur(); const n = c.pages; const base = baseName(c.file.name);
        let groups;
        if (mode.value === 'range') {
          const idx = parseRanges(range.value, n); if (!idx) throw userError(t('errRange', { n }));
          groups = [idx];
        } else {
          const step = mode.value === 'each' ? 1 : Math.max(1, parseInt(every.value, 10) || 1);
          groups = []; for (let i = 0; i < n; i += step) groups.push([...Array(Math.min(step, n - i)).keys()].map((k) => k + i));
        }
        const outs = [];
        for (const g of groups) {
          const out = await PDFDocument.create();
          (await out.copyPages(c.doc, g)).forEach((p) => out.addPage(p));
          const label = g.length === 1 ? `${g[0] + 1}` : (mode.value === 'range' ? 'pages' : `${g[0] + 1}-${g[g.length - 1] + 1}`);
          outs.push({ name: `${base}-${label}.pdf`, blob: pdfBlob(await out.save()) });
          await sleep();
        }
        await deliver(outs, `${base}-split.zip`);
        ui.say(outs.length > 1 ? t('files', { n: outs.length }) : t('resultSize', { b: size(outs[0].blob.size) }), 'good');
      });
    });
  }

  /* render one pdf.js page to a canvas; scale in CSS px per PDF point */
  async function renderPage(page, scale, maxPx = 14e6) {
    let vp = page.getViewport({ scale });
    const px = vp.width * vp.height;
    if (px > maxPx) vp = page.getViewport({ scale: scale * Math.sqrt(maxPx / px) });
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.floor(vp.width)); c.height = Math.max(1, Math.floor(vp.height));
    const ctx = c.getContext('2d', { alpha: false });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    return c;
  }

  function compressPdf() {
    singlePdf((ui, cur) => {
      const level = select([['light', t('levelLight')], ['medium', t('levelMedium')], ['strong', t('levelStrong')]], 'medium');
      const btn = h('button', { type: 'button', class: 'btn primary', text: t('compressBtn') });
      ui.work.append(h('div', { class: 'opts' }, field(t('level'), level)), h('p', { class: 'note', text: t('compressNote') }), actions(resetBtn(), btn));
      const L = { light: [150, 0.8], medium: [120, 0.62], strong: [96, 0.5] };
      btn.onclick = () => ui.busy(btn, async () => {
        const c = cur(); const [dpi, q] = L[level.value];
        const { PDFDocument } = await pdfLib(); const doc = await openPdfJs(c.bytes);
        const out = await PDFDocument.create();
        for (let i = 1; i <= doc.numPages; i++) {
          btn.textContent = `${t('working')} ${i}/${doc.numPages}`;
          const page = await doc.getPage(i); const vp = page.getViewport({ scale: 1 });
          const canvas = await renderPage(page, dpi / 72);
          const jpg = await out.embedJpg(new Uint8Array(await (await canvasBlob(canvas, 'image/jpeg', q)).arrayBuffer()));
          const p = out.addPage([vp.width, vp.height]);
          p.drawImage(jpg, { x: 0, y: 0, width: vp.width, height: vp.height });
          page.cleanup(); canvas.width = canvas.height = 0;
        }
        doc.destroy();
        const bytes = await out.save(); const before = c.file.size;
        if (bytes.length >= before * 0.97) { ui.say(t('noGain'), 'warn'); return; }
        download(pdfBlob(bytes), baseName(c.file.name) + '-compressed.pdf');
        ui.say(t('resultSmaller', { a: size(before), b: size(bytes.length), p: Math.round((1 - bytes.length / before) * 100) }), 'good');
      });
    });
  }

  function pdfToJpg() {
    singlePdf((ui, cur) => {
      const fmt = select([['jpg', 'JPG'], ['png', 'PNG']], 'jpg');
      const qual = select([['low', t('qualityLow')], ['mid', t('qualityMid')], ['high', t('qualityHigh')]], 'mid');
      const btn = h('button', { type: 'button', class: 'btn primary', text: t('toJpgBtn') });
      ui.work.append(h('div', { class: 'opts' }, field(t('format'), fmt), field(t('quality'), qual)), actions(resetBtn(), btn));
      const Q = { low: [96, 0.72], mid: [150, 0.85], high: [300, 0.92] };
      btn.onclick = () => ui.busy(btn, async () => {
        const c = cur(); const [dpi, q] = Q[qual.value]; const png = fmt.value === 'png';
        const doc = await openPdfJs(c.bytes); const outs = []; const base = baseName(c.file.name);
        for (let i = 1; i <= doc.numPages; i++) {
          btn.textContent = `${t('working')} ${i}/${doc.numPages}`;
          const page = await doc.getPage(i); const canvas = await renderPage(page, dpi / 72);
          outs.push({ name: `${base}-${i}.${png ? 'png' : 'jpg'}`, blob: await canvasBlob(canvas, png ? 'image/png' : 'image/jpeg', q) });
          page.cleanup(); canvas.width = canvas.height = 0;
        }
        doc.destroy();
        await deliver(outs, `${base}-images.zip`);
        ui.say(t('files', { n: outs.length }), 'good');
      });
    });
  }

  function pageNumbers() {
    singlePdf((ui, cur) => {
      const pos = select([['bc', t('posBottomCenter')], ['br', t('posBottomRight')], ['bl', t('posBottomLeft')],
        ['tc', t('posTopCenter')], ['tr', t('posTopRight')], ['tl', t('posTopLeft')]], 'bc');
      const style = select([['n', '3'], ['nt', '3 / 10'], ['dash', '- 3 -']], 'n');
      const start = h('input', { type: 'number', min: '0', value: '1' });
      const fsize = select([['9', 'S'], ['11', 'M'], ['14', 'L']], '11');
      const skip = h('input', { type: 'checkbox' });
      const btn = h('button', { type: 'button', class: 'btn primary', text: t('numberBtn') });
      ui.work.append(h('div', { class: 'opts' }, field(t('position'), pos), field(t('numFormat'), style),
        field(t('startAt'), start), field(t('fontSize'), fsize),
        h('label', { class: 'check' }, skip, h('span', { text: t('skipFirst') }))), actions(resetBtn(), btn));
      btn.onclick = () => ui.busy(btn, async () => {
        const { PDFDocument, StandardFonts, rgb, degrees } = await pdfLib(); const c = cur();
        const doc = await PDFDocument.load(c.bytes, { updateMetadata: false });
        const font = await doc.embedFont(StandardFonts.Helvetica);
        const pages = doc.getPages(); const sz = +fsize.value; const first = parseInt(start.value, 10) || 0;
        const numbered = skip.checked ? pages.length - 1 : pages.length;
        pages.forEach((page, i) => {
          if (skip.checked && i === 0) return;
          const n = first + (skip.checked ? i - 1 : i); const total = first + numbered - 1;
          const text = style.value === 'nt' ? `${n} / ${total}` : style.value === 'dash' ? `- ${n} -` : `${n}`;
          const box = page.getCropBox(); const r = ((page.getRotation().angle % 360) + 360) % 360;
          const vw = r % 180 ? box.height : box.width, vh = r % 180 ? box.width : box.height;
          const tw = font.widthOfTextAtSize(text, sz); const m = Math.max(18, Math.min(vw, vh) * 0.045);
          const p = pos.value;
          const vx = p[1] === 'c' ? (vw - tw) / 2 : p[1] === 'r' ? vw - m - tw : m;
          const vy = p[0] === 'b' ? m : vh - m - sz * 0.75;
          let x, y;
          if (r === 90) { x = box.width - vy; y = vx; } else if (r === 180) { x = box.width - vx; y = box.height - vy; }
          else if (r === 270) { x = vy; y = box.height - vx; } else { x = vx; y = vy; }
          page.drawText(text, { x: box.x + x, y: box.y + y, size: sz, font, color: rgb(0.2, 0.2, 0.22), rotate: degrees(r) });
        });
        const bytes = await doc.save();
        download(pdfBlob(bytes), baseName(c.file.name) + '-numbered.pdf');
        ui.say(t('resultSize', { b: size(bytes.length) }), 'good');
      });
    });
  }

  /* ---------- page grid: rotate / delete / organize ---------- */
  function pageGrid(mode) {
    let cur = null, pages = [], pjs = null;
    const grid = h('div', { class: 'pgrid ' + mode });
    const counter = h('p', { class: 'note' });
    const btn = h('button', { type: 'button', class: 'btn primary', text: t('saveBtn') });
    const ui = shell({ accept: 'application/pdf,.pdf', multiple: false, onFiles: async ([f]) => {
      if (!isPdf(f)) return ui.err(t('errNotPdf', { f: f.name }));
      try { cur = await loadPdf(f); } catch (e) { return ui.err(e.userMsg); }
      ui.say(''); head.replaceChildren(h('span', { class: 'fmeta' }, h('strong', { text: f.name }), h('small', { text: t('pages', { n: cur.pages }) + ' · ' + size(f.size) })));
      pages = [...Array(cur.pages).keys()].map((i) => ({ i, rot: 0, del: false, canvas: null }));
      ui.show(true); draw(); thumbs();
    } });
    const head = h('div', { class: 'fhead' });
    const hint = h('p', { class: 'hint', text: t(mode + 'Hint') });
    const tools = mode === 'rotate' ? h('div', { class: 'bar' },
      h('button', { type: 'button', class: 'btn ghost', onclick: () => { pages.forEach((p) => p.rot -= 90); draw(); } }, icon('left'), t('rotateAllLeft')),
      h('button', { type: 'button', class: 'btn ghost', onclick: () => { pages.forEach((p) => p.rot += 90); draw(); } }, icon('right'), t('rotateAllRight'))) : null;
    ui.work.append(...[head, hint, tools, grid, counter, actions(resetBtn(), btn)].filter(Boolean));

    async function thumbs() {
      pjs = await openPdfJs(cur.bytes);
      for (const p of [...pages]) {
        const page = await pjs.getPage(p.i + 1); const vp = page.getViewport({ scale: 1 });
        p.canvas = await renderPage(page, Math.min(2, 220 / Math.max(vp.width, vp.height)) * (window.devicePixelRatio > 1 ? 1.5 : 1));
        p.canvas.className = 'thumb';
        const slot = grid.querySelector(`[data-i="${p.i}"] .pv`); if (slot) { slot.replaceChildren(p.canvas); apply(slot.parentElement, p); }
        page.cleanup();
      }
    }
    function apply(card, p) {
      if (p.canvas) p.canvas.style.transform = `rotate(${p.rot}deg)`;
      card.classList.toggle('del', p.del);
      card.querySelector('.pv').classList.toggle('side', Math.abs(p.rot / 90) % 2 === 1);
    }
    function draw() {
      grid.replaceChildren(...pages.map((p, k) => {
        const pv = h('div', { class: 'pv' }, p.canvas || h('span', { class: 'ph' }));
        const card = h('div', { class: 'pcard', 'data-i': p.i, 'data-k': k }, pv, h('span', { class: 'pno', text: String(p.i + 1) }));
        const b = h('div', { class: 'pbtns' });
        if (mode !== 'delete') {
          b.append(iconBtn('left', t('rotateLeft'), (e) => { e.stopPropagation(); p.rot -= 90; apply(card, p); }),
            iconBtn('right', t('rotateRight'), (e) => { e.stopPropagation(); p.rot += 90; apply(card, p); }));
        }
        if (mode === 'organize') b.append(iconBtn('x', t('remove'), (e) => { e.stopPropagation(); if (pages.length > 1) { pages.splice(pages.indexOf(p), 1); draw(); } else ui.err(t('errDeleteAll')); }));
        card.append(b);
        if (mode === 'rotate') pv.onclick = () => { p.rot += 90; apply(card, p); };
        if (mode === 'delete') {
          card.append(h('span', { class: 'pmark', text: t('deleteMark') }));
          card.tabIndex = 0; card.setAttribute('role', 'button');
          const toggle = () => { p.del = !p.del; apply(card, p); count(); };
          card.onclick = toggle; card.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } };
        }
        if (mode === 'organize') dragify(card);
        apply(card, p);
        return card;
      }));
      count();
    }
    function count() {
      const n = pages.filter((p) => p.del).length;
      counter.textContent = mode === 'delete' && n ? t('deleteCount', { n }) : '';
    }
    /* pointer-based reordering so it also works with touch (long press) */
    let drag = null;
    function dragify(card) {
      card.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button') || e.button > 0) return;
        const st = { card, id: e.pointerId, x: e.clientX, y: e.clientY, on: false, timer: 0 };
        const begin = () => { st.on = true; card.classList.add('lift'); card.setPointerCapture(st.id); drag = st; };
        if (e.pointerType === 'mouse') st.mouse = true; else st.timer = setTimeout(begin, 320);
        const move = (ev) => {
          if (ev.pointerId !== st.id) return;
          const dx = ev.clientX - st.x, dy = ev.clientY - st.y;
          if (!st.on) { if (st.mouse && Math.hypot(dx, dy) > 6) begin(); else if (!st.mouse && Math.hypot(dx, dy) > 10) { clearTimeout(st.timer); end(); } return; }
          card.style.transform = `translate(${dx}px,${dy}px) scale(1.04)`;
          card.style.pointerEvents = 'none';
          const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.pcard');
          card.style.pointerEvents = '';
          if (over && over !== card && over.parentElement === grid) {
            const from = pages.findIndex((p) => String(p.i) === card.dataset.i), to = pages.findIndex((p) => String(p.i) === over.dataset.i);
            pages.splice(to, 0, pages.splice(from, 1)[0]);
            const r0 = card.getBoundingClientRect();
            if (from < to) over.after(card); else over.before(card);
            const r1 = card.getBoundingClientRect(); st.x += r1.left - r0.left; st.y += r1.top - r0.top;
            card.style.transform = `translate(${ev.clientX - st.x}px,${ev.clientY - st.y}px) scale(1.04)`;
          }
        };
        const end = () => {
          clearTimeout(st.timer); card.classList.remove('lift'); card.style.transform = '';
          window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
          if (st.on) { drag = null; [...grid.children].forEach((c, k) => { c.dataset.k = k; }); }
        };
        window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
      });
    }
    grid.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
    grid.addEventListener('contextmenu', (e) => { if (mode === 'organize') e.preventDefault(); });

    btn.onclick = () => ui.busy(btn, async () => {
      const keep = pages.filter((p) => !p.del);
      if (!keep.length) throw userError(t('errDeleteAll'));
      const { PDFDocument, degrees } = await pdfLib();
      const out = await PDFDocument.create();
      const copied = await out.copyPages(cur.doc, keep.map((p) => p.i));
      copied.forEach((pg, k) => {
        const rot = keep[k].rot;
        if (rot % 360) pg.setRotation(degrees((((pg.getRotation().angle + rot) % 360) + 360) % 360));
        out.addPage(pg);
      });
      const bytes = await out.save();
      download(pdfBlob(bytes), baseName(cur.file.name) + '-edited.pdf');
      ui.say(t('resultSize', { b: size(bytes.length) }), 'good');
    });
  }

  /* ---------- images to PDF ---------- */
  function jpegOrientation(u8) {
    if (u8[0] !== 0xFF || u8[1] !== 0xD8) return 1;
    let i = 2;
    while (i + 4 < u8.length) {
      if (u8[i] !== 0xFF) return 1;
      const marker = u8[i + 1], len = (u8[i + 2] << 8) | u8[i + 3];
      if (marker === 0xE1 && u8[i + 4] === 0x45 && u8[i + 5] === 0x78) { // "Exif"
        const s = i + 10; const le = u8[s] === 0x49;
        const r16 = (o) => le ? u8[o] | (u8[o + 1] << 8) : (u8[o] << 8) | u8[o + 1];
        const r32 = (o) => le ? (u8[o] | (u8[o + 1] << 8) | (u8[o + 2] << 16) | (u8[o + 3] << 24)) >>> 0 : ((u8[o] << 24) | (u8[o + 1] << 16) | (u8[o + 2] << 8) | u8[o + 3]) >>> 0;
        const ifd = s + r32(s + 4); const n = r16(ifd);
        for (let k = 0; k < n; k++) { const e = ifd + 2 + k * 12; if (r16(e) === 0x0112) return r16(e + 8); }
        return 1;
      }
      if (marker === 0xDA) return 1;
      i += 2 + len;
    }
    return 1;
  }
  async function loadImage(file) {
    if (!isImg(file)) throw userError(t('errNotImage', { f: file.name }));
    const bytes = await readBytes(file);
    let bmp;
    try { bmp = await createImageBitmap(new Blob([bytes], { type: file.type || 'image/*' })); }
    catch { throw userError(t('errNotImage', { f: file.name })); }
    return { file, bytes, bmp, w: bmp.width, h: bmp.height };
  }
  function thumbOf(bmp, max = 96) {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = h('canvas', { class: 'fthumb' }); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c;
  }
  function bmpCanvas(bmp, w = bmp.width, hgt = bmp.height, white = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = hgt;
    const x = c.getContext('2d'); if (white) { x.fillStyle = '#fff'; x.fillRect(0, 0, w, hgt); }
    x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, hgt); return c;
  }

  function jpgToPdf() {
    const items = [];
    const ui = shell({ accept: 'image/*', multiple: true, onFiles: add });
    const sizeSel = select([['a4', t('sizeA4')], ['letter', t('sizeLetter')], ['fit', t('sizeFit')]], 'a4');
    const marginSel = select([['0', t('marginNone')], ['20', t('marginSmall')], ['40', t('marginLarge')]], '20');
    const btn = h('button', { type: 'button', class: 'btn primary', text: t('toPdfBtn') });
    const list = fileList(items, (it) => h('span', { class: 'fmeta img' }, thumbOf(it.bmp),
      h('span', {}, h('strong', { text: it.file.name }), h('small', { text: `${it.w} × ${it.h} · ${size(it.file.size)}` }))), update);
    const more = h('button', { type: 'button', class: 'btn ghost', onclick: () => ui.pick() }, icon('plus'), t('addMore'));
    ui.work.append(list.el, h('div', { class: 'opts' }, field(t('pageSize'), sizeSel), field(t('margin'), marginSel)), actions(more, btn));
    function update() { ui.show(items.length > 0); }
    async function add(files) {
      ui.say('');
      const bad = [];
      for (const f of files) { try { items.push(await loadImage(f)); } catch (e) { bad.push(e.userMsg || t('errFailed')); } }
      list.draw(); update(); if (bad.length) ui.err(bad.join('\n'));
    }
    btn.onclick = () => ui.busy(btn, async () => {
      const { PDFDocument } = await pdfLib(); const out = await PDFDocument.create();
      const m = +marginSel.value;
      for (const it of items) {
        let img;
        const jpeg = /jpe?g/i.test(it.file.type) || /\.jpe?g$/i.test(it.file.name);
        const png = /png/i.test(it.file.type) || /\.png$/i.test(it.file.name);
        try {
          if (jpeg && jpegOrientation(it.bytes) === 1) img = await out.embedJpg(it.bytes);
          else if (png) img = await out.embedPng(it.bytes);
        } catch { img = null; }
        if (!img) img = await out.embedJpg(new Uint8Array(await (await canvasBlob(bmpCanvas(it.bmp), 'image/jpeg', 0.92)).arrayBuffer()));
        const iw = it.w * 0.75, ih = it.h * 0.75;
        let pw, ph;
        if (sizeSel.value === 'fit') { pw = iw + 2 * m; ph = ih + 2 * m; }
        else { [pw, ph] = sizeSel.value === 'a4' ? [595.28, 841.89] : [612, 792]; if (it.w > it.h) [pw, ph] = [ph, pw]; }
        const k = Math.min((pw - 2 * m) / iw, (ph - 2 * m) / ih, sizeSel.value === 'fit' ? 1 : Infinity);
        const w = iw * k, hh = ih * k;
        out.addPage([pw, ph]).drawImage(img, { x: (pw - w) / 2, y: (ph - hh) / 2, width: w, height: hh });
        await sleep();
      }
      const bytes = await out.save();
      download(pdfBlob(bytes), items.length === 1 ? baseName(items[0].file.name) + '.pdf' : 'images.pdf');
      ui.say(t('resultSize', { b: size(bytes.length) }), 'good');
    });
  }

  /* ================================================================== */
  /*  Image tools                                                        */
  /* ================================================================== */
  function imageTool(kind) {
    const items = [];
    const ui = shell({ accept: 'image/*', multiple: true, onFiles: add });
    const opts = h('div', { class: 'opts' });
    let read;
    if (kind === 'compress') {
      const q = h('input', { type: 'range', min: '10', max: '95', step: '5', value: '75' });
      const qv = h('output', { text: '75' }); q.oninput = () => { qv.textContent = q.value; };
      const fmt = select([['same', t('imgSame')], ['jpeg', 'JPG'], ['webp', 'WebP'], ['png', 'PNG']], 'same');
      const maxw = select([['0', t('imgNoLimit')], ['3840', '3840 px'], ['2560', '2560 px'], ['1920', '1920 px'], ['1280', '1280 px'], ['800', '800 px']], '0');
      opts.append(h('label', { class: 'field' }, h('span', {}, t('imgQuality') + ' ', qv), q), field(t('imgFormat'), fmt), field(t('imgMaxWidth'), maxw));
      read = (it) => {
        let w = it.w, hh = it.h; const mw = +maxw.value;
        if (mw && w > mw) { hh = Math.round(hh * mw / w); w = mw; }
        return { w, h: hh, type: fmt.value === 'same' ? null : fmt.value, q: q.value / 100, suffix: '' };
      };
    } else {
      const by = select([['pct', t('resizePercent')], ['px', t('resizePixels')]], 'pct');
      const pct = h('input', { type: 'number', min: '1', max: '1000', value: '50' });
      const w = h('input', { type: 'number', min: '1', placeholder: 'auto' });
      const hh = h('input', { type: 'number', min: '1', placeholder: 'auto' });
      const keep = h('input', { type: 'checkbox', checked: true });
      const fPct = field('%', pct), fW = field(t('resizeWidth'), w), fH = field(t('resizeHeight'), hh);
      const fKeep = h('label', { class: 'check' }, keep, h('span', { text: t('resizeKeep') }));
      const sync = () => { const px = by.value === 'px'; fPct.hidden = px; fW.hidden = fH.hidden = fKeep.hidden = !px; };
      by.onchange = sync; sync();
      w.oninput = () => { if (keep.checked && items[0] && w.value) hh.value = Math.round(w.value * items[0].h / items[0].w); };
      hh.oninput = () => { if (keep.checked && items[0] && hh.value) w.value = Math.round(hh.value * items[0].w / items[0].h); };
      opts.append(field(t('resizeBy'), by), fPct, fW, fH, fKeep);
      read = (it) => {
        let W, H;
        if (by.value === 'pct') { const k = Math.max(1, +pct.value || 100) / 100; W = it.w * k; H = it.h * k; }
        else {
          const ww = +w.value || 0, hv = +hh.value || 0;
          if (keep.checked) { if (ww) { W = ww; H = it.h * ww / it.w; } else if (hv) { H = hv; W = it.w * hv / it.h; } else { W = it.w; H = it.h; } }
          else { W = ww || it.w; H = hv || it.h; }
        }
        W = Math.max(1, Math.round(W)); H = Math.max(1, Math.round(H));
        return { w: W, h: H, type: null, q: 0.9, suffix: `-${W}x${H}` };
      };
    }
    const btn = h('button', { type: 'button', class: 'btn primary', text: kind === 'compress' ? t('imgCompressBtn') : t('resizeBtn') });
    const list = fileList(items, (it) => h('span', { class: 'fmeta img' }, thumbOf(it.bmp),
      h('span', {}, h('strong', { text: it.file.name }), h('small', { text: `${it.w} × ${it.h} · ${size(it.file.size)}` + (it.res ? ` → ${it.res}` : '') }))), update);
    const more = h('button', { type: 'button', class: 'btn ghost', onclick: () => ui.pick() }, icon('plus'), t('addMore'));
    ui.work.append(list.el, opts, actions(more, btn));
    function update() { ui.show(items.length > 0); }
    async function add(files) {
      ui.say('');
      const bad = [];
      for (const f of files) { try { items.push(await loadImage(f)); } catch (e) { bad.push(e.userMsg || t('errFailed')); } }
      list.draw(); update(); if (bad.length) ui.err(bad.join('\n'));
    }
    const MIME = { jpeg: 'image/jpeg', webp: 'image/webp', png: 'image/png' };
    const EXT = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };
    btn.onclick = () => ui.busy(btn, async () => {
      const outs = []; let before = 0, after = 0;
      for (const it of items) {
        const o = read(it);
        const origType = /png|gif|bmp/i.test(it.file.type) ? 'image/png' : /webp/i.test(it.file.type) ? 'image/webp' : 'image/jpeg';
        let type = o.type ? MIME[o.type] : origType;
        const c = bmpCanvas(it.bmp, o.w, o.h, type === 'image/jpeg');
        let blob = await canvasBlob(c, type, type === 'image/png' ? undefined : o.q);
        if (blob.type !== type) { type = 'image/jpeg'; blob = await canvasBlob(bmpCanvas(it.bmp, o.w, o.h, true), type, o.q); }
        c.width = c.height = 0;
        let name = `${baseName(it.file.name)}${o.suffix}.${EXT[type]}`;
        const sameAsOrig = kind === 'compress' && o.w === it.w && o.h === it.h && type === (it.file.type || origType);
        if (kind === 'compress' && blob.size >= it.file.size && sameAsOrig) { blob = it.file; name = it.file.name; it.res = t('keptOriginal'); }
        else it.res = `${o.w} × ${o.h} · ${size(blob.size)}`;
        before += it.file.size; after += blob.size;
        outs.push({ name, blob });
        await sleep();
      }
      list.draw();
      await deliver(outs, kind === 'compress' ? 'compressed-images.zip' : 'resized-images.zip');
      ui.say(after < before ? t('resultSmaller', { a: size(before), b: size(after), p: Math.round((1 - after / before) * 100) }) : t('resultSize', { b: size(after) }), 'good');
    });
  }

  /* ================================================================== */
  /*  QR code generator                                                  */
  /* ================================================================== */
  /* what is typed decides the direction (a web address on an Arabic page, Persian on an English one); the placeholder keeps the page's */
  function ownDir(el) { const f = () => { if (el.value) el.dir = 'auto'; else el.removeAttribute('dir'); }; el.addEventListener('input', f); setTimeout(f); }
  function qrTool() {
    const type = select([['text', t('qrText')], ['wifi', t('qrWifi')], ['email', t('qrEmail')], ['tel', t('qrPhone')]], 'text');
    const inp = (attrs) => h('input', Object.assign({ type: 'text' }, attrs));
    const text = h('textarea', { rows: '3', placeholder: t('qrContentPh') });
    const ssid = inp({}), pass = inp({ autocomplete: 'off' }), sec = select([['WPA', 'WPA/WPA2/WPA3'], ['WEP', 'WEP'], ['nopass', t('qrOpen')]], 'WPA');
    const hidden = h('input', { type: 'checkbox' });
    const mail = inp({ type: 'email', placeholder: 'name@example.com' }), subj = inp({}), body = h('textarea', { rows: '2' });
    const tel = inp({ type: 'tel', placeholder: '+1 555 123 4567' });
    [text, ssid, subj, body].forEach(ownDir);
    [pass, mail, tel].forEach((e) => { e.dir = 'ltr'; });
    const groups = {
      text: [field(t('qrContent'), text)],
      wifi: [field(t('qrSsid'), ssid), field(t('qrPass'), pass), field(t('qrSecurity'), sec), h('label', { class: 'check' }, hidden, h('span', { text: t('qrHidden') }))],
      email: [field(t('qrEmailTo'), mail), field(t('qrSubject'), subj), field(t('qrBody'), body)],
      tel: [field(t('qrPhoneNum'), tel)],
    };
    const fg = h('input', { type: 'color', value: '#111111' }), bg = h('input', { type: 'color', value: '#ffffff' });
    const ec = select([['1', t('qrEcL')], ['0', t('qrEcM')], ['3', t('qrEcQ')], ['2', t('qrEcH')]], '0');
    const px = select([['512', '512 px'], ['1024', '1024 px'], ['2048', '2048 px']], '1024');
    const inputs = h('div', { class: 'opts col' });
    const style = h('div', { class: 'opts' }, field(t('qrColor'), fg), field(t('qrBg'), bg), field(t('qrEc'), ec), field(t('qrSize'), px));
    const canvas = h('canvas', { class: 'qr', width: '320', height: '320', role: 'img', 'aria-label': 'QR' });
    const msg = h('div', { class: 'msg', role: 'status', 'aria-live': 'polite' });
    const bPng = h('button', { type: 'button', class: 'btn primary' }, icon('dl'), t('qrPng'));
    const bSvg = h('button', { type: 'button', class: 'btn ghost' }, icon('dl'), t('qrSvg'));
    root.replaceChildren(h('div', { class: 'qr-wrap' },
      h('div', { class: 'qr-form' }, field(t('qrType'), type), inputs, style),
      h('div', { class: 'qr-out' }, h('div', { class: 'qr-frame' }, canvas), msg, actions(bPng, bSvg))));
    const esc = (s) => s.replace(/([\\;,:"])/g, '\\$1');
    function payload() {
      switch (type.value) {
        case 'wifi': return ssid.value ? `WIFI:T:${sec.value};S:${esc(ssid.value)};${sec.value === 'nopass' ? '' : `P:${esc(pass.value)};`}${hidden.checked ? 'H:true;' : ''};` : '';
        case 'email': {
          if (!mail.value.trim()) return '';
          const q = [subj.value && 'subject=' + encodeURIComponent(subj.value), body.value && 'body=' + encodeURIComponent(body.value)].filter(Boolean).join('&');
          return 'mailto:' + mail.value.trim() + (q ? '?' + q : '');
        }
        case 'tel': return tel.value.trim() ? 'tel:' + tel.value.replace(/[^\d+]/g, '') : '';
        default: return text.value.trim();
      }
    }
    let matrix = null, n = 0;
    let shown = '';
    async function render() {
      if (shown !== type.value) { shown = type.value; inputs.replaceChildren(...groups[shown]); } // swapping on every key would drop the focus
      await loadScript(LIB + 'toqr.js');
      const data = payload();
      const ctx = canvas.getContext('2d');
      if (!data) { matrix = null; ctx.clearRect(0, 0, canvas.width, canvas.height); msg.className = 'msg'; msg.textContent = t('qrEmpty'); bPng.disabled = bSvg.disabled = true; return; }
      try { matrix = window.toQR(data, +ec.value); } catch { matrix = null; }
      if (!matrix) { msg.className = 'msg bad'; msg.textContent = t('qrTooLong'); bPng.disabled = bSvg.disabled = true; ctx.clearRect(0, 0, canvas.width, canvas.height); return; }
      n = Math.round(Math.sqrt(matrix.length)); msg.textContent = ''; msg.className = 'msg'; bPng.disabled = bSvg.disabled = false;
      paint(canvas, 320);
    }
    function paint(c, sizePx) {
      const q = 4, total = n + 2 * q, k = sizePx / total;
      c.width = c.height = sizePx; const x = c.getContext('2d');
      x.fillStyle = bg.value; x.fillRect(0, 0, sizePx, sizePx); x.fillStyle = fg.value;
      for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (matrix[r * n + col] & 1)
        x.fillRect(Math.floor((col + q) * k), Math.floor((r + q) * k), Math.ceil(k), Math.ceil(k));
    }
    bPng.onclick = async () => { if (!matrix) return; const c = document.createElement('canvas'); paint(c, +px.value); download(await canvasBlob(c, 'image/png'), 'qr-code.png'); };
    bSvg.onclick = () => {
      if (!matrix) return; const q = 4, total = n + 2 * q; let d = '';
      for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (matrix[r * n + col] & 1) d += `M${col + q} ${r + q}h1v1h-1z`;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${bg.value}"/><path fill="${fg.value}" d="${d}"/></svg>`;
      download(new Blob([svg], { type: 'image/svg+xml' }), 'qr-code.svg');
    };
    for (const el of [type, text, ssid, pass, sec, hidden, mail, subj, body, tel, fg, bg, ec]) el.addEventListener('input', render);
    type.addEventListener('change', render);
    text.value = 'https://avoraapps.com/'; render();
  }

  /* ================================================================== */
  /*  Word counter                                                       */
  /* ================================================================== */
  function wordCounter() {
    const ta = h('textarea', { class: 'wc-text', rows: '12', placeholder: t('wcPlaceholder'), spellcheck: 'true', 'aria-label': t('wcPlaceholder') });
    ownDir(ta);
    const stat = (k) => { const v = h('strong', { text: '0' }); return [h('div', { class: 'stat' }, v, h('span', { text: t(k) })), v]; };
    const keys = ['wcWords', 'wcChars', 'wcCharsNoSpace', 'wcSentences', 'wcParagraphs', 'wcReading', 'wcSpeaking'];
    const S = Object.fromEntries(keys.map((k) => [k, stat(k)]));
    const top = h('ol', { class: 'wc-top' });
    const copy = h('button', { type: 'button', class: 'btn ghost', text: t('wcCopy') });
    const clear = h('button', { type: 'button', class: 'btn ghost', text: t('wcClear') });
    root.replaceChildren(h('div', { class: 'wc' }, ta, h('div', { class: 'stats' }, keys.map((k) => S[k][0])), actions(clear, copy),
      h('div', { class: 'wc-topbox' }, h('h3', { text: t('wcTop') }), top)));
    const seg = (g) => { try { return new Intl.Segmenter(LANG, { granularity: g }); } catch { return null; } };
    const W = seg('word'), Sn = seg('sentence');
    const dur = (words, wpm) => { const s = Math.round(words / wpm * 60); return s < 60 ? t('wcSec', { n: s }) : t('wcMin', { n: nf(Math.ceil(s / 60)) }); };
    const STOP = new Set('the and for that with this from are was were you your our have has not but they his her its will can all any into than then there their what when which who why how also just more most such only very a an to of in on at by or as is it be we he she i'.split(' '));
    let raf = 0;
    function update() {
      const s = ta.value; let words = [];
      if (W) { for (const x of W.segment(s)) if (x.isWordLike) words.push(x.segment); } else words = s.match(/[\p{L}\p{N}'’-]+/gu) || [];
      const sentences = Sn ? [...Sn.segment(s)].filter((x) => /[\p{L}\p{N}]/u.test(x.segment)).length : (s.match(/[^.!?。！？]+[.!?。！？]*/g) || []).filter((x) => x.trim()).length;
      S.wcWords[1].textContent = nf(words.length);
      S.wcChars[1].textContent = nf([...s].length);
      S.wcCharsNoSpace[1].textContent = nf([...s.replace(/\s/g, '')].length);
      S.wcSentences[1].textContent = nf(sentences);
      S.wcParagraphs[1].textContent = nf(s.split(/\n+/).filter((p) => p.trim()).length);
      S.wcReading[1].textContent = dur(words.length, 230);
      S.wcSpeaking[1].textContent = dur(words.length, 130);
      const freq = new Map();
      for (const w of words) { const k = w.toLocaleLowerCase(LANG); if (/^\p{N}+$/u.test(k) || STOP.has(k) || (/^[a-z]+$/.test(k) && k.length < 3)) continue; freq.set(k, (freq.get(k) || 0) + 1); }
      top.replaceChildren(...[...freq].sort((a, b) => b[1] - a[1]).slice(0, 10).filter(([, c]) => c > 1).map(([w, c]) => h('li', {}, h('span', { text: w }), h('b', { text: nf(c) }))));
    }
    ta.addEventListener('input', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); });
    clear.onclick = () => { ta.value = ''; update(); ta.focus(); };
    copy.onclick = async () => { try { await navigator.clipboard.writeText(ta.value); copy.textContent = t('wcCopied'); setTimeout(() => { copy.textContent = t('wcCopy'); }, 1500); } catch { ta.select(); } };
    update();
  }

  /* ================================================================== */
  /*  Passport photo maker                                               */
  /* ================================================================== */
  // w, h in mm; head = crown-to-chin height as a share of the photo height; top = gap above the crown.
  const PP = [
    { id: 'eu', w: 35, h: 45, head: 33 / 45, top: 5 / 45, regions: ['EU', 'GB', 'JP', 'KR', 'TW', 'AU', 'RU'] },
    { id: 'us', w: 50.8, h: 50.8, head: 30 / 50.8, top: 7 / 50.8, inch: '2 × 2 in', regions: ['US'] },
    { id: 'in', w: 35, h: 45, head: 36.5 / 45, top: 4 / 45, regions: ['IN'] },
    { id: 'tr', w: 50, h: 60, head: 34 / 60, top: 10 / 60, regions: ['TR'] },
    { id: 'cn', w: 33, h: 48, head: 30 / 48, top: 4 / 48, regions: ['CN'] },
    { id: 'ca', w: 50, h: 70, head: 34 / 70, top: 12 / 70, regions: ['CA'] },
    { id: 'hk', w: 40, h: 50, head: 34 / 50, top: 6 / 50, regions: ['HK'] },
    { id: 'my', w: 35, h: 50, head: 0.62, top: 0.12, regions: ['MY'] },
    { id: '40x60', w: 40, h: 60, head: 0.6, top: 0.12, regions: ['VN'] },
    { id: '30x40', w: 30, h: 40, head: 0.72, top: 0.09 },
  ];
  // first choice: the size of the visitor's country if the browser names one, else the page language
  const ppStart = () => {
    const reg = (navigator.language || '').split('-').pop().toUpperCase();
    const own = PP.find((p) => p.regions && p.regions.includes(reg));
    return own ? own.id : { tr: 'tr', zh: 'cn', hi: 'in' }[LANG] || 'eu';
  };
  function passportPhoto() {
    const ui = shell({ accept: 'image/*', multiple: false, onFiles: async ([f]) => {
      ui.say('');
      try { img = await loadImage(f); } catch (e) { ui.err(e.userMsg || t('errFailed')); return; }
      img.orig = img.bmp; fit(); ui.show(true); draw();
      if (whiteBg.checked) applyBg();
    } });
    let img = null, ox = 0, oy = 0, rot = 0;
    const regionName = (() => { try { const d = new Intl.DisplayNames([LANG], { type: 'region' }); return (r) => d.of(r) || r; } catch { return (r) => r; } })();
    const mm = (v) => nf(v, 1);
    const listFmt = (xs) => xs.join({ ar: '، ', fa: '، ', zh: '、' }[LANG] || ', ');
    const preset = select(PP.map((p) => [p.id, `${p.inch || `${mm(p.w)} × ${mm(p.h)} mm`}${p.regions ? ' · ' + listFmt(p.regions.map(regionName)) : ''}`]), ppStart());
    const sheet = select([['10x15', t('ppSheet10x15')], ['a4', t('ppSheetA4')]], '10x15');
    const zoomIn = h('input', { type: 'range', min: '0', max: '100', step: '1', value: '0', 'aria-label': t('ppZoom') });
    const rotIn = h('input', { type: 'range', min: '-15', max: '15', step: '0.5', value: '0', 'aria-label': t('ppRotate') });
    const stage = h('canvas', { class: 'pp-stage', role: 'img', 'aria-label': t('ppHint') });
    const hint = h('p', { class: 'hint', text: t('ppHint') });
    const bPhoto = h('button', { type: 'button', class: 'btn primary' }, icon('dl'), t('ppPhotoBtn'));
    const bSheet = h('button', { type: 'button', class: 'btn ghost' }, icon('dl'), t('ppSheetBtn'));
    const again = h('button', { type: 'button', class: 'btn ghost', onclick: () => ui.pick(), text: t('startOver') });
    const note = h('p', { class: 'hint pp-note', text: t('ppCheck') });
    const whiteBg = h('input', { type: 'checkbox' });
    const fWhite = h('label', { class: 'check' }, whiteBg, h('span', { text: t('ppWhiteBg') }));
    ui.work.append(h('div', { class: 'pp' },
      h('div', { class: 'pp-view' }, stage, hint),
      h('div', { class: 'pp-side' },
        h('div', { class: 'opts col' }, field(t('ppSize'), preset), field(t('ppZoom'), zoomIn), field(t('ppRotate'), rotIn), fWhite, field(t('ppSheet'), sheet)),
        note, actions(again, bSheet, bPhoto))));
    const P = () => PP.find((p) => p.id === preset.value);
    // The photo frame is drawn in "frame units": 1 = photo height.
    const base = () => { const p = P(); return Math.max(p.w / p.h / img.w, 1 / img.h); };  // smallest scale that covers the frame
    const scale = () => base() * (1 + 3 * zoomIn.value / 100);
    function fit() { zoomIn.value = '0'; rotIn.value = '0'; rot = 0; ox = 0; oy = 0; clamp(); }
    function clamp() { // keep the frame covered
      const p = P(), s = scale(), a = Math.abs(rot) * Math.PI / 180;
      const iw = img.w * s * Math.cos(a) - img.h * s * Math.sin(a), ih = img.h * s * Math.cos(a) - img.w * s * Math.sin(a);
      const mx = Math.max(0, (iw - p.w / p.h) / 2), my = Math.max(0, (ih - 1) / 2);
      ox = Math.min(mx, Math.max(-mx, ox)); oy = Math.min(my, Math.max(-my, oy));
    }
    function paint(ctx, W, H) { // W×H pixels = the photo frame
      const p = P(), s = scale() * H;
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(W / 2 + ox * H, H / 2 + oy * H); ctx.rotate(rot * Math.PI / 180);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img.bmp, -img.w * s / 2, -img.h * s / 2, img.w * s, img.h * s);
      ctx.restore();
      return p;
    }
    function draw() {
      if (!img) return;
      const p = P(), box = Math.min(stage.parentElement.clientWidth || 360, 420);
      const H = Math.round(Math.min(box * p.h / p.w, 460)), W = Math.round(H * p.w / p.h), d = devicePixelRatio || 1;
      stage.width = W * d; stage.height = H * d; stage.style.width = W + 'px'; stage.style.height = H + 'px';
      const ctx = stage.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0);
      paint(ctx, W, H);
      // guide: head oval and the crown / chin lines (not part of the photo)
      const top = p.top * H, head = p.head * H, cx = W / 2, rx = head * 0.37;
      ctx.save(); ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]); ctx.strokeStyle = 'rgba(242,180,90,.95)';
      ctx.beginPath(); ctx.ellipse(cx, top + head / 2, rx, head / 2, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]); ctx.strokeStyle = 'rgba(242,180,90,.6)';
      for (const y of [top, top + head]) { ctx.beginPath(); ctx.moveTo(cx - rx * 1.6, y); ctx.lineTo(cx + rx * 1.6, y); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(cx, top + head * 0.1); ctx.lineTo(cx, top + head * 0.9); ctx.globalAlpha = 0.35; ctx.stroke();
      ctx.restore();
    }
    // drag to move, wheel / pinch to zoom
    const pts = new Map(); let pinch = 0;
    stage.addEventListener('pointerdown', (e) => { stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); e.preventDefault(); });
    stage.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId) || !img) return;
      const [px, py] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]; const dd = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) zoomIn.value = String(Math.min(100, Math.max(0, +zoomIn.value + (dd - pinch) / 3)));
        pinch = dd;
      } else { const H = stage.clientHeight; ox += (e.clientX - px) / H; oy += (e.clientY - py) / H; }
      clamp(); draw();
    });
    const up = (e) => { pts.delete(e.pointerId); pinch = 0; };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', (e) => { if (!img) return; e.preventDefault(); zoomIn.value = String(Math.min(100, Math.max(0, +zoomIn.value - Math.sign(e.deltaY) * 4))); clamp(); draw(); }, { passive: false });
    stage.tabIndex = 0;
    stage.addEventListener('keydown', (e) => {
      const st = 0.01, k = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
      if (k) { e.preventDefault(); ox += k[0]; oy += k[1]; clamp(); draw(); }
      else if (e.key === '+' || e.key === '-') { zoomIn.value = String(Math.min(100, Math.max(0, +zoomIn.value + (e.key === '+' ? 4 : -4)))); clamp(); draw(); }
    });
    zoomIn.oninput = () => { clamp(); draw(); };
    rotIn.oninput = () => { rot = +rotIn.value; clamp(); draw(); };
    preset.onchange = () => { clamp(); draw(); };
    addEventListener('resize', () => draw());
    // white background: the AI cuts the person out; paint() puts every photo on white
    async function applyBg() {
      const it = img; whiteBg.disabled = true; stage.classList.add('dim');
      try {
        it.cut ||= cutout(it.orig, await matte(it.orig, (m) => { if (it === img) ui.say(m); }));
        if (it === img && whiteBg.checked) { it.bmp = it.cut; ui.say(''); }
      } catch (e) { if (it === img) { whiteBg.checked = false; ui.err(e.userMsg || t('aiFailed')); } }
      whiteBg.disabled = false; stage.classList.remove('dim'); draw();
    }
    whiteBg.onchange = () => { if (!img) return; if (whiteBg.checked) applyBg(); else { img.bmp = img.orig; ui.say(''); draw(); } };
    const DPI = 600;
    function photoCanvas(dpi) {
      const p = P(), c = document.createElement('canvas');
      c.width = Math.round(p.w / 25.4 * dpi); c.height = Math.round(p.h / 25.4 * dpi);
      paint(c.getContext('2d'), c.width, c.height); return c;
    }
    const fname = (x) => `${baseName(img.file.name)}-${x}.jpg`;
    bPhoto.onclick = () => ui.busy(bPhoto, async () => {
      const p = P(), c = photoCanvas(DPI);
      download(await jpegDpi(await canvasBlob(c, 'image/jpeg', 0.95), DPI), fname(`${p.w}x${p.h}mm`));
      ui.say(`${c.width} × ${c.height} px · ${DPI} dpi`, 'good');
    });
    bSheet.onclick = () => ui.busy(bSheet, async () => {
      // 10 × 15 cm prints are 4 × 6 in; photo labs print edge to edge, so the photos sit side by side with thin cut lines.
      const a4 = sheet.value === 'a4', p = P(), dpi = 300, gap = a4 ? 2 : 0, margin = a4 ? 5 : 0, px = (v) => Math.round(v / 25.4 * dpi);
      const fitN = (sw, sh) => [Math.max(1, Math.floor((sw - 2 * margin + gap) / (p.w + gap))), Math.max(1, Math.floor((sh - 2 * margin + gap) / (p.h + gap)))];
      const [A, B] = a4 ? [210, 297] : [101.6, 152.4];
      const portrait = fitN(A, B), landscape = fitN(B, A);
      const [SW, SH, cols, rows] = portrait[0] * portrait[1] >= landscape[0] * landscape[1] ? [A, B, ...portrait] : [B, A, ...landscape];
      const c = document.createElement('canvas'); c.width = px(SW); c.height = px(SH);
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      const one = photoCanvas(dpi);
      const x0 = (SW - cols * p.w - (cols - 1) * gap) / 2, y0 = (SH - rows * p.h - (rows - 1) * gap) / 2;
      ctx.strokeStyle = '#c8c8c8'; ctx.lineWidth = 1;
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
        const x = px(x0 + k * (p.w + gap)), y = px(y0 + r * (p.h + gap));
        ctx.drawImage(one, x, y, one.width, one.height); ctx.strokeRect(x + 0.5, y + 0.5, one.width - 1, one.height - 1);
      }
      download(await jpegDpi(await canvasBlob(c, 'image/jpeg', 0.95), dpi), fname(sheet.value === 'a4' ? 'A4' : '10x15cm'));
      ui.say(t('ppCopies', { n: rows * cols }), 'good');
    });
  }

  /* ================================================================== */
  /*  AI tools: open-source models run on the device (ONNX Runtime Web)  */
  /* ================================================================== */
  const AI = '/tools/ai/';
  // [file, MB, may use WebGPU] — MODNet gives wrong masks on the WebGPU backend, so it always runs on the CPU
  const MODELS = { matte: ['modnet.onnx', 26, false], sharp: ['esrgan-x4.onnx', 5, true], smooth: ['esrgan-x4-dn.onnx', 5, true] };
  let ortP = null; const sessions = {};
  async function hasGpu() {
    try { return !!(navigator.gpu && await navigator.gpu.requestAdapter()); } catch { return false; }
  }
  function ortLoad() { // the WebGPU build is bigger, so only browsers with a usable GPU get it
    return (ortP ||= (async () => {
      const gpu = await hasGpu();
      await loadScript(AI + (gpu ? 'ort.webgpu.min.js' : 'ort.wasm.min.js'));
      const o = window.ort;
      o.env.wasm.wasmPaths = AI; o.env.wasm.numThreads = 1; o.env.wasm.proxy = false; o.env.logLevel = 'error';
      return { ort: o, gpu };
    })().catch((e) => { ortP = null; throw e; }));
  }
  async function fetchModel(file, mb, onp) {
    const r = await fetch(AI + file);
    if (!r.ok || !r.body) throw new Error('model ' + r.status);
    const total = mb * 1048576, rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) {
      const { done, value } = await rd.read(); if (done) break;
      parts.push(value); got += value.length; onp(Math.min(99, Math.round(got / total * 100)));
    }
    const buf = new Uint8Array(got); let o = 0;
    for (const p of parts) { buf.set(p, o); o += p.length; }
    return buf;
  }
  function aiSession(key, say) {
    return (sessions[key] ||= (async () => {
      const [file, mb, useGpu] = MODELS[key];
      say(t('aiLoading', { mb, p: 0 }));
      const { ort, gpu } = await ortLoad();
      const bytes = await fetchModel(file, mb, (p) => say(t('aiLoading', { mb, p })));
      say(t('aiStarting')); await sleep();
      if (gpu && useGpu) {
        try { return Object.assign(await ort.InferenceSession.create(bytes, { executionProviders: ['webgpu'], logSeverityLevel: 3 }), { onGpu: true }); }
        catch (e) { console.warn(e); }
      }
      return ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], logSeverityLevel: 3 });
    })().catch((e) => { delete sessions[key]; console.error(e); throw userError(t('aiFailed')); }));
  }
  // MODNet portrait matting: returns a small canvas whose alpha channel is the subject mask
  async function matte(src, say) {
    const s = await aiSession('matte', say);
    say(t('bgWorking')); await sleep();
    const k = 512 / Math.max(src.width, src.height);
    const w = Math.max(32, Math.round(src.width * k / 32) * 32), hh = Math.max(32, Math.round(src.height * k / 32) * 32);
    const c = document.createElement('canvas'); c.width = w; c.height = hh;
    const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, hh);
    const d = x.getImageData(0, 0, w, hh).data, n = w * hh, f = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) { f[i] = d[i * 4] / 127.5 - 1; f[n + i] = d[i * 4 + 1] / 127.5 - 1; f[2 * n + i] = d[i * 4 + 2] / 127.5 - 1; }
    let a;
    try { a = (await s.run({ input: new window.ort.Tensor('float32', f, [1, 3, hh, w]) })).output.data; }
    catch (e) { console.error(e); throw userError(t('aiFailed')); }
    const m = x.createImageData(w, hh);
    for (let i = 0; i < n; i++) m.data[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, a[i])) * 255);
    x.clearRect(0, 0, w, hh); x.putImageData(m, 0, 0);
    return c;
  }
  function cutout(src, mask) { // full-size canvas, background transparent
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d'); x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high';
    x.drawImage(mask, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over';
    return c;
  }
  // canvas sized to fit the work area; returns its 2d context in CSS pixels
  function fitCanvas(cv, w, hgt, maxH = 520) {
    const box = Math.min(cv.parentElement.clientWidth || 600, 760), k = Math.min(1, box / w, maxH / hgt);
    const W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(hgt * k)), d = devicePixelRatio || 1;
    cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const x = cv.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.imageSmoothingQuality = 'high';
    return [x, W, H];
  }

  function removeBackground() {
    let img = null, cut = null, job = 0;
    const ui = shell({ accept: 'image/*', multiple: false, onFiles: async ([f]) => {
      ui.say('');
      try { img = await loadImage(f); } catch (e) { ui.err(e.userMsg || t('errFailed')); return; }
      ui.show(true); cut = null; dl.disabled = true; draw(); process();
    } });
    const bgSel = select([['none', t('bgNone')], ['white', t('bgWhite')], ['color', t('bgColor')]], 'none');
    const color = h('input', { type: 'color', value: '#3b82f6', 'aria-label': t('bgColor'), hidden: true });
    const view = h('canvas', { class: 'ai-view checker', role: 'img', 'aria-label': document.title.split(' · ')[0] });
    const dl = h('button', { type: 'button', class: 'btn primary', disabled: true }, icon('dl'), t('aiDownload'));
    const again = h('button', { type: 'button', class: 'btn ghost', onclick: () => ui.pick(), text: t('startOver') });
    ui.work.append(h('div', { class: 'ai' }, h('div', { class: 'ai-stage' }, view),
      h('div', { class: 'opts' }, field(t('bgLabel'), bgSel), color), actions(again, dl)));
    function compose(x, W, H) {
      x.clearRect(0, 0, W, H);
      if (cut && bgSel.value !== 'none') { x.fillStyle = bgSel.value === 'white' ? '#fff' : color.value; x.fillRect(0, 0, W, H); }
      x.drawImage(cut || img.bmp, 0, 0, W, H);
    }
    function draw() {
      if (!img) return;
      const [x, W, H] = fitCanvas(view, img.w, img.h); compose(x, W, H);
      view.classList.toggle('dim', !cut);
    }
    async function process() {
      const my = ++job, it = img;
      try {
        const c = cutout(it.bmp, await matte(it.bmp, (m) => { if (my === job) ui.say(m); }));
        if (my !== job) return;
        cut = c; dl.disabled = false; ui.say(t('bgDone'), 'good');
      } catch (e) { if (my === job) ui.err(e.userMsg || t('aiFailed')); }
      draw();
    }
    bgSel.onchange = () => { color.hidden = bgSel.value !== 'color'; draw(); };
    color.oninput = draw;
    addEventListener('resize', draw);
    dl.onclick = () => ui.busy(dl, async () => {
      const c = document.createElement('canvas'); c.width = img.w; c.height = img.h;
      compose(c.getContext('2d'), img.w, img.h);
      const png = bgSel.value === 'none';
      download(await canvasBlob(c, png ? 'image/png' : 'image/jpeg', 0.95), `${baseName(img.file.name)}-${png ? 'no-bg.png' : 'bg.jpg'}`);
      ui.say(t('bgDone'), 'good');
    });
  }

  function enhancePhoto() {
    let img = null, before = null, out = null, split = 0.5, cx = 0.5, cy = 0.5;
    const ui = shell({ accept: 'image/*', multiple: false, onFiles: async ([f]) => {
      ui.say('');
      try { img = await loadImage(f); } catch (e) { ui.err(e.userMsg || t('errFailed')); return; }
      out = null; before = null; dl.disabled = true; ui.show(true); draw();
    } });
    const scaleSel = select([['2', '2×'], ['4', '4×']], '2');
    const modeSel = select([['sharp', t('enSharp')], ['smooth', t('enSmooth')]], 'sharp');
    const view = h('canvas', { class: 'ai-view en-view', role: 'img', 'aria-label': t('enCompare') });
    const cmp = h('input', { type: 'range', min: '0', max: '100', step: '1', value: '50', 'aria-label': t('enCompare'), hidden: true });
    const labels = h('div', { class: 'en-labels', hidden: true }, h('span', { text: t('enBefore') }), h('span', { text: t('enAfter') }));
    const go = h('button', { type: 'button', class: 'btn primary', text: t('enBtn') });
    const dl = h('button', { type: 'button', class: 'btn ghost', disabled: true }, icon('dl'), t('aiDownload'));
    const again = h('button', { type: 'button', class: 'btn ghost', onclick: () => ui.pick(), text: t('startOver') });
    ui.work.append(h('div', { class: 'ai' }, h('div', { class: 'ai-stage' }, view), labels, cmp,
      h('div', { class: 'opts' }, field(t('enScale'), scaleSel), field(t('enMode'), modeSel)), actions(again, dl, go)));
    // Before a result: the whole photo. After: a 1:1 window into the result, "before" (plain enlargement) left of the line.
    function draw() {
      if (!img) return;
      if (!out) { const [x, W, H] = fitCanvas(view, img.w, img.h); x.drawImage(img.bmp, 0, 0, W, H); cmp.hidden = labels.hidden = true; return; }
      cmp.hidden = labels.hidden = false;
      const box = Math.min(view.parentElement.clientWidth || 600, 760);
      const W = Math.min(box, out.width), H = Math.min(480, out.height);
      const [x] = fitCanvas(view, W, H, 480), s = view.clientWidth / W; // CSS px per output px (1 unless squeezed)
      const ox = Math.min(Math.max(0, cx * out.width - W / 2), out.width - W), oy = Math.min(Math.max(0, cy * out.height - H / 2), out.height - H);
      const sx = before.width / out.width, cut = Math.round(view.clientWidth * split);
      x.save(); x.beginPath(); x.rect(0, 0, cut, view.clientHeight); x.clip();
      x.imageSmoothingQuality = 'high'; x.drawImage(before, ox * sx, oy * sx, W * sx, H * sx, 0, 0, W * s, H * s); x.restore();
      x.save(); x.beginPath(); x.rect(cut, 0, view.clientWidth - cut, view.clientHeight); x.clip();
      x.drawImage(out, ox, oy, W, H, 0, 0, W * s, H * s); x.restore();
      x.fillStyle = '#ff7f4f'; x.fillRect(cut - 1, 0, 2, view.clientHeight);
    }
    cmp.oninput = () => { split = cmp.value / 100; draw(); };
    let drag = null;
    view.addEventListener('pointerdown', (e) => { if (!out) return; view.setPointerCapture(e.pointerId); drag = [e.clientX, e.clientY]; e.preventDefault(); });
    view.addEventListener('pointermove', (e) => {
      if (!drag || !out) return;
      cx -= (e.clientX - drag[0]) / out.width; cy -= (e.clientY - drag[1]) / out.height;
      cx = Math.min(1, Math.max(0, cx)); cy = Math.min(1, Math.max(0, cy)); drag = [e.clientX, e.clientY]; draw();
    });
    const stop = () => { drag = null; };
    view.addEventListener('pointerup', stop); view.addEventListener('pointercancel', stop);
    addEventListener('resize', draw);
    go.onclick = () => ui.busy(go, async () => {
      const sess = await aiSession(modeSel.value, (m) => ui.say(m));
      const { ort } = await ortLoad(), gpu = !!sess.onGpu;
      // keep the work small enough for the device: about 1 MP with a GPU, less on the CPU; at most 1024 px a side
      const k = Math.min(1, Math.sqrt((gpu ? 1e6 : 2.6e5) / (img.w * img.h)), 1024 / Math.max(img.w, img.h));
      const W = Math.max(1, Math.round(img.w * k)), H = Math.max(1, Math.round(img.h * k));
      const src = bmpCanvas(img.bmp, W, H, true);
      const sd = src.getContext('2d').getImageData(0, 0, W, H).data;
      const big = document.createElement('canvas'); big.width = W * 4; big.height = H * 4;
      const bx = big.getContext('2d');
      const TS = gpu ? 256 : 128, PAD = 10, tiles = [];
      for (let y = 0; y < H; y += TS) for (let x = 0; x < W; x += TS) tiles.push([x, y]);
      const note = k < 1 ? t('enReduced', { w: W, h: H }) + ' ' : '';
      for (let i = 0; i < tiles.length; i++) {
        ui.say(note + t('enWorking', { p: Math.round(i / tiles.length * 100) })); await sleep();
        const [x, y] = tiles[i], cw = Math.min(TS, W - x), ch = Math.min(TS, H - y);
        const sx = Math.max(0, x - PAD), sy = Math.max(0, y - PAD), tw = Math.min(W, x + cw + PAD) - sx, th = Math.min(H, y + ch + PAD) - sy;
        const n = tw * th, f = new Float32Array(3 * n);
        for (let yy = 0; yy < th; yy++) for (let xx = 0; xx < tw; xx++) {
          const si = ((sy + yy) * W + sx + xx) * 4, di = yy * tw + xx;
          f[di] = sd[si] / 255; f[n + di] = sd[si + 1] / 255; f[2 * n + di] = sd[si + 2] / 255;
        }
        let r;
        try { r = await sess.run({ input: new ort.Tensor('float32', f, [1, 3, th, tw]) }); }
        catch (e) { console.error(e); throw userError(t('aiFailed')); }
        const od = r.output.data, OW = tw * 4, N = OW * th * 4, c4 = cw * 4, r4 = ch * 4, offx = (x - sx) * 4, offy = (y - sy) * 4;
        const im = bx.createImageData(c4, r4), p = im.data;
        for (let yy = 0; yy < r4; yy++) for (let xx = 0; xx < c4; xx++) {
          const si = (offy + yy) * OW + offx + xx, di = (yy * c4 + xx) * 4;
          p[di] = od[si] * 255; p[di + 1] = od[N + si] * 255; p[di + 2] = od[2 * N + si] * 255; p[di + 3] = 255;
        }
        bx.putImageData(im, x * 4, y * 4);
        if (r.output.dispose) r.output.dispose();
      }
      let res = big;
      if (scaleSel.value === '2') {
        res = document.createElement('canvas'); res.width = W * 2; res.height = H * 2;
        const rx = res.getContext('2d'); rx.imageSmoothingQuality = 'high'; rx.drawImage(big, 0, 0, res.width, res.height);
      }
      out = res; before = src; cx = cy = 0.5; dl.disabled = false; draw();
      ui.say(t('enDone', { w: res.width, h: res.height }), 'good');
    });
    dl.onclick = () => ui.busy(dl, async () => {
      download(await canvasBlob(out, 'image/jpeg', 0.95), `${baseName(img.file.name)}-${out.width}x${out.height}.jpg`);
      ui.say(t('enDone', { w: out.width, h: out.height }), 'good');
    });
  }

  const TOOLS = {
    'remove-background': removeBackground, 'enhance-photo': enhancePhoto,
    'merge-pdf': mergePdf, 'split-pdf': splitPdf, 'compress-pdf': compressPdf, 'jpg-to-pdf': jpgToPdf,
    'pdf-to-jpg': pdfToJpg, 'rotate-pdf': () => pageGrid('rotate'), 'delete-pdf-pages': () => pageGrid('delete'),
    'organize-pdf': () => pageGrid('organize'), 'add-page-numbers': pageNumbers, 'passport-photo-maker': passportPhoto,
    'qr-code-generator': qrTool, 'word-counter': wordCounter,
    'compress-image': () => imageTool('compress'), 'resize-image': () => imageTool('resize'),
  };
  const run = TOOLS[root.dataset.tool];
  if (run) { root.classList.add('ready'); run(); }
  window.__tools = { parseRanges, zip, crc32, jpegOrientation };
})();
