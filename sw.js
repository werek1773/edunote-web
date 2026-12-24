// Service worker strony-aplikacji EduNote (PWA). Trzyma szkielet aplikacji (style, skrypty, czcionki, rysunki miejsc),
// żeby aplikacja z ekranu początkowego otwierała się od razu i bez sieci pokazywała zapisane zeszyty.
// Nie trzyma odpowiedzi Supabase (notatki są czytane na żywo; zapisane zeszyty trzyma app.js w localStorage).
// Strony HTML: najpierw sieć (świeża wersja po publikacji), bez sieci kopia. Reszta: kopia, w tle odświeżenie.
const CACHE = "edunote-v4";
const SHELL = ["/zeszyty/", "/app/app.css", "/app/tresc.css", "/app/app.js", "/study.js", "/note.js",
  "/fonts/archivo-latin.woff2", "/fonts/archivo-latin-ext.woff2", "/app/m/logo-kos.svg", "/app/kos/kos-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === "navigate") {
    // strony aplikacji: n/, p/, u/ i zeszyty/ mają ten sam szkielet; strona główna jest osobna, więc nie może go zastąpić
    const app = /^\/(n\/.*|p\/.*|u\/.*|zeszyty\/.*|@.*)$/.test(url.pathname);
    e.respondWith(fetch(req).then((res) => {
      if (res.ok && app) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put("/zeszyty/", copy)); }
      return res;
    }).catch(() => caches.match(app ? "/zeszyty/" : req).then((r) => r || caches.match("/zeszyty/"))));
    return;
  }
  const mine = /^\/(app\/|fonts\/|vendor\/|study\.js|note\.js|auth\.js|sync\.js)/.test(url.pathname);
  if (!mine) return;
  // style i skrypty mają ?v=wersja (zmienia się przy każdej publikacji): z kopii od razu, a nowa wersja pod nowym
  // adresem idzie z sieci i wypiera z kopii starsze wersje tego samego pliku
  e.respondWith(caches.open(CACHE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) {
      c.put(req, res.clone());
      c.keys().then((keys) => keys.forEach((k) => { const u = new URL(k.url); if (u.pathname === url.pathname && u.search !== url.search) c.delete(k); }));
    }
    return res;
  }).catch(() => c.match(req, { ignoreSearch: true })))));
});
