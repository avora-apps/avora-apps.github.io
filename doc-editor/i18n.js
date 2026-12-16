'use strict';
/* Dil desteği. Her anahtar: [tr, en, de, fr, es] */
const LANGS = [
  { code: 'tr', name: 'Türkçe' }, { code: 'en', name: 'English' }, { code: 'de', name: 'Deutsch' },
  { code: 'fr', name: 'Français' }, { code: 'es', name: 'Español' },
];
const DICT = {
  nApps: ['Uygulamalar', 'Apps', 'Apps', 'Apps', 'Apps'],
  nBiz: ['İşletmeler', 'For business', 'Für Unternehmen', 'Entreprises', 'Para empresas'],
  nPdf: ['PDF Düzenle', 'Edit PDF', 'PDF bearbeiten', 'Modifier un PDF', 'Editar PDF'],
  nDoc: ['Belge Düzenle', 'Edit document', 'Dokument bearbeiten', 'Modifier un document', 'Editar documento'],
  nAbout: ['Hakkımızda', 'About', 'Über uns', 'À propos', 'Nosotros'],
  nContact: ['İletişim', 'Contact', 'Kontakt', 'Contact', 'Contacto'],
  nMenu: ['Menü', 'Menu', 'Menü', 'Menu', 'Menú'],

  brand: ['Belge Düzenleyici', 'Document Editor', 'Dokument-Editor', 'Éditeur de documents', 'Editor de documentos'],
  fmtA: ['Biçimlendirme', 'Formatting', 'Formatierung', 'Mise en forme', 'Formato'],
  docA: ['Belge', 'Document', 'Dokument', 'Document', 'Documento'],
  untitled: ['Adsız belge', 'Untitled document', 'Unbenanntes Dokument', 'Document sans titre', 'Documento sin título'],
  titleT: ['Dosya adı', 'File name', 'Dateiname', 'Nom du fichier', 'Nombre del archivo'],
  new: ['Yeni', 'New', 'Neu', 'Nouveau', 'Nuevo'],
  newT: ['Boş bir belge başlat', 'Start a blank document', 'Leeres Dokument beginnen', 'Commencer un document vierge', 'Empezar un documento en blanco'],
  open: ['Aç', 'Open', 'Öffnen', 'Ouvrir', 'Abrir'],
  openT: ['Word (.docx) ya da metin dosyası aç', 'Open a Word (.docx) or text file', 'Word- (.docx) oder Textdatei öffnen', 'Ouvrir un fichier Word (.docx) ou texte', 'Abrir un archivo de Word (.docx) o de texto'],
  save: ['.docx kaydet', 'Save .docx', '.docx speichern', 'Enregistrer .docx', 'Guardar .docx'],
  saveT: ['Word belgesi olarak kaydet (Ctrl+S)', 'Save as a Word document (Ctrl+S)', 'Als Word-Dokument speichern (Strg+S)', 'Enregistrer en document Word (Ctrl+S)', 'Guardar como documento de Word (Ctrl+S)'],
  pdf: ['PDF / Yazdır', 'PDF / Print', 'PDF / Drucken', 'PDF / Imprimer', 'PDF / Imprimir'],
  pdfT: ['Yazdır ya da PDF olarak kaydet', 'Print or save as PDF', 'Drucken oder als PDF speichern', 'Imprimer ou enregistrer en PDF', 'Imprimir o guardar como PDF'],
  langT: ['Dil', 'Language', 'Sprache', 'Langue', 'Idioma'],

  undoT: ['Geri al (Ctrl+Z)', 'Undo (Ctrl+Z)', 'Rückgängig (Strg+Z)', 'Annuler (Ctrl+Z)', 'Deshacer (Ctrl+Z)'],
  redoT: ['Yinele (Ctrl+Y)', 'Redo (Ctrl+Y)', 'Wiederholen (Strg+Y)', 'Rétablir (Ctrl+Y)', 'Rehacer (Ctrl+Y)'],
  styleT: ['Paragraf stili', 'Paragraph style', 'Absatzformat', 'Style de paragraphe', 'Estilo de párrafo'],
  bNormal: ['Normal metin', 'Normal text', 'Standardtext', 'Texte normal', 'Texto normal'],
  bH1: ['Başlık 1', 'Heading 1', 'Überschrift 1', 'Titre 1', 'Título 1'],
  bH2: ['Başlık 2', 'Heading 2', 'Überschrift 2', 'Titre 2', 'Título 2'],
  bH3: ['Başlık 3', 'Heading 3', 'Überschrift 3', 'Titre 3', 'Título 3'],
  bQuote: ['Alıntı', 'Quote', 'Zitat', 'Citation', 'Cita'],
  fontT: ['Yazı tipi', 'Font', 'Schriftart', 'Police', 'Fuente'],
  sizeT: ['Yazı boyutu (pt)', 'Font size (pt)', 'Schriftgröße (pt)', 'Taille (pt)', 'Tamaño (pt)'],
  boldT: ['Kalın (Ctrl+B)', 'Bold (Ctrl+B)', 'Fett (Strg+B)', 'Gras (Ctrl+B)', 'Negrita (Ctrl+B)'],
  italicT: ['İtalik (Ctrl+I)', 'Italic (Ctrl+I)', 'Kursiv (Strg+I)', 'Italique (Ctrl+I)', 'Cursiva (Ctrl+I)'],
  underT: ['Altı çizili (Ctrl+U)', 'Underline (Ctrl+U)', 'Unterstrichen (Strg+U)', 'Souligné (Ctrl+U)', 'Subrayado (Ctrl+U)'],
  strikeT: ['Üstü çizili', 'Strikethrough', 'Durchgestrichen', 'Barré', 'Tachado'],
  colorT: ['Yazı rengi', 'Text color', 'Schriftfarbe', 'Couleur du texte', 'Color del texto'],
  hiliteT: ['Vurgu rengi', 'Highlight color', 'Hervorhebung', 'Surlignage', 'Resaltado'],
  alLT: ['Sola hizala', 'Align left', 'Linksbündig', 'Aligner à gauche', 'Alinear a la izquierda'],
  alCT: ['Ortala', 'Center', 'Zentriert', 'Centrer', 'Centrar'],
  alRT: ['Sağa hizala', 'Align right', 'Rechtsbündig', 'Aligner à droite', 'Alinear a la derecha'],
  alJT: ['İki yana yasla', 'Justify', 'Blocksatz', 'Justifier', 'Justificar'],
  ulT: ['Madde işaretli liste', 'Bulleted list', 'Aufzählung', 'Liste à puces', 'Lista con viñetas'],
  olT: ['Numaralı liste', 'Numbered list', 'Nummerierung', 'Liste numérotée', 'Lista numerada'],
  outT: ['Girintiyi azalt', 'Decrease indent', 'Einzug verkleinern', 'Diminuer le retrait', 'Reducir sangría'],
  inT: ['Girintiyi artır', 'Increase indent', 'Einzug vergrößern', 'Augmenter le retrait', 'Aumentar sangría'],
  linkT: ['Bağlantı ekle', 'Insert link', 'Link einfügen', 'Insérer un lien', 'Insertar enlace'],
  imgT: ['Resim ekle', 'Insert image', 'Bild einfügen', 'Insérer une image', 'Insertar imagen'],
  tableT: ['Tablo ekle', 'Insert table', 'Tabelle einfügen', 'Insérer un tableau', 'Insertar tabla'],
  hrT: ['Yatay çizgi', 'Horizontal line', 'Horizontale Linie', 'Ligne horizontale', 'Línea horizontal'],
  clearT: ['Biçimi temizle', 'Clear formatting', 'Formatierung löschen', 'Effacer la mise en forme', 'Borrar formato'],

  table: ['Tablo', 'Table', 'Tabelle', 'Tableau', 'Tabla'],
  rowAbove: ['+ Üste satır', '+ Row above', '+ Zeile oben', '+ Ligne au-dessus', '+ Fila arriba'],
  rowBelow: ['+ Alta satır', '+ Row below', '+ Zeile unten', '+ Ligne en dessous', '+ Fila abajo'],
  colLeft: ['+ Sola sütun', '+ Column left', '+ Spalte links', '+ Colonne à gauche', '+ Columna izquierda'],
  colRight: ['+ Sağa sütun', '+ Column right', '+ Spalte rechts', '+ Colonne à droite', '+ Columna derecha'],
  delRow: ['Satırı sil', 'Delete row', 'Zeile löschen', 'Supprimer la ligne', 'Eliminar fila'],
  delCol: ['Sütunu sil', 'Delete column', 'Spalte löschen', 'Supprimer la colonne', 'Eliminar columna'],
  delTable: ['Tabloyu sil', 'Delete table', 'Tabelle löschen', 'Supprimer le tableau', 'Eliminar tabla'],
  image: ['Resim', 'Image', 'Bild', 'Image', 'Imagen'],
  delete: ['Sil', 'Delete', 'Löschen', 'Supprimer', 'Eliminar'],
  link: ['Bağlantı', 'Link', 'Link', 'Lien', 'Enlace'],
  edit: ['Düzenle', 'Edit', 'Bearbeiten', 'Modifier', 'Editar'],
  unlink: ['Bağlantıyı kaldır', 'Remove link', 'Link entfernen', 'Supprimer le lien', 'Quitar enlace'],

  dLinkTitle: ['Bağlantı', 'Link', 'Link', 'Lien', 'Enlace'],
  dLinkText: ['Görünen metin', 'Text to show', 'Angezeigter Text', 'Texte à afficher', 'Texto que se muestra'],
  dLinkUrl: ['Adres', 'Address', 'Adresse', 'Adresse', 'Dirección'],
  dTableTitle: ['Tablo ekle', 'Insert table', 'Tabelle einfügen', 'Insérer un tableau', 'Insertar tabla'],
  dRows: ['Satır', 'Rows', 'Zeilen', 'Lignes', 'Filas'],
  dCols: ['Sütun', 'Columns', 'Spalten', 'Colonnes', 'Columnas'],
  dHeader: ['İlk satır başlık olsun', 'First row is a header', 'Erste Zeile als Kopfzeile', 'Première ligne en en-tête', 'Primera fila como encabezado'],
  cancel: ['Vazgeç', 'Cancel', 'Abbrechen', 'Annuler', 'Cancelar'],
  ok: ['Tamam', 'OK', 'OK', 'OK', 'Aceptar'],

  words: ['{n} kelime', '{n} words', '{n} Wörter', '{n} mots', '{n} palabras'],
  chars: ['{n} karakter', '{n} characters', '{n} Zeichen', '{n} caractères', '{n} caracteres'],
  saved: ['Bu tarayıcıda kaydedildi', 'Saved in this browser', 'In diesem Browser gespeichert', 'Enregistré dans ce navigateur', 'Guardado en este navegador'],
  tooBig: ['Belge, otomatik kayıt için çok büyük. .docx olarak kaydet.', 'Too big to keep automatically. Save it as .docx.', 'Zu groß zum automatischen Speichern. Als .docx speichern.', 'Trop volumineux pour l’enregistrement automatique. Enregistrez en .docx.', 'Demasiado grande para guardarlo automáticamente. Guárdalo como .docx.'],
  private: ['Dosyaların cihazında kalır, hiçbir yere yüklenmez.', 'Your files stay on your device and are never uploaded.', 'Deine Dateien bleiben auf deinem Gerät und werden nie hochgeladen.', 'Vos fichiers restent sur votre appareil et ne sont jamais envoyés.', 'Tus archivos se quedan en tu dispositivo y nunca se suben.'],
  dropHere: ['Açmak için dosyayı bırak', 'Drop the file to open it', 'Datei zum Öffnen hier ablegen', 'Déposez le fichier pour l’ouvrir', 'Suelta el archivo para abrirlo'],

  confirmNew: ['Şu anki belge silinecek. Önce kaydetmek istersen Vazgeç’e bas.', 'The current document will be cleared. Press Cancel if you want to save it first.', 'Das aktuelle Dokument wird geleert. Drücke Abbrechen, um es zuerst zu speichern.', 'Le document actuel sera effacé. Appuyez sur Annuler pour l’enregistrer d’abord.', 'El documento actual se borrará. Pulsa Cancelar si quieres guardarlo antes.'],
  confirmOpen: ['Açılan dosya şu anki belgenin yerini alacak. Devam edilsin mi?', 'The opened file will replace the current document. Continue?', 'Die geöffnete Datei ersetzt das aktuelle Dokument. Fortfahren?', 'Le fichier ouvert remplacera le document actuel. Continuer ?', 'El archivo abierto reemplazará el documento actual. ¿Continuar?'],
  loading: ['Hazırlanıyor…', 'Working…', 'Wird vorbereitet…', 'Préparation…', 'Preparando…'],
  opened: ['Açıldı. Not: Word’deki bazı renkler, yazı tipleri ve hizalamalar aktarılmamış olabilir.', 'Opened. Note: some colors, fonts and alignment from Word may not carry over.', 'Geöffnet. Hinweis: Manche Farben, Schriften und Ausrichtungen aus Word werden evtl. nicht übernommen.', 'Ouvert. Remarque : certaines couleurs, polices et alignements de Word peuvent ne pas être repris.', 'Abierto. Nota: algunos colores, fuentes y alineaciones de Word pueden no conservarse.'],
  openedTxt: ['Açıldı.', 'Opened.', 'Geöffnet.', 'Ouvert.', 'Abierto.'],
  savedDocx: ['.docx dosyası indirildi.', 'The .docx file was downloaded.', 'Die .docx-Datei wurde heruntergeladen.', 'Le fichier .docx a été téléchargé.', 'Se descargó el archivo .docx.'],
  printHint: ['Yazdırma penceresinde “PDF olarak kaydet”i seçebilirsin.', 'In the print window you can choose “Save as PDF”.', 'Im Druckfenster kannst du „Als PDF speichern“ wählen.', 'Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».', 'En la ventana de impresión puedes elegir «Guardar como PDF».'],
  errOpen: ['Dosya açılamadı. Bozuk ya da desteklenmeyen bir dosya olabilir (.doc değil .docx gerekir).', 'The file could not be opened. It may be damaged or unsupported (.docx is needed, not .doc).', 'Die Datei konnte nicht geöffnet werden. Sie ist evtl. beschädigt oder nicht unterstützt (.docx nötig, nicht .doc).', 'Impossible d’ouvrir le fichier. Il est peut-être endommagé ou non pris en charge (.docx requis, pas .doc).', 'No se pudo abrir el archivo. Puede estar dañado o no ser compatible (se necesita .docx, no .doc).'],
  errSave: ['Kaydedilemedi. Lütfen tekrar dene.', 'Could not save. Please try again.', 'Speichern fehlgeschlagen. Bitte erneut versuchen.', 'Échec de l’enregistrement. Réessayez.', 'No se pudo guardar. Inténtalo de nuevo.'],
  errImg: ['Bu resim eklenemedi.', 'This image could not be added.', 'Dieses Bild konnte nicht eingefügt werden.', 'Impossible d’ajouter cette image.', 'No se pudo añadir esta imagen.'],
  noSel: ['Önce bir yazı seç ya da imleci yerleştir.', 'Select some text or place the cursor first.', 'Markiere zuerst Text oder setze den Cursor.', 'Sélectionnez d’abord du texte ou placez le curseur.', 'Primero selecciona texto o coloca el cursor.'],
};

