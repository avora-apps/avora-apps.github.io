/* =========================================================================
   AVORA APPS — site ve uygulama bilgileri
   -------------------------------------------------------------------------
   - Sıra burada nasılsa ana sayfada da öyle görünür.
   - App Store'da yayında olanlar ("live") her zaman listenin başında durur; menü de bu sırayı kullanır.
   - "folder": uygulamanın mevcut klasörü (link yolu ASLA değişmemeli).
   - "icon": klasördeki ikon. Yoksa "" bırakın; renkli harf ikonu çizilir.
   - "mode": bölümün zemini — "light" ya da "dark".
   - "tile" / "on": ana sayfadaki kartın rengi ve üstündeki yazının rengi.
   - "screens": gerçek ekran görüntüsü olan diller (assets/img/screens/<id>-<dil>.webp).
     O dil yoksa İngilizce, o da yoksa ilk dil; hiç görsel yoksa büyük ikon gösterilir. "island: false": görselde çentik zaten var.
   - "status": "live" olanlar en üstte, büyük kartta durur.
   - "status": "soon" = yakında (Haber ver butonu çıkar). Yayına girince "live" yapın.
   - "appStore": App Store bağlantısı. Varsa kartta "App Store'dan indir" butonu çıkar.
   - "android": "soon" = Android henüz yok; kartta "Android: Çok yakında" yazar.
   - Metinler (slogan, kategori) i18n.js içinde, tüm dillerde.
   ========================================================================= */

const SITE = {
  name: "Avora Apps",
  email: "support@avoraapps.com",
  impressum: "impressum.html",
  year: 2026
};

const APPS = [
  { id: "1839cam",        name: "1839 Cam",         folder: "1839cam/",        icon: "1839cam/icon.png",        mode: "dark",  bg: "#17123a", tile: "#ffc23a", on: "#17123a", accent: "#ff7a2e", accent2: "#ffd335", screens: "en tr", status: "live", appStore: "https://apps.apple.com/app/1839-cam-vintage-film-camera/id6848243244", ios: true, android: "soon" },
  { id: "halalfoodradar", name: "Halal Food Radar", folder: "halalfoodradar/", icon: "halalfoodradar/icon.png", mode: "dark",  bg: "#07100d", tile: "#0e3f30", on: "#f6e7bd", accent: "#13805f", accent2: "#e8c976", screens: "en", status: "live", appStore: "https://apps.apple.com/app/halal-food-radar-scanner/id6844984401", ios: true, googlePlay: "https://play.google.com/store/apps/details?id=app.halalfoodradar.android", android: true },
  { id: "pawlyn",         name: "Pawlyn",           folder: "pawlyn/",         icon: "pawlyn/icon.png",         mode: "light", bg: "#fbf8f3", tile: "#1d7167", on: "#ffffff", accent: "#2f8f83", screens: "en tr de ar zh es fr", island: false, status: "live", appStore: "https://apps.apple.com/app/pawlyn-ai-pet-health-tracker/id6844689980", ios: true, android: "soon" },
  { id: "kitescan",       name: "KiteScan",         folder: "kitescan/",       icon: "kitescan/icon.png",       mode: "dark",  bg: "#120a26", tile: "#311a63", on: "#ffffff", accent: "#ffd60a", accent2: "#ff2453", screens: "en tr", status: "live", appStore: "https://apps.apple.com/app/kitescan-pdf-scanner-ocr/id6848596310", ios: true, android: "soon" },
  { id: "examencivique",  name: "Examen Civique Sans Stress", folder: "examencivique/", icon: "examencivique/icon.png", mode: "light", bg: "#faf6f0", tile: "#1f2b4d", on: "#ffffff", accent: "#1f2b4d", accent2: "#d5655c", status: "live", appStore: "https://apps.apple.com/app/examen-civique-sans-stress/id6850390647", ios: true, android: false },
  { id: "radarpilot",     name: "RadarPilot",       folder: "radarpilot/",     icon: "radarpilot/icon.png",     mode: "dark",  bg: "#05070c", tile: "#2a5be8", on: "#ffffff", accent: "#2f6bff", accent2: "#fbbf24", screens: "en tr de es fr", status: "soon", ios: true, android: true },
  { id: "okloop",         name: "OKloop",           folder: "okloop/",         icon: "okloop/icon.png",         mode: "light", bg: "#fbf7f2", tile: "#d5eadd", on: "#123a29", accent: "#2e7d5b", screens: "en tr de ar zh es hi fr", status: "soon", ios: true, android: true },
  { id: "lighto",         name: "Lighto",           folder: "lighto/",         icon: "lighto/icon.png",         mode: "dark",  bg: "#07080a", tile: "#d5e2ff", on: "#101a3a", accent: "#4f8cff", screens: "en tr de ar zh es hi fr", status: "soon", ios: true, android: false },
  { id: "platesure",      name: "PlateSure",        folder: "platesure/",      icon: "platesure/icon.png",                        mode: "dark",  bg: "#08090b", tile: "#ff7f4a", on: "#2a0f04", accent: "#ff7a45", screens: "en", island: false, status: "soon", ios: true, android: true },
  { id: "ovelo",          name: "Ovelo",            folder: "ovelo/",          icon: "ovelo/icon.png",          mode: "light", bg: "#f5f3ee", tile: "#ebe4d4", on: "#173f33", accent: "#1f6b56", accent2: "#e06b3b", screens: "tr", status: "soon", ios: true, android: true },
  { id: "tefter",         name: "Tefter",           folder: "tefter/",         icon: "tefter/icon.png",         mode: "dark",  bg: "#0b1224", tile: "#ffe3a6", on: "#14265c", accent: "#3b82f6", status: "soon", ios: true, android: true }
];
