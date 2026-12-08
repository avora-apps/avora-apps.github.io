/* =========================================================================
   AVORA APPS — site ve uygulama bilgileri
   -------------------------------------------------------------------------
   - Sıra burada nasılsa ana sayfada da öyle görünür.
   - "folder": uygulamanın mevcut klasörü (link yolu ASLA değişmemeli).
   - "icon": klasördeki ikon. Yoksa "" bırakın; renkli harf ikonu çizilir.
   - "mode": bölümün zemini — "light" ya da "dark".
   - "status": "soon" = yakında (Haber ver butonu çıkar). Yayına girince "live" yapın.
   - Metinler (slogan, kategori) i18n.js içinde, tüm dillerde.
   ========================================================================= */

const SITE = {
  name: "Avora Apps",
  email: "support@avoraapps.com",
  impressum: "impressum.html",
  year: 2026
};

const APPS = [
  { id: "okloop",         name: "OKloop",           folder: "okloop/",         icon: "okloop/icon.svg",         mode: "light", bg: "#fbf7f2", accent: "#2e7d5b", status: "soon", ios: true, android: true },
  { id: "halalfoodradar", name: "Halal Food Radar", folder: "halalfoodradar/", icon: "halalfoodradar/icon.svg", mode: "dark",  bg: "#07100d", accent: "#13805f", accent2: "#e8c976", status: "soon", ios: true, android: true },
  { id: "lighto",         name: "Lighto",           folder: "lighto/",         icon: "lighto/icon.svg",         mode: "dark",  bg: "#07080a", accent: "#4f8cff", status: "soon", ios: true, android: false },
  { id: "platesure",      name: "PlateSure",        folder: "platesure/",      icon: "",                        mode: "dark",  bg: "#08090b", accent: "#ff7a45", status: "soon", ios: true, android: true },
  { id: "skinblush",      name: "SkinBlush",        folder: "skinblush/",      icon: "",                        mode: "light", bg: "#fbf3f3", accent: "#c4607a", status: "soon", ios: true, android: true },
  { id: "pawlyn",         name: "Pawlyn",           folder: "pawlyn/",         icon: "pawlyn/icon.svg",         mode: "light", bg: "#fbf8f3", accent: "#2f8f83", status: "soon", ios: true, android: true },
  { id: "ovelo",          name: "Ovelo",            folder: "ovelo/",          icon: "ovelo/icon.svg",          mode: "light", bg: "#f5f3ee", accent: "#1f6b56", accent2: "#e06b3b", status: "soon", ios: true, android: true },
  { id: "tefter",         name: "Tefter",           folder: "tefter/",         icon: "tefter/icon.svg",         mode: "dark",  bg: "#0b1224", accent: "#3b82f6", status: "soon", ios: true, android: true }
];
