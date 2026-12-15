// EduNote na telefon: strona-aplikacja (PWA) edunote.pl, etap 1 (15.12.2026): strona główna, profil z linku,
// zeszyt (przedmiot), notatka, fiszki i „Sprawdź się” z prawdziwych danych (Supabase, tylko odczyt), instalacja na
// ekranie początkowym (iPhone, Android, Windows) i pasek „Otwórz w przeglądarce” dla Messengera i Instagrama.
// Wygląd 1:1 z zatwierdzonego prototypu (/mnt/project-files/strona-pwa/prototyp-v3). Treść notatki rysuje stary
// note.js (window.eduNoteView: bloki, wzory, wykresy), tu dostaje nowy wygląd (.nb w app.css i tresc.css).
// Adresy: /u/#KOD profil, /p/KOD zeszyt (#n/abcd1234 notatka z zeszytu, #fiszki, #quiz), /n/KOD notatka
// (#fiszki, #quiz), /zeszyty/ zapisane zeszyty (start aplikacji z ekranu), / strona główna.
// Zasada nawigacji (Marcin 15.12): każdy ekran ma drogę powrotu. Wstecz w aplikacji cofa historię, a gdy ktoś
// wszedł prosto z linku, prowadzi poziom wyżej (notatka → zeszyt → profil albo zeszyty → strona główna).
(function () {
  "use strict";
  var SUPABASE = "https://fjpbdwsbktiylkborxvf.supabase.co";
  var KEY = "sb_publishable_XtknqXVtb-T-5Wd-oKFxEA_NINWbDsE"; // klucz publiczny, nie sekret
  var APP_STORE = "https://apps.apple.com/app/id6824044215";
  var V = window.eduNoteView, ST = window.eduStudy;
  var APP = document.getElementById("app");
  var SHOT = /[?&]shot\b/.test(location.search); // zrzuty: bez animacji
  if (SHOT) document.documentElement.classList.add("shot");

  // ---------- urządzenie i przeglądarka ----------
  var ua = navigator.userAgent || "";
  var IOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var ANDROID = /Android/.test(ua);
  var INAPP = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|Messenger|Instagram|Line\/|TikTok|musical_ly|BytedanceWebview|Snapchat|LinkedInApp|Pinterest/.test(ua)
    || /[?&]inapp\b/.test(location.search);
  function standalone() {
    return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  }
  var deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferredPrompt = e; });
  window.addEventListener("appinstalled", function () { deferredPrompt = null; toast("EduNote jest na ekranie początkowym"); });

  // ---------- drobne ----------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function plural(n, a, b, c) { return ST ? ST.plural(n, a, b, c) : n + " " + c; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  var MONTHS = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"];
  var MON3 = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];
  var DAYS = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
  function d(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function dayLong(iso) { var x = d(iso); return x ? DAYS[x.getDay()] + ", " + x.getDate() + " " + MONTHS[x.getMonth()] : ""; }
  function dayShort(iso) { var x = d(iso); return x ? x.getDate() + " " + MON3[x.getMonth()] : ""; }
  function until(iso) { var x = new Date(iso); return isNaN(x) ? "" : x.getDate() + " " + MONTHS[x.getMonth()]; }

  var toastT;
  function toast(t) { var e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(function () { e.classList.remove("on"); }, 2400); }

  function sheet(html) {
    var s = $("#sh"), dim = $("#dim");
    if (html == null) { s.classList.remove("on"); dim.classList.remove("on"); return; }
    s.innerHTML = '<div class="grab"></div>' + html; s.scrollTop = 0;
    dim.classList.add("on"); requestAnimationFrame(function () { s.classList.add("on"); });
  }

  // ---------- ikony (te same kreski co w prototypie) ----------
  var I = {
    back: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="#2A2A22" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 3L5 9l6 6"/></svg>',
    close: '<svg width="16" height="16" viewBox="0 0 16 16" stroke="#2A2A22" stroke-width="2" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg>',
    share: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="#2A2A22" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 2.5v9M5.8 5.5L9 2.5l3.2 3M4 9v5.5h10V9"/></svg>',
    bm: '<svg class="bm" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="#2A2A22" stroke-width="1.8" stroke-linejoin="round"><path d="M4.5 2.5h9v13L9 12.3l-4.5 3.2z"/></svg>',
    chev: '<svg width="9" height="15" viewBox="0 0 9 15" fill="none" stroke="#6E6B5F" stroke-width="2" stroke-linecap="round"><path d="M1.5 1.5l6 6-6 6"/></svg>',
    quiz: '<svg width="17" height="17" viewBox="0 0 16 16" fill="none" stroke="#fff" stroke-width="1.6"><circle cx="8" cy="8" r="6.3"/><path d="M6.3 6.2a1.8 1.8 0 113 1.4c-.8.5-1.3.9-1.3 1.7M8 11.2v.1" stroke-linecap="round"/></svg>',
    cards: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#2A2A22" stroke-width="1.6"><rect x="2" y="4" width="10" height="9" rx="2"/><path d="M5 2.5h7a2 2 0 012 2v6" stroke-linecap="round"/></svg>',
    ai: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#8A8779" stroke-width="1.3" stroke-linejoin="round"><path d="M7 1.2l1.4 4.4L12.8 7l-4.4 1.4L7 12.8 5.6 8.4 1.2 7l4.4-1.4z"/></svg>',
    ok: '<svg class="tick" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="#6B8131" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.5l4.5 4.5L18 6.5"/></svg>',
    no: '<svg width="18" height="18" viewBox="0 0 18 18" stroke="#E2725B" stroke-width="2.2" stroke-linecap="round"><path d="M4 4l10 10M14 4L4 14"/></svg>',
    pen: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#6E6B5F" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12l1-3.4 6.6-6.6 2.4 2.4L5.4 11z"/></svg>',
    note: '<svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="#2A2A22" stroke-width="1.5"><path d="M3.5 1.5h5l3 3v9h-8z" stroke-linejoin="round"/><path d="M5.5 8h4M5.5 10.5h4" stroke-linecap="round"/></svg>',
    plus: '<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="#2A2A22" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="3.5" width="15" height="15" rx="4"/><path d="M11 7.5v7M7.5 11h7"/></svg>',
    shareIos: '<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="#2F6AA6" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 2.5v11M7.5 6L11 2.5 14.5 6M5 10v9h12v-9"/></svg>',
    dots: '<svg width="20" height="4" viewBox="0 0 20 4" fill="#2A2A22"><circle cx="2" cy="2" r="2"/><circle cx="10" cy="2" r="2"/><circle cx="18" cy="2" r="2"/></svg>',
    dotsV: '<svg width="4" height="18" viewBox="0 0 4 18" fill="#2A2A22"><circle cx="2" cy="2" r="2"/><circle cx="2" cy="9" r="2"/><circle cx="2" cy="16" r="2"/></svg>',
    lock: '<svg width="13" height="14" viewBox="0 0 22 24" fill="none" stroke="#6E6B5F" stroke-width="2.2" stroke-linecap="round"><rect x="3" y="10.5" width="16" height="11.5" rx="3"/><path d="M6.5 10.5V7a4.5 4.5 0 019 0v3.5"/></svg>',
    apple: '<svg width="16" height="19" viewBox="0 0 17 20" fill="currentColor"><path d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM11.6 3c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.5-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.5 3.1-1.4z"/></svg>'
  };
  var bigTick = '<svg class="bigtick" width="96" height="84" viewBox="0 0 96 84" fill="none"><path class="blob" d="M18 50c-6-18 8-36 30-38 20-2 36 12 33 32-3 17-20 28-38 26-12-1-22-9-25-20z" fill="#E3E9CF"/><path d="M24 44l14 15 34-36" stroke="#6B8131" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // ---------- znak osoby: litera tuszem na plamie zakreślacza (jak DuoMonogram na iPadzie i Macu) ----------
  var SMUDGE = ["M13 17.5c12-1.6 26-1.8 39-.6", "M11 32.5c13-1.4 28-1.6 42-.4", "M14 47.5c12-1.3 25-1.5 37-.5"];
  var LET = { M: ["M6.5 25.5c.3-6.4.6-12.6 1.6-18.8 2.6 4.4 5.1 8.3 7.7 11.7 2.6-3.7 5-7.6 7.6-11.9.9 6.1 1.4 12.5 1.7 19"],
    O: ["M16.8 6.3c-6.2-.8-10.6 4.4-10.3 10.3.3 5.4 4.6 9.3 9.7 9 5.6-.4 9.6-5.2 9.2-10.6-.4-4.9-4.1-8.4-8.8-8.6-1.3 0-2.6.3-3.6.9"],
    K: ["M9 6.2c-.4 6.6-.4 13.2.2 19.6", "M23.4 6.8c-4.7 3.8-9.3 7.4-14 10.2 4.6 2.4 9.2 5.6 14.4 9"],
    N: ["M8.4 25.8c-.2-6.4 0-12.8.6-19.2 4.6 6.4 9.4 12.6 14.4 18.8.4-6.2.4-12.4 0-18.8"],
    T: ["M7.2 7c5.8-.4 11.8-.4 17.6 0", "M16 7.2c-.3 6.4-.2 12.6.2 18.8"],
    Z: ["M7.4 7.6c5.6-.6 11.4-.9 17-.6-5.6 5.8-11.2 11.8-17 18.2 6-.4 11.8-.3 17.6.3"],
    A: ["M6 26.4c2.8-6.8 5.6-13.4 9.6-20.6 3.6 6.8 6.8 13.6 10 20.4", "M10.2 18.6c4-.4 8-.5 11.8-.2"] };
  var PCOLS = ["#6A3357", "#E2725B", "#9DB35A", "#3F7FBF", "#D6A12B", "#2F527A", "#B04A24"];
  function hash(s) { var h = 2166136261; s = String(s || ""); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mono(name, size) {
    var L = (String(name || "?").trim().charAt(0) || "?").toUpperCase();
    var col = PCOLS[hash(L) % PCOLS.length];
    var dark = col === "#6A3357" || col === "#3F7FBF" || col === "#2F527A" || col === "#B04A24";
    var ink = dark ? "#FFFEFA" : "#2A2A22";
    var smudge = '<g transform="rotate(-3 32 32)" fill="none" stroke="' + col + '" stroke-width="19" stroke-linecap="round">' + SMUDGE.map(function (p) { return '<path d="' + p + '"/>'; }).join("") + "</g>";
    var letter = LET[L]
      ? '<g transform="translate(9 9) scale(1.4375)" fill="none" stroke="' + ink + '" stroke-width="' + ((size < 30 ? 6.1 : 4.5) / 1.4375).toFixed(2) + '" stroke-linecap="round" stroke-linejoin="round">' + LET[L].map(function (p) { return '<path d="' + p + '"/>'; }).join("") + "</g>"
      : '<text x="32" y="44" text-anchor="middle" font-family="Archivo,sans-serif" font-weight="800" font-size="32" fill="' + ink + '">' + esc(L) + "</text>";
    return '<svg class="mono" viewBox="0 0 64 64" width="' + size + '" height="' + size + '" aria-hidden="true">' + smudge + letter + "</svg>";
  }

  // ---------- miejsca (okładki zeszytów, jak w aplikacji) ----------
  // Miejsce przedmiotu przydziela aplikacja na Macu i iPadzie, ale link go jeszcze nie niesie: tu z nazwy przedmiotu,
  // więc ten sam przedmiot ma zawsze to samo miasto, a zeszyty jednej osoby nie powtarzają miast, dopóki starcza.
  var PLACES = {
    paris: ["#2F527A", "PARIS, FR"], gct: ["#22332F", "NEW YORK, US"], giza: ["#8A5F0C", "GIZA, EG"], wawel: ["#6E3522", "KRAKÓW, PL"],
    rome: ["#B04A24", "ROME, IT"], athens: ["#465020", "ATHENS, GR"], london: ["#3F3654", "LONDON, UK"], gdansk: ["#1E5568", "GDAŃSK, PL"],
    warszawa: ["#2C6A45", "WARSAW, PL"], wenecja: ["#333A7C", "VENICE, IT"], kioto: ["#A32B41", "KYOTO, JP"] };
  var PLACE_IDS = Object.keys(PLACES);
  function placeFor(subject, taken) {
    var start = hash(String(subject || "").toLowerCase()) % PLACE_IDS.length;
    for (var i = 0; i < PLACE_IDS.length; i++) {
      var p = PLACE_IDS[(start + i) % PLACE_IDS.length];
      if (!taken || !taken[p]) { if (taken) taken[p] = 1; return p; }
    }
    return PLACE_IDS[start];
  }
  function cover(subject, place, s, extra) {
    var P = PLACES[place];
    return '<div class="cv" style="--s:' + s + ";--k:" + P[0] + ";--img:url(/app/m/" + place + '.webp)"><div class="sp"></div><div class="art"></div><div class="t d">' + esc(subject) + '<span class="sig">' + P[1] + "</span></div>" + (extra || "") + "</div>";
  }

  // ---------- dane (Supabase, tylko odczyt) ----------
  // Każde otwarcie podbija u autora licznik wyświetleń, więc w jednej karcie czytamy dany link raz (sessionStorage).
  function rpc(name, code) {
    var k = "edunote.rpc." + name + "." + code;
    try { var hit = sessionStorage.getItem(k); if (hit) return Promise.resolve(JSON.parse(hit)); } catch (e) {}
    return fetch(SUPABASE + "/rest/v1/rpc/" + name, {
      method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ p_code: code })
    }).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); }).then(function (data) {
      if (data) { try { sessionStorage.setItem(k, JSON.stringify(data)); } catch (e) {} }
      return data;
    });
  }
  function sample() { return fetch("/n/przyklad.json").then(function (r) { return r.json(); }); }

  // ---------- zapisane zeszyty (w tej przeglądarce; na koncie w etapie 2) ----------
  // Ten sam zapis co stara biblioteka (library.js, „edunote.biblioteka”), więc wcześniej zapisane linki zostają.
  var LIB = "edunote.biblioteka";
  function lib() { try { var x = JSON.parse(localStorage.getItem(LIB) || "null"); if (x && x.v === 1 && Array.isArray(x.items)) return x; } catch (e) {} return { v: 1, items: [] }; }
  function libSave(item) {
    var x = lib(), now = new Date().toISOString(), found = null;
    x.items.forEach(function (it) { if (it.kind === item.kind && it.code === item.code) found = it; });
    if (found) { for (var k in item) found[k] = item[k]; found.hidden = false; found.removed_at = null; found.opened_at = now; }
    else { item.added_at = now; item.opened_at = now; x.items.unshift(item); }
    try { localStorage.setItem(LIB, JSON.stringify(x)); } catch (e) {}
    return !found;
  }
  function libHas(kind, code) { return lib().items.some(function (it) { return it.kind === kind && it.code === code && !it.hidden; }); }
  function libRemove(kind, code) {
    var x = lib();
    x.items.forEach(function (it) { if (it.kind === kind && it.code === code) { it.hidden = true; it.removed_at = new Date().toISOString(); } });
    try { localStorage.setItem(LIB, JSON.stringify(x)); } catch (e) {}
  }
  function libTouch(kind, code, fields) {
    var x = lib(), hit = false;
    x.items.forEach(function (it) { if (it.kind === kind && it.code === code && !it.hidden) { for (var k in fields) it[k] = fields[k]; it.opened_at = new Date().toISOString(); hit = true; } });
    if (hit) try { localStorage.setItem(LIB, JSON.stringify(x)); } catch (e) {}
  }

  // ---------- adresy i historia ----------
  function parse(loc) {
    var path = loc.pathname, hash = (loc.hash || "").replace(/^#/, "");
    var m;
    if ((m = /^\/u\/([A-Za-z0-9]+)\/?$/.exec(path))) return { page: "profile", code: m[1] };
    if (/^\/u\/?$/.test(path)) return { page: "profile", code: hash.split("/")[0].replace(/[^A-Za-z0-9]/g, "") };
    if ((m = /^\/p\/([A-Za-z0-9]+)\/?$/.exec(path))) return { page: "subject", code: m[1], sub: hash };
    if (/^\/p\/?$/.test(path)) { var p = hash.split("/"); return { page: "subject", code: p[0].replace(/[^A-Za-z0-9]/g, ""), sub: p.slice(1).join("/") }; }
    if ((m = /^\/n\/([A-Za-z0-9]+)\/?$/.exec(path))) return { page: "note", code: m[1], sub: hash };
    if (/^\/n\/?$/.test(path)) {
      var q = hash.split("/"), c = q[0].replace(/[^A-Za-z0-9-]/g, "");
      // stary link do notatki z przedmiotu: /n/#KODPRZEDMIOTU-1a2b3c4d
      var s = /^([A-Za-z0-9]+)-([0-9a-f]{8})$/.exec(c);
      if (s) return { page: "subject", code: s[1], sub: "n/" + s[2] + (q[1] ? "/" + q[1] : "") };
      return { page: "note", code: c, sub: q.slice(1).join("/") };
    }
    if (/^\/zeszyty\/?$/.test(path)) return { page: "shelf" };
    return { page: standalone() ? "shelf" : "home" };
  }
  var depth = (history.state && history.state.d) || 0;
  function nav(url, dir) {
    depth += 1;
    history.pushState({ d: depth, y: 0 }, "", url);
    render(dir || "push");
  }
  function replaceTo(url, dir) {
    history.replaceState({ d: depth, y: 0 }, "", url);
    render(dir || "back");
  }
  window.addEventListener("popstate", function (e) {
    depth = (e.state && e.state.d) || 0;
    render("back", e.state && e.state.y);
  });
  // pozycja przewinięcia zapisana w historii: wstecz wraca w to samo miejsce listy
  var saveY;
  window.addEventListener("scroll", function () { clearTimeout(saveY); saveY = setTimeout(function () { try { history.replaceState(Object.assign({}, history.state || {}, { d: depth, y: window.scrollY }), ""); } catch (e) {} }, 120); }, { passive: true });

  // skąd przyszło się do zeszytu (profil), żeby „wstecz” z linku prosto do zeszytu też miało dokąd prowadzić
  function remember(k, v) { try { sessionStorage.setItem("edunote.from." + k, v); } catch (e) {} }
  function recall(k) { try { return sessionStorage.getItem("edunote.from." + k) || ""; } catch (e) { return ""; } }

  function parentOf(r) {
    if (r.page === "subject" && r.sub) return "/p/" + r.code + (/^n\/[0-9a-f]{8}\/(fiszki|quiz)$/.test(r.sub) ? "#" + r.sub.split("/").slice(0, 2).join("/") : "");
    if (r.page === "note" && r.sub) return "/n/" + r.code;
    if (r.page === "subject") { var u = recall("p." + r.code); return u || (standalone() ? "/zeszyty/" : "/"); }
    if (r.page === "profile" || r.page === "note") return standalone() ? "/zeszyty/" : "/";
    return "/";
  }
  function goBack() {
    if (depth > 0) { history.back(); return; }
    replaceTo(parentOf(parse(location)), "back");
  }

  // ---------- render ----------
  var current = null;
  function screen(cls, html, dir) {
    var s = document.createElement("section");
    s.className = "scr " + (cls || "pad");
    s.innerHTML = html;
    if (!SHOT && dir) s.classList.add(dir === "back" ? "in-back" : dir === "up" ? "in-up" : "in-push");
    APP.innerHTML = "";
    APP.appendChild(s);
    current = s;
    return s;
  }
  function render(dir, y) {
    sheet(null);
    var r = parse(location);
    document.body.classList.toggle("is-app", standalone());
    var p;
    if (r.page === "home") p = homeScreen(dir);
    else if (r.page === "shelf") p = shelfScreen(dir);
    else if (r.page === "profile") p = profileScreen(r, dir);
    else if (r.page === "subject") p = subjectScreen(r, dir);
    else if (r.page === "note") p = noteScreen(r, dir);
    Promise.resolve(p).then(function () { window.scrollTo(0, y || 0); });
  }

  function topBar(opts) {
    // opts: { back: true|"close", title, right }
    var b = opts.back === "close" ? I.close : I.back;
    return '<div class="top ' + (opts.stick ? "stick" : "") + '"><button class="circ press" data-back aria-label="' + (opts.back === "close" ? "Zamknij" : "Wróć") + '">' + b + "</button>" +
      '<span class="ttl">' + (opts.title || "") + "</span>" + (opts.right || '<span style="width:44px"></span>') + "</div>";
  }
  function openBar() {
    if (!INAPP || standalone()) return "";
    var where = IOS ? "Safari" : "Chrome";
    return '<div class="openbar"><span class="ob-t"><b>Otwórz w ' + where + '</b><span>Tu nie dodasz EduNote do ekranu</span></span><button class="pill m press" data-act="openbrowser">Otwórz</button></div>';
  }
  function loading(cls) {
    return screen(cls || "pad", topBar({ back: true }) + '<div class="sk" style="height:250px;margin:6px -20px 0;border-radius:0"></div><div class="sk" style="height:30px;width:70%;margin-top:22px"></div><div class="sk" style="height:64px;margin-top:14px"></div><div class="sk" style="height:64px;margin-top:10px"></div>');
  }
  function lost(kind, extra) {
    var t = { note: ["Ta notatka już wygasła", "Linki do notatek działają 30 dni. Poproś o nowy osobę, która go wysłała."],
      subject: ["Tego zeszytu już nie ma", "Link wygasł albo autor przestał go udostępniać. Poproś o nowy link."],
      profile: ["Tego profilu już nie ma", "Autor wyłączył profil albo link jest niepoprawny. Poproś o nowy link."],
      net: ["Brak połączenia", "Sprawdź internet i spróbuj jeszcze raz."] }[kind];
    screen("pad", topBar({ back: true, title: '<img src="/app/m/logo.svg" alt="EduNote" style="height:26px">' }) +
      '<div class="lost"><svg class="boil" width="150" height="120" viewBox="0 0 150 120" fill="none"><path d="M40 86c-8-14 2-34 22-38 20-5 44 3 50 20 6 18-10 32-34 33-18 1-32-3-38-15z" fill="#F3E6C4"/><g stroke="#2A2A22" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M38 30h52M42 96h48"/><path d="M46 31c0 18 18 22 18 34S46 78 46 95M84 31c0 18-18 22-18 34s18 13 18 30"/><path d="M57 90c3-6 13-6 16 0"/></g><path d="M104 40l8-8M110 52h11M100 28l2-10" stroke="#D6A12B" stroke-width="3" stroke-linecap="round"/></svg>' +
      '<h2 class="d">' + t[0] + "</h2><p>" + t[1] + "</p>" + (kind === "net" ? '<button class="pill m press" data-act="retry">Spróbuj jeszcze raz</button>' : '<a class="pill m press" href="' + (standalone() ? "/zeszyty/" : "/") + '" data-link>' + (standalone() ? "Moje zeszyty" : "Czym jest EduNote?") + "</a>") + (extra || "") + "</div>");
  }

  // ---------- strona główna ----------
  function homeScreen(dir) {
    var shelf = ["paris", "giza", "rome", "london", "wawel"].map(function (p, i) {
      return cover(["Makroekonomia", "Statystyka", "Bazy danych", "Angielski B2", "Analiza"][i], p, 0.62);
    }).join("");
    screen("pad land", openBar() +
      '<div class="top"><img src="/app/m/logo.svg" alt="EduNote" style="height:30px;margin-left:-6px">' + (lib().items.some(function (it) { return !it.hidden; }) ? '<a class="pill w sm press" href="/zeszyty/" data-link>Moje zeszyty</a>' : "") + '</div>' +
      '<div class="hero"><h1 class="d">Ty słuchasz.<br>EduNote notuje.</h1>' +
      '<p class="lead">Notatki z każdych zajęć w zeszytach z Twojego planu. Na telefonie uczysz się z nich i z notatek ludzi z roku: fiszki, pytania, powtórki.</p>' +
      '<div class="ctas"><button class="pill m full press" data-act="install">Dodaj EduNote do ekranu</button>' +
      '<a class="pill w full press" href="/n/#przyklad" data-link>Zobacz przykładową notatkę</a></div></div>' +
      '<div class="shelf" aria-hidden="true">' + shelf + "</div>" +
      '<div class="why"><h2 class="d" style="margin-top:18px">Co jest w środku</h2>' +
      row3(I.note, "Notatka z każdych zajęć", "Streszczenie, pojęcia, wzory i rysunki z tablicy, gotowe po wykładzie.") +
      row3(I.cards.replace('stroke="#2A2A22"', 'stroke="#2A2A22"'), "Fiszki i pytania", "Z notatki od razu fiszki i „Sprawdź się”, a trudne wracają, aż je zapamiętasz.") +
      row3('<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#2A2A22" stroke-width="1.8" stroke-linecap="round"><circle cx="7.5" cy="7" r="2.8"/><circle cx="14" cy="8" r="2.3"/><path d="M2.8 16.5c.5-3 2.4-4.6 4.7-4.6s4.2 1.6 4.7 4.6M12.6 12.2c2.4-.3 4.2 1.2 4.6 4.3"/></svg>', "Z ludźmi z roku", "Link do zeszytu albo profilu otwiera się w przeglądarce, bez instalowania.") +
      "</div>" +
      '<h2 class="d">Notujesz na Macu albo iPadzie</h2><p class="mut" style="font-size:15.5px">Notowanie zajęć jest w aplikacji na Maca i iPada. Telefon służy do nauki.</p>' +
      '<div class="stores"><a class="pill k press" href="' + APP_STORE + '" rel="noopener">' + I.apple + " App Store</a></div>" +
      '<div class="legal"><a href="/prywatnosc/">Polityka prywatności</a><a href="/regulamin/">Regulamin</a><a href="/skad-to-wiemy/">Skąd wiemy, że tak można</a></div>', dir);
    function row3(ic, t, s) { return '<div class="row3"><span class="ic">' + ic + "</span><div><b>" + t + "</b><span>" + s + "</span></div></div>"; }
  }

  // ---------- moje zeszyty (start aplikacji z ekranu początkowego) ----------
  function shelfScreen(dir) {
    var items = lib().items.filter(function (it) { return !it.hidden && (it.kind === "p" || it.kind === "n" || it.kind === "u"); });
    var taken = {};
    var cards = items.map(function (it) {
      var subject = it.subject || it.nickname || "Zeszyt";
      var place = it.place || placeFor(subject, taken);
      var href = it.kind === "u" ? "/u/#" + it.code : "/" + it.kind + "/" + it.code;
      var sub = it.kind === "u" ? "profil · " + esc(subject) : it.kind === "n" ? esc(it.topic || "notatka") : (it.author ? "od " + esc(it.author) : "") + (it.lessons ? " · " + plural(it.lessons, "notatka", "notatki", "notatek") : "");
      var gone = it.expires_at && new Date(it.expires_at) < new Date();
      return '<a class="covbtn press" href="' + href + '" data-link>' + (it.kind === "u" ? '<div class="cv" style="--s:.66;--k:#6A3357;display:grid;place-items:center">' + mono(subject, 92) + "</div>" : cover(subject, place, 0.66)) +
        '<div class="covcap">' + sub + (gone ? " · link wygasł" : "") + "</div></a>";
    }).join("");
    screen("pad", openBar() +
      '<div class="top"><img src="/app/m/logo.svg" alt="EduNote" style="height:30px;margin-left:-6px">' + (standalone() ? "" : '<a class="pill w sm press" href="/" data-link>O EduNote</a>') + "</div>" +
      '<h1 class="d" style="font-size:34px;margin-top:8px">Zeszyty</h1>' +
      (items.length ? '<div class="mut small" style="margin-top:6px">Z linków od ludzi z roku · ' + plural(items.length, "zeszyt", "zeszyty", "zeszytów") + '</div><div class="grid2">' + cards + "</div>"
        : '<div class="emptyz">' + cover("Twój pierwszy zeszyt", "paris", 0.7) + '<p>Otwórz link do notatki albo zeszytu od kogoś z roku.<br>Zapisz go zakładką, a będzie tutaj.</p><a class="pill w press" style="margin-top:18px" href="/n/#przyklad" data-link>Zobacz przykładową notatkę</a></div>'), dir);
  }

  // ---------- profil ----------
  function profileScreen(r, dir) {
    if (!r.code) return lost("profile");
    loading();
    return rpc("get_shared_profile", r.code).then(function (p) {
      if (!p) return lost("profile");
      var subjects = p.subjects || [], nick = p.nickname || "Ktoś z roku", taken = {};
      document.title = nick + ": zeszyty i notatki · EduNote";
      var notes = subjects.reduce(function (a, s) { return a + (s.notes || 0); }, 0);
      subjects.forEach(function (s) { s._place = placeFor(s.subject, taken); remember("p." + s.code, "/u/#" + r.code); });
      function cov(s, big) {
        return '<a class="covbtn press' + (big ? " big" : "") + '" href="/p/' + s.code + '" data-link>' + cover(s.subject || "Przedmiot", s._place, big ? 1 : 0.66, s.notes ? '<span class="n">' + s.notes + "</span>" : "") +
          '<div class="covcap">' + plural(s.notes || 0, "notatka", "notatki", "notatek") + (kinds(s) ? " · " + kinds(s) : "") + "</div></a>";
      }
      var car = subjects.length ? cov(subjects[0], true) + (subjects.length > 1 ? '<div class="grid2">' + subjects.slice(1).map(function (x) { return cov(x); }).join("") + "</div>" : "") : "";
      var saved = libHas("u", r.code);
      var s = screen("pad web", openBar() +
        '<div class="top"><button class="circ press" data-back aria-label="Wróć">' + I.back + '</button><span class="ttl">Profil</span>' +
        '<span style="width:44px"></span></div>' +
        '<div class="hdr"><div class="who"><div class="av62">' + mono(nick, 72) + "</div>" +
        '<div><h1 class="d' + (nick.length > 16 ? " long" : "") + '">' + esc(nick) + '</h1><div class="nick">Notatki z zajęć w EduNote</div></div></div>' +
        '<div class="meta1"><b>' + notes + "</b> " + plural(notes, "notatka", "notatki", "notatek").replace(/^\d+ /, "") + " · <b>" + subjects.length + "</b> " + plural(subjects.length, "przedmiot", "przedmioty", "przedmiotów").replace(/^\d+ /, "") + "</div>" +
        '<div class="acts"><button class="pill w grow press" data-act="saveprofile"><span>' + (saved ? "Zapisane w Zeszytach" : "Zapisz w moich Zeszytach") + '</span></button><button class="circ press" data-act="share" aria-label="Udostępnij profil">' + I.share + "</button></div></div>" +
        '<h2 class="d" style="margin-top:28px">Zeszyty</h2>' +
        (subjects.length ? '<div class="pcovers">' + car + "</div>" : '<p class="mut">Na razie bez zeszytów albo ich linki wygasły.</p>') +
        '<p class="pnote">' + I.ai + "<span>Notatki studenta zrobione z pomocą AI, a nie materiał prowadzącego. Mogą zawierać błędy.</span></p>" +
        '<div class="nfoot"><span>Linki działają do ' + (subjects[0] ? until(subjects[0].expires_at) : "wygaśnięcia") + '</span><a href="/zglos/">Zgłoś treść</a></div>' +
        (subjects.length ? '<div class="foot"><a class="pill m press" href="/p/' + subjects[0].code + '#fiszki" data-link>Ucz się z tych notatek</a></div>' : ""), dir);
      s._profile = { code: r.code, nick: nick, subjects: subjects };
    }).catch(function () { lost("net"); });
  }
  var KINDS = { "wykład": "wykłady", "ćwiczenia": "ćwiczenia", "laboratorium": "laboratoria", "seminarium": "seminaria", "lektorat": "lektorat" };
  function kinds(s) {
    var list = Object.keys((s.meta && s.meta.when) || {}).map(function (k) { return KINDS[k]; }).filter(Boolean);
    return list.length > 1 ? list.slice(0, -1).join(", ") + " i " + list[list.length - 1] : list[0] || "";
  }

  // ---------- zeszyt (przedmiot) ----------
  var TYPES = [["wykład", "Wykłady", "Wykład"], ["ćwiczenia", "Ćwiczenia", "Ćwiczenia"], ["laboratorium", "Laboratoria", "Laboratorium"],
    ["seminarium", "Seminaria", "Seminarium"], ["lektorat", "Lektorat", "Lektorat"], ["konwersatorium", "Konwersatoria", "Konwersatorium"]];
  function typeOf(t) { for (var i = 0; i < TYPES.length; i++) if (TYPES[i][0] === t) return TYPES[i]; return ["inne", "Zajęcia", "Zajęcia"]; }
  function subjectNotes(s) {
    // numer zajęć liczony w obrębie rodzaju, od najstarszych (jak w aplikacji: „Wykład 4 z 4”)
    var notes = (s.notes || []).slice();
    var byType = {};
    notes.slice().reverse().forEach(function (n) { var t = n.type || "inne"; byType[t] = (byType[t] || 0) + 1; n._no = byType[t]; });
    notes.forEach(function (n) { n._of = byType[n.type || "inne"]; n._id8 = String(n.id || "").replace(/-/g, "").slice(0, 8); });
    return notes;
  }
  function subjectScreen(r, dir) {
    if (!r.code) return lost("subject");
    if (!r.sub) loading();
    return rpc("get_shared_subject", r.code).then(function (s) {
      if (!s) return lost("subject");
      var notes = subjectNotes(s), place = placeFor(s.subject, {});
      libTouch("p", r.code, { subject: s.subject, author: s.author, lessons: notes.length, expires_at: s.expires_at, place: place });
      var m = /^n\/([0-9a-f]{8})(?:\/(fiszki|quiz))?$/.exec(r.sub || "");
      if (m) {
        var n = notes.filter(function (x) { return x._id8 === m[1]; })[0];
        if (!n) return lost("note");
        var ctx = { kind: "p", code: r.code, subject: s.subject, author: s.author, place: place, note: n, notes: notes, expires_at: s.expires_at, base: "/p/" + r.code + "#n/" + m[1] };
        if (m[2] === "fiszki") return cardsScreen(ctx, V.cardsOf(n.content || {}), dir);
        if (m[2] === "quiz") return quizScreen(ctx, (n.content || {}).quiz || [], dir);
        return noteView(ctx, dir);
      }
      var sctx = { kind: "p", code: r.code, subject: s.subject, author: s.author, place: place, notes: notes, expires_at: s.expires_at, base: "/p/" + r.code };
      if (r.sub === "fiszki") return cardsScreen(sctx, allCards(notes), dir);
      if (r.sub === "quiz") return quizScreen(sctx, allQuiz(notes), dir);
      return subjectView(sctx, dir);
    }).catch(function () { lost("net"); });
  }
  function allCards(notes) { var out = []; notes.forEach(function (n) { V.cardsOf(n.content || {}).forEach(function (c) { c._from = n; out.push(c); }); }); return out; }
  function allQuiz(notes) { var out = []; notes.forEach(function (n) { ((n.content || {}).quiz || []).forEach(function (q) { out.push(q); }); }); return V.shuffle(out).slice(0, 10); }

  function subjectView(c, dir) {
    var P = PLACES[c.place], notes = c.notes;
    var groups = {};
    notes.forEach(function (n) { var t = typeOf(n.type)[1]; (groups[t] = groups[t] || []).push(n); });
    var counts = Object.keys(groups).map(function (g) { return groups[g].length + " " + g.toLowerCase(); }).join(", ");
    var cards = allCards(notes).length, qs = notes.reduce(function (a, n) { return a + (((n.content || {}).quiz) || []).length; }, 0);
    var saved = libHas("p", c.code);
    var lists = Object.keys(groups).map(function (g) {
      return '<div class="lec-h"><h2 class="d">' + g + "</h2><span>" + groups[g].length + '</span></div><div style="--k:' + P[0] + '">' + groups[g].map(function (n) {
        var cc = V.cardsOf(n.content || {}).length;
        return '<a class="lec press" href="/p/' + c.code + "#n/" + n._id8 + '" data-link><span class="n">' + n._no + "</span><span><b>" + esc(n.topic || typeOf(n.type)[2]) + '</b><span class="meta">' +
          [dayShort(n.lesson_date), cc ? "fiszki " + cc : "", (n.content && n.content.quiz && n.content.quiz.length) ? "pytania " + n.content.quiz.length : ""].filter(Boolean).join(" · ") + '</span></span><span class="go">' + I.chev + "</span></a>";
      }).join("") + "</div>";
    }).join("");
    screen("pad web", openBar() +
      topBar({ back: true, title: "Zeszyt" + (c.author ? " · <b>" + esc(c.author) + "</b>" : ""), right: '<button class="circ press" data-act="savesubject" aria-label="Zapisz w Zeszytach">' + bmIcon(saved) + "</button>" }) +
      '<div class="nbhead" style="--k:' + P[0] + ";--img:url(/app/m/" + c.place + '.webp)"><div class="sp"></div><div class="art"></div>' +
      '<div class="tx"><h1 class="d">' + esc(c.subject) + '</h1><div class="sig" style="color:' + P[0] + ';margin-top:8px">' + P[1] + '</div><div class="mut small" style="margin-top:10px">' + plural(notes.length, "notatka", "notatki", "notatek") + (counts && Object.keys(groups).length > 1 ? " · " + counts : "") + "</div></div></div>" +
      '<div class="study2">' +
      (cards ? '<a class="card press" href="/p/' + c.code + '#fiszki" data-link><b>' + cards + "</b><span>" + plural(cards, "fiszka", "fiszki", "fiszek").replace(/^\d+ /, "") + " z całego zeszytu · <em>Zacznij</em></span></a>" : "") +
      (qs ? '<a class="card press" href="/p/' + c.code + '#quiz" data-link><b>' + Math.min(qs, 10) + "</b><span>pytań na sprawdzenie się · <em>Sprawdź się</em></span></a>" : "") +
      "</div>" + lists +
      '<p class="pnote">' + I.ai + "<span>Nieoficjalne notatki z AI od kogoś z roku. Sprawdź z zajęciami i sylabusem.</span></p>" +
      '<div class="nfoot"><span>Link działa do ' + until(c.expires_at) + '</span><a href="/zglos/#n=' + esc(c.code) + '">Zgłoś treść</a></div>', dir);
  }
  function bmIcon(on) { return on ? I.bm.replace('fill="none"', 'fill="#2A2A22"') : I.bm; }

  // ---------- notatka ----------
  function noteScreen(r, dir) {
    if (!r.code) return lost("note");
    loading();
    var get = r.code === "przyklad" ? sample() : rpc("get_shared_note", r.code);
    return get.then(function (n) {
      if (!n) return lost("note");
      var place = placeFor(n.subject, {});
      if (r.code !== "przyklad") libTouch("n", r.code, { subject: n.subject, topic: n.topic, expires_at: n.expires_at });
      var note = { topic: n.topic, lesson_date: n.lesson_date, content: n.content || {}, type: (n.content && n.content.lessonType) || "" };
      var ctx = { kind: "n", code: r.code, subject: n.subject, place: place, note: note, expires_at: n.expires_at, sample: r.code === "przyklad", base: "/n/" + r.code };
      if (r.sub === "fiszki") return cardsScreen(ctx, V.cardsOf(note.content), dir);
      if (r.sub === "quiz") return quizScreen(ctx, note.content.quiz || [], dir);
      return noteView(ctx, dir);
    }).catch(function () { lost("net"); });
  }

  function noteView(c, dir) {
    var n = c.note, co = n.content || {}, P = PLACES[c.place];
    var cards = V.cardsOf(co).length, quiz = (co.quiz || []).length;
    var t = typeOf(n.type);
    var cap = (n._no ? t[2] + " " + n._no + " z " + n._of : esc(c.subject)) + (n.lesson_date ? " · " + dayLong(n.lesson_date) : "");
    var concepts = (co.concepts || []).filter(function (k) { return k.important; }).concat((co.concepts || []).filter(function (k) { return !k.important; })).slice(0, 2);
    var saved = libHas(c.kind, c.code);
    // poprzednia i następna notatka w zeszycie (lista jest od najnowszej)
    var nav2 = "";
    if (c.notes) {
      var i = c.notes.indexOf(n), older = c.notes[i + 1], newer = c.notes[i - 1];
      nav2 = '<div class="nnav">' + (older ? '<a class="press" href="/p/' + c.code + "#n/" + older._id8 + '" data-link data-dir="back">‹ wcześniej<b>' + esc(older.topic || "") + "</b></a>" : "<span></span>") +
        (newer ? '<a class="press nx" href="/p/' + c.code + "#n/" + newer._id8 + '" data-link>później ›<b>' + esc(newer.topic || "") + "</b></a>" : "<span></span>") + "</div>";
    }
    var who = c.author ? mono(c.author, 24) + "<span>Notatka · <b>" + esc(c.author) + "</b></span>" : "<span>" + esc(c.subject) + "</span>";
    var s = screen("pad web", openBar() +
      topBar({ back: true, stick: true, title: who, right: c.sample ? null : '<button class="circ press" data-act="' + (c.kind === "p" ? "savesubject" : "savenote") + '" aria-label="Zapisz w Zeszytach">' + bmIcon(saved) + "</button>" }) +
      '<div class="ncap" style="color:' + P[0] + '">' + cap + "</div>" +
      '<div class="nt">' + (n._no ? '<span class="d n" style="color:' + P[0] + '">' + n._no + "</span>" : "") + '<h1 class="d">' + esc(n.topic || c.subject) + "</h1></div>" +
      ((quiz || cards) ? '<div class="nact">' + (quiz ? '<a class="pill m press" href="' + c.base + (c.kind === "p" ? "/quiz" : "#quiz") + '" data-link>' + I.quiz + "Sprawdź się · " + plural(Math.min(quiz, 10), "pytanie", "pytania", "pytań") + "</a>" : "") +
        (cards ? '<a class="pill s press" href="' + c.base + (c.kind === "p" ? "/fiszki" : "#fiszki") + '" data-link>' + I.cards + "Fiszki " + cards + "</a>" : "") + "</div>" : "") +
      (concepts.length ? '<div class="pair"><div class="cap">' + (concepts.length === 2 ? "Dwa pojęcia" : "Pojęcie") + "</div>" + concepts.map(function (k) { return '<div class="pi2"><h4>' + esc(k.term) + "</h4><p>" + esc(k.definition) + "</p></div>"; }).join("") + "</div>" : "") +
      (co.summary ? '<div class="card brief2"><div class="bh"><b>W skrócie</b><span class="ai" role="img" aria-label="Ułożone przez AI z tego, co padło na zajęciach">' + I.ai + "</span></div><p>" + esc(co.summary) + "</p></div>" : "") +
      '<div class="nb" id="nb" style="--k:' + P[0] + '"></div>' +
      '<img class="edge" src="/app/m/' + c.place + '.webp" alt="" loading="lazy">' + nav2 +
      '<div class="nfoot"><span>' + (c.sample ? "Przykładowa notatka" : "Link działa do " + until(c.expires_at)) + "</span>" + (c.sample ? "" : '<a href="/zglos/#n=' + esc(c.code) + '">Zgłoś treść</a>') + "</div>", dir);
    var nb = $("#nb", s);
    // treść notatki z aplikacji, bez streszczenia (jest wyżej) i bez listy pojęć powtarzającej „Dwa pojęcia” (zostaje w Fiszkach)
    var body = Object.assign({}, co, { summary: "" });
    try {
      V.body(body, { sample: c.sample }).forEach(function (node) { if (node) nb.appendChild(node); });
      if (V.needsMath(co) && !window.katex) V.loadMath().then(function () { nb.innerHTML = ""; V.body(body, { sample: c.sample }).forEach(function (node) { if (node) nb.appendChild(node); }); });
    } catch (e) { nb.innerHTML = '<p class="mut">Nie udało się pokazać całej notatki.</p>'; }
  }

  // ---------- fiszki ----------
  var DUE = "edunote.fiszki";
  function dueSave(key, rate) {
    try {
      var x = JSON.parse(localStorage.getItem(DUE) || "{}"), days = rate === 3 ? 4 : rate === 2 ? 1 : 0;
      x[key] = Date.now() + days * 864e5; localStorage.setItem(DUE, JSON.stringify(x));
    } catch (e) {}
  }
  function cardsScreen(c, cards, dir) {
    if (!cards.length) return lost("note");
    var Q = cards.map(function (k) { return { q: k.front, a: k.back, from: k._from }; });
    var total = Q.length, qi = 0, doneN = 0, first = 0, answered = false;
    var s = screen("pad web flexs", openBar() +
      '<div class="shd"><button class="circ press" data-back aria-label="Zamknij">' + I.close + '</button><div class="c"><b id="sTitle"></b><div class="dots2" id="sProg"></div></div><span style="width:44px"></span></div>' +
      '<div class="ssub"><i style="background:' + PLACES[c.place][0] + '"></i><span>' + esc(c.subject) + (c.author ? " · " + esc(c.author) : "") + "</span></div>" +
      '<div id="sBody" class="sb"></div>', dir || "up");
    function prog() {
      var dots = total <= 14 ? Array.from({ length: total }, function (_, j) { return '<i class="' + (j < doneN ? "f" : j === doneN ? "c" : "") + '"></i>'; }).join("") : "";
      $("#sProg", s).innerHTML = dots;
      $("#sTitle", s).textContent = "Fiszka " + Math.min(doneN + 1, total) + " z " + total;
    }
    function show() {
      answered = false;
      var it = Q[qi], B = $("#sBody", s);
      if (!it) return end();
      prog();
      var src = it.from ? '<a class="press" href="/p/' + c.code + "#n/" + it.from._id8 + '" data-link>' + I.note + "Pokaż w notatce</a>" : "";
      B.innerHTML = '<div class="fc" id="qc"><div class="fl">Pojęcie · co to znaczy?' + (it.again ? '<span class="tg2">wraca</span>' : "") + '</div><h2 class="ft">' + esc(it.q) + "</h2>" +
        '<div class="fy">' + I.pen + 'Twoja odpowiedź</div><textarea class="fla" rows="3" aria-label="Twoja odpowiedź"></textarea>' +
        '<div class="fans"><div class="fl">Odpowiedź</div><p>' + esc(it.a) + "</p>" + (src ? '<div class="fbt">' + src + "</div>" : "") + "</div>" +
        '<button class="pill w full press fshow" id="fshow">Pokaż odpowiedź</button></div>' +
        '<div class="rate2 wait" id="rate"><h3>Jak poszło?</h3><div class="rr"><button class="r1 press" data-r="1">Nie pamiętam<span>wróci za chwilę</span></button><button class="r2 press" data-r="2">Z trudem<span>wróci jutro</span></button><button class="r3 press" data-r="3">Pamiętam<span>wróci za 4 dni</span></button></div></div>';
      $("#fshow", s).onclick = function () { $("#qc", s).classList.add("open"); $("#rate", s).classList.remove("wait"); };
      $$("#rate button", s).forEach(function (b) {
        b.onclick = function () {
          if (answered) return; answered = true;
          var r = +b.dataset.r;
          dueSave(c.code + ":" + it.q, r);
          if (r === 1) Q.splice(Math.min(qi + 3, Q.length), 0, Object.assign({}, it, { again: 1 }));
          else { doneN++; if (!it.again) first++; }
          var qc = $("#qc", s);
          if (qc && !SHOT) { qc.classList.add("out"); setTimeout(function () { qi++; show(); window.scrollTo(0, 0); }, 200); } else { qi++; show(); }
        };
      });
    }
    function end() {
      $("#sProg", s).innerHTML = total <= 14 ? Array.from({ length: total }, function () { return '<i class="f"></i>'; }).join("") : "";
      $("#sTitle", s).textContent = "Gotowe";
      var cta = standalone() ? '<button class="pill m full press" data-back>Gotowe</button>'
        : '<button class="pill m full press" data-act="install">Dodaj EduNote do ekranu</button><button class="skip" data-back>Wróć do notatek</button>';
      $("#sBody", s).innerHTML = '<div class="endc">' + bigTick + '<div class="d big">' + total + " z " + total + '</div><p class="mut" style="margin-top:6px">' + first + " od razu · " + (total - first) + " po powtórce</p>" +
        (standalone() ? "" : '<p style="margin-top:18px;font-weight:600;font-size:17px;text-align:center;max-width:300px">Z ekranu początkowego wrócisz do nich jednym stuknięciem</p>') + '<div class="ctas">' + cta + "</div></div>";
    }
    show();
  }

  // ---------- „Sprawdź się” ----------
  function quizScreen(c, items, dir) {
    items = (items || []).filter(function (q) { return q && q.prompt && q.options && q.options.length; }).slice(0, 10);
    if (!items.length) return lost("note");
    var zi = 0, good = 0;
    var s = screen("pad web flexs", openBar() +
      '<div class="shd"><button class="circ press" data-back aria-label="Zamknij">' + I.close + '</button><div class="c"><b id="qn"></b><div>' + esc(c.note ? (c.note.topic || c.subject) : c.subject) + "</div></div><span></span></div>" +
      '<div class="prog" id="qprog"></div><div class="sb"><div class="card qcard grow"><div class="tagrow"><span class="cap">' + esc(c.subject) + '</span><span class="tg">sprawdź się</span></div><h1 class="d q" id="qq"></h1></div>' +
      '<div class="opts" id="qo"></div><div id="qw"></div><button class="pill m full press" id="qnext" style="display:none;margin-top:12px">Dalej</button></div>', dir || "up");
    function show() {
      var q = items[zi];
      $("#qn", s).textContent = "Pytanie " + (zi + 1) + " z " + items.length;
      $("#qprog", s).innerHTML = items.map(function (_, j) { return '<i class="' + (j <= zi ? "f" : "") + '"></i>'; }).join("");
      var qt = ST.tidy(q.prompt); $("#qq", s).textContent = qt; $("#qq", s).className = "d q" + (qt.length > 90 ? " q3" : qt.length > 50 ? " q2" : "");
      $("#qw", s).innerHTML = ""; $("#qnext", s).style.display = "none";
      var opts = V.shuffle(q.options.slice()), right = V.fold(q.answer), dn = false;
      $("#qo", s).innerHTML = opts.map(function (o, j) { return '<button class="opt press" data-o="' + j + '"><span class="mk"></span><span>' + esc(o) + "</span></button>"; }).join("");
      $$("#qo .opt", s).forEach(function (b) {
        b.onclick = function () {
          if (dn) return; dn = true;
          var j = +b.dataset.o, ok = V.fold(opts[j]) === right;
          $$("#qo .opt", s).forEach(function (x, k) { if (V.fold(opts[k]) === right) { x.classList.add("ok"); x.querySelector(".mk").innerHTML = I.ok; } });
          if (!ok) { b.classList.add("bad"); b.querySelector(".mk").innerHTML = I.no; } else good++;
          $("#qw", s).innerHTML = '<div class="card fb ' + (ok ? "" : "bad") + '"><b style="font-weight:600">' + (ok ? "Dobrze." : "Nie tym razem.") + "</b> " + esc(ST.tidy(q.explanation || "")) + "</div>";
          var n = $("#qnext", s); n.textContent = zi < items.length - 1 ? "Dalej" : "Wynik"; n.style.display = "flex";
        };
      });
    }
    $("#qnext", s).onclick = function () { if (zi < items.length - 1) { zi++; show(); window.scrollTo(0, 0); } else end(); };
    function end() {
      $("#qn", s).textContent = "Wynik";
      $(".sb", s).innerHTML = '<div class="endc">' + bigTick + '<div class="d big">' + good + " z " + items.length + "</div>" +
        '<p class="mut" style="margin-top:6px">' + (good === items.length ? "Wszystko dobrze" : plural(items.length - good, "pytanie", "pytania", "pytań") + " do powtórki") + "</p>" +
        '<div class="ctas">' + (standalone() ? '<button class="pill m full press" data-back>Gotowe</button>' : '<button class="pill m full press" data-act="install">Dodaj EduNote do ekranu</button><button class="skip" data-back>Wróć do notatki</button>') + "</div></div>";
    }
    show();
  }

  // ---------- instalacja na ekranie początkowym ----------
  function installSheet() {
    if (standalone()) { toast("EduNote już jest na ekranie początkowym"); return; }
    if (INAPP) return openBrowserSheet();
    if (deferredPrompt) {
      var p = deferredPrompt; deferredPrompt = null;
      p.prompt();
      (p.userChoice || Promise.resolve({})).then(function (ch) { if (ch && ch.outcome === "accepted") toast("Dodano. EduNote jest na ekranie początkowym"); });
      return;
    }
    if (IOS) {
      sheet('<h2 class="d">Dodaj EduNote do ekranu początkowego</h2><p class="mut" style="margin-top:8px">Działa jak aplikacja, bez App Store.</p>' +
        '<div class="ist"><span class="ic">' + I.shareIos + "</span><span>Stuknij <b>Udostępnij</b> (kwadrat ze strzałką). W nowym Safari jest pod <b>•••</b></span></div>" +
        '<div class="ist"><span class="ic">' + I.plus + "</span><span>Wybierz <b>Do ekranu początkowego</b></span></div>" +
        '<div class="ist"><span class="ic"><svg width="30" height="18" viewBox="0 0 30 18"><rect x="1" y="1" width="28" height="16" rx="8" fill="#6B8131"/><circle cx="21" cy="9" r="6" fill="#fff"/></svg></span><span>Zostaw włączone <b>Otwórz jako aplikację</b> i stuknij <b>Dodaj</b></span></div>' +
        '<button class="pill m full press" data-act="closesheet" style="margin-top:20px">Rozumiem</button>');
      return;
    }
    sheet('<h2 class="d">Zainstaluj EduNote</h2><p class="mut" style="margin-top:8px">Działa jak aplikacja, bez sklepu.</p>' +
      (ANDROID
        ? '<div class="ist"><span class="ic">' + I.dotsV + "</span><span>Stuknij <b>⋮</b> w rogu przeglądarki</span></div>" +
          '<div class="ist"><span class="ic">' + I.plus + "</span><span>Wybierz <b>Zainstaluj aplikację</b> albo <b>Dodaj do ekranu głównego</b></span></div>"
        : '<div class="ist"><span class="ic">' + I.plus + "</span><span>W Chrome albo Edge kliknij ikonę <b>instalacji</b> na końcu paska adresu</span></div>" +
          '<div class="ist"><span class="ic">' + I.dots + "</span><span>Albo menu <b>…</b> → <b>Zainstaluj EduNote</b></span></div>") +
      '<button class="pill m full press" data-act="closesheet" style="margin-top:20px">Rozumiem</button>');
  }
  // Messenger, Instagram, TikTok: ich przeglądarka nie doda strony do ekranu i czyści pamięć. Android: prosto do Chrome.
  // iPhone: próba otwarcia Safari, a gdy aplikacja to zablokuje, strzałka do ich menu „•••” i kopiowanie linku.
  function openBrowser() {
    var url = location.href.replace(/[?&]inapp\b/, "");
    if (ANDROID) {
      location.href = "intent://" + url.replace(/^https?:\/\//, "") + "#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=" + encodeURIComponent(url) + ";end";
      return;
    }
    if (IOS) { location.href = "x-safari-" + url; setTimeout(openBrowserSheet, 900); return; }
    openBrowserSheet();
  }
  function openBrowserSheet() {
    var where = IOS ? "Safari" : "przeglądarce";
    sheet('<h2 class="d">Otwórz w ' + where + "</h2><p class=\"mut\" style=\"margin-top:8px\">Tylko stamtąd dodasz EduNote do ekranu, a Twoje fiszki nie znikną.</p>" +
      '<div class="ist"><span class="ic">' + I.dots + "</span><span>Stuknij <b>•••</b> u góry ekranu</span></div>" +
      '<div class="ist"><span class="ic">' + I.shareIos + "</span><span>Wybierz <b>Otwórz w " + (IOS ? "Safari" : "przeglądarce") + "</b> albo <b>Otwórz w przeglądarce zewnętrznej</b></span></div>" +
      '<button class="pill m full press" data-act="copylink" style="margin-top:20px">Skopiuj link</button><button class="skip" data-act="closesheet">Zostaję tutaj</button>');
    var h = $("#arrowhint"); $("#arrowtxt").textContent = "Tu: ••• → Otwórz w " + (IOS ? "Safari" : "przeglądarce"); h.classList.add("on");
    setTimeout(function () { h.classList.remove("on"); }, 6000);
  }

  function share(title, text, url) {
    if (navigator.share) { navigator.share({ title: title, text: text, url: url }).catch(function () {}); return; }
    copy(url);
  }
  function copy(t) {
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast("Link skopiowany"); }, function () {
      var a = document.createElement("textarea"); a.value = t; document.body.appendChild(a); a.select();
      try { document.execCommand("copy"); toast("Link skopiowany"); } catch (e) { toast(t); } a.remove();
    });
  }

  // ---------- kliknięcia ----------
  document.addEventListener("click", function (e) {
    var bk = e.target.closest("[data-back]"), a = e.target.closest("[data-act]"), ln = e.target.closest("a[data-link]");
    if (e.target.id === "dim") { sheet(null); return; }
    if (bk) { e.preventDefault(); sheet(null); goBack(); return; }
    if (ln && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      e.preventDefault();
      var href = ln.getAttribute("href");
      if (href === location.pathname + location.hash) return;
      nav(href, ln.dataset.dir || "push"); return;
    }
    if (!a) return;
    var act = a.dataset.act, cur = current && current._profile;
    if (act === "install") installSheet();
    else if (act === "closesheet") { sheet(null); $("#arrowhint").classList.remove("on"); }
    else if (act === "openbrowser") openBrowser();
    else if (act === "copylink") { copy(location.href.replace(/[?&]inapp\b/, "")); }
    else if (act === "retry") render("up");
    else if (act === "share" && cur) share(cur.nick + " · EduNote", cur.nick + ": zeszyty i notatki z zajęć. Fiszki i pytania w przeglądarce:", location.origin + "/u/#" + cur.code);
    else if (act === "saveprofile" && cur) {
      if (libHas("u", cur.code)) { libRemove("u", cur.code); toast("Usunięte z Zeszytów"); }
      else { libSave({ kind: "u", code: cur.code, nickname: cur.nick, subject: cur.nick, lessons: cur.subjects.length }); toast("Zapisane w Zeszytach"); bump(); }
      render(null, window.scrollY);
    } else if (act === "savesubject" || act === "savenote") {
      var r = parse(location), kind = act === "savesubject" ? "p" : "n";
      if (libHas(kind, r.code)) { libRemove(kind, r.code); toast("Usunięte z Zeszytów"); }
      else {
        var cache = null; try { cache = JSON.parse(sessionStorage.getItem("edunote.rpc." + (kind === "p" ? "get_shared_subject." : "get_shared_note.") + r.code) || "null"); } catch (x) {}
        libSave(kind === "p" ? { kind: "p", code: r.code, subject: cache && cache.subject, author: cache && cache.author, lessons: cache && (cache.notes || []).length, expires_at: cache && cache.expires_at, place: cache && placeFor(cache.subject, {}) }
          : { kind: "n", code: r.code, subject: cache && cache.subject, topic: cache && cache.topic, expires_at: cache && cache.expires_at });
        toast(standalone() ? "Zapisane w Zeszytach" : "Zapisane. Dodaj EduNote do ekranu, żeby mieć je pod ręką");
      }
      $$(".bm").forEach(function (b) { b.outerHTML = bmIcon(libHas(kind, r.code)); });
      bump();
    }
  });
  function bump() { $$(".bm").forEach(function (b) { if (b.animate) b.animate([{ transform: "scale(1)" }, { transform: "scale(1.35)" }, { transform: "scale(1)" }], { duration: 320, easing: "ease-out" }); }); }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { if ($("#sh").classList.contains("on")) sheet(null); else goBack(); } });

  // ---------- start ----------
  // stare linki z kodem po „#” (/p/#KOD) dostają krótki adres, żeby odświeżenie i „wstecz” działały tak samo
  (function () {
    var m = /^\/p\/?$/.exec(location.pathname) && /^#([A-Za-z0-9]+)(?:\/(.*))?$/.exec(location.hash);
    if (m) history.replaceState({ d: depth }, "", "/p/" + m[1] + (m[2] ? "#" + m[2] : ""));
    var n = /^\/n\/?$/.exec(location.pathname) && /^#([A-Za-z0-9]+)(?:\/(fiszki|quiz))?$/.exec(location.hash);
    if (n && n[1] !== "przyklad") history.replaceState({ d: depth }, "", "/n/" + n[1] + (n[2] ? "#" + n[2] : ""));
  })();
  render(null, history.state && history.state.y);
  if ("serviceWorker" in navigator && !SHOT && location.protocol === "https:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("/sw.js").catch(function () {}); });
  }
})();
