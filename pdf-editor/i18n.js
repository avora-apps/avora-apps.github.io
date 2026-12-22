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
  brand: ['PDF Editörü', 'PDF Editor', 'PDF-Editor', 'Éditeur PDF', 'Editor PDF'],
  open: ['📂 Aç', '📂 Open', '📂 Öffnen', '📂 Ouvrir', '📂 Abrir'],
  openT: ['PDF aç (Ctrl+O)', 'Open PDF (Ctrl+O)', 'PDF öffnen (Strg+O)', 'Ouvrir un PDF (Ctrl+O)', 'Abrir PDF (Ctrl+O)'],
  save: ['💾 Kaydet', '💾 Save', '💾 Speichern', '💾 Enregistrer', '💾 Guardar'],
  saveT: ['Kaydet (Ctrl+S)', 'Save (Ctrl+S)', 'Speichern (Strg+S)', 'Enregistrer (Ctrl+S)', 'Guardar (Ctrl+S)'],
  safe: ['🔒 Güvenli kaydet', '🔒 Secure save', '🔒 Sicher speichern', '🔒 Enregistrement sécurisé', '🔒 Guardado seguro'],
  safeT: ['Sayfaları düzleştirerek kaydet: eski/gizli metin tamamen silinir (metin seçilemez hale gelir)',
    'Save flattened pages: old/hidden text is removed completely (text can no longer be selected)',
    'Seiten als Bild speichern: alter/versteckter Text wird vollständig entfernt (Text ist danach nicht mehr auswählbar)',
    "Enregistrer les pages aplaties : l'ancien texte masqué est entièrement supprimé (le texte ne sera plus sélectionnable)",
    'Guardar páginas aplanadas: el texto antiguo u oculto se elimina por completo (el texto ya no se podrá seleccionar)'],
  tSelect: ['🖱️ Seç', '🖱️ Select', '🖱️ Auswählen', '🖱️ Sélection', '🖱️ Seleccionar'],
  tSelectT: ['Seç / taşı (V)', 'Select / move (V)', 'Auswählen / verschieben (V)', 'Sélectionner / déplacer (V)', 'Seleccionar / mover (V)'],
  tEdit: ['✏️ Metni Düzenle', '✏️ Edit Text', '✏️ Text bearbeiten', '✏️ Modifier le texte', '✏️ Editar texto'],
  tEditT: ['Var olan metni düzenle (E)', 'Edit existing text (E)', 'Vorhandenen Text bearbeiten (E)', 'Modifier le texte existant (E)', 'Editar texto existente (E)'],
  tText: ['🅣 Metin Ekle', '🅣 Add Text', '🅣 Text hinzufügen', '🅣 Ajouter du texte', '🅣 Añadir texto'],
  tTextT: ['Yeni metin ekle (T)', 'Add new text (T)', 'Neuen Text hinzufügen (T)', 'Ajouter un nouveau texte (T)', 'Añadir texto nuevo (T)'],
  tSign: ['✍️ İmza', '✍️ Sign', '✍️ Unterschrift', '✍️ Signer', '✍️ Firmar'],
  tSignT: ['İmza ekle', 'Add signature', 'Unterschrift hinzufügen', 'Ajouter une signature', 'Añadir firma'],
  tImage: ['🖼️ Resim', '🖼️ Image', '🖼️ Bild', '🖼️ Image', '🖼️ Imagen'],
  tImageT: ['Resim ekle', 'Add image', 'Bild hinzufügen', 'Ajouter une image', 'Añadir imagen'],
  tDraw: ['🖊️ Çiz', '🖊️ Draw', '🖊️ Zeichnen', '🖊️ Dessiner', '🖊️ Dibujar'],
  tDrawT: ['Serbest çizim (D)', 'Freehand drawing (D)', 'Freihand zeichnen (D)', 'Dessin à main levée (D)', 'Dibujo a mano alzada (D)'],
  tHl: ['🖍️ Vurgula', '🖍️ Highlight', '🖍️ Markieren', '🖍️ Surligner', '🖍️ Resaltar'],
  tHlT: ['Vurgula (H)', 'Highlight (H)', 'Markieren (H)', 'Surligner (H)', 'Resaltar (H)'],
  tWo: ['⬜ Kapat', '⬜ Cover', '⬜ Abdecken', '⬜ Masquer', '⬜ Tapar'],
  tWoT: ['Beyaz kutu ile kapat (W)', 'Cover with a white box (W)', 'Mit weißem Kasten abdecken (W)', 'Masquer avec un rectangle blanc (W)', 'Tapar con un recuadro blanco (W)'],
  tRectT: ['Dikdörtgen', 'Rectangle', 'Rechteck', 'Rectangle', 'Rectángulo'],
  tEllT: ['Elips', 'Ellipse', 'Ellipse', 'Ellipse', 'Elipse'],
  tLineT: ['Çizgi', 'Line', 'Linie', 'Ligne', 'Línea'],
  undoT: ['Geri al (Ctrl+Z)', 'Undo (Ctrl+Z)', 'Rückgängig (Strg+Z)', 'Annuler (Ctrl+Z)', 'Deshacer (Ctrl+Z)'],
  redoT: ['Yinele (Ctrl+Y)', 'Redo (Ctrl+Y)', 'Wiederholen (Strg+Y)', 'Rétablir (Ctrl+Y)', 'Rehacer (Ctrl+Y)'],
  zoomOutT: ['Uzaklaş', 'Zoom out', 'Verkleinern', 'Zoom arrière', 'Alejar'],
  zoomInT: ['Yakınlaş', 'Zoom in', 'Vergrößern', 'Zoom avant', 'Acercar'],
  langT: ['Dil', 'Language', 'Sprache', 'Langue', 'Idioma'],
  pages: ['Sayfalar', 'Pages', 'Seiten', 'Pages', 'Páginas'],
  blank: ['＋ Boş', '＋ Blank', '＋ Leer', '＋ Vierge', '＋ En blanco'],
  blankT: ['Seçili sayfadan sonra boş sayfa ekle', 'Insert a blank page after the current page', 'Leere Seite nach der aktuellen Seite einfügen', 'Insérer une page vierge après la page actuelle', 'Insertar una página en blanco después de la actual'],
  mergeT: ['Sona başka bir PDF ekle (birleştir)', 'Append another PDF (merge)', 'Weitere PDF anhängen (zusammenführen)', 'Ajouter un autre PDF à la fin (fusionner)', 'Añadir otro PDF al final (combinar)'],
  emptyH: ['Bir PDF açın', 'Open a PDF', 'PDF öffnen', 'Ouvrez un PDF', 'Abra un PDF'],
  emptyP: ['Dosyayı buraya sürükleyin ya da <b>Aç</b> düğmesine tıklayın.', 'Drag a file here or click <b>Open</b>.', 'Datei hierher ziehen oder auf <b>Öffnen</b> klicken.', 'Glissez un fichier ici ou cliquez sur <b>Ouvrir</b>.', 'Arrastre un archivo aquí o haga clic en <b>Abrir</b>.'],
  pick: ['PDF Seç', 'Choose PDF', 'PDF auswählen', 'Choisir un PDF', 'Elegir PDF'],
  f1: ['<b>Metni Düzenle:</b> var olan yazıya tıklayın ve değiştirin. Orijinal yazı tipi korunur.',
    '<b>Edit Text:</b> click existing text and change it. The original font is kept.',
    '<b>Text bearbeiten:</b> auf vorhandenen Text klicken und ändern. Die Originalschrift bleibt erhalten.',
    "<b>Modifier le texte :</b> cliquez sur un texte existant et modifiez-le. La police d'origine est conservée.",
    '<b>Editar texto:</b> haga clic en el texto existente y cámbielo. Se conserva la fuente original.'],
  f2: ['<b>İmza:</b> çizin, yazın ya da imza resmi yükleyin. İmzalarınız kaydedilir.',
    '<b>Sign:</b> draw, type or upload a signature image. Your signatures are remembered.',
    '<b>Unterschrift:</b> zeichnen, tippen oder ein Bild hochladen. Ihre Unterschriften werden gespeichert.',
    '<b>Signer :</b> dessinez, tapez ou importez une image de signature. Vos signatures sont mémorisées.',
    '<b>Firmar:</b> dibuje, escriba o suba una imagen de su firma. Sus firmas se recuerdan.'],
  f3: ["<b>Formlar:</b> PDF'teki doldurulabilir alanlar otomatik açılır.",
    '<b>Forms:</b> fillable fields in the PDF open automatically.',
    '<b>Formulare:</b> ausfüllbare Felder werden automatisch aktiviert.',
    "<b>Formulaires :</b> les champs à remplir s'activent automatiquement.",
    '<b>Formularios:</b> los campos rellenables se activan automáticamente.'],
  f4: ['<b>Sayfalar:</b> döndür, sil, sırala, boş sayfa ekle, PDF birleştir.',
    '<b>Pages:</b> rotate, delete, reorder, insert blank pages, merge PDFs.',
    '<b>Seiten:</b> drehen, löschen, sortieren, leere Seiten einfügen, PDFs zusammenführen.',
    '<b>Pages :</b> pivoter, supprimer, réorganiser, insérer des pages vierges, fusionner des PDF.',
    '<b>Páginas:</b> girar, eliminar, reordenar, insertar páginas en blanco, combinar PDF.'],
  note: ['Tüm işlemler cihazınızda yapılır. Dosyalarınız hiçbir yere gönderilmez.', 'Everything happens on your device. Your files are never uploaded.',
    'Alles geschieht auf Ihrem Gerät. Ihre Dateien werden nirgendwohin hochgeladen.', 'Tout se passe sur votre appareil. Vos fichiers ne sont jamais envoyés.',
    'Todo se hace en su dispositivo. Sus archivos nunca se suben.'],
  sigTitle: ['İmza', 'Signature', 'Unterschrift', 'Signature', 'Firma'],
  tabDraw: ['Çiz', 'Draw', 'Zeichnen', 'Dessiner', 'Dibujar'],
  tabType: ['Yaz', 'Type', 'Tippen', 'Taper', 'Escribir'],
  tabUpload: ['Resim yükle', 'Upload image', 'Bild hochladen', 'Importer une image', 'Subir imagen'],
  color: ['Renk', 'Color', 'Farbe', 'Couleur', 'Color'],
  black: ['Siyah', 'Black', 'Schwarz', 'Noir', 'Negro'],
  blue: ['Mavi', 'Blue', 'Blau', 'Bleu', 'Azul'],
  red: ['Kırmızı', 'Red', 'Rot', 'Rouge', 'Rojo'],
  width: ['Kalınlık', 'Thickness', 'Stärke', 'Épaisseur', 'Grosor'],
  clear: ['Temizle', 'Clear', 'Löschen', 'Effacer', 'Borrar'],
  namePh: ['Adınız Soyadınız', 'Your full name', 'Ihr vollständiger Name', 'Vos prénom et nom', 'Su nombre completo'],
  removeBg: ['Beyaz arka planı kaldır', 'Remove white background', 'Weißen Hintergrund entfernen', 'Supprimer le fond blanc', 'Quitar el fondo blanco'],
  remember: ['Bu imzayı hatırla', 'Remember this signature', 'Diese Unterschrift merken', 'Mémoriser cette signature', 'Recordar esta firma'],
  use: ['İmzayı yerleştir', 'Place signature', 'Unterschrift einfügen', 'Placer la signature', 'Colocar firma'],

  fontErr: ['Yazı tipi yüklenemedi: {f}', 'Could not load font: {f}', 'Schrift konnte nicht geladen werden: {f}', 'Impossible de charger la police : {f}', 'No se pudo cargar la fuente: {f}'],
  pwWrong: ['Şifre yanlış. Tekrar deneyin:', 'Wrong password. Try again:', 'Falsches Passwort. Erneut versuchen:', 'Mot de passe incorrect. Réessayez :', 'Contraseña incorrecta. Inténtelo de nuevo:'],
  pwAsk: ['"{n}" şifreli. Şifreyi girin:', '"{n}" is password-protected. Enter the password:', '„{n}“ ist passwortgeschützt. Passwort eingeben:', '« {n} » est protégé. Saisissez le mot de passe :', '"{n}" está protegido. Introduzca la contraseña:'],
  encrypted: ['Bu PDF korumalı/şifreli. Düzenleyebilirsiniz; kaydederken bu sayfalar resim olarak kaydedilir.',
    'This PDF is protected/encrypted. You can edit it; these pages will be saved as images.',
    'Diese PDF ist geschützt/verschlüsselt. Sie können sie bearbeiten; diese Seiten werden als Bilder gespeichert.',
    'Ce PDF est protégé/chiffré. Vous pouvez le modifier ; ces pages seront enregistrées comme images.',
    'Este PDF está protegido/cifrado. Puede editarlo; estas páginas se guardarán como imágenes.'],
  unsaved: ['Kaydedilmemiş değişiklikler var. Yine de yeni dosya açılsın mı?', 'You have unsaved changes. Open a new file anyway?',
    'Es gibt ungespeicherte Änderungen. Trotzdem eine neue Datei öffnen?', 'Des modifications ne sont pas enregistrées. Ouvrir quand même un nouveau fichier ?',
    'Hay cambios sin guardar. ¿Abrir otro archivo de todos modos?'],
  openErr: ['PDF açılamadı: {e}', 'Could not open PDF: {e}', 'PDF konnte nicht geöffnet werden: {e}', "Impossible d'ouvrir le PDF : {e}", 'No se pudo abrir el PDF: {e}'],
  openErrF: ['{f} açılamadı: {e}', 'Could not open {f}: {e}', '{f} konnte nicht geöffnet werden: {e}', "Impossible d'ouvrir {f} : {e}", 'No se pudo abrir {f}: {e}'],
  merged: ['PDF sona eklendi.', 'PDF appended.', 'PDF angehängt.', 'PDF ajouté à la fin.', 'PDF añadido al final.'],
  clickEdit: ['Düzenlemek için tıklayın', 'Click to edit', 'Zum Bearbeiten klicken', 'Cliquez pour modifier', 'Haga clic para editar'],
  embedded: ['Gömülü yazı tipi', 'Embedded font', 'Eingebettete Schrift', 'Police incorporée', 'Fuente incrustada'],
  dragMove: ['Sürükleyerek taşıyın', 'Drag to move', 'Zum Verschieben ziehen', 'Faites glisser pour déplacer', 'Arrastre para mover'],
  font: ['Yazı tipi', 'Font', 'Schrift', 'Police', 'Fuente'],
  size: ['Boyut', 'Size', 'Größe', 'Taille', 'Tamaño'],
  boldL: ['K', 'B', 'F', 'G', 'N'],
  italL: ['İ', 'I', 'K', 'I', 'K'],
  boldT: ['Kalın', 'Bold', 'Fett', 'Gras', 'Negrita'],
  italT: ['İtalik', 'Italic', 'Kursiv', 'Italique', 'Cursiva'],
  orig: ['Orijinal: {n}', 'Original: {n}', 'Original: {n}', 'Originale : {n}', 'Original: {n}'],
  bg: ['Arka plan', 'Background', 'Hintergrund', 'Arrière-plan', 'Fondo'],
  hText: ['Metin eklemek istediğiniz yere tıklayın.', 'Click where you want to add text.', 'Klicken Sie dort, wo Text hinzugefügt werden soll.', "Cliquez à l'endroit où ajouter du texte.", 'Haga clic donde quiera añadir texto.'],
  hEdit: ['Değiştirmek istediğiniz metnin üzerine tıklayın ve yazın. Enter: bitir. Taşımak için yazıyı ya da ✥ işaretini sürükleyin.',
    'Click the text you want to change and type. Enter: done. Drag the text or the ✥ handle to move it.',
    'Auf den zu ändernden Text klicken und tippen. Enter: fertig. Zum Verschieben den Text oder ✥ ziehen.',
    'Cliquez sur le texte à modifier et tapez. Entrée : terminer. Faites glisser le texte ou ✥ pour le déplacer.',
    'Haga clic en el texto que quiera cambiar y escriba. Intro: terminar. Arrastre el texto o ✥ para moverlo.'],
  noText: ['Bu sayfada seçilebilir metin yok (taranmış olabilir). "Kapat" ve "Metin Ekle" ile değiştirin.',
    'This page has no selectable text (it may be scanned). Use "Cover" and "Add Text" instead.',
    'Diese Seite enthält keinen auswählbaren Text (evtl. gescannt). Verwenden Sie „Abdecken“ und „Text hinzufügen“.',
    "Cette page n'a pas de texte sélectionnable (document numérisé ?). Utilisez « Masquer » et « Ajouter du texte ».",
    'Esta página no tiene texto seleccionable (puede estar escaneada). Use "Tapar" y "Añadir texto".'],
  stroke: ['Çizgi', 'Stroke', 'Linie', 'Contour', 'Borde'],
  fill: ['Dolgu', 'Fill', 'Füllung', 'Remplissage', 'Relleno'],
  noFill: ['Dolgu yok', 'No fill', 'Keine Füllung', 'Sans remplissage', 'Sin relleno'],
  hHl: ['Vurgulanacak alanı sürükleyerek seçin.', 'Drag over the area to highlight.', 'Bereich zum Markieren aufziehen.', 'Faites glisser sur la zone à surligner.', 'Arrastre sobre la zona que quiere resaltar.'],
  hWo: ['Gizlemek istediğiniz alanı sürükleyin. Ardından "Metin Ekle" ile üzerine yazabilirsiniz.',
    'Drag over the area to hide. Then you can write over it with "Add Text".',
    'Bereich zum Abdecken aufziehen. Danach können Sie mit „Text hinzufügen“ darüber schreiben.',
    'Faites glisser sur la zone à masquer. Vous pourrez ensuite écrire dessus avec « Ajouter du texte ».',
    'Arrastre sobre la zona que quiere ocultar. Después puede escribir encima con "Añadir texto".'],
  hImg: ['Köşedeki tutamaçla boyutlandırın (Shift: oranı serbest bırak).', 'Resize with the corner handle (Shift: free aspect ratio).',
    'Mit dem Eckgriff skalieren (Umschalt: freies Seitenverhältnis).', "Redimensionnez avec la poignée d'angle (Maj : proportions libres).",
    'Cambie el tamaño con el tirador de la esquina (Mayús: proporción libre).'],
  hPlace: ['Yerleştirmek için sayfada bir yere tıklayın. (Esc: iptal)', 'Click on the page to place it. (Esc: cancel)',
    'Zum Platzieren auf die Seite klicken. (Esc: abbrechen)', 'Cliquez sur la page pour le placer. (Échap : annuler)', 'Haga clic en la página para colocarlo. (Esc: cancelar)'],
  hDefault: ['Nesneyi seçip sürükleyin. Metni düzenlemek için çift tıklayın. Delete: sil, Ctrl+D: çoğalt.',
    'Select and drag objects. Double-click text to edit it. Delete: remove, Ctrl+D: duplicate.',
    'Objekte auswählen und ziehen. Doppelklick auf Text zum Bearbeiten. Entf: löschen, Strg+D: duplizieren.',
    'Sélectionnez et faites glisser les objets. Double-cliquez sur un texte pour le modifier. Suppr : supprimer, Ctrl+D : dupliquer.',
    'Seleccione y arrastre objetos. Doble clic en un texto para editarlo. Supr: eliminar, Ctrl+D: duplicar.'],
  dup: ['⧉ Çoğalt', '⧉ Duplicate', '⧉ Duplizieren', '⧉ Dupliquer', '⧉ Duplicar'],
  revert: ['↺ Orijinale dön', '↺ Revert to original', '↺ Original wiederherstellen', "↺ Revenir à l'original", '↺ Volver al original'],
  del: ['🗑 Sil', '🗑 Delete', '🗑 Löschen', '🗑 Supprimer', '🗑 Eliminar'],
  delShort: ['Sil', 'Delete', 'Löschen', 'Supprimer', 'Eliminar'],
  missingT: ['PDF, yazı tipinin yalnızca belgede kullanılan harflerini içeriyor.', 'The PDF only contains the letters of this font that the document uses.',
    'Die PDF enthält nur die im Dokument verwendeten Zeichen dieser Schrift.', 'Le PDF ne contient que les caractères de cette police utilisés dans le document.',
    'El PDF solo contiene las letras de esta fuente que usa el documento.'],
  missing: ['⚠ Orijinal fontta olmayan harfler benzer fontla yazılacak: {m}', '⚠ Letters missing from the original font will use a similar font: {m}',
    '⚠ In der Originalschrift fehlende Zeichen werden mit einer ähnlichen Schrift gesetzt: {m}',
    "⚠ Les caractères absents de la police d'origine utiliseront une police similaire : {m}",
    '⚠ Las letras que faltan en la fuente original usarán una fuente similar: {m}'],
  origUsed: ['✓ Orijinal yazı tipi kullanılıyor', '✓ Using the original font', '✓ Originalschrift wird verwendet', "✓ Police d'origine utilisée", '✓ Se usa la fuente original'],
  placeToast: ['Yerleştirmek için sayfaya tıklayın.', 'Click on the page to place it.', 'Zum Platzieren auf die Seite klicken.', 'Cliquez sur la page pour le placer.', 'Haga clic en la página para colocarlo.'],
  savedSigs: ['Kayıtlı imzalar (kullanmak için tıklayın):', 'Saved signatures (click to use):', 'Gespeicherte Unterschriften (zum Verwenden klicken):', 'Signatures enregistrées (cliquez pour utiliser) :', 'Firmas guardadas (haga clic para usar):'],
  drawFirst: ['Önce imzanızı çizin.', 'Draw your signature first.', 'Zeichnen Sie zuerst Ihre Unterschrift.', "Dessinez d'abord votre signature.", 'Primero dibuje su firma.'],
  typeName: ['Adınızı yazın.', 'Type your name.', 'Geben Sie Ihren Namen ein.', 'Tapez votre nom.', 'Escriba su nombre.'],
  pickImg: ['Bir resim seçin.', 'Choose an image.', 'Wählen Sie ein Bild.', 'Choisissez une image.', 'Elija una imagen.'],
  sigEmpty: ['İmza boş görünüyor.', 'The signature looks empty.', 'Die Unterschrift scheint leer zu sein.', 'La signature semble vide.', 'La firma parece vacía.'],
  rotL: ['Sola döndür', 'Rotate left', 'Nach links drehen', 'Pivoter à gauche', 'Girar a la izquierda'],
  rotR: ['Sağa döndür', 'Rotate right', 'Nach rechts drehen', 'Pivoter à droite', 'Girar a la derecha'],
  up: ['Yukarı taşı', 'Move up', 'Nach oben', 'Monter', 'Subir'],
  down: ['Aşağı taşı', 'Move down', 'Nach unten', 'Descendre', 'Bajar'],
  delPage: ['Sayfayı sil', 'Delete page', 'Seite löschen', 'Supprimer la page', 'Eliminar página'],
  lastPage: ['Son sayfa silinemez.', 'The last page cannot be deleted.', 'Die letzte Seite kann nicht gelöscht werden.', 'La dernière page ne peut pas être supprimée.', 'No se puede eliminar la última página.'],
  pageDel: ['Sayfa silindi (Ctrl+Z ile geri alabilirsiniz).', 'Page deleted (Ctrl+Z to undo).', 'Seite gelöscht (Strg+Z zum Rückgängigmachen).', 'Page supprimée (Ctrl+Z pour annuler).', 'Página eliminada (Ctrl+Z para deshacer).'],
  flattening: ['Düzleştiriliyor… {i}/{n}', 'Flattening… {i}/{n}', 'Wird umgewandelt… {i}/{n}', 'Aplatissement… {i}/{n}', 'Aplanando… {i}/{n}'],
  preparing: ['Hazırlanıyor…', 'Preparing…', 'Wird vorbereitet…', 'Préparation…', 'Preparando…'],
  saveErr: ['Kaydedilemedi: {e}', 'Could not save: {e}', 'Speichern fehlgeschlagen: {e}', "Échec de l'enregistrement : {e}", 'No se pudo guardar: {e}'],
  saved: ['Kaydedildi: {n}', 'Saved: {n}', 'Gespeichert: {n}', 'Enregistré : {n}', 'Guardado: {n}'],
  cancelled: ['İptal edildi.', 'Cancelled.', 'Abgebrochen.', 'Annulé.', 'Cancelado.'],
  downloaded: ['İndirildi: {n}', 'Downloaded: {n}', 'Heruntergeladen: {n}', 'Téléchargé : {n}', 'Descargado: {n}'],
  safeConfirm: ['Güvenli kaydet: sayfalar resme dönüştürülür. Değiştirdiğiniz eski metinler ve gizli içerik tamamen silinir; ancak metin artık seçilemez/aranamaz.\n\nDevam edilsin mi?',
    'Secure save: pages are converted to images. Old text you replaced and any hidden content are removed completely, but text can no longer be selected or searched.\n\nContinue?',
    'Sicher speichern: Seiten werden in Bilder umgewandelt. Ersetzter alter Text und versteckte Inhalte werden vollständig entfernt, der Text ist danach aber nicht mehr auswähl- oder durchsuchbar.\n\nFortfahren?',
    "Enregistrement sécurisé : les pages sont converties en images. L'ancien texte remplacé et tout contenu masqué sont entièrement supprimés, mais le texte ne pourra plus être sélectionné ni recherché.\n\nContinuer ?",
    'Guardado seguro: las páginas se convierten en imágenes. El texto antiguo que reemplazó y cualquier contenido oculto se eliminan por completo, pero el texto ya no se podrá seleccionar ni buscar.\n\n¿Continuar?'],
  dropConfirm: ['Bırakılan PDF mevcut belgenin sonuna eklensin mi?\n(İptal: yeni belge olarak aç)', 'Append the dropped PDF to the end of the current document?\n(Cancel: open it as a new document)',
    'Abgelegte PDF an das aktuelle Dokument anhängen?\n(Abbrechen: als neues Dokument öffnen)', "Ajouter le PDF déposé à la fin du document actuel ?\n(Annuler : l'ouvrir comme nouveau document)",
    '¿Añadir el PDF soltado al final del documento actual?\n(Cancelar: abrirlo como documento nuevo)'],
  sfxEdited: ['-duzenlendi', '-edited', '-bearbeitet', '-modifie', '-editado'],
  sfxSafe: ['-guvenli', '-secure', '-sicher', '-securise', '-seguro'],
  defName: ['belge.pdf', 'document.pdf', 'dokument.pdf', 'document.pdf', 'documento.pdf'],
};