let LANG = (function pick() {
  const ok = c => LANGS.some(l => l.code === c);
  const q = new URLSearchParams(location.search).get('lang');
  if (q && ok(q)) return q;
  try {
    const s = localStorage.getItem('doced.lang') || localStorage.getItem('pdfed.lang') || localStorage.getItem('avora.lang');
    if (s && ok(s)) return s;
  } catch (e) {}
  for (const l of navigator.languages || [navigator.language || '']) { const c = String(l).slice(0, 2).toLowerCase(); if (ok(c)) return c; }
  return 'en';
})();

function T(key, vars) {
  const row = DICT[key]; if (!row) return key;
  let s = row[LANGS.findIndex(l => l.code === LANG)] ?? row[1];
  if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
  return s;
}

/* data-i18n="anahtar" → metin, data-i18n-title, data-i18n-ph → title / placeholder */
function applyI18n() {
  document.documentElement.lang = LANG;
  document.querySelectorAll('[data-i18n]').forEach(n => { n.textContent = T(n.dataset.i18n); });
  document.querySelectorAll('[data-i18n-title]').forEach(n => { n.title = T(n.dataset.i18nTitle); n.setAttribute('aria-label', n.title); });
  document.querySelectorAll('[data-i18n-aria]').forEach(n => { n.setAttribute('aria-label', T(n.dataset.i18nAria)); });
  document.querySelectorAll('[data-i18n-ph]').forEach(n => { n.placeholder = T(n.dataset.i18nPh); });
  document.querySelectorAll('a[data-site]').forEach(a => {
    const u = new URL(a.getAttribute('href'), location.origin);
    u.searchParams.set('lang', LANG);
    a.setAttribute('href', u.pathname + u.search + u.hash);
  });
  const sel = document.getElementById('langSel');
  if (sel) sel.value = LANG;
  document.title = T('brand') + ' · Avora Apps';
}

function setLang(code) {
  LANG = code;
  try { localStorage.setItem('doced.lang', code); } catch (e) {}
  applyI18n();
  window.dispatchEvent(new Event('langchange'));
}

(function initLangSel() {
  const sel = document.getElementById('langSel');
  if (sel) {
    sel.innerHTML = LANGS.map(l => `<option value="${l.code}">${l.name}</option>`).join('');
    sel.addEventListener('change', () => setLang(sel.value));
  }
  applyI18n();
})();
