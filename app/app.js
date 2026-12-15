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
    if (/^\/zeszyty\/?$/.test(path)) {
      var z = hash.split("/");
      if (z[0] === "z" && z[1]) return { page: "mine", sid: z[1].toLowerCase(), sub: z.slice(2).join("/") };
      if (z[0] === "duo" && z[1] === "o" && z[2]) return { page: "duoosoba", id: z[2] };
      if (z[0] === "duo" && z[1] === "n" && z[2]) return { page: "duonote", id: z[2], sub: z[3] || "" };
      if (["zaloguj", "szukaj", "ja", "fiszki"].indexOf(z[0]) >= 0) return { page: z[0] };
      return { page: "tab", tab: ["dzis", "nauka", "duo"].indexOf(z[0]) >= 0 ? z[0] : "zeszyty" };
    }
    return standalone() || signedIn() ? { page: "tab", tab: "zeszyty" } : { page: "home" };
  }
  var depth = (history.state && history.state.d) || 0;
  function nav(url, dir, vt) {
    depth += 1;
    history.pushState({ d: depth, y: 0 }, "", url);
    if (vt && document.startViewTransition && !SHOT) { document.startViewTransition(function () { render(null); }); return; }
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
    if (r.page === "mine") {
      var mm = /^n\/([0-9a-f]{8})(\/.*)?$/.exec(r.sub || "");
      if (mm && mm[2]) return "/zeszyty/#z/" + r.sid + "/n/" + mm[1];
      return r.sub ? "/zeszyty/#z/" + r.sid : "/zeszyty/";
    }
    if (r.page === "duonote") return r.sub ? "/zeszyty/#duo/n/" + r.id : "/zeszyty/#duo";
    if (["zaloguj", "szukaj", "ja", "fiszki"].indexOf(r.page) >= 0) return "/zeszyty/";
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
    if (!SHOT && dir) s.classList.add(dir === "back" ? "in-back" : dir === "up" ? "in-up" : dir === "fade" ? "in-fade" : "in-push");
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
    if (r.page !== "tab") tabBar(null);
    if (r.page === "home") p = homeScreen(dir);
    else if (r.page === "tab") p = tabScreen(r, dir);
    else if (r.page === "mine") p = mineScreen(r, dir);
    else if (r.page === "duonote") p = duoNote(r.id, r.sub, dir);
    else if (r.page === "duoosoba") p = duoPerson(r.id, dir);
    else if (r.page === "zaloguj") p = loginScreen(dir);
    else if (r.page === "szukaj") p = searchScreen(dir);
    else if (r.page === "ja") p = meScreen(dir);
    else if (r.page === "fiszki") p = dueScreen(dir);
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
  function shelfScreen(dir, asTab) {
    var items = lib().items.filter(function (it) { return !it.hidden && (it.kind === "p" || it.kind === "n"); });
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
      '<a class="card loginc press" href="/zeszyty/#zaloguj" data-link data-dir="up"><span><b>Zaloguj się</b><span class="mut small">Twoje zeszyty z Maca i iPada, fiszki i Duo</span></span><span class="pill m sm">Zaloguj</span></a>' +
      (items.length ? '<div class="mut small" style="margin-top:6px">Z linków od ludzi z roku · ' + plural(items.length, "zeszyt", "zeszyty", "zeszytów") + '</div><div class="grid2">' + cards + "</div>"
        : '<div class="emptyz">' + cover("Twój pierwszy zeszyt", "paris", 0.7) + '<p>Otwórz link do notatki albo zeszytu od kogoś z roku.<br>Zapisz go zakładką, a będzie tutaj.</p><a class="pill w press" style="margin-top:18px" href="/n/#przyklad" data-link>Zobacz przykładową notatkę</a></div>') + peopleSection(), dir);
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
    var cards = c.kind === "m" ? cardsFor(c.subj).length : allCards(notes).length, qs = notes.reduce(function (a, n) { return a + (((n.content || {}).quiz) || []).length; }, 0);
    var saved = libHas("p", c.code);
    var order = TYPES.map(function (t) { return t[1]; });
    var gkeys = Object.keys(groups).sort(function (a, b) { var x = order.indexOf(a), y = order.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); });
    // kilka rodzajów zajęć: przełącznik jak w aplikacji (Wszystkie / Wykłady / Ćwiczenia…)
    var tabs = gkeys.length > 1 ? '<div class="ktabs" role="tablist"><button class="on press" data-act="ktab" data-k="">Wszystkie <em>' + notes.length + "</em></button>" + gkeys.map(function (g) { return '<button class="press" data-act="ktab" data-k="' + esc(g) + '">' + esc(g) + " <em>" + groups[g].length + "</em></button>"; }).join("") + "</div>" : "";
    var lists = tabs + gkeys.map(function (g) {
      return '<div class="lgrp" data-k="' + esc(g) + '"><div class="lec-h"><h2 class="d">' + g + "</h2><span>" + groups[g].length + '</span></div><div style="--k:' + P[0] + '">' + groups[g].map(function (n) {
        var cc = V.cardsOf(n.content || {}).length;
        return '<a class="lec press" href="' + noteHref(c, n) + '" data-link><span class="n">' + n._no + "</span><span><b>" + esc(n.topic || typeOf(n.type)[2]) + '</b><span class="meta">' +
          [dayShort(n.lesson_date), cc ? "fiszki " + cc : "", (n.content && n.content.quiz && n.content.quiz.length) ? "pytania " + n.content.quiz.length : ""].filter(Boolean).join(" · ") + '</span></span><span class="go">' + I.chev + "</span></a>";
      }).join("") + "</div></div>";
    }).join("");
    screen("pad web", openBar() +
      topBar({ back: true, title: "Zeszyt" + (c.author ? " · <b>" + esc(c.author) + "</b>" : ""), right: c.kind === "m" ? null : '<button class="circ press" data-act="savesubject" aria-label="Zapisz w Zeszytach">' + bmIcon(saved) + "</button>" }) +
      '<div class="nbhead" style="--k:' + P[0] + ";--img:url(/app/m/" + c.place + '.webp)"><div class="sp"></div><div class="art" style="view-transition-name:hero"></div>' +
      '<div class="tx"><h1 class="d">' + esc(c.subject) + '</h1><div class="sig" style="color:' + P[0] + ';margin-top:8px">' + P[1] + '</div><div class="mut small" style="margin-top:10px">' + plural(notes.length, "notatka", "notatki", "notatek") + (counts && Object.keys(groups).length > 1 ? " · " + counts : "") + "</div></div></div>" +
      '<div class="study2">' +
      (c.kind === "m" ? myExam(c) : "") + (cards ? '<a class="card press" href="' + subHref(c, "fiszki") + '" data-link><b>' + cards + "</b><span>" + plural(cards, "fiszka", "fiszki", "fiszek").replace(/^\d+ /, "") + " z całego zeszytu · <em>Zacznij</em></span></a>" : "") +
      (qs ? '<a class="card press" href="' + subHref(c, "quiz") + '" data-link><b>' + Math.min(qs, 10) + "</b><span>pytań na sprawdzenie się · <em>Sprawdź się</em></span></a>" : "") +
      "</div>" + lists + (c.kind === "m" ? '<div style="height:40px"></div>' :
      '<p class="pnote">' + I.ai + "<span>Nieoficjalne notatki z AI od kogoś z roku. Sprawdź z zajęciami i sylabusem.</span></p>" +
      '<div class="nfoot"><span>Link działa do ' + until(c.expires_at) + '</span><a href="/zglos/#n=' + esc(c.code) + '">Zgłoś treść</a></div>'), dir);
  }
  function noteHref(c, n, s) { return c.kind === "m" ? "/zeszyty/#z/" + (s || c.subj).id8 + "/n/" + n._id8 : "/p/" + c.code + "#n/" + n._id8; }
  function subHref(c, what) { return c.kind === "m" || c.kind === "d" || (c.kind === "p" && c.note) ? c.base + "/" + what : c.kind === "p" ? "/p/" + c.code + "#" + what : c.base + "#" + what; }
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
    var cards = c.kind === "m" ? cardsFor(c.subj, n).length : V.cardsOf(co).length, quiz = (co.quiz || []).length;
    var t = typeOf(n.type);
    var cap = (n._no ? t[2] + " " + n._no + " z " + n._of : esc(c.subject)) + (n.lesson_date ? " · " + dayLong(n.lesson_date) : "");
    var concepts = (co.concepts || []).filter(function (k) { return k.important; }).concat((co.concepts || []).filter(function (k) { return !k.important; })).slice(0, 2);
    var saved = libHas(c.kind, c.code);
    // poprzednia i następna notatka w zeszycie (lista jest od najnowszej)
    var nav2 = "";
    if (c.notes) {
      var i = c.notes.indexOf(n), older = c.notes[i + 1], newer = c.notes[i - 1];
      nav2 = '<div class="nnav">' + (older ? '<a class="press" href="' + noteHref(c, older) + '" data-link data-dir="back">‹ wcześniej<b>' + esc(older.topic || "") + "</b></a>" : "<span></span>") +
        (newer ? '<a class="press nx" href="' + noteHref(c, newer) + '" data-link>później ›<b>' + esc(newer.topic || "") + "</b></a>" : "<span></span>") + "</div>";
    }
    var who = c.author ? mono(c.author, 24) + "<span>Notatka · <b>" + esc(c.author) + "</b></span>" : "<span>" + esc(c.subject) + "</span>";
    var s = screen("pad web", openBar() +
      topBar({ back: true, stick: true, title: who, right: c.sample || c.kind === "m" || c.kind === "d" ? null : '<button class="circ press" data-act="' + (c.kind === "p" ? "savesubject" : "savenote") + '" aria-label="Zapisz w Zeszytach">' + bmIcon(saved) + "</button>" }) +
      '<div class="ncap" style="color:' + P[0] + '">' + cap + "</div>" +
      '<div class="nt">' + (n._no ? '<span class="d n" style="color:' + P[0] + '">' + n._no + "</span>" : "") + '<h1 class="d">' + esc(n.topic || c.subject) + "</h1></div>" +
      ((quiz || cards) ? '<div class="nact">' + (quiz ? '<a class="pill m press" href="' + subHref(c, "quiz") + '" data-link>' + I.quiz + "Sprawdź się · " + plural(Math.min(quiz, 10), "pytanie", "pytania", "pytań") + "</a>" : "") +
        (cards ? '<a class="pill s press" href="' + subHref(c, "fiszki") + '" data-link>' + I.cards + "Fiszki " + cards + "</a>" : "") + "</div>" : "") +
      (concepts.length ? '<div class="pair"><div class="cap">' + (concepts.length === 2 ? "Dwa pojęcia" : "Pojęcie") + "</div>" + concepts.map(function (k) { return '<div class="pi2"><h4>' + esc(k.term) + "</h4><p>" + esc(k.definition) + "</p></div>"; }).join("") + "</div>" : "") +
      (co.summary ? '<div class="card brief2"><div class="bh"><b>W skrócie</b><span class="ai" role="img" aria-label="Ułożone przez AI z tego, co padło na zajęciach">' + I.ai + "</span></div><p>" + esc(co.summary) + "</p></div>" : "") +
      '<div class="nb" id="nb" style="--k:' + P[0] + '"></div>' +
      '<img class="edge" src="/app/m/' + c.place + '.webp" alt="" loading="lazy">' + nav2 +
      '<div class="nfoot"><span>' + (c.kind === "m" ? "Twoja notatka z EduNote" : c.kind === "d" ? "Notatka z Duo" : c.sample ? "Przykładowa notatka" : "Link działa do " + until(c.expires_at)) + "</span>" + (c.sample || c.kind === "m" || c.kind === "d" ? "" : '<a href="/zglos/#n=' + esc(c.code) + '">Zgłoś treść</a>') + "</div>", dir);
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
    var Q = cards.map(function (k) { return { q: k.front, a: k.back, from: k._from, s: k._s }; });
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
      var src = it.from && (c.kind === "p" || c.kind === "m") ? '<a class="press" href="' + noteHref(c, it.from, it.s) + '" data-link>' + I.note + "Pokaż w notatce</a>" : "";
      B.innerHTML = '<div class="fc" id="qc"><div class="fl">Pojęcie · co to znaczy?' + (it.again ? '<span class="tg2">wraca</span>' : "") + '</div><h2 class="ft">' + esc(it.q) + "</h2>" +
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

  // ---------- konto: Twoje zeszyty z Maca i iPada (te same dane co w aplikacji, przez synchronizację) ----------
  var AU = window.eduAuth, SY = window.eduSync;
  // adres podglądu (Cloudflare): Apple i Google przyjmują logowanie tylko z edunote.pl
  var PREVIEW = /\.pages\.dev$/.test(location.hostname);
  var ME = { m: null, uid: "", pulled: false, pulling: null, duo: null };
  var PREF_PLACES = "7e5c0001-0000-4000-8000-000000000005", PREF_PARITY = "7e5c0001-0000-4000-8000-000000000001";
  function signedIn() { return !!(AU && AU.peek()); }
  function isoDay(dt) { return dt ? dt.getFullYear() + "-" + ("0" + (dt.getMonth() + 1)).slice(-2) + "-" + ("0" + dt.getDate()).slice(-2) : ""; }
  function short8(id) { return String(id || "").replace(/-/g, "").slice(0, 8).toLowerCase(); }
  function hm(min) { return Math.floor(min / 60) + ":" + ("0" + (min % 60)).slice(-2); }
  function dayStart(x) { var t = new Date(x); t.setHours(0, 0, 0, 0); return t; }
  function daysTo(dt) { return Math.round((dayStart(dt) - dayStart(new Date())) / 864e5); }
  function inDays(n) { return n <= 0 ? "dziś" : n === 1 ? "jutro" : "za " + n + " dni"; }
  function typeKey(t) {
    t = String(t || "").toLowerCase();
    if (/wyk/.test(t)) return "wykład"; if (/ćw|cw|konw/.test(t)) return "ćwiczenia"; if (/lab/.test(t)) return "laboratorium"; if (/sem|lekt/.test(t)) return "seminarium";
    return t;
  }

  // Model z synchronizacji → przedmioty z notatkami, kolokwia, plan i fiszki, w kształcie, który rysują ekrany linków
  function build(m) {
    var assigned = {}, a = (m.prefs[PREF_PLACES] || {}).assigned || {};
    Object.keys(a).forEach(function (k) { assigned[k.toLowerCase()] = a[k]; });
    var subs = Object.keys(m.subjects).map(function (id) { return m.subjects[id]; }).sort(function (x, y) { return (x.sortIndex || 0) - (y.sortIndex || 0) || String(x.name).localeCompare(String(y.name), "pl"); });
    var taken = {}, byId = {};
    subs.forEach(function (s) { var p = assigned[s.id]; if (PLACES[p]) taken[p] = 1; });
    var out = subs.map(function (s) {
      var p = assigned[s.id]; if (!PLACES[p]) p = placeFor(s.name, taken);
      var x = { id: s.id, id8: short8(s.id), name: String(s.name || "Przedmiot").trim(), place: p, notes: [], cards: [] };
      byId[s.id] = x; return x;
    });
    // rodzaj zajęć jak w aplikacji (SubjectShare.lessonType): wybór ręczny, wpis planu, oznaczenie sali, jedyny rodzaj przedmiotu
    var slotType = {}, subjTypes = {};
    Object.keys(m.slots).forEach(function (id) { var x = m.slots[id], t = typeKey(x.lessonType); slotType[id] = t; if (t && x.subjectID) (subjTypes[x.subjectID] = subjTypes[x.subjectID] || {})[t] = 1; });
    var ROOM = { w: "wykład", c: "ćwiczenia", "ć": "ćwiczenia", l: "laboratorium", s: "seminarium", k: "ćwiczenia" };
    function noteType(n) {
      if (n.lessonTypeManual && n.lessonType) return typeKey(n.lessonType);
      if (n.slotID && slotType[n.slotID]) return slotType[n.slotID];
      var r = /^\s*(W|C|Ć|L|S|K)\s*[·:–-]/i.exec(n.room || "");
      if (r) return ROOM[r[1].toLowerCase()];
      var only = Object.keys(subjTypes[n.subjectID] || {});
      if (only.length === 1) return only[0];
      return typeKey(n.lessonType);
    }
    Object.keys(m.notes).forEach(function (id) {
      var n = m.notes[id], s = n.subjectID && byId[n.subjectID];
      if (!s) return;
      var dt = SY.date(n.date);
      s.notes.push({ id: n.id, topic: String(n.topic || "").trim(), type: noteType(n), lesson_date: isoDay(dt), at: dt ? dt.getTime() + (n.startMinute || 0) * 6e4 : 0, raw: n });
    });
    out.forEach(function (s) {
      s.notes.sort(function (x, y) { return y.at - x.at; });
      s.notes.forEach(function (n) { n.content = SY.noteContent(n.raw, m); });
      s.notes = s.notes.filter(function (n) { return hasContent(n.content); });
      subjectNotes(s).forEach(function () {});
    });
    var now = Date.now();
    Object.keys(m.cards).forEach(function (id) {
      var c = m.cards[id], s = c.subjectID && byId[c.subjectID];
      if (!s || !c.front || !c.back || c.image) return;
      var due = SY.date(c.due);
      s.cards.push({ front: String(c.front).replace(/\{\{c\d+::([^}:]*)(::[^}]*)?\}\}/g, "$1"), back: c.back, due: due ? due.getTime() : 0, isDue: !due || due.getTime() <= now + 864e5 / 2, from: c.sourceNoteID });
    });
    var exams = Object.keys(m.exams).map(function (id) { var e = m.exams[id], dt = SY.date(e.date); return { id: e.id, title: String(e.title || "Kolokwium").trim(), subject: byId[e.subjectID], date: dt, noteIDs: (e.noteIDs || []).map(function (x) { return String(x).toLowerCase(); }) }; })
      .filter(function (e) { return e.subject && e.date && daysTo(e.date) >= 0; }).sort(function (x, y) { return x.date - y.date; });
    var slots = Object.keys(m.slots).map(function (id) { var x = m.slots[id]; return Object.assign({}, x, { subject: byId[x.subjectID] }); }).filter(function (x) { return x.subject; });
    return { subjects: out, byId: byId, exams: exams, slots: slots, parity: m.prefs[PREF_PARITY] || null, name: m.personName || "" };
  }
  // najbliższe kolokwium z tego przedmiotu, ciemna karta jak w Nauce
  function myExam(c) {
    var ex = ME.m && ME.m.exams.filter(function (e) { return e.subject === c.subj; })[0];
    if (!ex) return "";
    return '<a class="exam press" href="' + c.base + '/fiszki" data-link style="margin:0 0 12px"><div><div class="k">' + esc(ex.title.toUpperCase()) + " " + inDays(daysTo(ex.date)).toUpperCase() + "</div><b>" + ex.date.getDate() + " " + MONTHS[ex.date.getMonth()] + '</b></div><span class="pill y">Ucz się</span></a>';
  }
  function hasContent(c) {
    return !!(c && (c.summary || (c.sections || []).length || (c.concepts || []).length || (c.own || []).length || (c.transcripts || []).length ||
      (c.images || []).length || (c.boards || []).length || (c.exam || []).length || (c.questions || []).length || (c.homework || []).length || (c.quiz || []).length));
  }
  function noteBy(s, id8) { return s && s.notes.filter(function (n) { return n._id8 === id8; })[0]; }
  function subjBy(id8) { return ME.m && ME.m.subjects.filter(function (s) { return s.id8 === id8; })[0]; }

  // zajęcia danego dnia z planu: dzień tygodnia (ISO), tydzień parzysty/nieparzysty, „tylko w dniach”, od–do
  function slotsOn(day) {
    if (!ME.m) return [];
    var wd = (day.getDay() + 6) % 7 + 1, d0 = dayStart(day).getTime(), par = ME.m.parity, even = null;
    if (par && typeof par.referenceMonday === "number") {
      var ref = dayStart(SY.date(par.referenceMonday)).getTime(), mon = d0 - (wd - 1) * 864e5;
      var weeks = Math.round((mon - ref) / (7 * 864e5));
      even = (Math.abs(weeks) % 2 === 0) === !!par.referenceIsEven;
    }
    return ME.m.slots.filter(function (x) {
      if (x.onlyDates && x.onlyDates.length) return x.onlyDates.some(function (o) { return dayStart(SY.date(o)).getTime() === d0; });
      if (x.weekday !== wd) return false;
      if (x.validFrom && dayStart(SY.date(x.validFrom)).getTime() > d0) return false;
      if (x.validUntil && dayStart(SY.date(x.validUntil)).getTime() < d0) return false;
      if (even !== null && x.parityRaw === "even" && !even) return false;
      if (even !== null && x.parityRaw === "odd" && even) return false;
      return true;
    }).sort(function (x, y) { return x.startMinute - y.startMinute; });
  }

  function myData() {
    if (!signedIn() || !SY) return Promise.resolve(null);
    if (ME.m) return Promise.resolve(ME.m);
    return AU.session().then(function (s) {
      if (!s) return null;
      ME.uid = s.user.id;
      return SY.model(ME.uid).then(function (m) {
        ownShares();
        if (Object.keys(m.subjects).length) { ME.m = build(m); setTimeout(refresh, 400); return ME.m; }
        return SY.pull(AU.client(), ME.uid).then(function () { ME.pulled = true; return SY.model(ME.uid); }).then(function (m2) { ME.m = build(m2); return ME.m; });
      });
    });
  }
  // Twoje własne linki (zeszyty i profil udostępnione z Maca/iPada): nie pokazujemy ich jako „Od znajomych”
  function ownShares() {
    if (ME.own) return;
    ME.own = {};
    var c = AU.client();
    Promise.all([c.from("shared_subjects").select("code"), c.from("shared_profiles").select("code")]).then(function (r) {
      r.forEach(function (x) { ((x && x.data) || []).forEach(function (row) { ME.own[row.code] = 1; }); });
      var rr = parse(location); if (rr.page === "tab" && rr.tab === "zeszyty" && Object.keys(ME.own).length) render(null, window.scrollY);
    }).catch(function () {});
  }
  // w tle: to, co doszło na Macu i iPadzie od ostatniego otwarcia
  function refresh() {
    if (ME.pulled || ME.pulling) return;
    ME.pulling = SY.pull(AU.client(), ME.uid).then(function (n) {
      ME.pulled = true; ME.pulling = null;
      if (!n) return;
      return SY.model(ME.uid).then(function (m) { ME.m = build(m); var r = parse(location); if (r.page === "tab" || r.page === "mine") render(null, window.scrollY); });
    }).catch(function () { ME.pulling = null; });
  }

  // ---------- pasek kart: Zeszyty, Dziś, Nauka, Duo ----------
  var TABS = [["zeszyty", "Zeszyty", '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 3.5h9.5a2 2 0 012 2V17H6.5a2 2 0 01-2-2z"/><path d="M4.5 15a2 2 0 012-2H16"/></svg>'],
    ["dzis", "Dziś", '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10" cy="10" r="3.4"/><path d="M10 2.2v1.8M10 16v1.8M2.2 10H4M16 10h1.8M4.5 4.5l1.3 1.3M14.2 14.2l1.3 1.3M4.5 15.5l1.3-1.3M14.2 5.8l1.3-1.3"/></svg>'],
    ["nauka", "Nauka", '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="6.5" width="11" height="10.5" rx="2.5"/><path d="M7 3.5h7.5A2.5 2.5 0 0117 6v7.5"/></svg>'],
    ["duo", "Duo", '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="7.5" cy="7" r="2.8"/><circle cx="14" cy="8" r="2.3"/><path d="M2.8 16.5c.5-3 2.4-4.6 4.7-4.6s4.2 1.6 4.7 4.6M12.6 12.2c2.4-.3 4.2 1.2 4.6 4.3"/></svg>']];
  var tabsEl = null;
  function tabBar(on) {
    if (!tabsEl) {
      tabsEl = document.createElement("nav");
      tabsEl.className = "tabs"; tabsEl.setAttribute("aria-label", "Karty");
      tabsEl.innerHTML = '<span class="capsule"></span>' + TABS.map(function (t) { return '<a href="/zeszyty/' + (t[0] === "zeszyty" ? "" : "#" + t[0]) + '" data-link data-dir="tab" data-tab="' + t[0] + '">' + t[2] + t[1] + "</a>"; }).join("");
      document.body.appendChild(tabsEl);
    }
    tabsEl.classList.toggle("on", !!on);
    document.body.classList.toggle("has-tabs", !!on);
    if (!on) return;
    var b = tabsEl.querySelector('[data-tab="' + on + '"]'), cap = tabsEl.querySelector(".capsule");
    $$("a", tabsEl).forEach(function (x) { x.classList.toggle("on", x === b); });
    requestAnimationFrame(function () { cap.style.left = b.offsetLeft + "px"; cap.style.width = b.offsetWidth + "px"; });
  }
  var SEARCH = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="#2A2A22" stroke-width="1.9" stroke-linecap="round"><circle cx="7.8" cy="7.8" r="5.3"/><path d="M11.8 11.8l4 4"/></svg>';
  function tabTop() {
    var who = AU && AU.peek();
    return '<div class="top"><img src="/app/m/logo.svg" alt="EduNote" style="height:28px;margin-left:-6px"><span style="display:flex;gap:10px">' +
      (who ? '<a class="circ press" href="/zeszyty/#szukaj" data-link aria-label="Szukaj">' + SEARCH + "</a>" : "") +
      (who ? '<a class="circ press" href="/zeszyty/#ja" data-link aria-label="Twoje konto">' + mono(ME.m && ME.m.name || who.name || who.email || "?", 26) + "</a>" : (standalone() ? "" : '<a class="pill w sm press" href="/" data-link>O EduNote</a>')) + "</span></div>";
  }
  function h1(t, sub) { return '<h1 class="d" style="font-size:32px;margin-top:6px">' + t + "</h1>" + (sub ? '<div class="mut small" style="margin-top:6px">' + sub + "</div>" : ""); }

  function tabScreen(r, dir) {
    tabBar(r.tab);
    var tdir = dir === "tab" ? "fade" : dir;
    if (!signedIn()) {
      if (r.tab === "zeszyty") return shelfScreen(tdir, true);
      return loginCard(r.tab, tdir);
    }
    if (!ME.m) screen("pad", tabTop() + '<div class="sk" style="height:34px;width:50%;margin-top:14px"></div><div class="grid2" style="margin-top:22px"><div class="sk" style="height:220px"></div><div class="sk" style="height:220px"></div><div class="sk" style="height:220px"></div><div class="sk" style="height:220px"></div></div>');
    return myData().then(function (m) {
      if (!m) return loginCard(r.tab, tdir);
      if (r.tab === "dzis") return dzisScreen(m, tdir);
      if (r.tab === "nauka") return naukaScreen(m, tdir);
      if (r.tab === "duo") return duoScreen(m, tdir);
      return myShelf(m, tdir);
    }).catch(function () { lost("net"); });
  }

  // zapisane profile ludzi z roku: w Duo (osoby), nie w Zeszytach
  function savedPeople() {
    return lib().items.filter(function (it) { return !it.hidden && it.kind === "u"; }).map(function (it) {
      var n = it.nickname || it.subject || "?";
      return '<a class="pp press" href="/u/#' + esc(it.code) + '" data-link><span class="av">' + mono(n, 52) + "</span><span>" + esc(String(n).split(" ")[0]) + "</span></a>";
    }).join("");
  }
  // osobna półka „Ludzie z roku” pod zeszytami (profil to osoba, nie zeszyt)
  function peopleSection() { var p = savedPeople(); return p ? '<div class="sec"><h2 class="d">Ludzie z roku</h2></div><div class="ppl">' + p + "</div>" : ""; }
  // gość: Dziś, Nauka i Duo pokazują, co da logowanie (jedno zdanie) i od razu przyciski
  function loginCard(tab, dir) {
    var t = { dzis: ["Dziś", "Twoje zajęcia, kolokwia i fiszki na dziś"], nauka: ["Nauka", "Fiszki i zaliczenia z Twoich notatek"], duo: ["Duo", "Notatki osób, z którymi się uczysz"] }[tab] || ["Zeszyty", ""];
    var ppl = tab === "duo" ? savedPeople() : "";
    screen("pad", tabTop() + h1(t[0], t[1]) + (ppl ? '<div class="ppl">' + ppl + "</div>" : "") + '<div class="lcard" style="margin-top:22px">' + loginButtons() + "</div>", dir);
    wireLogin();
  }

  // ---------- logowanie: Apple, Google, kod z e-maila (te same konta co na Macu i iPadzie) ----------
  function loginButtons() {
    // Apple i Google przyjmują logowanie tylko z edunote.pl (adres podglądu zostaje przy kodzie z e-maila)
    var inapp = AU && AU.inApp();
    return (inapp ? "" : '<button class="lbtn apl press" data-act="apple">' + I.apple.replace(/fill="[^"]*"/, 'fill="#fff"') + "Kontynuuj, używając konta Apple</button>" +
      '<div class="gglhost" id="ggl"><button class="lbtn ggl press" data-act="googlewait"><img src="/app/m/google.svg" width="18" height="18" alt="">Kontynuuj z Google</button></div>' +
      '<div class="albo"><span>albo</span></div>') +
      '<form id="lform" autocomplete="on"><input class="lmail" id="lmail" type="email" inputmode="email" placeholder="Twój e-mail, np. ze studiów" autocomplete="email" required>' +
      '<input class="lmail lcode" id="lcode" inputmode="numeric" autocomplete="one-time-code" placeholder="Kod z e-maila" maxlength="8" hidden>' +
      '<button class="lsend press" id="lsend" type="submit">Wyślij kod na e-mail</button></form><p class="lerr" id="lerr" role="alert"></p>' +
      '<p class="terms">Logując się, akceptujesz <a href="/regulamin/">regulamin</a> i&nbsp;<a href="/prywatnosc/">politykę prywatności</a>.</p>';
  }
  function loginScreen(dir) {
    tabBar(null);
    if (signedIn()) { replaceTo("/zeszyty/", "fade"); return; }
    screen("lgs", '<div class="lg"><div class="top pad"><button class="circ press" data-back aria-label="Zamknij">' + I.close + '</button><span></span><span style="width:44px"></span></div>' +
      '<div class="lgc pad"><div class="lgmark"><img src="/app/m/logo.svg" alt="EduNote"></div><h1 class="d lgh">Zaloguj się,<br>ucz się dalej</h1><p class="mut lgp">Twoje zeszyty z Maca i iPada, fiszki i Duo na telefonie.</p>' +
      '<div class="lcard">' + loginButtons() + '</div></div><div class="lart" aria-hidden="true"></div></div>', dir || "up");
    wireLogin();
  }
  function wireLogin() {
    var f = $("#lform"), mail = $("#lmail"), code = $("#lcode"), btn = $("#lsend"), err = $("#lerr"), sent = "";
    if (!f) return;
    function fail(e) { err.textContent = (e && e.message) || "Nie udało się. Spróbuj jeszcze raz."; btn.disabled = false; btn.classList.add("on"); }
    mail.addEventListener("input", function () { btn.classList.toggle("on", /.+@.+\..+/.test(mail.value)); });
    f.addEventListener("submit", function (e) {
      e.preventDefault(); err.textContent = "";
      if (!sent) {
        if (!/.+@.+\..+/.test(mail.value)) { err.textContent = "Wpisz e-mail."; return; }
        btn.disabled = true; btn.textContent = "Wysyłam…";
        AU.sendCode(mail.value.trim()).then(function () {
          sent = mail.value.trim(); mail.hidden = true; code.hidden = false; code.focus();
          btn.disabled = false; btn.textContent = "Zaloguj się"; btn.classList.add("on");
          err.textContent = ""; $(".albo") && ($(".albo").nextSibling, 0);
          toast("Kod wysłany na " + sent);
        }, function (e2) { btn.textContent = "Wyślij kod na e-mail"; fail(e2); });
      } else {
        code.value = code.value.replace(/[\s-]/g, "");
        if (!/^\d{6}$/.test(code.value)) { err.textContent = "Wpisz kod z e-maila."; return; }
        btn.disabled = true; btn.textContent = "Loguję…";
        AU.ready().then(function () { return AU.verifyCode(sent, code.value.trim()); }).then(signedInDone, function (e2) { btn.textContent = "Zaloguj się"; fail(e2); });
      }
    });
    if (!AU || AU.inApp() || PREVIEW) return;
    AU.ready().then(function () {
      AU.prepareApple(location.origin + "/zaloguj/").catch(function () {});
      var host = $("#ggl");
      if (host) AU.mountGoogle(host, { onDone: function (e, s) { if (e) fail(e); else signedInDone(s); } }).then(function (ok) { if (ok) host.classList.add("gdone"); }).catch(function () {});
    });
  }
  function signedInDone() {
    ME.m = null; ME.pulled = false;
    toast("Zalogowano. Wczytuję Twoje zeszyty…");
    replaceTo("/zeszyty/", "fade");
  }

  // ---------- Zeszyty (zalogowany) ----------
  function myShelf(m, dir) {
    var subs = m.subjects.filter(function (s) { return s.notes.length; }).concat(m.subjects.filter(function (s) { return !s.notes.length; }));
    var mine = ME.own || {}, me = SY.fold(m.name || "");
    var saved = lib().items.filter(function (it) { return !it.hidden && (it.kind === "p" || it.kind === "n") && !mine[it.code] && !(me && it.author && SY.fold(it.author) === me); });
    var taken = {};
    var friends = saved.map(function (it) {
      var subject = it.subject || it.nickname || "Zeszyt", place = it.place || placeFor(subject, taken);
      var href = it.kind === "u" ? "/u/#" + it.code : "/" + it.kind + "/" + it.code;
      return '<a class="press" href="' + href + '" data-link>' + (it.kind === "u" ? '<div class="cv" style="--s:.64;--k:#6A3357;display:grid;place-items:center">' + mono(subject, 80) + "</div>" : cover(subject, place, 0.64)) +
        '<div class="cnt">' + esc(it.kind === "u" ? "profil" : it.author ? "od " + it.author : it.topic || "") + "</div></a>";
    }).join("");
    screen("pad", tabTop() + h1("Zeszyty", subs.length ? "Z Twojego planu · " + plural(subs.length, "przedmiot", "przedmioty", "przedmiotów") : "") +
      (subs.length ? '<div class="grid2 mine">' + subs.map(function (s) {
        return '<a class="press" href="/zeszyty/#z/' + s.id8 + '" data-link>' + cover(s.name, s.place, 0.7, s.notes.length ? '<span class="mchip">' + s.notes.length + "</span>" : "") + "</a>";
      }).join("") + "</div>"
        : '<div class="emptyz">' + cover("Twój pierwszy zeszyt", "paris", 0.7) + "<p>Zeszyty pojawią się tu same, gdy zanotujesz zajęcia w EduNote na Macu albo iPadzie.</p></div>") +
      (friends ? '<div class="sec"><h2 class="d">Od znajomych</h2></div><div class="car">' + friends + "</div>" : "") + peopleSection(), dir);
  }

  // ---------- mój zeszyt, notatka, fiszki, quiz ----------
  function mineScreen(r, dir) {
    tabBar(null);
    if (!signedIn()) { replaceTo("/zeszyty/#zaloguj", "up"); return; }
    if (!ME.m) loading();
    return myData().then(function (m) {
      if (!m) return lost("subject");
      var s = subjBy(r.sid);
      if (!s) return lost("subject");
      var base = "/zeszyty/#z/" + s.id8;
      var ctx = { kind: "m", subject: s.name, place: s.place, notes: s.notes, base: base, subj: s };
      var mm = /^n\/([0-9a-f]{8})(?:\/(fiszki|quiz))?$/.exec(r.sub || "");
      if (mm) {
        var n = noteBy(s, mm[1]);
        if (!n) return lost("note");
        var c2 = Object.assign({}, ctx, { note: n, base: base + "/n/" + mm[1] });
        if (mm[2] === "fiszki") return cardsScreen(c2, cardsFor(s, n), dir);
        if (mm[2] === "quiz") return quizScreen(c2, (n.content || {}).quiz || [], dir);
        return noteView(c2, dir);
      }
      if (r.sub === "fiszki") return cardsScreen(ctx, cardsFor(s), dir);
      if (r.sub === "kolos") { var ex = m.exams.filter(function (e) { return e.subject === s; })[0]; return cardsScreen(ctx, ex ? scopedCards(s, examScope(ex)) : cardsFor(s), dir); }
      if (r.sub === "quiz") return quizScreen(ctx, allQuiz(s.notes), dir);
      return subjectView(ctx, dir);
    }).catch(function () { lost("net"); });
  }
  // fiszki z aplikacji (te same, które powtarzasz na Macu i iPadzie); bez nich z notatek
  function cardsFor(s, n) {
    var own = s.cards.filter(function (c) { return !n || c.from === String(n.id).toLowerCase(); });
    if (own.length) {
      var byId = {}; s.notes.forEach(function (x) { byId[String(x.id).toLowerCase()] = x; });
      return own.sort(function (a, b) { return (b.isDue - a.isDue) || (a.due - b.due); }).map(function (c) { return { front: c.front, back: c.back, _from: byId[c.from] }; });
    }
    return n ? V.cardsOf(n.content || {}) : allCards(s.notes);
  }
  function dueCards(m, subj) {
    var out = [];
    m.subjects.forEach(function (s) {
      if (subj && s !== subj) return;
      var byId = {}; s.notes.forEach(function (x) { byId[String(x.id).toLowerCase()] = x; });
      s.cards.forEach(function (c) { if (c.isDue) out.push({ front: c.front, back: c.back, _from: byId[c.from], _s: s, due: c.due }); });
    });
    return out.sort(function (a, b) { return a.due - b.due; });
  }

  // ---------- Dziś ----------
  function kol(place) { return { paris: 1, giza: 1, rome: 1, london: 1, athens: 1 }[place] ? place + "-kolor" : place; }
  function dzisScreen(m, dir) {
    var now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
    var today = slotsOn(now), ex = m.exams[0];
    var next = today.filter(function (x) { return x.endMinute > mins; })[0];
    // najbliższe zajęcia, które jeszcze się nie zaczęły: dziś później albo w następne dni
    var upcoming = today.filter(function (x) { return x.startMinute > mins; })[0], upDay = upcoming ? now : null;
    if (!upcoming) for (var i = 1; i < 8 && !upcoming; i++) { var d2 = new Date(now.getTime() + i * 864e5), l = slotsOn(d2); if (l.length) { upcoming = l[0]; upDay = d2; } }
    var nextSubj = next ? next.subject : upcoming ? upcoming.subject : ex ? ex.subject : m.subjects[0];
    var subLine = [today.length ? plural(today.length, "zajęcia", "zajęcia", "zajęć") : "Dziś bez zajęć", ex ? ex.title.toLowerCase() + " " + inDays(daysTo(ex.date)) : ""].filter(Boolean).join(" · ");
    // plan dnia: od razu cały, w poziomym rzędzie
    var plan = today.length ? '<div class="rail" style="margin-top:18px">' + today.map(function (x) {
      var done = x.endMinute <= mins, isNow = x === next, k = PLACES[x.subject.place][0];
      var last = x.subject.notes[0], when = x.startMinute > mins ? (x.startMinute - mins <= 90 ? "za " + plural(x.startMinute - mins, "minutę", "minuty", "minut") : "") : (done ? "" : "trwa");
      var t = typeOf(typeKey(x.lessonType));
      return '<div class="tcol"><div class="tax' + (done ? " done" : "") + '"><i class="' + (done ? "" : "o") + '"></i>' + hm(x.startMinute) + (isNow && x.startMinute <= mins ? "<em>teraz</em>" : "") + '<span class="ln' + (done ? "" : " dash") + '"></span></div>' +
        '<a class="slot press' + (done ? " done" : isNow ? " now" : "") + '" href="/zeszyty/#z/' + x.subject.id8 + '" data-link><div class="' + (done ? "s" : "h") + '"><span class="stk" style="background:' + k + '"></span>' + esc(x.subject.name) + "</div>" +
        '<div class="s">' + [t[0] !== "inne" ? t[0] : x.lessonType, x.room, done ? "skończone" : when].filter(Boolean).map(esc).join(" · ") + "</div>" +
        (isNow && last ? '<span class="pill m sm" style="margin-top:12px;height:34px">' + esc(typeOf(last.type)[2] + " " + last._no) + "</span>" : "") + "</a></div>";
    }).join("") + "</div>" : "";
    // 1) kolokwium: powtórka z zakresu i fiszki tylko z zakresu
    var exCard = "";
    if (ex) {
      var scope = examScope(ex), cards = scopedCards(ex.subject, scope).length;
      exCard = '<div class="card exd"><a class="exh press" href="/zeszyty/#z/' + ex.subject.id8 + '" data-link data-vt><span class="exim"><img src="/app/m/' + kol(ex.subject.place) + '.webp" alt="" style="view-transition-name:hero"></span><span class="k">' + esc(ex.title) + " · " + dayLong(isoDay(ex.date)) + '</span><span class="r"><b>' + esc(ex.subject.name) + '</b><span class="mut small">' + inDays(daysTo(ex.date)) + "</span></span>" +
        '<span class="sq">' + scope.slice(0, 6).map(function () { return "<i></i>"; }).join("") + "<span>" + plural(scope.length, "notatka", "notatki", "notatek") + " w zakresie</span></span></a>" +
        (scope[0] ? '<a class="dlis press" href="/zeszyty/#z/' + ex.subject.id8 + "/n/" + scope[0]._id8 + '" data-link><span>Ostatnio: ' + esc(scope[0].topic || typeOf(scope[0].type)[2]) + '</span><span class="go">Czytaj ›</span></a>' : "") +
        (cards ? '<a class="dlis press" href="/zeszyty/#z/' + ex.subject.id8 + '/kolos" data-link><span>' + plural(cards, "fiszka", "fiszki", "fiszek") + " na kolokwium</span><span class=\"go\">Ucz się ›</span></a>" : "") + "</div>";
    }
    // 2) najbliższe zajęcia: powtórka poprzednich zajęć z tego przedmiotu i fiszki tylko z nich
    var upCard = "";
    if (upcoming && (!ex || upcoming.subject !== ex.subject)) {
      var us = upcoming.subject, prev = us.notes[0], pc = prev ? cardsFor(us, prev).length : 0, dd = daysTo(upDay);
      var whenTxt = (dd === 0 ? "dziś" : dd === 1 ? "jutro" : DAYS[upDay.getDay()]) + " " + hm(upcoming.startMinute);
      upCard = '<div class="card exd upc" style="--k:' + PLACES[us.place][0] + '"><a class="exh press" href="/zeszyty/#z/' + us.id8 + '" data-link><span class="k">Następne zajęcia · ' + esc(whenTxt) + '</span><span class="r"><b>' + esc(us.name) + '</b><span class="mut small">' + esc(typeOf(typeKey(upcoming.lessonType))[2]) + "</span></span></a>" +
        (prev ? '<a class="dlis press" href="/zeszyty/#z/' + us.id8 + "/n/" + prev._id8 + '" data-link><span>Poprzednio: ' + esc(prev.topic || typeOf(prev.type)[2]) + '</span><span class="go">Czytaj ›</span></a>' : '<div class="dlis"><span class="mut">Pierwsze zajęcia z tego przedmiotu</span></div>') +
        (pc ? '<a class="dlis press" href="/zeszyty/#z/' + us.id8 + "/n/" + prev._id8 + '/fiszki" data-link><span>' + plural(pc, "fiszka", "fiszki", "fiszek") + " z poprzednich zajęć</span><span class=\"go\">Ucz się ›</span></a>" : "") + "</div>";
    }
    var recent = [];
    m.subjects.forEach(function (s) { s.notes.slice(0, 3).forEach(function (n) { recent.push({ s: s, n: n }); }); });
    recent.sort(function (a, b) { return b.n.at - a.n.at; });
    var rec = recent.slice(0, 3).map(function (x) {
      return '<a class="fr press" href="/zeszyty/#z/' + x.s.id8 + "/n/" + x.n._id8 + '" data-link><span class="stk2" style="background:' + PLACES[x.s.place][0] + '"></span><span style="flex:1;min-width:0"><b>' + esc(x.n.topic || typeOf(x.n.type)[2]) + '</b><div class="s">' + esc(x.s.name) + ", " + esc(typeOf(x.n.type)[2].toLowerCase() + " " + x.n._no) + '</div></span><span class="mut small">' + esc(dayShort(x.n.lesson_date)) + "</span></a>";
    }).join("");
    var art = nextSubj ? nextSubj.place : "paris", same = ex && ex.subject.place === art;
    var title = DAYS[now.getDay()].charAt(0).toUpperCase() + DAYS[now.getDay()].slice(1) + ", " + now.getDate() + "&nbsp;" + MONTHS[now.getMonth()];
    screen("pad dzis", tabTop() + h1(title, subLine) + plan + exCard + upCard + (rec ? '<div class="sec"><h2 class="d">Ostatnie notatki</h2></div>' + rec : "") +
      (same ? "" : '<img class="edge dbg" src="/app/m/' + kol(art) + '.webp" alt="">'), dir);
  }
  // notatki w zakresie kolokwium (z treścią), najnowsze pierwsze
  function examScope(ex) { return ex.subject.notes.filter(function (n) { return !ex.noteIDs.length || ex.noteIDs.indexOf(String(n.id).toLowerCase()) >= 0; }); }
  // fiszki tylko z podanych notatek: z aplikacji, a bez nich zrobione z treści notatek
  function scopedCards(s, notes) {
    var ids = {}, byId = {}; notes.forEach(function (n) { ids[String(n.id).toLowerCase()] = 1; byId[String(n.id).toLowerCase()] = n; });
    var own = s.cards.filter(function (c) { return ids[c.from]; });
    if (own.length) return own.sort(function (a, b) { return (b.isDue - a.isDue) || (a.due - b.due); }).map(function (c) { return { front: c.front, back: c.back, _from: byId[c.from] }; });
    return allCards(notes);
  }
  function shortName(n) { n = String(n || ""); return n.length > 14 ? n.split(/\s+/)[0].toLowerCase().slice(0, 12) : n.toLowerCase(); }
  function trimTerm(t) { t = String(t || "").replace(/\s+/g, " ").trim(); return t.length > 22 ? t.slice(0, 20) + "…" : t; }

  // ---------- Nauka ----------
  function naukaScreen(m, dir) {
    var ex = m.exams[0], due = dueCards(m), subjN = {};
    due.forEach(function (c) { subjN[c._s.id] = 1; });
    var head = ex ? '<a class="exam press" href="/zeszyty/#z/' + ex.subject.id8 + '/fiszki" data-link style="margin-top:18px"><div><div class="k">' + esc(ex.title.toUpperCase()) + " " + inDays(daysTo(ex.date)).toUpperCase() + "</div><b>" + esc(ex.subject.name) + '</b><div class="sq"><span>' + dayLong(isoDay(ex.date)) + '</span></div></div><span class="pill y">Ucz się</span></a>' : "";
    var rev = '<div class="card rev"><div><div class="mut small">Fiszki na dziś</div><div><span class="d big">' + due.length + '</span> <span style="font-weight:600">' + plural(due.length, "fiszka", "fiszki", "fiszek").replace(/^\d+ /, "") + '</span></div><div class="mut small">' + (due.length ? "z " + plural(Object.keys(subjN).length, "przedmiotu", "przedmiotów", "przedmiotów") : "Na dziś wszystko powtórzone") + "</div></div>" +
      (due.length ? '<a class="pill m press" href="/zeszyty/#fiszki" data-link style="margin-left:auto">Zacznij</a>' : "") + "</div>";
    var zal = m.exams.slice(0, 8).map(function (e) {
      return '<a class="zrow press" href="/zeszyty/#z/' + e.subject.id8 + '" data-link><span style="flex:1"><b>' + esc(e.subject.name) + '</b><div class="mut small">' + esc(e.title.toLowerCase()) + " · " + e.date.getDate() + " " + MONTHS[e.date.getMonth()] + " · " + inDays(daysTo(e.date)) + "</div></span>" + I.chev + "</a>";
    }).join("");
    var subjCards = m.subjects.filter(function (s) { return cardsFor(s).length; }).slice(0, 8).map(function (s) {
      return '<a class="press" href="/zeszyty/#z/' + s.id8 + '/fiszki" data-link>' + cover(s.name, s.place, 0.5) + '<div class="cnt">' + plural(cardsFor(s).length, "fiszka", "fiszki", "fiszek") + "</div></a>";
    }).join("");
    screen("pad", tabTop() + h1("Nauka") + head + rev +
      (subjCards ? '<div class="sec"><h2 class="d">Fiszki z zeszytów</h2></div><div class="car">' + subjCards + "</div>" : "") +
      (zal ? '<div class="sec" style="margin-top:20px"><h2 class="d">Zaliczenia</h2></div><div class="card" style="padding:4px 16px">' + zal + "</div>" : ""), dir);
  }
  function dueScreen(dir) {
    tabBar(null);
    if (!signedIn()) { replaceTo("/zeszyty/#zaloguj", "up"); return; }
    return myData().then(function (m) {
      var due = dueCards(m), first = due[0] && due[0]._s;
      if (!due.length) { toast("Na dziś wszystko powtórzone"); replaceTo("/zeszyty/#nauka", "back"); return; }
      return cardsScreen({ kind: "m", subject: "Fiszki na dziś", place: first.place, base: "/zeszyty/#fiszki" }, due, dir);
    });
  }

  // ---------- Duo: osoby, z którymi się uczysz (te same pary co na Macu i iPadzie) ----------
  function duoData() {
    if (ME.duo) return Promise.resolve(ME.duo);
    var c = AU.client();
    return Promise.all([c.rpc("duo_pairs"), c.rpc("duo_partner_notes", { p_limit: 30 })]).then(function (r) {
      ME.duo = { pairs: (r[0] && r[0].data) || [], notes: (r[1] && r[1].data) || [] };
      return ME.duo;
    });
  }
  function duoScreen(m, dir) {
    screen("pad", tabTop() + h1("Duo") + '<div class="sk" style="height:84px;margin-top:20px"></div><div class="sk" style="height:120px;margin-top:14px"></div>', dir);
    return duoData().then(function (du) {
      var ppl = '<button class="pp add press" data-act="invite"><span class="av" style="font-size:26px;font-weight:400">+</span><span>Zaproś</span></button>' +
        du.pairs.map(function (p) { return '<a class="pp press" href="/zeszyty/#duo/o/' + esc(p.partner_id) + '" data-link><span class="av">' + mono(p.name || "?", 52) + "</span><span>" + esc(String(p.name || "").split(" ")[0]) + "</span></a>"; }).join("") + savedPeople();
      var lastDay = "";
      var feed = du.notes.slice(0, 30).map(function (n) {
        var day = String(n.date || n.ready_at || "").slice(0, 10), sep = "";
        if (day && day !== lastDay) { lastDay = day; var dd = daysTo(d(day) || new Date()); sep = '<div class="day">' + (dd === 0 ? "dziś" : dd === -1 ? "wczoraj" : dayLong(day)) + "</div>"; }
        return sep + '<a class="dpost press" href="/zeszyty/#duo/n/' + esc(n.id) + '" data-link>' + mono(n.owner_name || "?", 40) + '<span class="dpb"><span class="dpw"><b>' + esc(String(n.owner_name || "").split(" ")[0]) + "</b> " + (n.start_minute ? hm(n.start_minute) : "") + '</span><span class="dps"><i style="background:' + PLACES[placeFor(n.subject_name || "", {})][0] + '"></i>' + esc(n.subject_name || "") + (n.lesson_type ? " · " + esc(n.lesson_type) : "") + "</span>" +
          '<b class="d dpt">' + esc(n.topic || "Notatka z zajęć") + "</b>" + (n.summary ? '<span class="dpx">' + esc(String(n.summary).slice(0, 160)) + "</span>" : "") + "</span></a>";
      }).join("");
      screen("pad", tabTop() + h1("Duo") + '<div class="ppl">' + ppl + "</div>" +
        (feed || '<div class="emptyz"><p>' + (du.pairs.length ? "Gdy ktoś z Duo zanotuje zajęcia, notatka pojawi się tutaj." : "Duo to osoba z roku, z którą wymieniasz się notatkami. Zaproś kogoś, a jej notatki będą tutaj.") + "</p></div>"), null);
    }).catch(function () { lost("net"); });
  }
  // osoba z Duo: jej przedmioty i notatki, które widzisz
  function duoPerson(id, dir) {
    tabBar(null);
    if (!signedIn()) { replaceTo("/zeszyty/#zaloguj", "up"); return; }
    loading();
    return duoData().then(function (du) {
      var p = du.pairs.filter(function (x) { return String(x.partner_id) === id; })[0];
      if (!p) return lost("subject");
      var name = String(p.name || "Osoba z Duo"), first = name.split(" ")[0];
      var notes = du.notes.filter(function (n) { return String(n.owner_id || "") === id || (!n.owner_id && n.owner_name === p.name); });
      var subs = (p.theirs || []).map(function (t) { return t.subject_name; }).filter(Boolean);
      if (!subs.length) notes.forEach(function (n) { if (n.subject_name && subs.indexOf(n.subject_name) < 0) subs.push(n.subject_name); });
      var since = p.since ? new Date(p.since) : null;
      var list = notes.map(function (n) {
        return '<a class="fr press" href="/zeszyty/#duo/n/' + esc(n.id) + '" data-link><span class="stk2" style="background:' + PLACES[placeFor(n.subject_name || "", {})][0] + '"></span><span style="flex:1;min-width:0"><b>' + esc(n.topic || "Notatka z zajęć") + '</b><div class="s">' + esc(n.subject_name || "") + (n.lesson_type ? ", " + esc(n.lesson_type) : "") + '</div></span><span class="mut small">' + esc(dayShort(String(n.date || "").slice(0, 10))) + "</span></a>";
      }).join("");
      screen("pad", topBar({ back: true, title: "Duo" }) +
        '<div class="dper"><span class="av">' + mono(name, 84) + '</span><h1 class="d">' + esc(name) + '</h1><p class="mut">' + (since && !isNaN(since) ? "W Duo od " + since.getDate() + " " + MONTHS[since.getMonth()] : "W Duo") + " · " + plural(notes.length, "notatka", "notatki", "notatek") + "</p></div>" +
        (subs.length ? '<div class="sec"><h2 class="d">Wspólne przedmioty</h2></div><div class="dsub">' + subs.map(function (x) { return '<span><i style="background:' + PLACES[placeFor(x, {})][0] + '"></i>' + esc(x) + "</span>"; }).join("") + "</div>" : "") +
        '<div class="sec"><h2 class="d">Notatki</h2></div>' + (list || '<p class="mut" style="margin-top:8px">' + esc(first) + " nie ma jeszcze notatek, które możesz zobaczyć.</p>"), dir);
    }).catch(function () { lost("net"); });
  }
  function duoNote(id, sub, dir) {
    tabBar(null);
    loading();
    return AU.ready().then(function () { return AU.client().rpc("duo_partner_note", { p_note: id }); }).then(function (r) {
      var n = r && r.data;
      if (!n) return lost("note");
      var co = { summary: "", sections: [], concepts: [], exam: [], questions: [], homework: [], own: [], quiz: [], cards: [], images: [], boards: [], transcripts: [], figures: [] };
      (n.blocks || []).forEach(function (b) {
        var t = String(b.text || "").trim(), i = t.indexOf("\n");
        if (!t) return;
        if (b.role === "summary") co.summary = [co.summary, t].filter(Boolean).join(" ");
        else if (b.role === "section") co.sections.push({ heading: (i < 0 ? t : t.slice(0, i)).trim(), body: i < 0 ? "" : t.slice(i + 1).trim() });
        else if (b.role === "concepts") t.split("\n").slice(1).forEach(function (l) { var j = l.indexOf(" :: "); if (j > 0) co.concepts.push({ term: l.slice(0, j).trim(), definition: l.slice(j + 4).trim() }); });
        else if (b.role === "exam" || b.role === "homework") co[b.role] = co[b.role].concat(t.split("\n").slice(1).map(function (l) { return l.replace(/^[•\s]+/, "").trim(); }).filter(Boolean));
      });
      var place = placeFor(n.subject_name || "", {});
      var note = { topic: n.topic, lesson_date: String(n.date || "").slice(0, 10), content: co, type: typeKey(n.lesson_type) };
      var dctx = { kind: "d", subject: n.subject_name || "", author: String(n.owner_name || "").split(" ")[0], place: place, note: note, base: "/zeszyty/#duo/n/" + id };
      if (sub === "fiszki") return cardsScreen(dctx, V.cardsOf(co), dir);
      return noteView(dctx, dir);
    }).catch(function () { lost("net"); });
  }

  // ---------- szukaj, konto ----------
  function searchScreen(dir) {
    tabBar(null);
    return myData().then(function (m) {
      var s = screen("pad", topBar({ back: true, title: "Szukaj" }) + '<input class="lmail" id="sq" type="search" placeholder="Temat, pojęcie, przedmiot" autocomplete="off" style="margin-top:8px"><div id="sres" style="margin-top:14px"></div>', dir);
      var q = $("#sq", s), res = $("#sres", s);
      function run() {
        var t = SY.fold(q.value);
        if (t.length < 2) { res.innerHTML = ""; return; }
        var hits = [];
        m.subjects.forEach(function (sb) {
          sb.notes.forEach(function (n) {
            var co = n.content || {}, hay = SY.fold([sb.name, n.topic, co.summary].concat((co.concepts || []).map(function (k) { return k.term; })).join(" "));
            if (hay.indexOf(t) >= 0) hits.push('<a class="fr press" href="/zeszyty/#z/' + sb.id8 + "/n/" + n._id8 + '" data-link><span class="stk2" style="background:' + PLACES[sb.place][0] + '"></span><span style="flex:1;min-width:0"><b>' + esc(n.topic || typeOf(n.type)[2]) + '</b><div class="s">' + esc(sb.name) + " · " + esc(dayShort(n.lesson_date)) + "</div></span></a>");
          });
        });
        res.innerHTML = hits.slice(0, 40).join("") || '<p class="mut">Nic nie znalazłem.</p>';
      }
      q.addEventListener("input", run);
      if (!SHOT) setTimeout(function () { q.focus(); }, 300);
    });
  }
  function meScreen(dir) {
    tabBar(null);
    var who = AU && AU.peek();
    if (!who) { replaceTo("/zeszyty/#zaloguj", "up"); return; }
    var name = (ME.m && ME.m.name) || who.name || "";
    screen("pad", topBar({ back: true, title: "Konto" }) + '<div class="me"><div class="av62">' + mono(name || who.email, 62) + '</div><h1 class="d">' + esc(name || "Twoje konto") + '</h1><div class="mut small">' + esc(/@privaterelay\.appleid\.com$/i.test(who.email) ? "konto Apple" : who.email) + "</div></div>" +
      '<div class="card" style="padding:4px 16px;margin-top:22px"><a class="zrow press" href="/konto/"><span style="flex:1"><b>Konto i urządzenia</b><div class="mut small">Profil z linkiem, usunięcie konta</div></span>' + I.chev + '</a><a class="zrow press" href="/" data-link><span style="flex:1"><b>O EduNote</b></span>' + I.chev + "</a></div>" +
      '<button class="pill w full press" data-act="signout" style="margin-top:22px">Wyloguj się</button>', dir);
  }
  function inviteSheet() {
    sheet('<h3 class="d">Zaproś do Duo</h3><p class="mut">Wyślij link do EduNote osobie z roku. Parę łączycie w aplikacji na Macu albo iPadzie, a jej notatki zobaczysz tutaj.</p><button class="pill m full press" data-act="sharelink">Wyślij link</button>');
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
      nav(href, ln.dataset.dir || "push", ln.hasAttribute("data-vt")); return;
    }
    if (!a) return;
    var act = a.dataset.act, cur = current && current._profile;
    if (act === "install") installSheet();
    else if ((act === "apple" || act === "googlewait") && PREVIEW) toast("Apple i Google działają na edunote.pl. Tutaj zaloguj się kodem z e-maila.");
    else if (act === "apple") {
      AU.signInApple(location.origin + "/zaloguj/").then(function (s) { if (s) signedInDone(s); }).catch(function (er) { var el = $("#lerr"); if (el && er && er.message) el.textContent = er.message; });
    }
    else if (act === "googlewait") toast("Chwila, wczytuję logowanie Google");
    else if (act === "invite") inviteSheet();
    else if (act === "plan") { var rl = $(".rail.fold, .rail.open"); if (rl) { rl.classList.toggle("fold"); rl.classList.toggle("open"); a.classList.toggle("on"); } }
    else if (act === "ktab") {
      $$(".ktabs button").forEach(function (b) { b.classList.toggle("on", b === a); });
      $$(".lgrp").forEach(function (g) { g.hidden = !!a.dataset.k && g.dataset.k !== a.dataset.k; });
    }
    else if (act === "sharelink") { sheet(null); share("EduNote", "Uczę się z EduNote. Dołącz, wymienimy się notatkami:", location.origin + "/"); }
    else if (act === "signout") {
      var uid = ME.uid;
      AU.signOut().then(function () { return uid ? SY.clear(uid) : null; }).then(function () { ME.m = null; ME.duo = null; replaceTo("/zeszyty/", "back"); toast("Wylogowano"); });
    }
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