let LANG = (() => {
  const ok = c => LANGS.some(l => l.code === c);
  const q = new URLSearchParams(location.search).get('lang');
  if (q && ok(q)) return q;
  try { const s = localStorage.getItem('pdfed.lang'); if (s && ok(s)) return s; } catch (e) {}
  for (const l of navigator.languages || [navigator.language || '']) { const c = String(l).slice(0, 2).toLowerCase(); if (ok(c)) return c; }
  return 'en';
})();

function T(key, vars) {
  const row = DICT[key]; if (!row) return key;
  let s = row[LANGS.findIndex(l => l.code === LANG)] ?? row[1];
  if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
  return s;
}

/* data-i18n="anahtar" → içerik (HTML), data-i18n-title, data-i18n-ph → title / placeholder */
function applyI18n() {
  document.documentElement.lang = LANG;
  document.querySelectorAll('[data-i18n]').forEach(n => { n.innerHTML = T(n.dataset.i18n); });
  document.querySelectorAll('[data-i18n-title]').forEach(n => { n.title = T(n.dataset.i18nTitle); });
  document.querySelectorAll('[data-i18n-ph]').forEach(n => { n.placeholder = T(n.dataset.i18nPh); });
  document.querySelectorAll('a[data-site]').forEach(a => {
    const u = new URL(a.getAttribute('href'), location.origin);
    u.searchParams.set('lang', LANG);
    a.setAttribute('href', u.pathname + u.search + u.hash);
  });
  const sel = document.getElementById('langSel');
  if (sel) sel.value = LANG;
}

function setLang(code) {
  LANG = code;
  try { localStorage.setItem('pdfed.lang', code); } catch (e) {}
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
  if (LANG !== 'en') document.title = T('brand');
})();
