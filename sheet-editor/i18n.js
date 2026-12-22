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
  nSheet: ['Excel Düzenle', 'Edit Excel', 'Excel bearbeiten', 'Modifier un Excel', 'Editar Excel'],
  nAbout: ['Hakkımızda', 'About', 'Über uns', 'À propos', 'Nosotros'],
  nContact: ['İletişim', 'Contact', 'Kontakt', 'Contact', 'Contacto'],
  nMenu: ['Menü', 'Menu', 'Menü', 'Menu', 'Menú'],
  fmtA: ['Biçimlendirme', 'Formatting', 'Formatierung', 'Mise en forme', 'Formato'],
  titleT: ['Dosya adı', 'File name', 'Dateiname', 'Nom du fichier', 'Nombre del archivo'],
  new: ['Yeni', 'New', 'Neu', 'Nouveau', 'Nuevo'],
  pdf: ['PDF / Yazdır', 'PDF / Print', 'PDF / Drucken', 'PDF / Imprimer', 'PDF / Imprimir'],
  pdfT: ['Yazdır ya da PDF olarak kaydet', 'Print or save as PDF', 'Drucken oder als PDF speichern', 'Imprimer ou enregistrer en PDF', 'Imprimir o guardar como PDF'],
  langT: ['Dil', 'Language', 'Sprache', 'Langue', 'Idioma'],
  open: ['Aç', 'Open', 'Öffnen', 'Ouvrir', 'Abrir'],
  undoT: ['Geri al (Ctrl+Z)', 'Undo (Ctrl+Z)', 'Rückgängig (Strg+Z)', 'Annuler (Ctrl+Z)', 'Deshacer (Ctrl+Z)'],
  redoT: ['Yinele (Ctrl+Y)', 'Redo (Ctrl+Y)', 'Wiederholen (Strg+Y)', 'Rétablir (Ctrl+Y)', 'Rehacer (Ctrl+Y)'],
  fontT: ['Yazı tipi', 'Font', 'Schriftart', 'Police', 'Fuente'],
  sizeT: ['Yazı boyutu (pt)', 'Font size (pt)', 'Schriftgröße (pt)', 'Taille (pt)', 'Tamaño (pt)'],
  boldT: ['Kalın (Ctrl+B)', 'Bold (Ctrl+B)', 'Fett (Strg+B)', 'Gras (Ctrl+B)', 'Negrita (Ctrl+B)'],
  italicT: ['İtalik (Ctrl+I)', 'Italic (Ctrl+I)', 'Kursiv (Strg+I)', 'Italique (Ctrl+I)', 'Cursiva (Ctrl+I)'],
  underT: ['Altı çizili (Ctrl+U)', 'Underline (Ctrl+U)', 'Unterstrichen (Strg+U)', 'Souligné (Ctrl+U)', 'Subrayado (Ctrl+U)'],
  strikeT: ['Üstü çizili', 'Strikethrough', 'Durchgestrichen', 'Barré', 'Tachado'],
  colorT: ['Yazı rengi', 'Text color', 'Schriftfarbe', 'Couleur du texte', 'Color del texto'],
  alLT: ['Sola hizala', 'Align left', 'Linksbündig', 'Aligner à gauche', 'Alinear a la izquierda'],
  alCT: ['Ortala', 'Center', 'Zentriert', 'Centrer', 'Centrar'],
  alRT: ['Sağa hizala', 'Align right', 'Rechtsbündig', 'Aligner à droite', 'Alinear a la derecha'],
  cancel: ['Vazgeç', 'Cancel', 'Abbrechen', 'Annuler', 'Cancelar'],
  ok: ['Tamam', 'OK', 'OK', 'OK', 'Aceptar'],
  saved: ['Bu tarayıcıda kaydedildi', 'Saved in this browser', 'In diesem Browser gespeichert', 'Enregistré dans ce navigateur', 'Guardado en este navegador'],
  private: ['Dosyaların cihazında kalır, hiçbir yere yüklenmez.', 'Your files stay on your device and are never uploaded.', 'Deine Dateien bleiben auf deinem Gerät und werden nie hochgeladen.', 'Vos fichiers restent sur votre appareil et ne sont jamais envoyés.', 'Tus archivos se quedan en tu dispositivo y nunca se suben.'],
  dropHere: ['Açmak için dosyayı bırak', 'Drop the file to open it', 'Datei zum Öffnen hier ablegen', 'Déposez le fichier pour l’ouvrir', 'Suelta el archivo para abrirlo'],
  loading: ['Hazırlanıyor…', 'Working…', 'Wird vorbereitet…', 'Préparation…', 'Preparando…'],
  openedTxt: ['Açıldı.', 'Opened.', 'Geöffnet.', 'Ouvert.', 'Abierto.'],
  printHint: ['Yazdırma penceresinde “PDF olarak kaydet”i seçebilirsin.', 'In the print window you can choose “Save as PDF”.', 'Im Druckfenster kannst du „Als PDF speichern“ wählen.', 'Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».', 'En la ventana de impresión puedes elegir «Guardar como PDF».'],
  errSave: ['Kaydedilemedi. Lütfen tekrar dene.', 'Could not save. Please try again.', 'Speichern fehlgeschlagen. Bitte erneut versuchen.', 'Échec de l’enregistrement. Réessayez.', 'No se pudo guardar. Inténtalo de nuevo.'],
  delete: ['Sil', 'Delete', 'Löschen', 'Supprimer', 'Eliminar'],
  brand: ['Excel Düzenleyici', 'Excel Editor', 'Excel-Editor', 'Éditeur Excel', 'Editor de Excel'],
  untitled: ['Adsız tablo', 'Untitled spreadsheet', 'Unbenannte Tabelle', 'Tableur sans titre', 'Hoja sin título'],
  newT: ['Boş bir tablo başlat', 'Start a blank spreadsheet', 'Leere Tabelle beginnen', 'Commencer un tableur vierge', 'Empezar una hoja en blanco'],
  openT: ['Excel (.xlsx) ya da CSV dosyası aç (Ctrl+O)', 'Open an Excel (.xlsx) or CSV file (Ctrl+O)', 'Excel- (.xlsx) oder CSV-Datei öffnen (Strg+O)', 'Ouvrir un fichier Excel (.xlsx) ou CSV (Ctrl+O)', 'Abrir un archivo de Excel (.xlsx) o CSV (Ctrl+O)'],
  save: ['.xlsx kaydet', 'Save .xlsx', '.xlsx speichern', 'Enregistrer .xlsx', 'Guardar .xlsx'],
  saveT: ['Excel dosyası olarak kaydet (Ctrl+S)', 'Save as an Excel file (Ctrl+S)', 'Als Excel-Datei speichern (Strg+S)', 'Enregistrer en fichier Excel (Ctrl+S)', 'Guardar como archivo de Excel (Ctrl+S)'],
  csv: ['CSV', 'CSV', 'CSV', 'CSV', 'CSV'],
  csvT: ['Bu sayfayı CSV olarak kaydet', 'Save this sheet as CSV', 'Dieses Blatt als CSV speichern', 'Enregistrer cette feuille en CSV', 'Guardar esta hoja como CSV'],
  fillT: ['Dolgu rengi', 'Fill color', 'Füllfarbe', 'Couleur de remplissage', 'Color de relleno'],
  borderT: ['Kenarlıklar', 'Borders', 'Rahmen', 'Bordures', 'Bordes'],
  wrapT: ['Metni kaydır', 'Wrap text', 'Textumbruch', 'Renvoyer à la ligne', 'Ajustar texto'],
  mergeT: ['Hücreleri birleştir / ayır', 'Merge / unmerge cells', 'Zellen verbinden / trennen', 'Fusionner / séparer les cellules', 'Combinar / separar celdas'],
  nfT: ['Sayı biçimi', 'Number format', 'Zahlenformat', 'Format de nombre', 'Formato de número'],
  nf_gen: ['Genel', 'General', 'Standard', 'Standard', 'General'],
  nf_num: ['Sayı', 'Number', 'Zahl', 'Nombre', 'Número'],
  nf_cur: ['Para birimi', 'Currency', 'Währung', 'Monétaire', 'Moneda'],
  nf_pct: ['Yüzde', 'Percent', 'Prozent', 'Pourcentage', 'Porcentaje'],
  nf_date: ['Tarih', 'Date', 'Datum', 'Date', 'Fecha'],
  nf_time: ['Saat', 'Time', 'Uhrzeit', 'Heure', 'Hora'],
  nf_text: ['Metin', 'Text', 'Text', 'Texte', 'Texto'],
  nf_other: ['Özel', 'Custom', 'Benutzerdef.', 'Personnalisé', 'Personalizado'],
  decLT: ['Ondalığı azalt', 'Fewer decimals', 'Weniger Dezimalstellen', 'Moins de décimales', 'Menos decimales'],
  decMT: ['Ondalığı artır', 'More decimals', 'Mehr Dezimalstellen', 'Plus de décimales', 'Más decimales'],
  sumT: ['Otomatik toplam (Alt+=)', 'AutoSum (Alt+=)', 'AutoSumme (Alt+=)', 'Somme automatique (Alt+=)', 'Autosuma (Alt+=)'],
  sSUM: ['Toplam', 'Sum', 'Summe', 'Somme', 'Suma'],
  sAVERAGE: ['Ortalama', 'Average', 'Mittelwert', 'Moyenne', 'Promedio'],
  sCOUNT: ['Say', 'Count', 'Anzahl', 'Nombre', 'Contar'],
  sMAX: ['En büyük', 'Max', 'Maximum', 'Maximum', 'Máximo'],
  sMIN: ['En küçük', 'Min', 'Minimum', 'Minimum', 'Mínimo'],
  rc: ['Satır / Sütun', 'Rows / Columns', 'Zeilen / Spalten', 'Lignes / Colonnes', 'Filas / Columnas'],
  data: ['Veri', 'Data', 'Daten', 'Données', 'Datos'],
  rowAbove: ['Üste satır ekle', 'Insert row above', 'Zeile oben einfügen', 'Insérer une ligne au-dessus', 'Insertar fila arriba'],
  rowBelow: ['Alta satır ekle', 'Insert row below', 'Zeile unten einfügen', 'Insérer une ligne en dessous', 'Insertar fila abajo'],
  colLeft: ['Sola sütun ekle', 'Insert column left', 'Spalte links einfügen', 'Insérer une colonne à gauche', 'Insertar columna a la izquierda'],
  colRight: ['Sağa sütun ekle', 'Insert column right', 'Spalte rechts einfügen', 'Insérer une colonne à droite', 'Insertar columna a la derecha'],
  delRow: ['Satırları sil', 'Delete rows', 'Zeilen löschen', 'Supprimer les lignes', 'Eliminar filas'],
  delCol: ['Sütunları sil', 'Delete columns', 'Spalten löschen', 'Supprimer les colonnes', 'Eliminar columnas'],
  hideRow: ['Satırları gizle', 'Hide rows', 'Zeilen ausblenden', 'Masquer les lignes', 'Ocultar filas'],
  hideCol: ['Sütunları gizle', 'Hide columns', 'Spalten ausblenden', 'Masquer les colonnes', 'Ocultar columnas'],
  unhide: ['Gizlenenleri göster', 'Show hidden ones', 'Ausgeblendete anzeigen', 'Afficher les éléments masqués', 'Mostrar lo oculto'],
  fitCol: ['Sütunu içeriğe sığdır', 'Fit column to content', 'Spalte an Inhalt anpassen', 'Ajuster la colonne au contenu', 'Ajustar columna al contenido'],
  sortA: ['A → Z sırala', 'Sort A → Z', 'Sortieren A → Z', 'Trier A → Z', 'Ordenar A → Z'],
  sortZ: ['Z → A sırala', 'Sort Z → A', 'Sortieren Z → A', 'Trier Z → A', 'Ordenar Z → A'],
  findM: ['Bul ve değiştir (Ctrl+F)', 'Find and replace (Ctrl+F)', 'Suchen und ersetzen (Strg+F)', 'Rechercher et remplacer (Ctrl+F)', 'Buscar y reemplazar (Ctrl+F)'],
  freeze1: ['İlk satırı dondur', 'Freeze first row', 'Erste Zeile fixieren', 'Figer la première ligne', 'Inmovilizar primera fila'],
  freezeH: ['Seçili hücreye kadar dondur', 'Freeze up to selected cell', 'Bis zur Zelle fixieren', 'Figer jusqu’à la cellule', 'Inmovilizar hasta la celda'],
  unfreeze: ['Dondurmayı kaldır', 'Unfreeze', 'Fixierung aufheben', 'Libérer les volets', 'Movilizar paneles'],
  cut: ['Kes', 'Cut', 'Ausschneiden', 'Couper', 'Cortar'],
  copy: ['Kopyala', 'Copy', 'Kopieren', 'Copier', 'Copiar'],
  paste: ['Yapıştır', 'Paste', 'Einfügen', 'Coller', 'Pegar'],
  clear: ['İçeriği temizle', 'Clear contents', 'Inhalte löschen', 'Effacer le contenu', 'Borrar contenido'],
  clearF: ['Biçimi temizle', 'Clear formatting', 'Formatierung löschen', 'Effacer la mise en forme', 'Borrar formato'],
  noFill: ['Dolgu yok', 'No fill', 'Keine Füllung', 'Aucun remplissage', 'Sin relleno'],
  bAll: ['Tüm kenarlıklar', 'All borders', 'Alle Rahmenlinien', 'Toutes les bordures', 'Todos los bordes'],
  bOut: ['Dış kenarlık', 'Outside border', 'Rahmen außen', 'Bordure extérieure', 'Borde exterior'],
  bBot: ['Alt kenarlık', 'Bottom border', 'Rahmen unten', 'Bordure inférieure', 'Borde inferior'],
  bTop: ['Üst kenarlık', 'Top border', 'Rahmen oben', 'Bordure supérieure', 'Borde superior'],
  bNone: ['Kenarlık yok', 'No border', 'Kein Rahmen', 'Aucune bordure', 'Sin borde'],
  nameT: ['Hücre adresi (gitmek için yaz)', 'Cell address (type to go there)', 'Zelladresse (eingeben zum Springen)', 'Adresse de cellule (saisir pour y aller)', 'Dirección de celda (escribe para ir)'],
  fxT: ['Değer ya da formül, örn. =TOPLA(A1:A5)', 'Value or formula, e.g. =SUM(A1:A5)', 'Wert oder Formel, z. B. =SUMME(A1:A5)', 'Valeur ou formule, ex. =SOMME(A1:A5)', 'Valor o fórmula, p. ej. =SUMA(A1:A5)'],
  gridA: ['{a}, {v}', '{a}, {v}', '{a}, {v}', '{a}, {v}', '{a}, {v}'],
  empty: ['boş', 'empty', 'leer', 'vide', 'vacía'],
  findPh: ['Bul', 'Find', 'Suchen', 'Rechercher', 'Buscar'],
  repPh: ['Şununla değiştir', 'Replace with', 'Ersetzen durch', 'Remplacer par', 'Reemplazar por'],
  rep1: ['Değiştir', 'Replace', 'Ersetzen', 'Remplacer', 'Reemplazar'],
  repAll: ['Tümünü değiştir', 'Replace all', 'Alle ersetzen', 'Tout remplacer', 'Reemplazar todo'],
  replaced: ['{n} değişiklik yapıldı.', '{n} replaced.', '{n} ersetzt.', '{n} remplacements.', '{n} reemplazos.'],
  prev: ['Önceki', 'Previous', 'Vorherige', 'Précédent', 'Anterior'],
  next: ['Sonraki', 'Next', 'Nächste', 'Suivant', 'Siguiente'],
  close: ['Kapat', 'Close', 'Schließen', 'Fermer', 'Cerrar'],
  sheet: ['Sayfa', 'Sheet', 'Tabelle', 'Feuille', 'Hoja'],
  addSheet: ['Sayfa ekle', 'Add sheet', 'Blatt hinzufügen', 'Ajouter une feuille', 'Añadir hoja'],
  rename: ['Yeniden adlandır', 'Rename', 'Umbenennen', 'Renommer', 'Cambiar nombre'],
  duplicate: ['Çoğalt', 'Duplicate', 'Duplizieren', 'Dupliquer', 'Duplicar'],
  moveL: ['Sola taşı', 'Move left', 'Nach links', 'Déplacer à gauche', 'Mover a la izquierda'],
  moveR: ['Sağa taşı', 'Move right', 'Nach rechts', 'Déplacer à droite', 'Mover a la derecha'],
  showHid: ['Gizli sayfayı göster: {n}', 'Show hidden sheet: {n}', 'Ausgeblendetes Blatt anzeigen: {n}', 'Afficher la feuille masquée : {n}', 'Mostrar hoja oculta: {n}'],
  sheetName: ['Sayfa adı', 'Sheet name', 'Blattname', 'Nom de la feuille', 'Nombre de la hoja'],
  errName: ['Bu ad kullanılamıyor. En çok 31 karakter olmalı; aynı ad ve \\ / ? * [ ] : olmaz.', 'This name can’t be used. Up to 31 characters, no duplicates and no \\ / ? * [ ] :', 'Dieser Name geht nicht. Höchstens 31 Zeichen, nicht doppelt, ohne \\ / ? * [ ] :', 'Ce nom est impossible. 31 caractères maximum, sans doublon ni \\ / ? * [ ] :', 'Este nombre no se puede usar. Máximo 31 caracteres, sin repetir y sin \\ / ? * [ ] :'],
  confirmDelSheet: ['“{n}” sayfası silinsin mi?', 'Delete the sheet “{n}”?', 'Blatt „{n}“ löschen?', 'Supprimer la feuille « {n} » ?', '¿Eliminar la hoja «{n}»?'],
  confirmNew: ['Şu anki tablo silinecek. Önce kaydetmek istersen Vazgeç’e bas.', 'The current spreadsheet will be cleared. Press Cancel if you want to save it first.', 'Die aktuelle Tabelle wird geleert. Drücke Abbrechen, um sie zuerst zu speichern.', 'Le tableur actuel sera effacé. Appuyez sur Annuler pour l’enregistrer d’abord.', 'La hoja actual se borrará. Pulsa Cancelar si quieres guardarla antes.'],
  confirmOpen: ['Açılan dosya şu anki tablonun yerini alacak. Devam edilsin mi?', 'The opened file will replace the current spreadsheet. Continue?', 'Die geöffnete Datei ersetzt die aktuelle Tabelle. Fortfahren?', 'Le fichier ouvert remplacera le tableur actuel. Continuer ?', 'El archivo abierto reemplazará la hoja actual. ¿Continuar?'],
  confirmMerge: ['Birleştirince yalnızca sol üstteki değer kalır. Devam edilsin mi?', 'Merging keeps only the top left value. Continue?', 'Beim Verbinden bleibt nur der Wert oben links. Fortfahren?', 'La fusion ne garde que la valeur en haut à gauche. Continuer ?', 'Al combinar solo queda el valor superior izquierdo. ¿Continuar?'],
  lostH: ['Bu dosyada koruyamadığımız şeyler var', 'This file has things we can’t keep', 'Diese Datei enthält Dinge, die wir nicht erhalten können', 'Ce fichier contient des éléments que nous ne pouvons pas conserver', 'Este archivo tiene cosas que no podemos conservar'],
  lostP: ['Hücreler, formüller ve biçimler açıldı. Buradan kaydedeceğin kopyada şunlar olmayacak:', 'Cells, formulas and formatting are open. A copy saved from here will not contain:', 'Zellen, Formeln und Formate sind geöffnet. Eine hier gespeicherte Kopie enthält nicht:', 'Cellules, formules et mises en forme sont ouvertes. Une copie enregistrée ici ne contiendra pas :', 'Se abrieron celdas, fórmulas y formatos. Una copia guardada aquí no tendrá:'],
  lostK: ['Asıl dosyan değişmez, onu sakla.', 'Your original file is not changed. Keep it.', 'Deine Originaldatei bleibt unverändert. Behalte sie.', 'Votre fichier d’origine n’est pas modifié. Gardez-le.', 'Tu archivo original no cambia. Consérvalo.'],
  l_macros: ['Makrolar', 'Macros', 'Makros', 'Macros', 'Macros'], l_charts: ['Grafikler', 'Charts', 'Diagramme', 'Graphiques', 'Gráficos'], l_images: ['Resimler', 'Images', 'Bilder', 'Images', 'Imágenes'], l_pivots: ['Özet tablolar', 'Pivot tables', 'Pivot-Tabellen', 'Tableaux croisés dynamiques', 'Tablas dinámicas'], l_comments: ['Yorumlar', 'Comments', 'Kommentare', 'Commentaires', 'Comentarios'],
  l_cond: ['Koşullu biçimlendirme', 'Conditional formatting', 'Bedingte Formatierung', 'Mise en forme conditionnelle', 'Formato condicional'], l_valid: ['Açılır listeler ve veri doğrulama', 'Drop-down lists and data validation', 'Auswahllisten und Datenprüfung', 'Listes déroulantes et validation des données', 'Listas desplegables y validación de datos'], l_hyper: ['Tıklanabilir bağlantılar (yazısı kalır)', 'Clickable links (their text stays)', 'Anklickbare Links (der Text bleibt)', 'Liens cliquables (leur texte reste)', 'Enlaces en los que se puede hacer clic (el texto queda)'], l_filters: ['Filtreler ve tablo stilleri', 'Filters and table styles', 'Filter und Tabellenformate', 'Filtres et styles de tableau', 'Filtros y estilos de tabla'],
  l_links: ['Tablo adı ya da başka dosya kullanan formüller (son değerleri kalır)', 'Formulas that use table names or other files (their last values stay)', 'Formeln mit Tabellennamen oder anderen Dateien (letzte Werte bleiben)', 'Formules utilisant des noms de tableau ou d’autres fichiers (les dernières valeurs restent)', 'Fórmulas que usan nombres de tabla u otros archivos (quedan los últimos valores)'],
  frozenN: ['{n} formülü burada hesaplayamıyoruz; dosyadaki son değerleri gösteriliyor ve formülleri korunuyor.', '{n} formulas can’t be calculated here; their last values from the file are shown and the formulas are kept.', '{n} Formeln können hier nicht berechnet werden; die letzten Werte aus der Datei werden gezeigt, die Formeln bleiben erhalten.', '{n} formules ne peuvent pas être calculées ici ; les dernières valeurs du fichier sont affichées et les formules conservées.', '{n} fórmulas no se pueden calcular aquí; se muestran los últimos valores del archivo y las fórmulas se conservan.'],
  savedX: ['.xlsx dosyası indirildi.', 'The .xlsx file was downloaded.', 'Die .xlsx-Datei wurde heruntergeladen.', 'Le fichier .xlsx a été téléchargé.', 'Se descargó el archivo .xlsx.'],
  savedCsv: ['Bu sayfanın CSV dosyası indirildi.', 'The CSV file of this sheet was downloaded.', 'Die CSV-Datei dieses Blatts wurde heruntergeladen.', 'Le fichier CSV de cette feuille a été téléchargé.', 'Se descargó el archivo CSV de esta hoja.'],
  tooBig: ['Tablo, otomatik kayıt için çok büyük. .xlsx olarak kaydet.', 'Too big to keep automatically. Save it as .xlsx.', 'Zu groß zum automatischen Speichern. Als .xlsx speichern.', 'Trop volumineux pour l’enregistrement automatique. Enregistrez en .xlsx.', 'Demasiado grande para guardarlo automáticamente. Guárdalo como .xlsx.'],
  errOpen: ['Dosya açılamadı. Bozuk, şifreli ya da desteklenmeyen bir dosya olabilir.', 'The file could not be opened. It may be damaged, password-protected or unsupported.', 'Die Datei konnte nicht geöffnet werden. Sie ist evtl. beschädigt, passwortgeschützt oder nicht unterstützt.', 'Impossible d’ouvrir le fichier. Il est peut-être endommagé, protégé par mot de passe ou non pris en charge.', 'No se pudo abrir el archivo. Puede estar dañado, protegido con contraseña o no ser compatible.'],
  errXls: ['Bu eski .xls biçimi. Dosyayı Excel’de .xlsx olarak kaydedip tekrar aç.', 'This is the old .xls format. Save the file as .xlsx in Excel, then open it again.', 'Das ist das alte .xls-Format. Speichere die Datei in Excel als .xlsx und öffne sie erneut.', 'C’est l’ancien format .xls. Enregistrez le fichier en .xlsx dans Excel, puis rouvrez-le.', 'Es el formato antiguo .xls. Guarda el archivo como .xlsx en Excel y vuelve a abrirlo.'],
  errFormula: ['Formülde bir hata var. Parantezleri ve işaretleri kontrol et.', 'There is a mistake in the formula. Check the brackets and signs.', 'Die Formel enthält einen Fehler. Prüfe Klammern und Zeichen.', 'La formule contient une erreur. Vérifiez les parenthèses et les signes.', 'La fórmula tiene un error. Revisa los paréntesis y los signos.'],
  errPaste: ['Tarayıcı panoya erişime izin vermedi. Ctrl+V kullan.', 'The browser did not allow clipboard access. Use Ctrl+V.', 'Der Browser hat den Zugriff auf die Zwischenablage nicht erlaubt. Nutze Strg+V.', 'Le navigateur a refusé l’accès au presse-papiers. Utilisez Ctrl+V.', 'El navegador no permitió acceder al portapapeles. Usa Ctrl+V.'],
  errMergeSort: ['Birleştirilmiş hücreler varken bu yapılamaz. Önce hücreleri ayır.', 'This does not work with merged cells. Unmerge them first.', 'Das geht nicht mit verbundenen Zellen. Trenne sie zuerst.', 'Impossible avec des cellules fusionnées. Séparez-les d’abord.', 'No funciona con celdas combinadas. Sepáralas primero.'],
  none: ['Bulunamadı', 'Not found', 'Nicht gefunden', 'Introuvable', 'No encontrado'],
  stSum: ['Toplam', 'Sum', 'Summe', 'Somme', 'Suma'], stAvg: ['Ortalama', 'Average', 'Mittelwert', 'Moyenne', 'Promedio'], stCnt: ['Dolu hücre', 'Count', 'Anzahl', 'Nombre', 'Recuento'],
};

let LANG = (function pick() {
  const ok = c => LANGS.some(l => l.code === c);
  const q = new URLSearchParams(location.search).get('lang');
  if (q && ok(q)) return q;
  try {
    const s = localStorage.getItem('sheeted.lang') || localStorage.getItem('doced.lang') || localStorage.getItem('pdfed.lang') || localStorage.getItem('avora.lang');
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
  try { localStorage.setItem('sheeted.lang', code); } catch (e) {}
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
