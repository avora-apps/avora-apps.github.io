'use strict';
/* Avora Document Editor: everything runs in the browser; nothing is uploaded. */
(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const doc = $('#doc');
  const titleIn = $('#docTitle');
  const STORE = 'doced.doc';
  const BLANK = '<p><br></p>';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) {}

  /* ---------- toast & dialog ---------- */
  let toastTimer = 0;
  function toast(msg, opts = {}) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.toggle('err', !!opts.err);
    el.hidden = false;
    clearTimeout(toastTimer);
    if (!opts.stay) toastTimer = setTimeout(() => { el.hidden = true; }, opts.ms || 3800);
  }
  const hideToast = () => { clearTimeout(toastTimer); $('#toast').hidden = true; };

  const dlg = $('#dlg');
  function dialog(title, bodyHtml, init) {
    return new Promise((resolve) => {
      $('#dlgTitle').textContent = title;
      $('#dlgBody').innerHTML = bodyHtml;
      if (init) init($('#dlgBody'));
      const done = () => { dlg.removeEventListener('close', done); resolve(dlg.returnValue === 'ok' ? $('#dlgBody') : null); };
      dlg.returnValue = '';
      dlg.addEventListener('close', done);
      dlg.showModal();
      const first = $('#dlgBody input');
      if (first) { first.focus(); if (first.select) first.select(); }
    });
  }
  const confirmDlg = async (msg) => !!(await dialog(T('brand'), `<p>${esc(msg)}</p>`));

  /* ---------- selection ---------- */
  let savedRange = null;
  const inDoc = (n) => n && (n === doc || doc.contains(n));
  function restoreSel() {
    if (document.activeElement !== doc) doc.focus({ preventScroll: true });
    if (savedRange) {
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(savedRange);
    }
  }
  function curRange() {
    const s = getSelection();
    if (s.rangeCount && inDoc(s.anchorNode)) return s.getRangeAt(0);
    return savedRange;
  }
  function anchorEl() {
    const r = curRange();
    if (!r) return null;
    let n = r.startContainer;
    if (n.nodeType === 1 && n.childNodes[r.startOffset] && n.childNodes[r.startOffset].nodeType === 1 && !r.collapsed) n = n.childNodes[r.startOffset];
    return n.nodeType === 1 ? n : n.parentElement;
  }

  /* ---------- commands ---------- */
  function exec(cmd, val = null, css = false) {
    restoreSel();
    try {
      document.execCommand('styleWithCSS', false, css);
      document.execCommand(cmd, false, val);
    } finally {
      document.execCommand('styleWithCSS', false, false);
    }
    fixNesting();
    afterEdit();
  }

  /* Chrome sometimes puts a list or table inside a <p>; split such paragraphs so the blocks stand on their own */
  const BLOCK_IN_P = 'ul,ol,table,h1,h2,h3,h4,h5,h6,blockquote,p,div,hr,pre';
  function fixNesting() {
    doc.querySelectorAll('p').forEach((p) => {
      if (!Array.from(p.children).some((c) => c.matches(BLOCK_IN_P))) return;
      const out = [];
      let run = null;
      for (const n of Array.from(p.childNodes)) {
        if (n.nodeType === 1 && n.matches(BLOCK_IN_P)) { run = null; out.push(n); continue; }
        if (!run) { run = p.cloneNode(false); out.push(run); }
        run.appendChild(n);
      }
      p.replaceWith(...out.filter((x) => !(x.tagName === 'P' && x !== p && !x.textContent.trim() && !x.querySelector('img'))));
    });
  }

  const BLOCKS = 'p,h1,h2,h3,h4,h5,h6,blockquote,li,div,pre,td,th';
  function leafBlocks(range) {
    const out = [];
    doc.querySelectorAll(BLOCKS).forEach((b) => {
      if (b.querySelector(BLOCKS)) return;
      if (range.intersectsNode(b)) out.push(b);
    });
    if (!out.length) {
      const a = anchorEl();
      const b = a && a.closest(BLOCKS);
      if (b && inDoc(b) && b !== doc) out.push(b);
    }
    return out;
  }

  function indent(dir) {
    const a = anchorEl();
    if (a && a.closest('li') && inDoc(a.closest('li'))) { exec(dir > 0 ? 'indent' : 'outdent'); return; }
    restoreSel();
    const r = curRange();
    if (!r) return;
    leafBlocks(r).forEach((b) => {
      if (b.matches('td,th')) return;
      const cur = parseFloat(b.style.marginLeft) || 0;
      const next = Math.max(0, Math.min(36 * 8, Math.round(cur / 36) * 36 + dir * 36));
      b.style.marginLeft = next ? next + 'pt' : '';
      if (!b.getAttribute('style')) b.removeAttribute('style');
    });
    afterEdit();
  }

  /* font sizes: execCommand only knows sizes 1-7, so size 7 is used as a marker and swapped for a span in pt */
  let pendingPt = null;
  function normalizeFonts() {
    let first = null, last = null;
    doc.querySelectorAll('font').forEach((f) => {
      const sp = document.createElement('span');
      if (f.getAttribute('size') === '7' && pendingPt) sp.style.fontSize = pendingPt + 'pt';
      if (f.getAttribute('face')) sp.style.fontFamily = f.getAttribute('face');
      if (f.getAttribute('color')) sp.style.color = f.getAttribute('color');
      while (f.firstChild) sp.appendChild(f.firstChild);
      f.replaceWith(sp);
      if (!sp.getAttribute('style')) { sp.replaceWith(...sp.childNodes); return; }
      if (!first) first = sp;
      last = sp;
      // a nested size inside the new span would win over it
      if (sp.style.fontSize) sp.querySelectorAll('span').forEach((c) => { c.style.fontSize = ''; if (!c.getAttribute('style')) c.removeAttribute('style'); });
    });
    return [first, last];
  }
  function setSize(pt) {
    restoreSel();
    pendingPt = pt;
    document.execCommand('styleWithCSS', false, false);
    document.execCommand('fontSize', false, '7');
    const [first, last] = normalizeFonts();
    if (first && last) {
      const r = document.createRange();
      r.setStartBefore(first);
      r.setEndAfter(last);
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
    }
    afterEdit();
  }

  /* ---------- links ---------- */
  function cleanUrl(u) {
    u = String(u || '').trim();
    if (!u) return '';
    if (/^(https?:|mailto:|tel:)/i.test(u)) return u;
    if (/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(u)) return 'mailto:' + u;
    if (/^[a-z][\w+.-]*:/i.test(u)) return ''; // other schemes (javascript:, data:…) are not allowed
    return 'https://' + u.replace(/^\/+/, '');
  }
  async function editLink() {
    const a = anchorEl() && anchorEl().closest('a');
    const link = a && inDoc(a) ? a : null;
    const r = curRange() ? curRange().cloneRange() : null;
    const selText = link ? link.textContent : (r ? r.toString() : '');
    const body = await dialog(T('dLinkTitle'),
      `<label>${esc(T('dLinkText'))}<input type="text" id="lkText"></label>
       <label>${esc(T('dLinkUrl'))}<input type="text" inputmode="url" autocomplete="url" spellcheck="false" id="lkUrl" placeholder="https://"></label>`,
      (b) => { b.querySelector('#lkText').value = selText; b.querySelector('#lkUrl').value = link ? link.getAttribute('href') : ''; });
    if (r) savedRange = r;
    if (!body) { restoreSel(); return; }
    const url = cleanUrl(body.querySelector('#lkUrl').value);
    const text = body.querySelector('#lkText').value.trim();
    if (!url) { restoreSel(); return; }
    if (link) {
      link.setAttribute('href', url);
      if (text && text !== link.textContent) link.textContent = text;
      afterEdit();
      return;
    }
    if (r && !r.collapsed && (!text || text === selText)) exec('createLink', url);
    else exec('insertHTML', `<a href="${esc(url)}">${esc(text || url)}</a>&nbsp;`);
  }

  /* ---------- images ---------- */
  function fileToDataUrl(file) {
    return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(file); });
  }
  function loadImg(src) {
    return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  }
  /* big photos are scaled down so the document stays light; GIF/WebP become PNG/JPEG, which Word can show */
  async function prepImage(file) {
    const url = await fileToDataUrl(file);
    const img = await loadImg(url);
    const MAX = 1600;
    const needs = img.naturalWidth > MAX || img.naturalHeight > MAX || !/^data:image\/(png|jpeg)/.test(url);
    if (!needs) return url;
    const k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext('2d');
    const png = /^data:image\/(png|gif|webp)/.test(url);
    if (!png) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
    g.drawImage(img, 0, 0, c.width, c.height);
    return png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.88);
  }
  async function insertImages(files) {
    for (const f of files) {
      if (!/^image\//.test(f.type)) continue;
      try {
        const src = await prepImage(f);
        exec('insertHTML', `<img src="${src}" alt="">`);
      } catch (e) { toast(T('errImg'), { err: true }); }
    }
  }

  /* ---------- tables ---------- */
  async function insertTable() {
    const keep = savedRange ? savedRange.cloneRange() : null;
    const body = await dialog(T('dTableTitle'),
      `<div class="row"><label>${esc(T('dRows'))}<input type="number" id="tbR" min="1" max="50" value="3"></label>
       <label>${esc(T('dCols'))}<input type="number" id="tbC" min="1" max="12" value="3"></label></div>
       <label class="chk"><input type="checkbox" id="tbH" checked>${esc(T('dHeader'))}</label>`);
    if (keep) savedRange = keep;
    if (!body) { restoreSel(); return; }
    const R = Math.max(1, Math.min(50, parseInt(body.querySelector('#tbR').value, 10) || 3));
    const C = Math.max(1, Math.min(12, parseInt(body.querySelector('#tbC').value, 10) || 3));
    const H = body.querySelector('#tbH').checked;
    let h = '<table><tbody>';
    for (let i = 0; i < R; i++) {
      const tag = H && i === 0 ? 'th' : 'td';
      h += '<tr>' + `<${tag}><br></${tag}>`.repeat(C) + '</tr>';
    }
    h += '</tbody></table><p><br></p>';
    exec('insertHTML', h);
  }
  function cellCtx() {
    const a = anchorEl();
    const cell = a && a.closest('td,th');
    if (!cell || !inDoc(cell)) return null;
    const row = cell.parentElement;
    const table = cell.closest('table');
    return { cell, row, table, col: Array.prototype.indexOf.call(row.cells, cell) };
  }
  function caretIn(el) {
    if (!el) return;
    const r = document.createRange();
    r.selectNodeContents(el);
    r.collapse(true);
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
    savedRange = r.cloneRange();
  }
  function newCell(tag) { const c = document.createElement(tag); c.innerHTML = '<br>'; return c; }
  function tableOp(op) {
    restoreSel();
    const c = cellCtx();
    if (!c) return;
    const { row, table, col } = c;
    const rows = Array.from(table.rows);
    let focus = null;
    if (op === 'rowAbove' || op === 'rowBelow') {
      const tr = document.createElement('tr');
      for (let i = 0; i < row.cells.length; i++) tr.appendChild(newCell(op === 'rowAbove' && row.cells[i].tagName === 'TH' ? 'th' : 'td'));
      if (op === 'rowAbove') row.before(tr); else row.after(tr);
      focus = tr.cells[Math.min(col, tr.cells.length - 1)];
    } else if (op === 'colLeft' || op === 'colRight') {
      rows.forEach((r) => {
        const ref = r.cells[Math.min(col, r.cells.length - 1)];
        const nc = newCell(ref && ref.tagName === 'TH' ? 'th' : 'td');
        if (!ref) r.appendChild(nc); else if (op === 'colLeft') ref.before(nc); else ref.after(nc);
        if (r === row) focus = nc;
      });
    } else if (op === 'delRow') {
      const i = rows.indexOf(row);
      row.remove();
      const left = Array.from(table.rows);
      if (!left.length) return removeTable(table);
      const nr = left[Math.min(i, left.length - 1)];
      focus = nr.cells[Math.min(col, nr.cells.length - 1)];
    } else if (op === 'delCol') {
      rows.forEach((r) => { if (r.cells[col]) r.cells[col].remove(); if (!r.cells.length) r.remove(); });
      if (!table.rows.length) return removeTable(table);
      focus = row.cells[Math.min(col, row.cells.length - 1)] || table.rows[0].cells[0];
    } else if (op === 'delTable') {
      return removeTable(table);
    }
    caretIn(focus);
    afterEdit();
  }
  function removeTable(table) {
    let next = table.nextElementSibling;
    if (!next) { next = document.createElement('p'); next.innerHTML = '<br>'; table.after(next); }
    table.remove();
    caretIn(next);
    afterEdit();
  }

  /* ---------- clean HTML that comes from files and the clipboard ---------- */
  const DROP = 'script,style,meta,link,title,iframe,frame,object,embed,form,input,button,select,textarea,video,audio,source,svg,math,template,noscript,base,canvas,o\\:p';
  function sanitize(root) {
    root.querySelectorAll(DROP).forEach((n) => n.remove());
    root.querySelectorAll('*').forEach((n) => {
      for (const at of Array.from(n.attributes)) {
        const k = at.name.toLowerCase();
        if (k.startsWith('on') || k === 'id' || k === 'class' || k === 'contenteditable' || k === 'srcset' || k === 'tabindex' || k.startsWith('data-') && k !== 'data-pb') n.removeAttribute(at.name);
      }
      if (n.tagName === 'A') {
        const u = cleanUrl(n.getAttribute('href'));
        const h = n.getAttribute('href') || '';
        if (h.startsWith('#')) { /* in-document link */ } else if (u) n.setAttribute('href', u); else n.removeAttribute('href');
        n.removeAttribute('target');
      }
      if (n.tagName === 'IMG' && !/^data:image\//i.test(n.getAttribute('src') || '')) n.remove();
    });
    return root;
  }
  function htmlToFragmentHtml(html) {
    const d = new DOMParser().parseFromString(html, 'text/html');
    sanitize(d.body);
    return d.body.innerHTML.trim();
  }

  /* ---------- document state ---------- */
  function isEmptyDoc() {
    return !doc.textContent.trim() && !doc.querySelector('img,table,hr');
  }
  function setDoc(html) {
    doc.innerHTML = html && html.trim() ? html : BLANK;
    if (!doc.firstElementChild) doc.innerHTML = BLANK;
    caretIn(doc.querySelector(BLOCKS) || doc);
    doc.scrollTop = 0;
    $('#view').scrollTop = 0;
    selectImg(null);
    afterEdit();
  }
  const titleOf = () => titleIn.value.trim() || T('untitled');
  const safeName = (s) => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'document';

  /* ---------- autosave & counts ---------- */
  let saveTimer = 0, countTimer = 0;
  /* Arabic, Persian, Hebrew...: a block runs right to left when its first letter does */
  const RTL = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}]/u;
  function autoDir(root = doc) {
    root.querySelectorAll(BLOCKS + ',ul,ol,table').forEach((b) => {
      const m = b.textContent.match(/\p{L}/u);
      if (m && RTL.test(m[0])) { if (b.getAttribute('dir') !== 'rtl') b.setAttribute('dir', 'rtl'); } else if (m && b.hasAttribute('dir')) b.removeAttribute('dir');
    });
  }
  function afterEdit() {
    autoDir();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveLocal, 700);
    clearTimeout(countTimer);
    countTimer = setTimeout(updateCount, 250);
    scheduleState();
  }
  function saveLocal() {
    const st = $('#stSave');
    try {
      localStorage.setItem(STORE, JSON.stringify({ v: 1, title: titleIn.value, html: exportHtml() }));
      st.textContent = T('saved');
      st.classList.remove('warn');
    } catch (e) {
      st.textContent = T('tooBig');
      st.classList.add('warn');
    }
  }
  function updateCount() {
    const t = doc.innerText || '';
    const w = (t.match(/\S+/g) || []).length;
    const c = t.replace(/\s/g, '').length;
    $('#stCount').textContent = T('words', { n: w.toLocaleString(LANG) }) + ' · ' + T('chars', { n: c.toLocaleString(LANG) });
  }

  /* the document's HTML as it is saved, without the editor's own marks */
  function exportHtml() {
    const c = doc.cloneNode(true);
    c.querySelectorAll('.sel').forEach((n) => { n.classList.remove('sel'); if (!n.className) n.removeAttribute('class'); });
    return c.innerHTML;
  }

  /* ---------- toolbar state ---------- */
  let stateRaf = 0;
  function scheduleState() {
    if (stateRaf) return;
    stateRaf = requestAnimationFrame(() => { stateRaf = 0; updateState(); });
  }
  const STATE_CMDS = ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull'];
  function updateState() {
    const a = anchorEl();
    if (!a || !inDoc(a)) { updateCtx(); return; }
    STATE_CMDS.forEach((c) => {
      let on = false;
      try { on = document.queryCommandState(c); } catch (e) {}
      const b = document.querySelector(`[data-cmd="${c}"]`);
      if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
    });
    const blk = a.closest('h1,h2,h3,blockquote');
    $('#selBlock').value = blk && inDoc(blk) ? blk.tagName.toLowerCase() : 'p';
    const cs = getComputedStyle(a);
    const fam = (cs.fontFamily.split(',')[0] || '').replace(/["']/g, '').trim();
    const fsel = $('#selFont');
    fsel.value = Array.from(fsel.options).some((o) => o.value === fam) ? fam : 'Calibri';
    const pt = Math.round(parseFloat(cs.fontSize) * 0.75 * 2) / 2;
    const ssel = $('#selSize');
    ssel.querySelectorAll('option[data-tmp]').forEach((o) => o.remove());
    if (!Array.from(ssel.options).some((o) => o.value === String(pt))) {
      const o = document.createElement('option');
      o.value = o.textContent = String(pt);
      o.dataset.tmp = '1';
      const after = Array.from(ssel.options).find((x) => parseFloat(x.value) > pt);
      ssel.insertBefore(o, after || null);
    }
    ssel.value = String(pt);
    updateCtx();
  }

  /* ---------- context bar: table, image, link ---------- */
  let selImg = null;
  function selectImg(img) {
    if (selImg) selImg.classList.remove('sel');
    selImg = img;
    if (img) img.classList.add('sel');
    updateCtx();
  }
  function updateCtx() {
    const a = anchorEl();
    const tbl = !!(a && inDoc(a) && a.closest('td,th'));
    const link = a && inDoc(a) ? a.closest('a') : null;
    $('#ctxTable').hidden = !tbl;
    $('#ctxImg').hidden = !(selImg && doc.contains(selImg));
    $('#ctxLink').hidden = !(link && inDoc(link));
    if (link) { const u = $('#ctxLinkUrl'); u.textContent = link.getAttribute('href') || ''; u.href = cleanUrl(link.getAttribute('href')) || '#'; }
    $('#ctx').hidden = $('#ctxTable').hidden && $('#ctxImg').hidden && $('#ctxLink').hidden;
  }

  /* ---------- open & save ---------- */
  const scriptCache = {};
  function loadScript(src) {
    if (!scriptCache[src]) scriptCache[src] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = res;
      s.onerror = () => { delete scriptCache[src]; rej(new Error('load ' + src)); };
      document.head.appendChild(s);
    });
    return scriptCache[src];
  }
  async function loadScripts(list) { for (const s of list) await loadScript(s); }

  function textToHtml(text) {
    const paras = text.replace(/\r\n?/g, '\n').split(/\n/);
    return paras.map((l) => `<p>${l ? esc(l) : '<br>'}</p>`).join('');
  }

  /* mammoth drops font sizes and alignment: carry them through as marker styles, then turn those into CSS */
  const LOOK_SIZES = Array.from({ length: 180 }, (_, i) => (i + 12) / 2); // 6 to 95.5 pt
  const LOOK_ALIGN = { center: 'center', right: 'right', end: 'right', both: 'justify' };
  const LOOK_MAP = [...LOOK_SIZES.map((n) => `r[style-name='avfs${n * 2}'] => span.avfs${n * 2}`), ...['center', 'right', 'justify'].map((a) => `r[style-name='avjc${a}'] => span.avjc${a}`)];
  function keepLook(el) {
    let kids = el.children ? el.children.map(keepLook) : null;
    if (el.type === 'run' && el.fontSize && !el.styleName && LOOK_SIZES.includes(el.fontSize)) return { ...el, children: kids, styleId: 'avfs', styleName: 'avfs' + el.fontSize * 2 };
    if (el.type === 'paragraph' && LOOK_ALIGN[el.alignment] && kids.length) kids = [{ type: 'run', children: kids, styleId: 'avjc', styleName: 'avjc' + LOOK_ALIGN[el.alignment] }];
    return kids ? { ...el, children: kids } : el;
  }
  function applyLook(html) {
    const d = new DOMParser().parseFromString(html, 'text/html');
    d.querySelectorAll('span[class^=avfs]').forEach((n) => { n.style.fontSize = n.className.slice(4) / 2 + 'pt'; });
    d.querySelectorAll('span[class^=avjc]').forEach((n) => {
      const b = n.closest(BLOCKS), m = b && b.textContent.match(/\p{L}/u);
      let a = n.className.slice(4);
      if (a === 'right' && m && RTL.test(m[0])) a = 'left'; // Word swaps left and right in right-to-left paragraphs
      if (b) b.style.textAlign = a;
      n.replaceWith(...n.childNodes);
    });
    return d.body.innerHTML;
  }

  async function openFile(file) {
    if (!file) return;
    const name = file.name || '';
    const ext = (name.split('.').pop() || '').toLowerCase();
    if (/^image\//.test(file.type)) { await insertImages([file]); return; }
    if (!isEmptyDoc() && !(await confirmDlg(T('confirmOpen')))) return;
    toast(T('loading'), { stay: true });
    try {
      let html, note = T('openedTxt');
      if (ext === 'docx') {
        await loadScripts(['lib/mammoth.browser.min.js']);
        const res = await window.mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() }, {
          transformDocument: keepLook,
          styleMap: [
            ...LOOK_MAP,
            'u => u', 'strike => s',
            "p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => h2:fresh",
            "p[style-name='Quote'] => blockquote:fresh", "p[style-name='Intense Quote'] => blockquote:fresh",
          ],
        });
        html = htmlToFragmentHtml(applyLook(res.value));
        note = T('opened');
      } else if (ext === 'html' || ext === 'htm') {
        html = htmlToFragmentHtml(await file.text());
      } else if (ext === 'txt' || ext === 'md' || /^text\//.test(file.type)) {
        html = textToHtml(await file.text());
      } else {
        throw new Error('unsupported');
      }
      setDoc(html);
      titleIn.value = name.replace(/\.[^.]+$/, '');
      saveLocal();
      toast(note, { ms: 5200 });
    } catch (e) {
      console.error(e);
      toast(T('errOpen'), { err: true, ms: 6000 });
    }
  }

  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* CSS the converter reads, so the Word file looks like the page */
  const EXPORT_CSS = `
    p { margin: 0 0 8pt; line-height: 1.5; }
    li { margin: 0 0 2pt; line-height: 1.5; }
    li > p { margin: 0; }
    blockquote { margin: 8pt 0; padding-left: 14pt; border-left: 3px solid #c9cdd6; color: #444444; }
    blockquote > p { margin: 0; }
    table { border-collapse: collapse; width: 100%; }
    td, th { border: 1px solid #9aa1ad; padding: 4pt 6pt; vertical-align: top; }
    th { background: #f1f3f7; font-weight: bold; text-align: left; }
    td > p, th > p { margin: 0; }
    a { color: #1d4fd8; text-decoration: underline; }
  `;
  /* the converter reads the direction from the style */
  function docxHtmlSource() {
    const d = new DOMParser().parseFromString(exportHtml(), 'text/html');
    d.querySelectorAll('[dir=rtl]').forEach((n) => { n.style.direction = 'rtl'; });
    return d.body.innerHTML;
  }
  const pt2 = (n) => n * 2; // docx sizes are half-points
  async function buildDocx() {
      await loadScripts(['lib/docx.umd.js', 'lib/docx-math.umd.js', 'lib/docx-html.umd.js']);
      const D = window.docx;
      const children = window.docxHtml.htmlToContent(docxHtmlSource(), { stylesheet: EXPORT_CSS, maxImageWidth: 602 });
      const heading = (size, before, after) => ({ run: { font: 'Calibri', size: pt2(size), bold: true, color: '111111' }, paragraph: { spacing: { before: before * 20, after: after * 20 }, keepNext: true } });
      const file = new D.Document({
        title: titleOf(),
        styles: {
          default: {
            document: { run: { font: 'Calibri', size: pt2(11) }, paragraph: { spacing: { after: 160, line: 360 } } },
            heading1: heading(20, 16, 8),
            heading2: heading(16, 14, 6),
            heading3: heading(13, 12, 4),
            hyperlink: { run: { color: '1D4FD8', underline: { type: 'single' } } },
          },
        },
        sections: [{
          properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1418, right: 1418, bottom: 1247, left: 1418 } } },
          children: children.length ? children : [new D.Paragraph('')],
        }],
      });
      return D.Packer.toBlob(file);
  }
  async function saveDocx() {
    toast(T('loading'), { stay: true });
    try {
      const blob = await buildDocx();
      download(blob, safeName(titleOf()) + '.docx');
      toast(T('savedDocx'));
    } catch (e) {
      console.error(e);
      toast(T('errSave'), { err: true });
    }
  }

  function printDoc() {
    selectImg(null);
    toast(T('printHint'), { ms: 5000 });
    setTimeout(() => window.print(), 60);
  }

  async function newDoc() {
    if (!isEmptyDoc() && !(await confirmDlg(T('confirmNew')))) return;
    titleIn.value = '';
    setDoc(BLANK);
    saveLocal();
  }

  /* ---------- wiring ---------- */
  // toolbar buttons must not take the caret away from the page
  $$('#fmt button, #ctx button').forEach((b) => b.addEventListener('mousedown', (e) => e.preventDefault()));
  $$('[data-cmd]').forEach((b) => b.addEventListener('click', () => {
    const c = b.dataset.cmd;
    if (c === 'indent' || c === 'outdent') return indent(c === 'indent' ? 1 : -1);
    if (c === 'removeFormat') { exec('removeFormat'); exec('unlink'); return; }
    exec(c);
  }));
  $('#selBlock').addEventListener('change', (e) => { exec('formatBlock', '<' + e.target.value + '>'); });
  $('#selFont').addEventListener('change', (e) => { exec('fontName', e.target.value, true); });
  $('#selSize').addEventListener('change', (e) => { setSize(parseFloat(e.target.value)); });
  $('#inFore').addEventListener('change', (e) => { $('#swFore').style.background = e.target.value; exec('foreColor', e.target.value, true); });
  $('#inHi').addEventListener('change', (e) => { $('#swHi').style.background = e.target.value; exec('hiliteColor', e.target.value, true); });
  $('#btnLink').addEventListener('click', editLink);
  $('#btnLinkEdit').addEventListener('click', editLink);
  $('#btnUnlink').addEventListener('click', () => {
    const a = anchorEl() && anchorEl().closest('a');
    if (a && inDoc(a)) { a.replaceWith(...a.childNodes); afterEdit(); }
  });
  $('#btnImg').addEventListener('click', () => $('#imgIn').click());
  $('#imgIn').addEventListener('change', (e) => { insertImages(Array.from(e.target.files || [])); e.target.value = ''; });
  $('#btnTable').addEventListener('click', insertTable);
  $$('[data-tbl]').forEach((b) => b.addEventListener('click', () => tableOp(b.dataset.tbl)));
  $$('[data-iw]').forEach((b) => b.addEventListener('click', () => {
    if (!selImg) return;
    if (b.dataset.iw === 'del') { const i = selImg; selectImg(null); i.remove(); afterEdit(); return; }
    selImg.style.width = b.dataset.iw + '%';
    selImg.style.height = 'auto';
    afterEdit();
  }));

  $('#btnNew').addEventListener('click', newDoc);
  $('#btnOpen').addEventListener('click', () => $('#fileIn').click());
  $('#fileIn').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; openFile(f); });
  $('#btnSave').addEventListener('click', saveDocx);
  $('#btnPdf').addEventListener('click', printDoc);
  titleIn.addEventListener('input', () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveLocal, 500); });
  titleIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); restoreSel(); } });

  document.addEventListener('selectionchange', () => {
    const s = getSelection();
    if (s.rangeCount && inDoc(s.anchorNode)) savedRange = s.getRangeAt(0).cloneRange();
    scheduleState();
  });
  doc.addEventListener('beforeinput', () => {
    // after "select all + delete" the page may have no paragraph left to type into
    if (!doc.firstElementChild || doc.innerHTML === '<br>') { doc.innerHTML = BLANK; caretIn(doc.firstElementChild); }
  });
  doc.addEventListener('input', () => {
    if (doc.querySelector('font')) normalizeFonts();
    fixNesting();
    if (!doc.firstElementChild) doc.innerHTML = BLANK;
    afterEdit();
  });
  doc.addEventListener('click', (e) => {
    const img = e.target.closest('img');
    selectImg(img && inDoc(img) ? img : null);
    const a = e.target.closest('a');
    if (a && (e.ctrlKey || e.metaKey)) { const u = cleanUrl(a.getAttribute('href')); if (u) window.open(u, '_blank', 'noopener'); }
  });
  doc.addEventListener('keydown', (e) => {
    if (selImg && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); const i = selImg; selectImg(null); i.remove(); afterEdit(); return; }
    if (e.key === 'Tab') {
      const c = cellCtx();
      if (c) {
        e.preventDefault();
        const cells = Array.from(c.table.querySelectorAll('td,th'));
        let i = cells.indexOf(c.cell) + (e.shiftKey ? -1 : 1);
        if (i >= cells.length) { tableOp('rowBelow'); return; }
        caretIn(cells[Math.max(0, i)]);
        return;
      }
      e.preventDefault();
      const a = anchorEl();
      if (a && a.closest('li')) indent(e.shiftKey ? -1 : 1); else exec('insertText', '\t');
    }
  });
  doc.addEventListener('paste', (e) => {
    const cd = e.clipboardData;
    if (!cd) return;
    const files = Array.from(cd.files || []).filter((f) => /^image\//.test(f.type));
    const html = cd.getData('text/html');
    if (files.length && !html) { e.preventDefault(); insertImages(files); return; }
    if (html) {
      e.preventDefault();
      const clean = htmlToFragmentHtml(html.replace(/<!--[\s\S]*?-->/g, ''));
      if (clean) exec('insertHTML', clean);
    }
  });

  document.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && !e.altKey && k === 's') { e.preventDefault(); saveDocx(); }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && k === 'o') { e.preventDefault(); $('#fileIn').click(); }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && k === 'p') { e.preventDefault(); printDoc(); }
  });

  // drag a file onto the window to open it
  let dragDepth = 0;
  const hasFiles = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
  window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth++; $('#drop').hidden = false; });
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('#drop').hidden = true; } });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    $('#drop').hidden = true;
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length && files.every((f) => /^image\//.test(f.type))) { insertImages(files); return; }
    openFile(files[0]);
  });

  window.addEventListener('langchange', () => { updateCount(); if ($('#stSave').textContent) saveLocal(); });
  window.addEventListener('beforeprint', () => selectImg(null));

  /* ---------- start ---------- */
  (function start() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) {}
    if (data && typeof data.html === 'string') {
      titleIn.value = typeof data.title === 'string' ? data.title : '';
      doc.innerHTML = htmlToFragmentHtml(data.html) || BLANK;
      if (!doc.firstElementChild) doc.innerHTML = BLANK;
      fixNesting();
      autoDir();
    }
    updateCount();
    // place the caret at the end of the text, ready to type
    const last = doc.lastElementChild;
    if (last && window.matchMedia('(min-width: 761px)').matches) {
      doc.focus({ preventScroll: true });
      const r = document.createRange();
      r.selectNodeContents(last);
      r.collapse(false);
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
    }
    hideToast();
  })();

  // for testing in the console
  window.__doced = { buildDocx, openFile, exportHtml, setDoc };
})();
