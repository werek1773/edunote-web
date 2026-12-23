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
  // odtwarzacz, płyty i robienie odcinków: web/app/podcasty.js (window.EDUPOD, ładuje się przed app.js)
  var POD = window.EDUPOD;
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

  // skin: miasto (okno w kolorze przedmiotu), "ink" (krótkie pytanie bez przedmiotu) albo nic (biała kartka)
  function sheet(html, skin) {
    var s = $("#sh"), dim = $("#dim");
    if (html == null) { s.classList.remove("on"); dim.classList.remove("on"); return; }
    s.classList.toggle("pol", !!FIELDS[skin]); s.classList.toggle("tus", skin === "ink");
    s.style.cssText = FIELDS[skin] ? fieldVars(skin) : "";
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
    quiz: '<svg width="17" height="17" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="8" cy="8" r="6.3"/><path d="M6.3 6.2a1.8 1.8 0 113 1.4c-.8.5-1.3.9-1.3 1.7M8 11.2v.1" stroke-linecap="round"/></svg>',
    cards: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#2A2A22" stroke-width="1.6"><rect x="2" y="4" width="10" height="9" rx="2"/><path d="M5 2.5h7a2 2 0 012 2v6" stroke-linecap="round"/></svg>',
    ai: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#8A8779" stroke-width="1.3" stroke-linejoin="round"><path d="M7 1.2l1.4 4.4L12.8 7l-4.4 1.4L7 12.8 5.6 8.4 1.2 7l4.4-1.4z"/></svg>',
    ok: '<svg class="tick" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="#6B8131" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.5l4.5 4.5L18 6.5"/></svg>',
    no: '<svg width="18" height="18" viewBox="0 0 18 18" stroke="#E2725B" stroke-width="2.2" stroke-linecap="round"><path d="M4 4l10 10M14 4L4 14"/></svg>',
    pen: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#6E6B5F" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12l1-3.4 6.6-6.6 2.4 2.4L5.4 11z"/></svg>',
    play: '<svg width="17" height="17" viewBox="0 0 18 18" fill="none" stroke="#2A2A22" stroke-width="1.6" stroke-linejoin="round"><rect x="2" y="3.5" width="14" height="11" rx="3"/><path d="M7.5 6.7v4.6l4-2.3z"/></svg>',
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
  // rysuje ją app/znak.js, bo tej samej litery używa strona konta
  function hash(s) { var h = 2166136261; s = String(s || ""); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  var mono = window.eduMono;
  // Twój znak: imię i wygląd z profilu na Macu i iPadzie (raz na wejście), do tego czasu zapamiętany albo z imienia
  var myMark = null;
  function meMark(who, size) {
    if (AU && myMark !== who.id) {
      myMark = who.id;
      AU.ready().then(function () { return AU.client().rpc("duo_profile_get"); }).then(function (r) { if (r && !r.error && r.data) eduInk(who.id, r.data.ink, r.data.name); }).catch(function () { myMark = null; });
    }
    return mono(ME.m && ME.m.name || who.name || who.email || "?", size, false, who.id);
  }

  // ---------- miejsca (okładki zeszytów, jak w aplikacji) ----------
  // Miejsce przedmiotu przydziela aplikacja na Macu i iPadzie; link niesie je od 1.2.1 (placeOf), starszy nie: tu z nazwy przedmiotu,
  // więc ten sam przedmiot ma zawsze to samo miasto, a zeszyty jednej osoby nie powtarzają miast, dopóki starcza.
  var PLACES = {
    paris: ["#2F527A", "PARIS, FR"], gct: ["#22332F", "NEW YORK, US"], giza: ["#8A5F0C", "GIZA, EG"], wawel: ["#6E3522", "KRAKÓW, PL"],
    rome: ["#B04A24", "ROME, IT"], athens: ["#465020", "ATHENS, GR"], london: ["#3F3654", "LONDON, UK"], gdansk: ["#1E5568", "GDAŃSK, PL"],
    warszawa: ["#2C6A45", "WARSAW, PL"], wenecja: ["#333A7C", "VENICE, IT"], kioto: ["#A32B41", "KYOTO, JP"] };
  var PLACE_IDS = Object.keys(PLACES);
  // Pole miasta z nowego wyglądu aplikacji: kolor pola, tusz, papier i cyfra (design/nowy-wyglad/kolory-miast.json).
  // Rysunek na pole to app/m/pole-*.webp (robi je scripts/strona-pola.py).
  var FIELDS = {
    paris: ["#6DAEEA", "#12305A", "#E6F1FB", "#1F66B0"],
    gct: ["#6CC4AE", "#0E3B33", "#E3F6F0", "#11705D"],
    giza: ["#F2C12E", "#4A3103", "#FCEFC4", "#7A5405"],
    wawel: ["#EC8468", "#4E180A", "#FDE7DD", "#A2371A"],
    rome: ["#F2A06F", "#6B2208", "#FDEBDC", "#A83E14"],
    athens: ["#AFC75A", "#2B380E", "#F1F6DC", "#55691C"],
    london: ["#B3A4E3", "#2A1F4A", "#EFEAFB", "#5A449E"],
    gdansk: ["#62B9D1", "#0B3A4B", "#E4F4F8", "#126079"],
    warszawa: ["#88CC84", "#153F22", "#EAF7E6", "#2C7038"],
    wenecja: ["#8F9FF0", "#1B2560", "#EAEEFD", "#3A4DB0"],
    kioto: ["#F0899A", "#5A0C1D", "#FDE9EC", "#A9243D"] };
  function fieldVars(place) { var F = FIELDS[place]; return "--pole:" + F[0] + ";--tusz:" + F[1] + ";--papier:" + F[2] + ";--cyfra:" + F[3] + ";--k:" + F[3] + ";--img:url(/app/m/pole-" + place + ".webp)"; }
  // miasto z aplikacji (meta.place, od 1.2.1), a w starszych linkach z nazwy przedmiotu
  function placeOf(s) { var p = s && s.meta && s.meta.place; return FIELDS[p] ? p : placeFor(s && s.subject, {}); }
  function placeFor(subject, taken) {
    var start = hash(String(subject || "").toLowerCase()) % PLACE_IDS.length;
    for (var i = 0; i < PLACE_IDS.length; i++) {
      var p = PLACE_IDS[(start + i) % PLACE_IDS.length];
      if (!taken || !taken[p]) { if (taken) taken[p] = 1; return p; }
    }
    return PLACE_IDS[start];
  }
  function longest(t) { return String(t || "").split(/[\s-]+/).reduce(function (m, w) { return Math.max(m, w.length); }, 1); }
  // Okładka zeszytu jak na iPadzie (PadCityCover): pole w kolorze miasta, grzbiet tuszem, wielka liczba notatek i zabytek.
  // Wymiary w środku liczą się od szerokości okładki (app.css, --u); wielkość nazwy od najdłuższego słowa.
  function coverLines(t, fs) {
    var room = 198 / (fs * 0.74), n = 1, x = 0;
    String(t || "").split(/\s+/).forEach(function (w) { if (x && x + 1 + w.length > room) { n++; x = w.length; } else x += (x ? 1 : 0) + w.length; });
    return n;
  }
  function cover(subject, place, s, notes) {
    var w = longest(subject), fs = Math.min(20, 198 / (w * 0.8)), tall = coverLines(subject, fs) > 2, small = notes > 99 || tall;
    if (tall) fs = Math.min(fs, 18);
    return '<div class="cv" style="--s:' + s + ";--tf:" + fs.toFixed(1) + ";" + fieldVars(place) + '"><div class="art' + ({ wawel: " z9", gct: " z8", london: " z8" }[place] || "") + (tall ? " lo" : "") + '"></div><div class="sp"></div><div class="t d">' + bezSierotek(esc(subject)) +
      (notes ? '<span class="no' + (small ? " sm" : "") + '">' + notes + '</span><span class="nw">' + plural(notes, "notatka", "notatki", "notatek").replace(/^\d+ /, "") + "</span>" : "") + "</div></div>";
  }
  // „i”, „w”, „z” nie zostają same na końcu linii
  function bezSierotek(t) { return t.replace(/(^|\s)([aiouwzAIOUWZ])\s+/g, "$1$2&nbsp;"); }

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

  // Zapisane linki na koncie (tabela library_items, tylko własne wiersze przez RLS), żeby były na każdym urządzeniu.
  // Nowsza zmiana wygrywa, usunięcie zostaje jako ślad. Bez sieci półka działa dalej w tej przeglądarce.
  var LIBK = ["subject", "topic", "author", "lessons", "cards", "questions", "latest", "expires_at", "updated_at", "place"], libBusy = false, libDone = false;
  function libStamp(x) { return Date.parse((x.hidden ? x.removed_at : x.opened_at) || "") || 0; }
  function rowStamp(r) { return Date.parse((r.removed ? r.updated_at : r.opened_at) || "") || 0; }
  function libSync() {
    if (libBusy || !signedIn()) return Promise.resolve(false);
    libBusy = true; var changed = false;
    return AU.ready().then(function () { return AU.session(); }).then(function (ses) {
      if (!ses) return;
      var T = function () { return AU.client().from("library_items"); };
      return T().select("kind,code,meta,added_at,opened_at,removed,updated_at").then(function (r) {
        if (r.error) throw r.error;
        var x = lib(), rows = {}, now = new Date().toISOString();
        (r.data || []).forEach(function (row) {
          rows[row.kind + ":" + row.code] = row;
          var it = x.items.filter(function (i) { return i.kind === row.kind && i.code === row.code; })[0];
          if (it ? libStamp(it) >= rowStamp(row) : row.removed) return;
          if (!it) { it = { kind: row.kind, code: row.code, added_at: row.added_at }; x.items.push(it); }
          LIBK.forEach(function (k) { if (row.meta && row.meta[k] != null && row.meta[k] !== "") it[k] = row.meta[k]; });
          it.opened_at = row.opened_at; it.hidden = !!row.removed; it.removed_at = row.removed ? row.updated_at : null;
          changed = true;
        });
        if (changed) { x.items.sort(function (a, b) { return String(b.opened_at).localeCompare(String(a.opened_at)); }); try { localStorage.setItem(LIB, JSON.stringify(x)); } catch (e) {} }
        var up = x.items.filter(function (it) {
          if (it.kind !== "p" && it.kind !== "n") return false;
          var row = rows[it.kind + ":" + it.code];
          return row ? libStamp(it) > rowStamp(row) : !it.hidden;
        }).map(function (it) {
          var meta = {}; if (!it.hidden) LIBK.forEach(function (k) { if (it[k] != null) meta[k] = it[k]; });
          return { user_id: ses.user.id, kind: it.kind, code: it.code, meta: meta, added_at: it.added_at || now, opened_at: it.opened_at || now, removed: !!it.hidden, updated_at: (it.hidden ? it.removed_at : it.opened_at) || now };
        });
        if (up.length) return T().upsert(up, { onConflict: "user_id,kind,code" }).then(function (u) { if (u.error) throw u.error; });
      });
    }).catch(function () {}).then(function () { libBusy = false; return changed; });
  }
  // link wklejony z czatu: adres w tej aplikacji albo "" (zwykły tekst)
  function pastedLink(t) {
    t = String(t || "").trim();
    var m = /edunote\.(?:pl|rozycki\.pro)\/(n|p|u|s)\/?#?([A-Za-z0-9]{6,}(?:-[0-9a-f]{8})?)([#\/][a-z0-9\/-]+)?$/i.exec(t);
    return m ? "/" + m[1].toLowerCase() + "/#" + m[2] + (m[3] ? "/" + m[3].slice(1) : "") : "";
  }

  // ---------- adresy i historia ----------
  function parse(loc) {
    var path = loc.pathname, hash = (loc.hash || "").replace(/^#/, "");
    var m;
    if ((m = /^\/u\/([A-Za-z0-9]+)\/?$/.exec(path))) return { page: "profile", code: m[1] };
    if (/^\/u\/?$/.test(path)) return { page: "profile", code: hash.split("/")[0].replace(/[^A-Za-z0-9]/g, "") };
    if ((m = /^\/p\/([A-Za-z0-9]+)\/?$/.exec(path))) return { page: "subject", code: m[1], sub: hash };
    // podcasty udostępnione z aplikacji albo ze strony: /s/KOD (płyta), /s/KOD#odcinek (odtwarzacz); stare /s/#KOD
    if ((m = /^\/s\/([A-Za-z0-9]+)\/?$/.exec(path))) return { page: "series", code: m[1], ep: hash.replace(/[^a-z0-9-]/gi, "").toLowerCase() };
    if (/^\/s\/?$/.test(path)) { var sp = hash.split("/"); return { page: "series", code: sp[0].replace(/[^A-Za-z0-9]/g, ""), ep: (sp[1] || "").replace(/[^a-z0-9-]/gi, "").toLowerCase() }; }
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
      if (z[0] === "duo" && z[1] === "o" && z[2]) return { page: "duoosoba", id: z[2], sub: z.slice(3).join("/") };
      if (z[0] === "duo" && z[1] === "n" && z[2]) return { page: "duonote", id: z[2], sub: z[3] || "" };
      if (z[0] === "sluchaj" && z[1]) return { page: "sluchaj", id: z[1].replace(/[^a-z0-9-]/gi, "").toLowerCase() };
      if (z[0] === "podcasty" && z[1]) return { page: "podalbum", sid: z[1].toLowerCase() };
      if (["zaloguj", "szukaj", "ja", "fiszki"].indexOf(z[0]) >= 0) return { page: z[0] };
      return { page: "tab", tab: ["dzis", "nauka", "duo", "podcasty"].indexOf(z[0]) >= 0 ? z[0] : "zeszyty" };
    }
    // „/” dla zalogowanego to od razu Zeszyty; wizytówka ma dla niego własny adres /#o-edunote (i swoje rozdziały)
    if (/^(o-edunote|jak|nauka|podcasty)$/.test(hash)) return { page: "home" };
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
    // rozdziały wizytówki („#jak”): przeglądarka sama do nich przewija, bez rysowania strony od nowa
    if (parse(location).page === "home" && current && current.classList.contains("start")) return;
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
    if (r.page === "duoosoba") return r.sub ? "/zeszyty/#duo/o/" + r.id : "/zeszyty/#duo";
    if (r.page === "sluchaj") return "/zeszyty/#podcasty";
    if (r.page === "podalbum") return "/zeszyty/#podcasty";
    if (r.page === "series") return r.ep ? "/s/" + r.code : "/";
    if (["zaloguj", "szukaj", "ja", "fiszki"].indexOf(r.page) >= 0) return "/zeszyty/";
    if (r.page === "subject" && r.sub) return "/p/" + r.code + (/^n\/[0-9a-f]{8}\/(fiszki|quiz)$/.test(r.sub) ? "#" + r.sub.split("/").slice(0, 2).join("/") : "");
    if (r.page === "note" && r.sub) return "/n/" + r.code;
    if (r.page === "subject") { var u = recall("p." + r.code); return u || (standalone() ? "/zeszyty/" : "/"); }
    if (r.page === "profile" || r.page === "note") return standalone() ? "/zeszyty/" : "/";
    return "/";
  }
  function goBack() {
    if (depth > 0) { history.back(); return; }
    var r = parse(location);
    // otwarty zeszyt: lista i notatka to jeden ekran, więc „wstecz” wychodzi z zeszytu
    if (current && current._book) { if (r.page === "duonote") { replaceTo(current._up || "/zeszyty/#duo", "back"); return; } r.sub = ""; }
    replaceTo(parentOf(r), "back");
  }

  // ---------- szeroki ekran (komputer i iPad, od 760 px): pasek u góry i zeszyt otwarty na dwie strony ----------
  var WIDE = window.matchMedia("(min-width:760px)");
  function wide() { return WIDE.matches; }
  (WIDE.addEventListener ? WIDE.addEventListener.bind(WIDE, "change") : WIDE.addListener.bind(WIDE))(function () { render(null, window.scrollY); });
  // karta podświetlona w pasku; "-" = pasek bez zaznaczenia, null = bez kart (gość na cudzym linku, logowanie)
  function tabOf(r) {
    if (r.page === "tab") return r.tab;
    if (!signedIn() || r.page === "zaloguj" || r.page === "home") return null;
    return { mine: "zeszyty", duoosoba: "duo", duonote: "duo", sluchaj: "podcasty", podalbum: "podcasty", fiszki: "nauka" }[r.page] || "-";
  }
  var barEl = null;
  function siteBar(cls) {
    if (!barEl) { barEl = document.createElement("header"); barEl.className = "wbar"; document.body.insertBefore(barEl, APP); }
    var on = wide() && !/\b(lgs|land)\b/.test(cls || ""), who = AU && AU.peek();
    document.body.classList.toggle("has-wbar", on);
    document.body.classList.toggle("over", /\bdzb\b/.test(cls || "")); overBar();
    // ekran w kolorze przedmiotu: „kol” cały, „kob” tylko nagłówek; kolor niesie też pasek kart i pasek stanu telefonu
    var tint = /\bkol\b/.test(cls || "") ? "kol" : /\bkob\b/.test(cls || "") ? "kob" : "";
    ["kol", "kob"].forEach(function (k) { document.body.classList.toggle(k, tint === k); });
    if (!tint) paint(null);
    barEl.innerHTML = !on ? "" : '<a class="wlogo press" href="' + (who ? "/zeszyty/" : "/") + '" data-link data-dir="tab" aria-label="EduNote"><img src="/app/m/logo-kos.svg" alt="EduNote"></a><span class="wr">' +
      (who ? '<a class="circ press' + (parse(location).page === "szukaj" ? " on" : "") + '" href="/zeszyty/#szukaj" data-link data-dir="tab" aria-label="Szukaj">' + SEARCH + '</a><a class="ja press" href="/zeszyty/#ja" data-link data-dir="tab" aria-label="Twoje konto">' + meMark(who, 46) + "</a>"
        : '<a class="wlink press" href="/" data-link>O EduNote</a><a class="pill w press" href="/zeszyty/#zaloguj" data-link data-dir="up">Zaloguj się</a>') + "</span>";
  }
  // Dziś: pasy wchodzą kolorem pod pasek u góry, a pasek dostaje tło dopiero za nimi
  function overBar() {
    var b = document.body.classList.contains("over") && $(".dbs");
    document.body.classList.toggle("past", !!b && window.scrollY > b.offsetHeight - 76);
  }
  window.addEventListener("scroll", overBar, { passive: true });
  function paint(place) {
    document.body.style.cssText = place ? fieldVars(place) : "";
    var tc = $('meta[name="theme-color"]'); if (tc) tc.content = place ? FIELDS[place][0] : "#F7F5EE";
  }
  // ekran na polu miasta: place decyduje o wszystkich kolorach
  function fieldScreen(place, cls, html, dir) { var s = screen(cls, html, dir); paint(place); return s; }
  // nagłówek w kolorze przedmiotu nad papierem (pytania, trener, notatka)
  function band(o) {
    return '<header class="bnd' + (o.cls ? " " + o.cls : "") + '"><div class="bnt"><button class="circ press" data-back aria-label="' + (o.close ? "Zamknij" : "Wróć") + '">' + (o.close ? I.close : I.back) + '</button><span class="bns">' + o.over + "</span>" + (o.right || "<span></span>") + "</div>" +
      (o.title ? '<h1 class="d" style="--w:' + (longest(o.title) * 0.76).toFixed(2) + '">' + bezSierotek(esc(o.title)) + "</h1>" : "") + (o.html || "") + "</header>";
  }
  var HEAD = '<img class="glowa" src="/app/m/glowa.svg" alt="" width="193" height="244">';
  // dwie kolumny na szerokim ekranie, na telefonie zwykły układ jedno pod drugim
  function cols(a, b, cls) { return '<div class="wc ' + (cls || "") + '"><div>' + a + "</div><div>" + b + "</div></div>"; }

  // powrót po zalogowaniu na stronę spoza aplikacji (/konto/): zwykłe przejście
  function outside(u) { return /^\/(konto|panel-[a-z0-9]+)\/$/.test(u); }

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
    siteBar(cls);
    return s;
  }
  // gość z linku (prototyp v3, wybór Marcina 15.12): jedna notatka albo jedne fiszki za darmo, potem konto.
  // Ta sama notatka otwiera się dalej; zeszyty, profil i lista notatek zostają otwarte dla każdego.
  var GATE_KEY = "edunote.gosc.v1", AFTER_KEY = "edunote.po.zalogowaniu";
  function gateOf(r) {
    if (signedIn()) return null;
    var key = null, kind = "gate", sub = String(r.sub || "");
    if (r.page === "subject") {
      var mm = /^n\/([0-9a-f]{8})(?:\/(fiszki|quiz))?$/.exec(sub);
      if (mm) { key = "p/" + r.code + "/" + mm[1] + (mm[2] ? "/" + mm[2] : ""); if (mm[2]) kind = "gateS"; }
      else if (/^(fiszki|quiz)$/.test(sub)) { key = "p/" + r.code + "/" + sub; kind = "gateS"; }
    } else if (r.page === "note") {
      var nn = /^(fiszki|quiz)$/.exec(sub.split("/")[0]);
      key = "n/" + r.code + (nn ? "/" + nn[1] : ""); if (nn) kind = "gateS";
    }
    if (!key) return null;
    var g = {}; try { g = JSON.parse(localStorage.getItem(GATE_KEY) || "{}"); } catch (e) {}
    if (!g.free) { g.free = key; try { localStorage.setItem(GATE_KEY, JSON.stringify(g)); } catch (e) {} return null; }
    return g.free === key ? null : kind;
  }
  function render(dir, y) {
    sheet(null);
    var r = parse(location);
    // po zalogowaniu wracamy tam, gdzie zatrzymała bramka
    if (signedIn()) { var back = ""; try { back = localStorage.getItem(AFTER_KEY) || ""; localStorage.removeItem(AFTER_KEY); } catch (e) {} if (back && outside(back)) { location.replace(back); return; } if (back && back !== location.pathname + location.hash) { replaceTo(back, "fade"); return; } }
    var gk = gateOf(r), inBook = gk === "gate" && wide() && r.page === "subject";
    if (gk) try { localStorage.setItem(AFTER_KEY, location.pathname + location.hash); } catch (e) {}
    if (gk && r.page === "subject") joinWant(r.code);
    if (inBook) r.gate = true;
    if (gk && !inBook) {
      tabBar(null); loginScreen(dir, gk); return;
    }
    document.body.classList.toggle("is-app", standalone());
    document.body.classList.toggle("wide", r.page === "home");
    var p;
    if (r.page !== "tab") tabBar(null);
    if (r.page === "home") p = homeScreen(dir);
    else if (r.page === "tab") p = tabScreen(r, dir);
    else if (r.page === "mine") p = mineScreen(r, dir);
    else if (r.page === "duonote") p = duoNote(r.id, r.sub, dir);
    else if (r.page === "duoosoba") p = duoPerson(r.id, r.sub, dir);
    else if (r.page === "zaloguj") p = loginScreen(dir);
    else if (r.page === "szukaj") p = searchScreen(dir);
    else if (r.page === "ja") p = meScreen(dir);
    else if (r.page === "fiszki") p = dueScreen(dir);
    else if (r.page === "sluchaj") p = POD.ownPlayer(r.id, dir);
    else if (r.page === "podalbum") p = POD.album(r.sid, dir);
    else if (r.page === "series") p = POD.series(r.code, r.ep, dir);
    else if (r.page === "profile") p = profileScreen(r, dir);
    else if (r.page === "subject") p = subjectScreen(r, dir);
    else if (r.page === "note") p = noteScreen(r, dir);
    Promise.resolve(p).then(function () { window.scrollTo(0, y || 0); POD.mini(); });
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
    var t = { note: ["Tej notatki już nie ma", "Poproś autora o nowy link."],
      subject: ["Tego zeszytu już nie ma", "Poproś autora o nowy link."],
      series: ["Tego podcastu już nie ma", "Poproś autora o nowy link."],
      cards: ["Nie ma tu jeszcze fiszek", "Pojawią się, gdy w notatce będą pojęcia."],
      quiz: ["Nie ma tu jeszcze pytań", "Pojawią się razem z następną notatką."],
      profile: ["Tego profilu już nie ma", "Poproś autora o nowy link."],
      net: ["Brak połączenia", "Sprawdź internet i spróbuj jeszcze raz."] }[kind];
    var art = { cards: "paris", quiz: "paris", series: "rome", profile: "wenecja", net: "giza" }[kind] || "kioto";
    fieldScreen(art, "pad kol lostp", topBar({ back: true, title: '<img src="/app/m/logo-kos.svg" alt="EduNote" style="height:26px">' }) +
      '<div class="lost"><h1 class="d">' + t[0] + "</h1><p>" + t[1] + "</p>" + (kind === "net" ? '<button class="jkey pap" data-act="retry">Spróbuj jeszcze raz</button>' : '<a class="jkey pap" href="' + (signedIn() || standalone() ? "/zeszyty/" : "/") + '" data-link>' + (signedIn() || standalone() ? "Moje zeszyty" : "Czym jest EduNote?") + "</a>" + (signedIn() || standalone() ? "" : '<a class="jln" href="/zeszyty/" data-link>Moje zeszyty</a>')) + (extra || "") + '</div><div class="lostart"></div>');
  }

  // ---------- strona główna ----------
  // Strona startowa jest w samym HTML (web/app/start.html, czyta ją Google); tu tylko ją pokazujemy. Gdy ktoś wszedł
  // innym adresem i wraca na start w aplikacji, pobieramy ją z „/”.
  var LANDING = (function () { var st = APP.querySelector("section.start"); return st ? st.innerHTML : ""; })();
  function homeScreen(dir) {
    if (LANDING) return screen("pad land start", openBar() + LANDING, dir);
    loading();
    return fetch("/").then(function (r) { return r.text(); }).then(function (t) {
      var st = new DOMParser().parseFromString(t, "text/html").querySelector("section.start");
      LANDING = st ? st.innerHTML : "";
      if (parse(location).page === "home") screen("pad land start", openBar() + LANDING, dir);
    }).catch(function () { lost("net"); });
  }

  // ---------- moje zeszyty (start aplikacji z ekranu początkowego) ----------
  function shelfScreen(dir, asTab) {
    var items = lib().items.filter(function (it) { return !it.hidden && (it.kind === "p" || it.kind === "n"); });
    var taken = {};
    var cards = items.map(function (it) {
      var subject = it.subject || it.nickname || "Zeszyt";
      var place = it.place || placeFor(subject, taken);
      var href = it.kind === "u" ? "/u/#" + it.code : "/" + it.kind + "/" + it.code;
      var sub = it.kind === "u" ? "profil · " + esc(subject) : it.kind === "n" ? esc(it.topic || "notatka") : (it.author ? "od: " + esc(it.author) : "");
      var gone = it.expires_at && new Date(it.expires_at) < new Date();
      return '<a class="covbtn press" href="' + href + '" data-link>' + (it.kind === "u" ? '<div class="cv" style="--s:.66;--k:#2A2A22;display:grid;place-items:center">' + mono(subject, 92) + "</div>" : cover(subject, place, 0.66, it.kind === "p" ? it.lessons : 0)) +
        '<div class="covcap">' + sub + (gone ? " · link wygasł" : "") + "</div></a>";
    }).join("");
    var paste = '<form class="lpaste" id="lpaste"><input id="lplink" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Wklej link" aria-label="Link do notatek"><button class="pill w press" type="submit">Otwórz</button></form>';
    // gość: logowanie, link od kogoś z roku i (dopóki półka jest pusta) prawdziwa przykładowa notatka
    var ss = screen("pad gsh", openBar() +
      '<div class="top tt"><img src="/app/m/logo-kos.svg" alt="EduNote" style="height:32px">' + (standalone() ? "" : '<a class="pill w sm press" href="/" data-link>O EduNote</a>') + "</div>" +
      '<h1 class="d h1t">Zeszyty</h1><div class="gs' + (items.length ? " g2" : "") + '">' +
      '<div class="zpole gsl" style="' + fieldVars("athens") + '"><h2 class="d">Twoje zeszyty z&nbsp;Maca i&nbsp;iPada</h2><a class="jkey pap" href="/zeszyty/#zaloguj" data-link data-dir="up">Zaloguj się</a></div>' +
      '<div class="gsp"><h2 class="d">Masz link do&nbsp;notatek?</h2>' + paste + "</div>" +
      (items.length ? "" : '<a class="press gsx" href="/n/#przyklad" data-link>' + cover("Mikroekonomia", placeFor("Mikroekonomia", {}), 1.06) + '<div class="cnt">Przykładowa notatka</div></a>') + "</div>" +
      (items.length ? '<div class="sec"><h2 class="d">Od ludzi z roku</h2></div><div class="grid2 mine">' + cards + "</div>" : "") + peopleSection(), dir);
    var lf = $("#lpaste", ss);
    lf.addEventListener("submit", function (e) {
      e.preventDefault();
      var to = pastedLink($("#lplink", lf).value);
      if (to) nav(to, "push"); else toast("To nie jest link do notatek EduNote");
    });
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
        return '<a class="covbtn press' + (big ? " big" : "") + '" href="/p/' + s.code + '" data-link>' + cover(s.subject || "Przedmiot", s._place, big ? 1 : 0.66, s.notes) +
          '<div class="covcap">' + kinds(s) + "</div></a>";
      }
      // zeszyty jak w prototypie: duże okładki w poziomym rzędzie
      var car = subjects.map(function (x) {
        return '<a class="press" href="/p/' + x.code + '" data-link>' + cover(x.subject || "Przedmiot", x._place, 1.06, x.notes) + '<div class="cnt">' + kinds(x) + "</div></a>";
      }).join("");
      var saved = libHas("u", r.code);
      var s = screen("pad web", openBar() +
        '<div class="top"><button class="circ press" data-back aria-label="Wróć">' + I.back + '</button><span class="ttl">Profil</span>' +
        '<span style="width:44px"></span></div>' +
        '<div class="hdr"><div class="who"><div class="av62">' + mono(nick, 64) + "</div>" +
        '<div><h1 class="d' + (nick.length > 16 ? " long" : "") + '">' + esc(nick) + '</h1><div class="nick">Notatki z zajęć w EduNote</div></div></div>' +
        '<div class="meta1"><b>' + notes + "</b> " + plural(notes, "notatka", "notatki", "notatek").replace(/^\d+ /, "") + " · <b>" + subjects.length + "</b> " + plural(subjects.length, "przedmiot", "przedmioty", "przedmiotów").replace(/^\d+ /, "") + "</div>" +
        '<div class="acts"><button class="pill w grow press" data-act="saveprofile"><span>' + (saved ? "Zapisane w Zeszytach" : "Zapisz w moich Zeszytach") + '</span></button><button class="circ press" data-act="share" aria-label="Udostępnij profil">' + I.share + "</button>" +
        (subjects.length ? '<a class="jkey ink wonly" href="/p/' + subjects[0].code + '#fiszki" data-link>Ucz się z tych notatek</a>' : "") + "</div></div>" +
        '<h2 class="d" style="margin-top:28px">Zeszyty</h2>' +
        (subjects.length ? '<div class="car">' + car + "</div>" : '<p class="mut">Na razie bez zeszytów albo ich linki wygasły.</p>') +
        '<p class="pnote">' + I.ai + "<span>Notatki studenta zrobione z pomocą AI, a nie materiał prowadzącego. Mogą zawierać błędy.</span></p>" +
        '<div class="nfoot"><span>Linki działają do ' + (subjects[0] ? until(subjects[0].expires_at) : "wygaśnięcia") + '</span><a href="/zglos/">Zgłoś treść</a></div>' +
        (subjects.length ? '<div class="foot"><a class="jkey ink" href="/p/' + subjects[0].code + '#fiszki" data-link>Ucz się z tych notatek</a></div>' : ""), dir);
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
    if (!r.sub && !(current && current._book === "p/" + r.code)) loading();
    return rpc("get_shared_subject", r.code).then(function (s) {
      if (!s) return lost("subject");
      var notes = subjectNotes(s), place = placeOf(s);
      joinDone(r.code, s, notes, place);
      libTouch("p", r.code, { subject: s.subject, author: s.author, lessons: notes.length, expires_at: s.expires_at, place: place });
      var m = /^n\/([0-9a-f]{8})(?:\/(fiszki|quiz))?$/.exec(r.sub || "");
      if (m) {
        var n = notes.filter(function (x) { return x._id8 === m[1]; })[0];
        if (!n) return lost("note");
        var ctx = { kind: "p", code: r.code, subject: s.subject, author: s.author, place: place, note: n, notes: notes, expires_at: s.expires_at, base: "/p/" + r.code + "#n/" + m[1] };
        if (m[2] === "fiszki") return cardsScreen(ctx, V.cardsOf(n.content || {}), dir);
        if (m[2] === "quiz") return quizScreen(ctx, (n.content || {}).quiz || [], dir);
        if (r.gate) ctx.gate = true;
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

  // Otwarty zeszyt: po lewej lista zajęć, po prawej notatka. Przejście do innych zajęć podmienia tylko prawą stronę.
  var BOOKY = {};
  function bookKey(c) { return c.kind === "m" ? "m/" + c.subj.id8 : c.kind === "p" ? "p/" + c.code : c.kind === "o" ? "o/" + c.base : ""; }
  // którą notatkę pokazać, gdy adres wskazuje sam zeszyt: najnowszą, a gościowi po wykorzystaniu darmowej tę, którą wybrał
  function bookPick(L) {
    if (signedIn() || L.kind !== "p") return L.notes[0];
    var g = {}; try { g = JSON.parse(localStorage.getItem(GATE_KEY) || "{}"); } catch (e) {}
    if (!g.free) return L.notes[0];
    return L.notes.filter(function (n) { return g.free === "p/" + L.code + "/" + n._id8; })[0] || null;
  }
  function noteCtx(L, n) { return Object.assign({}, L, { note: n, base: L.kind === "p" ? "/p/" + L.code + "#n/" + n._id8 : L.base + "/n/" + n._id8 }); }
  function bookView(L, c, dir) {
    var key = bookKey(L), s = dir === "pane" && current && current._book === key ? current : null;
    if (!s) {
      s = screen("book", '<div class="sprd" style="' + fieldVars(L.place) + '"><aside class="bl" aria-label="Zajęcia w zeszycie">' + subjectHtml(L, true) + '</aside><div class="bsp"></div><div class="br"><div class="brc web"></div></div></div>', dir);
      s._book = key; s._ctx = L;
      var side = $(".bl", s); side.scrollTop = BOOKY[key] || 0;
      side.addEventListener("scroll", function () { BOOKY[key] = side.scrollTop; }, { passive: true });
    } else siteBar("book");
    var pane = $(".brc", s), n = c && c.note, id = n && (n._id8 || short8(n.id));
    // najnowsze zajęcia z linku są zaznaczone od razu: nie przewijamy do nich, bo schowałoby to tytuł i „Dołącz”
    var first = L.kind === "p" && !!L.notes[0] && L.notes[0]._id8 === id;
    $$(".lec", s).forEach(function (a) {
      var on = !!id && a.getAttribute("data-n") === id; a.classList.toggle("on", on);
      if (on) { a.setAttribute("aria-current", "true"); var bx = $(".bl", s), t = a.offsetTop, h = a.offsetHeight; if (t < bx.scrollTop || (!first && t + h > bx.scrollTop + bx.clientHeight)) bx.scrollTop = t - bx.clientHeight / 2; } else a.removeAttribute("aria-current");
    });
    if (!c || c.gate) {
      pane.innerHTML = '<div class="bgate"><h1 class="d">' + (c && c.join ? "Załóż konto i dołącz" : "Załóż konto, czytaj dalej") + '</h1><p class="mut">' + (c && c.join ? joinSub() : "Te notatki zostaną z Tobą na telefonie, iPadzie i Macu.") + '</p><div class="lcard">' + loginButtons() + "</div></div>";
      try { localStorage.setItem(AFTER_KEY, location.pathname + location.hash); } catch (e) {}
      wireLogin();
    } else { c.pane = pane; noteView(c, null); if (!SHOT) { pane.classList.remove("swap"); void pane.offsetWidth; pane.classList.add("swap"); } }
    return s;
  }
  // link do innych zajęć w tym samym otwartym zeszycie
  function sameBook(href) {
    if (!current || !current._book) return false;
    var r = parse(new URL(href, location.href)), one = /^n\/[0-9a-f]{8}$/.test(r.sub || "");
    if (r.page === "duonote") return !r.sub && !!$('.lec[data-n="' + short8(r.id) + '"]', current);
    return one && current._book === (r.page === "mine" ? "m/" + r.sid : r.page === "subject" ? "p/" + r.code : "");
  }

  function subjectView(c, dir) {
    if (wide() && c.notes.length && bookKey(c)) {
      if (c.kind === "o") return duoNote(c.notes[0].id, "", dir, c);
      var n = bookPick(c);
      return bookView(c, n ? noteCtx(c, n) : null, dir);
    }
    if (c.kind === "p") { sharedView(c, dir); return; }
    screen("pad web", openBar() + subjectHtml(c), dir);
  }

  // ---------- zeszyt z linku: droga z czatu roku (23.12.2026) ----------
  // Najpierw notatka, potem jeden przycisk: pole miasta z najnowszymi zajęciami, pod nim ich streszczenie i najważniejsze
  // zdania (bez dotykania i bez zużywania darmowej notatki), a „Dołącz” zawsze na dole. Dołączenie = konto i zeszyt na półce.
  var JOIN_KEY = "edunote.dolacz";
  function joinWant(code) {
    try { if (code === undefined) return localStorage.getItem(JOIN_KEY) || ""; if (code) localStorage.setItem(JOIN_KEY, code); else localStorage.removeItem(JOIN_KEY); } catch (e) {}
    return code || "";
  }
  // przedmiot z linku, już wczytany w tej karcie (rpc)
  function joinData() { try { return JSON.parse(sessionStorage.getItem("edunote.rpc.get_shared_subject." + parse(location).code) || "null"); } catch (e) { return null; } }
  function joinSub() {
    var s = joinData();
    return s ? esc(s.subject) + ", " + plural((s.notes || []).length, "notatka", "notatki", "notatek") + ". Nowe dojdą same." : "Nowe notatki dojdą same.";
  }
  function joined(code) { return signedIn() && libHas("p", code); }
  function join(code) {
    joinWant(code);
    if (signedIn()) { render(null, window.scrollY); return; }
    try { localStorage.setItem(AFTER_KEY, location.pathname + location.hash); } catch (e) {}
    if (wide() && current && current._book) { bookView(current._ctx, { gate: true, join: true }, "pane"); window.scrollTo(0, 0); return; }
    // logowanie to osobny krok w historii, więc „wstecz” wraca do notatki
    depth += 1; history.pushState({ d: depth, y: 0 }, "", location.pathname + location.hash);
    loginScreen("up", "join");
  }
  // po zalogowaniu (albo od razu, gdy konto już jest): zeszyt na półkę i jeden następny krok
  function joinDone(code, s, notes, place) {
    if (!signedIn() || joinWant() !== code) return;
    joinWant("");
    if (!libHas("p", code)) { libSave({ kind: "p", code: code, subject: s.subject, author: s.author, lessons: notes.length, expires_at: s.expires_at, place: place }); libSync(); }
    setTimeout(function () { joinedSheet(s, place); }, SHOT ? 0 : 420);
  }
  var MACISH = !ANDROID && (/Macintosh/.test(ua) || /iPad/.test(ua));
  // edunote://p/KOD otwiera zeszyt w aplikacji; starsza aplikacja tego nie zna, więc czeka na 1.2.1 w App Store. Wtedy true
  var APP_LINK = false;
  function joinedSheet(s, place) {
    var go = '<button class="skip" data-act="closesheet">Czytaj</button>', code = parse(location).code;
    sheet('<div class="jok" style="' + fieldVars(place) + '"></div><h2 class="d">Dołączone</h2><p class="mut" style="margin-top:8px">' + esc(s.subject) + " jest w Twoich Zeszytach. Nowe notatki dojdą same.</p>" +
      (MACISH ? (APP_LINK ? '<a class="jkey full" style="margin-top:20px" href="edunote://p/' + esc(code) + '">Otwórz w EduNote</a><a class="skip" href="' + APP_STORE + '" data-act="getapp">Pobierz EduNote</a>'
        : '<a class="jkey full" style="margin-top:20px" href="' + APP_STORE + '" data-act="getapp">Pobierz EduNote</a>') + go
        : standalone() ? '<button class="jkey full" style="margin-top:20px" data-act="closesheet">Czytaj</button>'
          : '<button class="jkey full" style="margin-top:20px" data-act="install">' + instLabel() + "</button>" + go));
  }
  function joinKey(c, cls) { return joined(c.code) ? "" : '<button class="jkey ' + (cls || "") + '" data-act="join">Dołącz</button>'; }
  function joinBar(c) { var k = joinKey(c, "full"); return k ? '<div class="jbar">' + k + "</div>" : ""; }
  // zakładka dopiero po dołączeniu (zdejmuje zeszyt z półki); wcześniej robi to „Dołącz”
  function leaveKey(c) { return joined(c.code) ? '<button class="circ press" data-act="savesubject" aria-label="Zapisane w Zeszytach">' + bmIcon(true) + "</button>" : '<span style="width:44px"></span>'; }
  function fromWho(c) { return "Notatki · <b>" + esc(c.author || "ktoś z roku") + "</b>"; }

  // --w: szerokość najdłuższego słowa w em, żeby „przedsiębiorczość” nie zostawiła jednej litery w nowej linii (app.css)
  function fieldTitle(c) { return '<h1 class="d" style="--w:' + (longest(c.subject) * 0.76).toFixed(2) + '">' + esc(c.subject) + "</h1>"; }

  function sharedView(c, dir) {
    var n = c.notes[0], co = n ? n.content || {} : {}, guest = !joined(c.code), t = n && typeOf(n.type);
    var back = depth > 0 || signedIn() || standalone();
    var teaser = !!(co.summary || (co.keyPoints || []).length);
    // bez paska „Otwórz w Safari”: w Messengerze najpierw notatka, a pasek jest na następnych ekranach
    var s = screen("pad web shr", '<header class="jf" style="' + fieldVars(c.place) + '">' +
      '<div class="jtop">' + (back ? '<button class="circ press" data-back aria-label="Wróć">' + I.back + "</button>" : '<img src="/app/m/logo-kos.svg" alt="EduNote">') + '<span class="jwho">' + fromWho(c) + "</span>" + (guest ? "" : leaveKey(c)) + "</div>" +
      fieldTitle(c) +
      (n ? '<a class="jnow press" href="' + noteHref(c, n) + '" data-link><span class="d jno">' + n._no + '</span><span><span class="jcap">' + [t[2], dayLong(n.lesson_date)].filter(Boolean).join(" · ") + '</span><b class="d" style="--w:' + (longest(n.topic || t[2]) * 0.76).toFixed(2) + '">' + esc(n.topic || t[2]) + "</b></span></a>" : "") +
      "</header>" +
      (n ? (teaser ? '<div class="jt">' + (co.summary ? '<p class="jsum">' + esc(co.summary) + "</p>" : "") + '<div class="nb" id="jnb" style="--k:' + FIELDS[c.place][3] + '"></div></div>' : "") +
        '<a class="pill w full press jread" href="' + noteHref(c, n) + '" data-link>Czytaj całą notatkę</a>' : '<p class="mut" style="margin-top:22px">Jeszcze bez notatek</p>') +
      '<div style="' + fieldVars(c.place) + '">' + sharedLists(c) + "</div>" + (guest ? sloganBlock(c) : "") + sharedFoot(c) + joinBar(c), dir);
    var nb = $("#jnb", s);
    if (nb) (co.keyPoints || []).length ? fillBody(nb, { keyPoints: co.keyPoints.slice(0, 4) }) : nb.remove();
  }
  function sharedLists(c) {
    var notes = c.notes, qs = allQuiz(notes).length, cards = allCards(notes).length;
    return '<div class="study2">' + (qs ? '<a class="pill s full press" href="' + subHref(c, "quiz") + '" data-link>' + I.quiz + "Sprawdź się</a>" : "") +
      (cards ? '<a class="pill s full press" href="' + subHref(c, "fiszki") + '" data-link>' + I.cards + "Fiszki " + cards + "</a>" : "") + "</div>" + lessonLists(c);
  }
  // lewa strona otwartego zeszytu na komputerze i iPadzie
  function sharedSide(c) {
    return '<header class="jf" style="' + fieldVars(c.place) + '"><div class="jside"><span class="jwho">' + fromWho(c) + "</span>" + (joined(c.code) ? leaveKey(c) : "") + '</div>' + fieldTitle(c) + '<span class="jcap">' + plural(c.notes.length, "notatka", "notatki", "notatek") + "</span>" + joinKey(c, "pap") + "</header>" +
      sharedLists(c) + sharedFoot(c);
  }
  function sloganBlock(c) {
    return '<section class="jslo" style="' + fieldVars(c.place) + '"><h2 class="d">Co było na wykładzie?</h2><p>Po zajęciach masz gotową notatkę, a przed kolokwium próbne.</p>' +
      (MACISH ? '<a class="jkey pap" href="' + APP_STORE + '" data-act="getapp">Pobierz EduNote</a>' : '<a class="jln" href="/" data-link>O EduNote</a>') + "</section>";
  }
  function sharedFoot(c) {
    return '<p class="pnote">' + I.ai + "<span>Nieoficjalne notatki z AI od kogoś z roku. Sprawdź z zajęciami i sylabusem.</span></p>" +
      '<div class="nfoot"><span>Link działa do ' + until(c.expires_at) + '</span><a href="/zglos/#n=' + esc(c.code) + '">Zgłoś treść</a></div>';
  }
  // lista zajęć w zeszycie, według rodzaju
  function lessonLists(c) {
    var ink = FIELDS[c.place][3], notes = c.notes, groups = {};
    notes.forEach(function (n) { var t = typeOf(n.type)[1]; (groups[t] = groups[t] || []).push(n); });
    var order = TYPES.map(function (t) { return t[1]; });
    var gkeys = Object.keys(groups).sort(function (a, b) { var x = order.indexOf(a), y = order.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); });
    // kilka rodzajów zajęć: przełącznik jak w aplikacji (Wszystkie / Wykłady / Ćwiczenia…)
    var tabs = gkeys.length > 1 ? '<div class="ktabs" role="tablist"><button class="on press" data-act="ktab" data-k="">Wszystkie <em>' + notes.length + "</em></button>" + gkeys.map(function (g) { return '<button class="press" data-act="ktab" data-k="' + esc(g) + '">' + esc(g) + " <em>" + groups[g].length + "</em></button>"; }).join("") + "</div>" : "";
    return tabs + gkeys.map(function (g) {
      return '<div class="lgrp" data-k="' + esc(g) + '"><div class="lec-h"><h2 class="d">' + g + "</h2><span>" + groups[g].length + '</span></div><div style="--k:' + ink + '">' + groups[g].map(function (n) {
        var co = n.content || {}, gist = String(co.summary || "").split(/(?<=[.!?])\s/)[0];
        return '<a class="lec press" data-n="' + n._id8 + '" href="' + noteHref(c, n) + '" data-link><span class="n">' + n._no + '</span><span class="lt"><b class="d">' + esc(n.topic || typeOf(n.type)[2]) + "</b>" + (gist ? '<span class="meta">' + esc(gist) + "</span>" : "") + '</span><span class="ld">' + dayShort(n.lesson_date) + "</span></a>";
      }).join("") + "</div></div>";
    }).join("");
  }
  function subjectHtml(c, book) {
    if (c.kind === "p") return sharedSide(c);
    var notes = c.notes;
    var groups = {};
    notes.forEach(function (n) { var t = typeOf(n.type)[1]; (groups[t] = groups[t] || []).push(n); });
    var counts = Object.keys(groups).map(function (g) { return groups[g].length + " " + g.toLowerCase(); }).join(", ");
    var cards = c.kind === "m" ? cardsFor(c.subj).length : allCards(notes).length, qs = notes.reduce(function (a, n) { return a + (((n.content || {}).quiz) || []).length; }, 0);
    var lists = lessonLists(c), exam = c.kind === "m" ? myExam(c, "", book) : c.kind === "o" && c.subj ? myExam(c, "/zeszyty/#z/" + c.subj.id8 + "/kolos", book) : "";
    return '<header class="jf own" style="' + fieldVars(c.place) + ';view-transition-name:hero">' + topBar({ back: true, title: "Zeszyt" + (c.author ? " · <b>" + esc(c.author) + "</b>" : ""), right: null }) + fieldTitle(c) +
      '<span class="jcap">' + plural(notes.length, "notatka", "notatki", "notatek") + (counts && Object.keys(groups).length > 1 ? ": " + counts : "") + "</span>" + exam +
      (!exam && qs && !book ? '<a class="jkey pap jex1" href="' + subHref(c, "quiz") + '" data-link>Sprawdź się</a>' : "") + "</header>" +
      '<div class="study2" style="' + fieldVars(c.place) + '">' +
      (qs && (exam || book) ? '<a class="pill s full press" href="' + subHref(c, "quiz") + '" data-link>Sprawdź się</a>' : "") +
      (cards ? '<a class="pill s full press" href="' + subHref(c, "fiszki") + '" data-link>Fiszki ' + cards + "</a>" : "") +
      "</div>" + lists + ((c.kind === "o" && !notes.length ? '<p class="mut" style="margin-top:18px">' + esc(c.author) + ' nie ma jeszcze notatek z tego przedmiotu, które widzisz.</p>' : "") + '<div style="height:40px"></div>');
  }
  function noteHref(c, n, s) { if (c.kind === "o") return "/zeszyty/#duo/n/" + n.id; return c.kind === "m" ? "/zeszyty/#z/" + (s || c.subj).id8 + "/n/" + n._id8 : "/p/" + c.code + "#n/" + n._id8; }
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
    if (wide() && !c.pane && c.notes && (c.kind === "p" || c.kind === "m")) return bookView(Object.assign({}, c, { note: null, base: c.kind === "p" ? "/p/" + c.code : c.base.replace(/\/n\/[0-9a-f]{8}$/, "") }), c, dir);
    var n = c.note, co = n.content || {}, ink = FIELDS[c.place][3];
    var cards = c.kind === "m" ? cardsFor(c.subj, n).length : V.cardsOf(co).length, quiz = (co.quiz || []).length;
    var t = typeOf(n.type);
    var cap = [n._no ? t[2] + " " + n._no + " z " + n._of : c.author ? esc(c.subject) : "", n.lesson_date ? dayLong(n.lesson_date).replace(",", "") : ""].filter(Boolean).join(", ") || esc(c.subject);
    var concepts = (co.concepts || []).filter(function (k) { return k.important; }).concat((co.concepts || []).filter(function (k) { return !k.important; })).slice(0, 2);
    var saved = libHas(c.kind, c.code);
    // poprzednia i następna notatka w zeszycie (lista jest od najnowszej)
    var nav2 = "";
    if (c.notes) {
      var i = c.notes.indexOf(n), older = c.notes[i + 1], newer = c.notes[i - 1];
      nav2 = '<div class="nnav">' + (older ? '<a class="press" href="' + noteHref(c, older) + '" data-link data-dir="back">‹ wcześniej<b>' + esc(older.topic || "") + "</b></a>" : "<span></span>") +
        (newer ? '<a class="press nx" href="' + noteHref(c, newer) + '" data-link>później ›<b>' + esc(newer.topic || "") + "</b></a>" : "<span></span>") + "</div>";
    }
    var who = c.author ? "Notatki · <b>" + esc(c.author) + "</b>" : esc(c.subject);
    var pair = (concepts.length ? '<div class="pair">' + concepts.map(function (k) { return '<div class="pi2"><h4>' + esc(k.term) + "</h4><p>" + esc(k.definition) + "</p></div>"; }).join("") + "</div>" : ""),
      brief = (co.summary ? '<p class="skrot">' + esc(co.summary) + '<span class="ai" role="img" aria-label="Ułożone przez AI z tego, co padło na zajęciach">' + I.ai + "</span></p>" : "");
    // jeden wypukły przycisk: w linku, z którego można dołączyć, jest nim „Dołącz”
    var flat = c.kind === "p" && !!joinKey(c), pap = c.pane ? "ink" : "pap", main = flat ? "pill dbf press" : "jkey " + pap;
    var keys = (quiz ? '<a class="' + main + '" href="' + subHref(c, "quiz") + '" data-link>Sprawdź się</a>' : "") +
      (cards ? '<a class="' + (quiz ? "pill dbf press" : main) + '" href="' + subHref(c, "fiszki") + '" data-link>Fiszki ' + cards + "</a>" : "") +
      (c.kind === "m" && (c.subj || {}).id8 ? '<button class="pill dbf press" data-pact="notepod" data-s="' + c.subj.id8 + '" data-n="' + n._id8 + '">Odcinek</button>' : "");
    var top = '<div class="ntn">' + (n._no ? '<span class="d">' + n._no + "</span>" : "") + '<div><span class="ncp">' + cap + '</span><h1 class="d" style="--w:' + (longest(n.topic || c.subject) * 0.76).toFixed(2) + '">' + bezSierotek(esc(n.topic || c.subject)) + "</h1></div></div>" + (keys ? '<div class="ntk">' + keys + "</div>" : "");
    var html = (c.pane ? top : openBar() + band({ cls: "nta", over: who, html: top, right: c.sample || c.kind === "m" || c.kind === "d" ? "" : c.kind === "p" ? leaveKey(c) : '<button class="circ press" data-act="savenote" aria-label="Zapisz w Zeszytach">' + bmIcon(saved) + "</button>" }) + '<div class="ntp">') +
      brief + pair +
      '<div class="nb" id="nb" style="--k:' + ink + '"></div>' + nav2 +
      (c.kind === "m" && !c.pane && (c.subj || {}).id8 ? '<div class="npill"><a class="press" href="' + subHref(c, "fiszki") + '" data-link>' + I.cards + 'Fiszki</a><a class="press" href="' + subHref(c, "quiz") + '" data-link>' + I.quiz + 'Quiz</a><button class="press" data-pact="notepod" data-s="' + c.subj.id8 + '" data-n="' + n._id8 + '">' + POD.icon + "Odcinek</button></div>" : "") +
      '<div class="nfoot"><span>' + (c.kind === "m" ? "Twoja notatka z EduNote" : c.kind === "d" ? "Notatka z Duo" : c.sample ? "Przykładowa notatka" : "Link działa do " + until(c.expires_at)) + "</span>" + (c.sample || c.kind === "m" || c.kind === "d" ? "" : '<a href="/zglos/#n=' + esc(c.code) + '">Zgłoś treść</a>') + "</div>" +
      (c.pane ? "" : '</div><div class="ntc" style="' + fieldVars(c.place) + ";--duze:url(/app/m/duze-" + c.place + '.webp)"></div>');
    if (c.kind === "p") html += joinBar(c);
    var s = c.pane; if (s) s.innerHTML = html; else s = fieldScreen(c.place, "web kob ntw", html, dir);
    var nb = $("#nb", s), np = $(".npill", s), na = $(".ntk", s);
    if (np && na && window.IntersectionObserver) { np.classList.add("wait"); new IntersectionObserver(function (es) { np.classList.toggle("wait", es[0].isIntersecting); }).observe(na); }
    // treść notatki z aplikacji, bez streszczenia i bez dwóch pojęć, które są wyżej
    var body = Object.assign({}, co, { summary: "", concepts: (co.concepts || []).filter(function (k) { return concepts.indexOf(k) < 0; }) });
    fillBody(nb, body, { sample: c.sample });
  }
  function fillBody(nb, body, opts) {
    function put() { nb.innerHTML = ""; V.body(body, opts || {}).forEach(function (node) { if (node) nb.appendChild(node); }); }
    try { put(); if (V.needsMath(body) && !window.katex) V.loadMath().then(put); }
    catch (e) { nb.innerHTML = '<p class="mut">Nie udało się pokazać całej notatki.</p>'; }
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
    if (!cards.length) return lost("cards");
    var Q = cards.map(function (k) { return { q: k.front, a: k.back, from: k._from, s: k._s || c.subj }; });
    var total = Q.length, qi = 0, doneN = 0, first = 0, answered = false, was = null;
    // pole w kolorze przedmiotu z licznikiem, a na nim jedna biała kartka: najpierw pytanie, potem odpowiedź
    var s = fieldScreen(c.place, "web kol fis", openBar() +
      '<header class="fih"><div class="bnt"><button class="circ press" data-back aria-label="Zamknij">' + I.close + '</button><span class="bns" id="sSubj">' + esc(c.subject) + '</span><span class="bnr" id="sTitle"></span></div>' +
      '<div class="fin"><span class="d" id="sNo"></span><span id="sOf"></span></div>' + HEAD + "</header>" +
      '<div class="fik"><div class="seg2" id="sProg"></div><div id="sBody" class="fib"></div></div>', dir || "up");
    function prog(end) {
      $("#sProg", s).innerHTML = total <= 30 ? Array.from({ length: total }, function (_, j) { return '<i class="' + (end || j < doneN ? "f" : j === doneN ? "c" : "") + '"></i>'; }).join("") : '<b style="width:' + Math.max(2, Math.round((end ? total : doneN) * 100 / total)) + '%"></b>';
      var no = end ? total : Math.min(doneN + 1, total);
      $("#sNo", s).textContent = no;
      $("#sOf", s).textContent = "z " + plural(total, "fiszki", "fiszek", "fiszek");
      $("#sTitle", s).textContent = end ? "Gotowe" : no + " z " + total;
    }
    function show() {
      answered = false;
      var it = Q[qi], B = $("#sBody", s);
      if (!it) return end();
      prog();
      // powtórka z kilku przedmiotów: pole i nazwa idą za fiszką
      if (!c.subj && it.s && it.s.name && it.s !== was) { was = it.s; paint(it.s.place); $("#sSubj", s).textContent = it.s.name; }
      var src = it.from && (c.kind === "p" || c.kind === "m") ? '<a class="jln" href="' + noteHref(c, it.from, it.s) + '" data-link>Pokaż w notatce</a>' : "";
      B.innerHTML = '<div class="fi" id="qc"><h2 class="d' + (String(it.q).length > 46 ? " ln" : "") + '" style="--w:' + (longest(it.q) * 0.76).toFixed(2) + '">' + bezSierotek(esc(it.q)) + "</h2>" + (it.again ? '<span class="fiw">Wraca</span>' : "") +
        '<div class="fia"><p' + (String(it.a).length > 170 ? ' class="ln"' : "") + ">" + bezSierotek(esc(it.a)) + "</p>" + src + "</div></div>" +
        '<div class="fif"><button class="jkey ink full" id="fshow">Pokaż odpowiedź</button>' +
        '<div class="rr2 wait" id="rate"><button class="press" data-r="1"><b>Nie pamiętam</b><span>za chwilę</span></button><button class="press" data-r="2"><b>Z trudem</b><span>jutro</span></button><button class="jkey ink" data-r="3"><b>Pamiętam</b><span>za 4 dni</span></button></div></div>';
      $("#fshow", s).onclick = function () { $("#qc", s).classList.add("open"); this.remove(); $("#rate", s).classList.remove("wait"); };
      $$("#rate button", s).forEach(function (b) {
        b.onclick = function () {
          if (answered) return; answered = true;
          var r = +b.dataset.r;
          dueSave(c.code + ":" + it.q, r);
          if (r === 1) Q.splice(Math.min(qi + 3, Q.length), 0, Object.assign({}, it, { again: 1 }));
          else { doneN++; if (!it.again) first++; }
          var qc = $("#qc", s);
          if (qc && !SHOT) { qc.classList.add("out"); setTimeout(function () { qi++; show(); window.scrollTo(0, 0); }, 180); } else { qi++; show(); }
        };
      });
    }
    function end() {
      prog(true);
      s.classList.add("done");
      $("#sBody", s).innerHTML = '<div class="fi open"><h2 class="d big">' + (first === total ? "Umiesz wszystkie" : "Powtórzone") + '</h2><p class="fie">' + first + " od razu" + (total > first ? ", " + (total - first) + " po powtórce" : "") + "</p></div>" +
        '<div class="fif">' + studyEnd("Wróć do notatek") + "</div>";
    }
    show();
  }
  // koniec fiszek i pytań: w aplikacji „Gotowe”, w przeglądarce droga na ekran telefonu
  function studyEnd(back) {
    return standalone() || signedIn() ? '<button class="jkey ink full" data-back>Gotowe</button>' : '<button class="jkey ink full" data-act="install">' + instLabel() + '</button><button class="skip" data-back>' + back + "</button>";
  }

  // ---------- „Sprawdź się” ----------
  function quizScreen(c, items, dir) {
    items = (items || []).filter(function (q) { return q && q.prompt && q.options && q.options.length; }).slice(0, 10);
    if (!items.length) return lost("quiz");
    var zi = 0, good = 0, res = [];
    var s = fieldScreen(c.place, "web kob qzs", openBar() +
      band({ close: true, over: c.note && c.note.topic ? esc(c.subject) : "Sprawdź się", right: '<b class="bnr" id="qn"></b>', title: c.note && c.note.topic || c.subject, html: '<div class="kolka" id="qprog"></div>' }) +
      '<div class="qz"><h2 id="qq"></h2><div class="odp" id="qo"></div><div id="qw"></div><button class="jkey ink" id="qnext" style="display:none">Dalej</button></div>', dir || "up");
    function dots() { $("#qprog", s).innerHTML = items.map(function (_, j) { return '<i class="' + (res[j] === 1 ? "f" : res[j] === 0 ? "z" : j === zi ? "c" : "") + '"></i>'; }).join(""); }
    function show() {
      var q = items[zi];
      $("#qn", s).textContent = (zi + 1) + " z " + items.length;
      dots();
      var qt = ST.tidy(q.prompt); $("#qq", s).textContent = qt; $("#qq", s).className = qt.length > 110 ? "ln" : "";
      $("#qw", s).innerHTML = ""; $("#qnext", s).style.display = "none";
      var opts = V.shuffle(q.options.slice()), right = V.fold(q.answer), dn = false;
      $("#qo", s).className = "odp" + (opts.every(function (o) { return String(o).length < 15; }) ? " kr" : "");
      $("#qo", s).innerHTML = opts.map(function (o, j) { return '<button class="press" data-o="' + j + '"><span>' + esc(o) + '</span><i class="mk"></i></button>'; }).join("");
      $$("#qo button", s).forEach(function (b) {
        b.onclick = function () {
          if (dn) return; dn = true;
          var j = +b.dataset.o, ok = V.fold(opts[j]) === right;
          $("#qo", s).classList.add("dn");
          $$("#qo button", s).forEach(function (x, k) { if (V.fold(opts[k]) === right) x.classList.add("ok"); });
          if (ok) good++; else b.classList.add("bad");
          res[zi] = ok ? 1 : 0; dots();
          $("#qw", s).innerHTML = '<div class="czemu"><b class="d">' + (ok ? "Dobrze" : "Nie tym razem") + "</b>" + (q.explanation ? "<p>" + esc(ST.tidy(q.explanation)) + "</p>" : "") + "</div>";
          var n = $("#qnext", s); n.textContent = zi < items.length - 1 ? "Dalej" : "Wynik"; n.style.display = "";
          if (!SHOT && n.getBoundingClientRect().bottom > window.innerHeight) n.scrollIntoView({ block: "end", behavior: "smooth" });
        };
      });
    }
    $("#qnext", s).onclick = function () { if (zi < items.length - 1) { zi++; show(); window.scrollTo(0, 0); } else end(); };
    function end() {
      $("#qn", s).textContent = "Wynik";
      $(".qz", s).innerHTML = '<div class="wyn"><span class="d">' + good + '</span><span class="d">z ' + items.length + "</span></div><p>" + (good === items.length ? "Wszystko dobrze" : plural(items.length - good, "pytanie", "pytania", "pytań") + " do powtórki") + "</p>" +
        studyEnd("Wróć do notatki").replace(/ full"/, '"');
      window.scrollTo(0, 0);
    }
    show();
  }

  // ---------- instalacja na ekranie początkowym ----------
  // komputer z myszą: „dodaj do ekranu” nic by tam nie dało, więc przycisk przenosi naukę na telefon kodem QR
  function desk() { return !IOS && !ANDROID && window.matchMedia("(hover:hover) and (pointer:fine)").matches; }
  function instLabel() { return desk() ? "Ucz się na telefonie" : "Dodaj EduNote do ekranu"; }
  function installSheet() {
    if (desk()) {
      sheet('<h2 class="d">EduNote na telefonie</h2><p class="mut" style="margin-top:8px">Zeskanuj kod aparatem, a otworzy się edunote.pl.</p><img src="/app/m/qr.svg" alt="Kod QR do edunote.pl" width="190" height="190" style="display:block;margin:22px auto">' +
        '<button class="jkey ink full" data-act="closesheet">Gotowe</button>');
      return;
    }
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
        '<button class="jkey ink full" data-act="closesheet" style="margin-top:20px">Rozumiem</button>');
      return;
    }
    sheet('<h2 class="d">Zainstaluj EduNote</h2><p class="mut" style="margin-top:8px">Działa jak aplikacja, bez sklepu.</p>' +
      ('<div class="ist"><span class="ic">' + I.dotsV + "</span><span>Stuknij <b>⋮</b> w rogu przeglądarki</span></div>" +
          '<div class="ist"><span class="ic">' + I.plus + "</span><span>Wybierz <b>Zainstaluj aplikację</b> albo <b>Dodaj do ekranu głównego</b></span></div>") +
      '<button class="jkey ink full" data-act="closesheet" style="margin-top:20px">Rozumiem</button>');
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
      '<button class="jkey ink full" data-act="copylink" style="margin-top:20px">Skopiuj link</button><button class="skip" data-act="closesheet">Zostaję tutaj</button>');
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
  function inDays(n) { return n <= 0 ? "dziś" : n === 1 ? "jutro" : "za " + n + "\u00a0dni"; }
  function typeKey(t) {
    t = String(t || "").toLowerCase();
    if (/wyk/.test(t)) return "wykład"; if (/ćw|cw|konw/.test(t)) return "ćwiczenia"; if (/lab/.test(t)) return "laboratorium"; if (/lekt/.test(t)) return "lektorat"; if (/sem/.test(t)) return "seminarium";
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
      s.cards.push({ front: String(c.front).replace(/\{\{c\d+::([^}:]*)(::[^}]*)?\}\}/g, "$1"), back: c.back, due: due ? due.getTime() : 0, isDue: !due || due.getTime() <= now + 864e5 / 2, from: c.sourceNoteID, lapses: c.lapses || 0 });
    });
    var exams = Object.keys(m.exams).map(function (id) { var e = m.exams[id], dt = SY.date(e.date); return { id: e.id, title: String(e.title || "Kolokwium").trim(), subject: byId[e.subjectID], date: dt, noteIDs: (e.noteIDs || []).map(function (x) { return String(x).toLowerCase(); }) }; })
      .filter(function (e) { return e.subject && e.date && daysTo(e.date) >= 0; }).sort(function (x, y) { return x.date - y.date; });
    var slots = Object.keys(m.slots).map(function (id) { var x = m.slots[id]; return Object.assign({}, x, { subject: byId[x.subjectID] }); }).filter(function (x) { return x.subject; });
    // wszystkie terminy, także minione: części płyty w Podcastach („Część 1 · do kolokwium …”)
    var allExams = Object.keys(m.exams).map(function (id) { var e = m.exams[id], dt = SY.date(e.date); return { id: e.id, title: String(e.title || "Kolokwium").trim(), subject: byId[e.subjectID], date: dt }; })
      .filter(function (e) { return e.subject && e.date; });
    // filmy z YouTube (materiał „Film”): wklejone tutaj czekają na Maca/iPada, potem mają notatkę w zeszycie
    var noteAt = {};
    out.forEach(function (s) { s.notes.forEach(function (n) { noteAt[String(n.id).toLowerCase()] = { s: s, n: n }; }); });
    var films = Object.keys(m.materials).map(function (id) { var x = m.materials[id]; return x && x.kindRaw === "video" ? x : null; }).filter(Boolean)
      .map(function (x) { var at = SY.date(x.addedAt); return { title: String(x.fileName || "Film z YouTube"), url: x.sourceURL || "", waiting: x.matchRaw === YT_MARK, problem: x.matchReason || "", at: at ? at.getTime() : 0, note: x.noteID ? noteAt[String(x.noteID).toLowerCase()] : null }; })
      .sort(function (a, b) { return b.at - a.at; });
    return { subjects: out, byId: byId, exams: exams, allExams: allExams, slots: slots, parity: m.prefs[PREF_PARITY] || null, name: m.personName || "",
      podGroups: m.prefs[POD.topicsPref] || null, podSplits: m.prefs[POD.splitsPref] || null, films: films };
  }
  // najbliższe kolokwium z tego przedmiotu, ciemna karta jak w Nauce
  // najbliższe kolokwium na polu zeszytu; w otwartym zeszycie wypukły jest przycisk notatki obok
  function myExam(c, href, book) {
    var ex = ME.m && ME.m.exams.filter(function (e) { return e.subject === c.subj; })[0];
    if (!ex) return "";
    return '<div class="jex"><b class="d">' + esc(ex.title) + " " + inDays(daysTo(ex.date)) + "</b><span>" + capital(dayLong(isoDay(ex.date))).replace(",", "") + '</span><a class="' + (book ? "pill dbf press" : "jkey pap") + '" href="' + (href || c.base + "/fiszki") + '" data-link>Ucz się</a></div>';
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
    return slotsFilter(ME.m.slots, day, ME.m.parity);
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
  TABS.push(["podcasty", "Podcasty", POD.icon]);
  var tabsEl = null;
  function tabBar(on) {
    var w = wide();
    if (w) on = tabOf(parse(location));
    if (!tabsEl) {
      tabsEl = document.createElement("nav");
      tabsEl.className = "tabs"; tabsEl.setAttribute("aria-label", "Karty");
      tabsEl.innerHTML = '<span class="capsule"></span>' + TABS.map(function (t) { return '<a href="/zeszyty/' + (t[0] === "zeszyty" ? "" : "#" + t[0]) + '" data-link data-dir="tab" data-tab="' + t[0] + '">' + t[2] + t[1] + "</a>"; }).join("");
      document.body.appendChild(tabsEl);
    }
    tabsEl.classList.toggle("on", !!on);
    document.body.classList.toggle("has-tabs", !!on && !w);
    if (!on) return;
    var b = tabsEl.querySelector('[data-tab="' + on + '"]'), cap = tabsEl.querySelector(".capsule");
    $$("a", tabsEl).forEach(function (x) { x.classList.toggle("on", x === b); });
    cap.style.opacity = b ? 1 : 0;
    if (b) requestAnimationFrame(function () { cap.style.left = b.offsetLeft + "px"; cap.style.width = b.offsetWidth + "px"; });
  }
  var SEARCH = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="#2A2A22" stroke-width="2.4" stroke-linecap="round"><circle cx="7.8" cy="7.8" r="5.3"/><path d="M11.8 11.8l4 4"/></svg>';
  function tabTop() {
    var who = AU && AU.peek();
    return '<div class="top tt"><img src="/app/m/logo-kos.svg" alt="EduNote" style="height:30px"><span style="display:flex;gap:10px">' +
      (who ? '<a class="circ press" href="/zeszyty/#szukaj" data-link aria-label="Szukaj">' + SEARCH + "</a>" : "") +
      (who ? '<a class="ja press" href="/zeszyty/#ja" data-link aria-label="Twoje konto">' + meMark(who, 46) + "</a>" : (standalone() ? "" : '<a class="pill w sm press" href="/" data-link>O EduNote</a>')) + "</span></div>";
  }
  function h1(t, sub) { return '<h1 class="d h1t">' + t + "</h1>" + (sub ? '<div class="mut small" style="margin-top:6px">' + sub + "</div>" : ""); }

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
      if (r.tab === "podcasty") return POD.tab(m, tdir);
      return myShelf(m, tdir);
    }).catch(function () { lost("net"); });
  }

  // zapisane profile ludzi z roku: w Duo (osoby), nie w Zeszytach
  function savedPeople() {
    return lib().items.filter(function (it) { return !it.hidden && it.kind === "u"; }).map(function (it) {
      var n = it.nickname || it.subject || "?";
      return '<a class="pp press" href="/u/#' + esc(it.code) + '" data-link><span class="av">' + mono(n, 56) + "</span><span>" + esc(String(n).split(" ")[0]) + "</span></a>";
    }).join("");
  }
  // osobna półka „Ludzie z roku” pod zeszytami (profil to osoba, nie zeszyt)
  function peopleSection() { var p = savedPeople(); return p ? '<div class="sec"><h2 class="d">Ludzie z roku</h2></div><div class="ppl">' + p + "</div>" : ""; }
  // gość: Dziś, Nauka i Duo pokazują, co da logowanie (jedno zdanie) i od razu przyciski
  function loginCard(tab, dir) {
    var t = { dzis: ["Dziś", "Twoje zajęcia, kolokwia i fiszki na dziś"], nauka: ["Nauka", "Fiszki i zaliczenia z Twoich notatek"], duo: ["Duo", "Notatki osób, z którymi się uczysz"] }[tab] || ["Zeszyty", ""];
    var ppl = tab === "duo" ? savedPeople() : "";
    // pole z tytułem i rysunkiem, obok biała kartka z logowaniem
    fieldScreen(tab === "duo" ? "wenecja" : "paris", "kol nau gosc" + (tab === "nauka" ? "" : " mia"), tabTop() + '<div class="nk"><div class="nka"><h1 class="d">' + t[0] + '</h1><p class="nks">' + t[1] + '</p><div class="nkk"><span></span>' + (tab === "nauka" ? HEAD : "") + '</div></div><div class="nkp"><div><h2 class="d">Zaloguj się</h2><div class="lcard">' + loginButtons() + "</div></div>" + (ppl ? '<div><h2 class="d">Zapisane osoby</h2><div class="ppl">' + ppl + "</div></div>" : "") + "</div></div>", dir);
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
  function loginScreen(dir, kind) {
    tabBar(null);
    if (signedIn()) { replaceTo("/zeszyty/", "fade"); return; }
    var T = { gate: ["Załóż konto,<br>czytaj dalej", "Te notatki zostaną z Tobą na telefonie, iPadzie i Macu."], gateS: ["Załóż konto,<br>ucz się dalej", "Fiszki same wrócą, kiedy przyjdzie pora."], join: ["Załóż konto<br>i dołącz", joinSub()] }[kind] || ["Zaloguj się,<br>ucz się dalej", "Twoje zeszyty z Maca i iPada, fiszki i Duo na telefonie."];
    var js = kind === "join" && joinData(), jp = js && placeOf(js);
    screen("lgs" + (jp ? " jlg" : ""), '<div class="lg"' + (jp ? ' style="' + fieldVars(jp) + '"' : "") + '><div class="top pad"><button class="circ press" data-back aria-label="Zamknij">' + I.close + '</button><span></span><span style="width:44px"></span></div>' +
      '<div class="lgc pad"><div class="lgmark"><img src="/app/m/logo-kos.svg" alt="EduNote"></div><h1 class="d lgh">' + T[0] + '</h1><p class="mut lgp">' + T[1] + "</p>" +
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
    var back = ""; try { back = localStorage.getItem(AFTER_KEY) || ""; localStorage.removeItem(AFTER_KEY); } catch (e) {}
    if (outside(back)) { location.replace(back); return; }
    libDone = false;
    if (!joinWant()) toast(back ? "Zalogowano." : "Zalogowano. Wczytuję Twoje zeszyty…");
    replaceTo(back || "/zeszyty/", "fade");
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
      return '<a class="press" href="' + href + '" data-link>' + (it.kind === "u" ? '<div class="cv" style="--s:.64;--k:#2A2A22;display:grid;place-items:center">' + mono(subject, 80) + "</div>" : cover(subject, place, 0.64, it.kind === "p" ? it.lessons : 0)) +
        '<div class="cnt"' + (it.kind === "p" ? ' data-news="' + esc(it.code) + '" data-had="' + (it.lessons || 0) + '"' : "") + ">" + esc(it.kind === "u" ? "profil" : it.author ? "od: " + it.author : it.topic || "") + "</div></a>";
    }).join("");
    screen("pad shelf", tabTop() + h1("Zeszyty") +
      (subs.length ? '<div class="grid2 mine">' + subs.map(function (s) {
        return '<a class="press" href="/zeszyty/#z/' + s.id8 + '" data-link data-sid="' + esc(String(s.id).toLowerCase()) + '">' + cover(s.name, s.place, 0.7, s.notes.length) + '<div class="cnt"></div></a>';
      }).join("") + "</div>"
        : '<section class="zpole" style="' + fieldVars("athens") + '"><h2 class="d">Zanotuj zajęcia, a&nbsp;zeszyty założą się same</h2><p>W EduNote na Macu albo iPadzie. Tu przyjdą gotowe.</p>' +
          (MACISH ? '<a class="jkey pap" href="' + APP_STORE + '" data-act="getapp">Pobierz EduNote</a>' : '<a class="jkey pap" href="/n/#przyklad" data-link>Zobacz przykładową notatkę</a>') + "</section>") +
      (friends ? '<div class="sec"><h2 class="d">Od znajomych</h2></div><div class="car">' + friends + "</div>" : "") + peopleSection(), dir);
    duoBadges(); shelfNews();
    if (!libDone) { libDone = true; var shelf = current; libSync().then(function (ch) { if (ch && current === shelf) render(null, window.scrollY); }); }
  }
  // „2 nowe” pod zeszytem z linku: ile zajęć doszło, odkąd go otwierałem. Pytanie nie podbija wyświetleń u autora;
  // bez migracji 20261223020000 serwer odpowie błędem i pod okładką zostaje samo imię.
  function shelfNews() {
    var rows = $$("[data-news]"); if (!rows.length) return;
    fetch(SUPABASE + "/rest/v1/rpc/get_shared_subjects_news", { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_codes: rows.map(function (x) { return x.dataset.news; }) }) })
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (news) {
        rows.forEach(function (x) {
          var n = news && news[x.dataset.news], had = +x.dataset.had, more = n && had ? n.notes - had : 0;
          if (more > 0) { var b = document.createElement("b"); b.className = "newsb"; b.textContent = plural(more, "nowa", "nowe", "nowych"); x.appendChild(b); }
        });
      }).catch(function () {});
  }
  // pod okładką mojego zeszytu: imię osoby z Duo i ile ma notatek z tego przedmiotu
  function duoBadges() {
    if (!signedIn()) return;
    duoData().then(function (du) {
      var by = {};
      du.notes.forEach(function (n) { if (!n.my_subject_id) return; var k = String(n.my_subject_id).toLowerCase(); (by[k] = by[k] || { n: 0, who: n.owner_name }).n++; });
      $$(".grid2.mine a[data-sid]").forEach(function (a) {
        var b = by[a.getAttribute("data-sid")], ct = a.querySelector(".cnt");
        if (!b || !ct || ct.querySelector(".dchip")) return;
        ct.insertAdjacentHTML("beforeend", '<span class="dchip">' + esc(String(b.who || "Duo").split(" ")[0]) + ": " + plural(b.n, "notatka", "notatki", "notatek") + "</span>");
      });
    }).catch(function () {});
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
      if (r.sub === "trener") return trainerScreen(ctx, m, dir);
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
  // ---------- film z YouTube: link → notatka (robi ją Mac albo iPad z EduNote, EduNote/Services/WebVideoInbox.swift) ----------
  // Przeglądarka nie może pytać YouTube o napisy, więc strona zapisuje w synchronizacji sam link jako materiał „Film”
  // ze znacznikiem YT_MARK, a pierwsze urządzenie z aplikacją bierze napisy, przypisuje film do zajęć i robi notatkę.
  var YT_MARK = "web";
  function ytId(text) {
    var t = String(text || "").trim(); if (!/^https?:\/\//i.test(t)) t = "https://" + t;
    var u; try { u = new URL(t); } catch (e) { return null; }
    var host = u.hostname.toLowerCase().replace(/^(www\.|m\.|music\.)/, ""), parts = u.pathname.split("/").filter(Boolean), id = null;
    if (host === "youtu.be") id = parts[0];
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (parts[0] === "watch" || !parts.length) id = u.searchParams.get("v");
      else if (parts.length >= 2 && ["shorts", "embed", "live", "v", "e"].indexOf(parts[0]) >= 0) id = parts[1];
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }
  // dodawanie czeka na aplikację 1.2.1 w App Store (Marcin 22.12.2026): starsza nie zrobi notatki z filmu; wtedy YT_ADD = true
  var YT_ADD = false;
  function filmsSection(m) {
    var rows = (m.films || []).slice(0, 4).map(function (f) {
      var href = f.note ? "/zeszyty/#z/" + f.note.s.id8 + "/n/" + f.note.n._id8 : "";
      var line = f.note ? esc(f.note.s.name) : f.waiting ? "czeka na Maca albo iPada" : f.problem ? esc(f.problem) : "notatka się pisze";
      var inner = '<span class="tile">' + I.play + '</span><span style="flex:1;min-width:0"><b>' + esc(f.title) + '</b><div class="s">' + line + "</div></span>" + (href ? I.chev : "");
      return href ? '<a class="fr press" href="' + href + '" data-link>' + inner + "</a>" : '<div class="fr">' + inner + "</div>";
    }).join("");
    if (!YT_ADD) return rows ? '<div class="sec"><h2 class="d">Filmy z YouTube</h2></div>' + rows : "";
    return '<div class="sec"><h2 class="d">Filmy z YouTube</h2></div>' + rows +
      '<button class="pill w full press" data-act="ytsheet" style="margin-top:14px">Dodaj film z YouTube</button>';
  }
  function ytSheet() {
    sheet('<h3 class="d">Film z YouTube</h3>' +
      '<label class="ef"><span>Link do filmu</span><input id="ytLink" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://youtu.be/…"></label>' +
      '<p class="mut small" id="ytBad" style="margin-top:8px;display:none;color:#B4432E">To nie jest link do filmu z YouTube.</p>' +
      '<button class="jkey ink full" data-act="ytadd" style="margin-top:18px">Dodaj</button>');
    var i = $("#ytLink");
    if (i) i.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); ytAdd(); } });
    setTimeout(function () { if (i) i.focus(); }, 300);
  }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID().toUpperCase();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); }).toUpperCase();
  }
  // rekord synchronizacji jak SyncPayload.Material w EduNote/Services/Sync/SyncRecords.swift (daty: sekundy od 1.01.2001)
  function ytRecord(id) {
    var now = Date.now(), since2001 = (now - Date.UTC(2001, 0, 1)) / 1000;
    return { entity: "material", id: uuid(), modified_ms: now, deleted: false, blobs: [], payload: {
      noteID: null, fileName: "Film z YouTube", kindRaw: "video", file: null, fileSkipped: false, byteCount: 0, pageCount: 0, text: "",
      senderName: "", senderEmail: "", sentAt: null, emailSubject: "", addedAt: since2001, matchRaw: YT_MARK, alternatives: [],
      matchReason: "", isShared: false, contentHash: "", outline: [], sourceURL: "https://www.youtube.com/watch?v=" + id, linkExpiresAt: null, linkProblem: "" } };
  }
  function ytAdd() {
    var input = $("#ytLink"), id = ytId(input ? input.value : "");
    if (!id) { var bad = $("#ytBad"); if (bad) bad.style.display = "block"; return; }
    if (ME.m && (ME.m.films || []).some(function (f) { return ytId(f.url) === id; })) { sheet(null); toast("Ten film już jest w EduNote"); return; }
    var rec = ytRecord(id);
    AU.client().rpc("sync_push", { p_device: "web", p_records: [rec] }).then(function (r) {
      if (r && r.error) throw r.error;
      sheet(null); toast("Notatkę zrobi Twój Mac albo iPad");
      if (ME.m) { ME.m.films = [{ title: "Film z YouTube", url: rec.payload.sourceURL, waiting: true, problem: "", at: Date.now(), note: null }].concat(ME.m.films || []); render(null, window.scrollY); }
      ME.pulled = false; setTimeout(refresh, 1500);
    }).catch(function () { toast("Nie udało się dodać filmu"); });
  }

  // Dzień w pasach, jak na iPadzie (wybór Marcina 23.12.2026, EduNote/Features/Today/DayBands.swift): każde zajęcia to pas w kolorze
  // swojego miasta, a szeroki pas to najważniejsza rzecz teraz. Na szerokim ekranie pasy stoją obok siebie, na telefonie leżą jeden pod drugim.
  // Prawy brzeg wysokich budynków z lewej strony rysunku i rzeczy, których wygaszenie nie przetnie w połowie (CityField.swift):
  var TOWERS = { paris: .165, gct: .165, london: .175, giza: .175, athens: .18, warszawa: .18, wenecja: .18, rome: .19, gdansk: .19, kioto: .19, wawel: .195 };
  var LANDMARK = { paris: .775, giza: .81, wenecja: .81, athens: .82, kioto: .82, gdansk: .83, rome: .83, warszawa: .83, london: .835, wawel: .835, gct: .865 };
  var WHOLE = { giza: [.56, .785], gdansk: [.685, .775], london: [.68, .765], rome: [.69, .81], paris: [.435, .54] };
  function bandVars(place) {
    function fade(a, b) { var w = WHOLE[place]; return w && b > w[0] && a < w[1] ? [w[1], w[1] + .06] : [a, b]; }
    function pc(x) { return (x * 100).toFixed(1) + "%"; }
    var row = fade(.24, .46), tel = fade(.65, .78);
    return fieldVars(place) + ";--duze:url(/app/m/duze-" + place + ".webp);--lt:" + pc(TOWERS[place]) + ";--lm:" + (1 - LANDMARK[place]).toFixed(3) + ";--ra:" + pc(row[0]) + ";--rb:" + pc(row[1]) + ";--ta:" + pc(tel[0]) + ";--tb:" + pc(tel[1]);
  }
  // notatka z tych zajęć: po wpisie planu, a bez niego po godzinie albo rodzaju tego samego dnia
  function noteOf(x, iso) {
    var l = x.subject.notes.filter(function (n) { return n.lesson_date === iso; }), id = String(x.id || "").toLowerCase(), t = typeKey(x.lessonType);
    return l.filter(function (n) { return String(n.raw.slotID || "").toLowerCase() === id; })[0] ||
      l.filter(function (n) { return !n.raw.slotID && (Math.abs((n.raw.startMinute || 0) - x.startMinute) < 60 || (n.type && n.type === t)); })[0] || null;
  }
  function nextDay(x) { var n = daysTo(x); return n === 1 ? "Jutro" : n === 7 ? "Za tydzień" : capital(WDAY[x.getDay()]); }
  function capital(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function bookOf(s) { return "/zeszyty/#z/" + s.id8; }
  function readLabel(n) { return "Czytaj " + typeOf(n.type)[2].toLowerCase() + " " + n._no; }
  function todayHero(m, now, mins, today, next, upcoming, upDay, ex) {
    function keys(s, n) {
      if (!n) return '<a class="jkey pap" href="' + bookOf(s) + '" data-link>Otwórz zeszyt</a>';
      var pc = cardsFor(s, n).length, at = bookOf(s) + "/n/" + n._id8;
      return '<a class="jkey pap" href="' + at + '" data-link>' + esc(readLabel(n)) + "</a>" + (pc ? '<a class="pill dbf press" href="' + at + '/fiszki" data-link>' + I.cards + plural(pc, "fiszka", "fiszki", "fiszek") + "</a>" : "");
    }
    var kind = function (x) { var t = typeOf(typeKey(x.lessonType)); return t[0] !== "inne" ? t[2] : x.lessonType || ""; };
    if (next) {
      var left = next.startMinute - mins, mine = noteOf(next, isoDay(now)), s = next.subject;
      var when = left > 90 ? kind(next) : left > 0 ? "Za " + plural(left, "minutę", "minuty", "minut") : "Jeszcze " + plural(next.endMinute - mins, "minuta", "minuty", "minut");
      return { place: s.place, time: hm(next.startMinute), over: [when, next.room].filter(Boolean).join(", "), title: s.name, href: bookOf(s),
        keys: mine ? '<a class="jkey pap" href="' + bookOf(s) + "/n/" + mine._id8 + '" data-link>Otwórz notatkę</a>' : keys(s, s.notes[0]) };
    }
    // po zajęciach tydzień przed kolokwium: kolokwium, a poza tym następne zajęcia
    if (ex && daysTo(ex.date) <= 7) {
      var scope = examScope(ex), cards = scopedCards(ex.subject, scope).length, last = scope[0] || ex.subject.notes[0];
      return { place: ex.subject.place, over: ex.title + " " + inDays(daysTo(ex.date)) + ", " + dayLong(isoDay(ex.date)).replace(",", ""), title: ex.subject.name, href: bookOf(ex.subject), exam: true,
        keys: cards ? '<a class="jkey pap" href="' + bookOf(ex.subject) + '/kolos" data-link>Ucz się</a>' + (last ? '<a class="pill dbf press" href="' + bookOf(ex.subject) + "/n/" + last._id8 + '" data-link>' + esc(readLabel(last)) + "</a>" : "") : keys(ex.subject, last) };
    }
    if (upcoming) {
      var us = upcoming.subject;
      return { place: us.place, over: [nextDay(upDay) + ", " + hm(upcoming.startMinute), upcoming.room].filter(Boolean).join(", "), title: us.name, href: bookOf(us), next: true, keys: keys(us, us.notes[0]) };
    }
    var fresh = null;
    m.subjects.forEach(function (x) { if (x.notes[0] && (!fresh || x.notes[0].at > fresh.notes[0].at)) fresh = x; });
    if (fresh) return { place: fresh.place, over: "Ostatnia notatka", title: fresh.name, href: bookOf(fresh), last: fresh.notes[0], keys: keys(fresh, fresh.notes[0]) };
    return { place: "athens", over: "Bez zajęć w planie", title: "Tu będzie Twój\u00a0dzień", keys: '<a class="jkey pap" href="/n/#przyklad" data-link>Zobacz przykładową notatkę</a>' };
  }
  var bandPale = {}; // zajęcia widziane w tej karcie bez notatki: gdy notatka dojdzie, kolor zalewa pas od dołu
  function dzisScreen(m, dir) {
    var now = new Date(), mins = now.getHours() * 60 + now.getMinutes(), iso = isoDay(now);
    var today = slotsOn(now), ex = m.exams[0];
    var next = today.filter(function (x) { return x.endMinute > mins; })[0];
    var upcoming = null, upDay = null;
    for (var i = 1; i < 8 && !upcoming; i++) { var d2 = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), l = slotsOn(d2); if (l.length) { upcoming = l[0]; upDay = d2; } }
    var hero = todayHero(m, now, mins, today, next, upcoming, upDay, ex);

    var main = '<section class="db main' + (hero.title.length > 15 ? " dwa" : "") + (hero.title.length > 30 ? " long" : "") + '" style="' + bandVars(hero.place) + ";--w:" + (longest(hero.title) * 0.84).toFixed(2) + '"><div class="dbi">' +
      '<div class="dbt">' + (hero.time ? '<span class="d">' + hero.time + "</span>" : "") + "<span>" + esc(hero.over) + "</span></div>" +
      '<h1 class="d">' + (hero.href ? '<a href="' + hero.href + '" data-link>' + bezSierotek(esc(hero.title)) + "</a>" : esc(hero.title)) + '</h1><div class="dbk">' + hero.keys + "</div></div></section>";
    var side = today.map(function (x) {
      if (x === next) return main;
      var done = x.endMinute <= mins, n = noteOf(x, iso), pale = done && !n, key = iso + x.id, flood = n && bandPale[key];
      if (pale) bandPale[key] = 1; else delete bandPale[key];
      var t = typeOf(typeKey(x.lessonType)), line = n ? n.topic || t[2] : done ? "Bez notatki" : [t[0] !== "inne" ? t[2] : x.lessonType, x.room].filter(Boolean).join(", ");
      return '<a class="db' + (done ? " past" : "") + (pale ? " pale" : "") + (flood ? " flood" : "") + '" style="' + bandVars(x.subject.place) + '" href="' + bookOf(x.subject) + (n ? "/n/" + n._id8 : "") + '" data-link><span class="dbi"><span class="d dbh">' + hm(x.startMinute) + '</span><span class="dbn"><b class="d">' + bezSierotek(esc(x.subject.name)) + "</b><span>" + esc(line) + "</span></span>" +
        (n ? '<span class="pill dbf">Otwórz</span>' : "") + '<span class="dbc">' + I.chev + "</span></span></a>";
    });
    if (!next) side.push(main);
    var names = today.filter(function (x) { return x !== next; }).reduce(function (w, x) { return Math.max(w, longest(x.subject.name)); }, 8);

    // przed Tobą: najbliższe kolokwium z powtórką tylko z zakresu, dalsze terminy i następne zajęcia
    function row(mark, t, sub, right, href) {
      return '<a class="dzr press" href="' + href + '" data-link><span class="dzm">' + mark + '</span><span class="dzt"><b class="d">' + t + "</b><span>" + sub + "</span></span>" + right + "</a>";
    }
    function city(s) { return '<img src="/app/m/ikona-' + s.place + '.svg" width="38" height="38" alt="">'; }
    function go(t) { return '<span class="pill w">' + t + "</span>"; }
    var ahead = "";
    if (ex) {
      var scope = examScope(ex), cards = scopedCards(ex.subject, scope).length, at = bookOf(ex.subject);
      // gdy kolokwium jest w szerokim pasie, tu zostają zadania i odcinek
      ahead += (hero.exam ? (trainerRow(ex.subject, scope) ? row(city(ex.subject), "Zadania z liczeniem", esc(ex.subject.name) + ", z Twoich zajęć", go("Trenuj"), at + "/trener") : "") : row(FLAG, esc(ex.title) + " " + inDays(daysTo(ex.date)), esc(ex.subject.name) + ", " + dayLong(isoDay(ex.date)).replace(",", "") + (scope.length ? ", " + plural(scope.length, "notatka", "notatki", "notatek").replace(" ", "&nbsp;") + "&nbsp;w&nbsp;zakresie" : ""), go(cards ? "Ucz się" : "Otwórz"), at + (cards ? "/kolos" : ""))) +
        '<div class="dzq">' + (hero.exam ? "" : trainerRow(ex.subject, scope)) + '<span class="dpod-slot"></span></div>';
      m.exams.slice(1, 3).forEach(function (e) { ahead += row(FLAG, esc(e.title) + " " + inDays(daysTo(e.date)), esc(e.subject.name) + ", " + dayLong(isoDay(e.date)).replace(",", ""), I.chev, bookOf(e.subject)); });
    }
    if (upcoming && !hero.next) ahead += row(city(upcoming.subject), esc(upcoming.subject.name), nextDay(upDay) + ", " + hm(upcoming.startMinute) + (upcoming.room ? ", " + esc(upcoming.room) : ""), I.chev, bookOf(upcoming.subject));

    var recent = [];
    m.subjects.forEach(function (s) { s.notes.slice(0, 4).forEach(function (n) { if (n !== hero.last) recent.push({ s: s, n: n }); }); });
    recent.sort(function (a, b) { return b.n.at - a.n.at; });
    var rec = recent.slice(0, 3).map(function (x) {
      return row(city(x.s), esc(x.n.topic || typeOf(x.n.type)[2]), esc(x.s.name) + ", " + esc(typeOf(x.n.type)[2].toLowerCase() + " " + x.n._no), '<span class="dzw">' + esc(dayShort(x.n.lesson_date)) + "</span>", bookOf(x.s) + "/n/" + x.n._id8);
    }).join("");
    var films = filmsSection(m);
    function part(t, html) { return html ? '<div class="dzs"><h2 class="d">' + t + "</h2>" + html + "</div>" : ""; }
    var ds = screen("dzb", '<div class="dbs n' + side.length + '" style="--w:' + (names * 0.73).toFixed(2) + '">' + tabTop() + '<div class="dbr">' + side.join("") + "</div></div>" +
      '<div class="dzl"><div class="dzd"><h2 class="d">' + capital(DAYS[now.getDay()]) + ", <span>" + now.getDate() + "&nbsp;" + MONTHS[now.getMonth()] + '</span></h2><div class="dduo-slot"></div></div>' + part("Przed Tobą", ahead) + (rec || films ? "<div>" + part("Ostatnie notatki", rec) + films + "</div>" : "") + "</div>", dir);
    ds._min = now.getTime();
    // długi dzień nie mieści się w poziomie: z minionych widać tylko ostatnie
    var rl = $(".dbr", ds), mn = $(".main", rl), pv = mn.previousElementSibling;
    if (rl.scrollWidth > rl.clientWidth + 1 && pv) rl.scrollLeft = pv.offsetLeft;
    duoExamLine($(".dduo-slot", ds));
    if (ex) podRow(ds, examScope(ex));
  }
  var FLAG = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#2A2A22" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 13V3.5c4-1.8 7.5 2 12.5 0V13c-5 2-8.5-1.8-12.5 0" fill="#F2C12E"/><path d="M6 21V3.5"/></svg>';
  // „Za 7 minut” po powrocie do karty: Dziś rysuje się od nowa, gdy minęła choć minuta
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && current && current._min && Date.now() - current._min > 6e4) render(null, window.scrollY);
  });
  // Dziś: jedna cicha linijka o kolokwium kogoś z Duo w tym tygodniu, bez przycisku
  var WDAY = ["w niedzielę", "w poniedziałek", "we wtorek", "w środę", "w czwartek", "w piątek", "w sobotę"];
  function duoExamLine(slot) {
    if (!slot || !signedIn()) return;
    duoData().then(function (du) {
      return Promise.all(du.pairs.map(function (p) { return duoExams(String(p.partner_id)).then(function (l) { return l.map(function (e) { return { p: p, e: e }; }); }); }));
    }).then(function (all) {
      var best = null;
      [].concat.apply([], all).forEach(function (x) {
        var dt = typeof x.e.date === "number" ? SY.date(x.e.date) : d(String(x.e.date || "")), n = dt ? daysTo(dt) : -1;
        if (n >= 0 && n <= 7 && (!best || dt < best.dt)) best = { p: x.p, e: x.e, dt: dt, n: n };
      });
      if (!best || !slot.isConnected) return;
      var when = best.n === 0 ? "dziś" : best.n === 1 ? "jutro" : WDAY[best.dt.getDay()];
      slot.outerHTML = '<a class="dduo press" href="/zeszyty/#duo/o/' + esc(best.p.partner_id) + '" data-link><b>' + esc(String(best.p.name || "").split(" ")[0]) + "</b> ma " + esc(String(best.e.title || "kolokwium").toLowerCase()) + " · " + esc(best.e.subject_name || "") + ", " + when + "</a>";
    }).catch(function () {});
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
  // ---------- trener kolosa (15.12, jak ExamTrainer.swift w aplikacji) ----------
  // Jeden typ zadania z jednych zajęć: AI (ai-proxy, zadanie examTrainer) podaje tylko przepis (dane, rachunek w nazwach,
  // zestawy liczb, typowe błędy), a każdy wynik, każdą złą odpowiedź i „Jak to zrobić” liczy strona. Najpierw zadanie
  // z zajęć, potem przykłady: po błędzie łatwiejszy, błędny wraca 2 przykłady później, po 2 dobrych z rzędu jak na kolosie,
  // 5 dobrych z rzędu = opanowane. Przepisy i postęp w pamięci przeglądarki (jak trener.json na Macu i iPadzie).
  var TM = (function () {
    var NUM = /[−-]?\d{1,3}(?:[   ]\d{3})+(?:[.,]\d*)?|[−-]?\d+(?:[.,]\d*)?/;
    var NAME0 = /[\p{L}_]/u, NAME1 = /[\p{L}\p{N}\p{M}_']/u;
    function parse(text) {
      var tail = String(text == null ? "" : text).split("=").pop(), m = NUM.exec(tail);
      if (!m) return null;
      var v = parseFloat(m[0].replace(/[   ]/g, "").replace("−", "-").replace(",", "."));
      return isFinite(v) ? v : null;
    }
    // 2 miejsca, bez zbędnych zer, przecinek, wąska spacja w tysiącach od pięciu cyfr, minus „−” (LiveMath.formatNumber)
    function fmt(x, places) {
      if (!isFinite(x)) return "";
      places = places == null ? 2 : places;
      var a = Math.abs(x);
      if (a === 0) return "0";
      if (a < 0.5 * Math.pow(10, -places)) places = Math.min(10, Math.floor(-Math.log10(a)) + 2);
      var t = Number(Number(a.toPrecision(15)).toFixed(places)).toString();
      if (/e/.test(t)) t = Number(t).toFixed(places).replace(/\.?0+$/, "");
      if (t === "0") return "0";
      var p = t.split("."), int = p[0];
      if (int.length >= 5) int = int.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
      return (x < 0 ? "−" : "") + int + (p[1] ? "," + p[1] : "");
    }
    function isName(s) { s = String(s || ""); return !!s && s !== "π" && NAME0.test(s[0]) && Array.from(s).every(function (c) { return NAME1.test(c); }); }

    // działanie po polsku: „1 / (1 − MPC)”, „2·k”, „x²”, „√x”, „15%”, nazwy sklejone („ac” = a·c, gdy obie są znane)
    function tokens(src) {
      var out = [], i = 0, s = Array.from(String(src));
      while (i < s.length) {
        var c = s[i];
        if (/[\s  ]/.test(c)) { i++; continue; }
        if (/\d/.test(c) || (c === "," || c === ".") && /\d/.test(s[i + 1] || "")) {
          var j = i, txt = "";
          while (j < s.length && /[\d.,]/.test(s[j])) { txt += s[j]; j++; }
          // grupy tysięcy po wąskiej albo twardej spacji
          while (j + 3 < s.length + 1 && /[  ]/.test(s[j] || "") && /^\d{3}$/.test(s.slice(j + 1, j + 4).join("")) && !/\d/.test(s[j + 4] || "")) { txt += s.slice(j + 1, j + 4).join(""); j += 4; }
          txt = txt.replace(/,/g, ".");
          if ((txt.match(/\./g) || []).length > 1) return null;
          var v = parseFloat(txt);
          if (!isFinite(v)) return null;
          out.push({ t: "n", v: v }); i = j; continue;
        }
        if (NAME0.test(c) || c === "π") {
          var k = i, nm = "";
          while (k < s.length && (NAME1.test(s[k]) || k === i)) { nm += s[k]; k++; }
          out.push({ t: "id", v: nm }); i = k; continue;
        }
        var op = { "+": "+", "-": "-", "−": "-", "–": "-", "·": "*", "×": "*", "*": "*", "⋅": "*", "/": "/", ":": "/", "÷": "/", "^": "^", "(": "(", ")": ")", "[": "(", "]": ")", "²": "²", "³": "³", "√": "√", "%": "%" }[c];
        if (!op) return null;
        out.push({ t: op }); i++;
      }
      return out;
    }
    function evaluate(src, vars) {
      var tk = tokens(src);
      if (!tk || !tk.length) return null;
      var p = 0;
      function peek() { return tk[p]; }
      function lookup(n) { if (vars[n] != null) return vars[n]; if (n === "π") return Math.PI; return null; }
      // nazwa sklejona z kilku znanych: najdłuższa znana od lewej, z cofaniem
      function split(rest) {
        if (!rest.length) return [];
        var a = Array.from(rest);
        for (var L = a.length; L >= 1; L--) {
          var head = a.slice(0, L).join("");
          if (lookup(head) == null) continue;
          var tail = a.slice(L).join("");
          if (tail && !NAME0.test(tail[0])) continue;
          var more = split(tail);
          if (more) return [head].concat(more);
        }
        return null;
      }
      var FN = { sqrt: Math.sqrt, ln: Math.log, log: Math.log10, exp: Math.exp, abs: Math.abs };
      function primary() {
        var x = peek();
        if (!x) throw 0;
        if (x.t === "n") { p++; return x.v; }
        if (x.t === "(") { p++; var e = expr(); if (!peek() || peek().t !== ")") throw 0; p++; return e; }
        if (x.t === "√") { p++; return Math.sqrt(postfix()); }
        if (x.t === "id") {
          p++;
          if (FN[x.v] && peek() && peek().t === "(") { p++; var a = expr(); if (!peek() || peek().t !== ")") throw 0; p++; return FN[x.v](a); }
          var v = lookup(x.v);
          if (v != null) return v;
          var parts = split(x.v);
          if (!parts) throw 0;
          return parts.reduce(function (m, n) { return m * lookup(n); }, 1);
        }
        throw 0;
      }
      function postfix() {
        var v = primary();
        for (;;) {
          var x = peek();
          if (x && x.t === "²") { p++; v = v * v; } else if (x && x.t === "³") { p++; v = v * v * v; } else if (x && x.t === "%") { p++; v = v / 100; } else break;
        }
        return v;
      }
      function power() { var b = postfix(); if (peek() && peek().t === "^") { p++; return Math.pow(b, unary()); } return b; }
      function unary() { var x = peek(); if (x && x.t === "-") { p++; return -unary(); } if (x && x.t === "+") { p++; return unary(); } return power(); }
      function term() {
        var v = unary();
        for (;;) {
          var x = peek();
          if (x && x.t === "*") { p++; v *= unary(); } else if (x && x.t === "/") { p++; v /= unary(); }
          else if (x && (x.t === "n" || x.t === "id" || x.t === "(" || x.t === "√")) v *= unary();
          else break;
        }
        return v;
      }
      function expr() {
        var v = term();
        for (;;) { var x = peek(); if (x && x.t === "+") { p++; v += term(); } else if (x && x.t === "-") { p++; v -= term(); } else break; }
        return v;
      }
      try { var r = expr(); if (p !== tk.length || !isFinite(r)) return null; return r; } catch (e) { return null; }
    }
    // „nazwa = działanie” linia po linii (LessonTask.evaluate): pierwszy policzalny odcinek po nazwie
    function run(task, values) {
      if (!values || values.length !== task.givens.length) return null;
      var vars = {};
      for (var i = 0; i < values.length; i++) { var x = parse(values[i]); if (x == null) return null; vars[task.givens[i].name] = x; }
      task.lines.forEach(function (line) {
        var seg = String(line).split("=").map(function (z) { return z.trim(); });
        if (seg.length < 2) return;
        var name = isName(seg[0]) ? seg[0] : null;
        for (var k = name ? 1 : 0; k < seg.length; k++) {
          if (!seg[k]) continue;
          var v = evaluate(seg[k], vars);
          if (v == null) continue;
          if (name) vars[name] = v;
          return;
        }
      });
      var r = vars[String(task.result).trim()];
      return r != null && isFinite(r) ? vars : null;
    }
    function answer(task, values) { var v = run(task, values); return v ? v[String(task.result).trim()] : null; }
    function mistake(expr, vars) { var v = evaluate(String(expr).split("=").pop().trim(), vars); return v != null && isFinite(v) ? v : null; }
    function shuffled(items, seed) {
      var s = (seed * 2654435761 + 97) >>> 0;
      return items.map(function (it) { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return [((t ^ (t >>> 14)) >>> 0), it]; })
        .sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
    }
    // dobra, złe z typowych błędów, wyniki pośrednie, wielokrotności; żadne dwie nie wyglądają tak samo
    function options(task, values, seed) {
      var vars = run(task, values);
      if (!vars) return null;
      var right = vars[task.result.trim()], out = [fmt(right)];
      function add(x) { if (out.length >= 4 || x == null || !isFinite(x)) return; var t = fmt(x); if (t && out.indexOf(t) < 0) out.push(t); }
      task.mistakes.forEach(function (m) { add(mistake(m, vars)); });
      task.lines.forEach(function (l) { var n = String(l).split("=")[0].trim(); if (n !== task.result.trim()) add(vars[n]); });
      for (var k = 2; out.length < 4 && k < 12; k++) { add(right * k); add(right / k); }
      return out.length === 4 ? shuffled(out, seed) : null;
    }
    function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
    function substitute(text, known) {
      var out = text;
      known.slice().sort(function (a, b) { return b[0].length - a[0].length; }).forEach(function (kv) {
        var re = new RegExp("(?<![\\p{L}\\p{N}_])" + escRe(kv[0]) + "(?![\\p{L}\\p{N}_])", "gu");
        var v = /^[−-]/.test(kv[1]) ? "(" + kv[1] + ")" : kv[1];
        out = out.replace(re, function () { return v; });
      });
      return out;
    }
    function pretty(t) { return t.replace(/\*/g, "·").replace(/ - /g, " − ").replace(/\(-/g, "(−").replace(/\^2/g, "²").replace(/\^3/g, "³"); }
    function plainNumber(s) { return /^[−-]?\d[\d\s  ]*([.,]\d+)?%?$/.test(String(s).trim()); }
    // „Jak to zrobić” na liczbach przykładu
    function solution(task, values) {
      var vars = run(task, values);
      if (!vars) return [];
      var givens = {}, rows = [], known = task.givens.map(function (g, i) { givens[g.name] = 1; return [g.name, values[i]]; });
      task.lines.forEach(function (line) {
        var parts = String(line).split("=").map(function (z) { return z.trim(); });
        var name = parts[0];
        if (parts.length < 2 || givens[name] || vars[name] == null) return;
        var body = parts.slice(1).filter(Boolean)[0] || "";
        if (plainNumber(body)) return;
        rows.push([name + " = " + pretty(substitute(body, known)), fmt(vars[name]) + (name === task.result.trim() && task.unit ? " " + task.unit : "")]);
        known.push([name, fmt(vars[name])]);
      });
      return rows;
    }
    function placeholders(story) { var out = []; String(story).replace(/\{([^{}]+)\}/g, function (m, n) { out.push(n.trim()); return m; }); return out; }
    function storyFits(story, givens) {
      var names = {}, used = placeholders(story);
      givens.forEach(function (g) { names[g.name] = 1; });
      if (!used.length || used.some(function (u) { return !names[u]; }) || givens.some(function (g) { return used.indexOf(g.name) < 0; })) return false;
      return !/\d/.test(story.replace(/\{[^{}]+\}/g, ""));
    }
    function story(task, values) {
      if (!task.story) return null;
      var out = task.story;
      task.givens.forEach(function (g, i) { out = out.split("{" + g.name + "}").join(values[i]); });
      return out.indexOf("{") >= 0 ? null : out;
    }
    function valuesOf(task, index) { return index < 0 ? task.givens.map(function (g) { return g.value; }) : (task.variants[index] || {}).values || []; }
    function example(task, index, back) {
      var values = valuesOf(task, index), a = answer(task, values);
      var seed = (index + (back ? 1000 : 0) + 7) * 31 + (task.seed || 0);
      var opts = a == null ? null : options(task, values, seed);
      if (!opts) return null;
      return { index: index, level: index < 0 ? "original" : task.variants[index].exam ? "exam" : "easy", back: !!back,
        facts: task.givens.map(function (g, i) { return { name: g.label || g.name, value: values[i], unit: g.unit || "" }; }),
        ask: task.ask, story: story(task, values), answer: fmt(a), options: opts, solution: solution(task, values) };
    }
    // przepis od AI do zapisania albo null (bez zadania z liczeniem albo rachunek się nie domyka)
    function checked(raw, classAnswer) {
      function str(x) { return String(x == null ? "" : x).trim(); }
      function norm(l) { return str(l).replace(/×/g, "·"); }
      var task = {
        title: str(raw.title), original: str(raw.original), ask: str(raw.ask), story: str(raw.story) || null, why: str(raw.why) || null,
        givens: (raw.givens || []).map(function (g) { return { name: str(g.name), label: str(g.label), unit: str(g.unit), value: str(g.value) }; }).filter(function (g) { return g.name && g.value; }),
        lines: (raw.lines || []).map(norm), result: str(raw.result), unit: str(raw.unit), formula: str(raw.formula),
        steps: (raw.steps || []).map(str).filter(Boolean), mistakes: (raw.mistakes || []).map(norm),
        variants: (raw.variants || []).map(function (v) { return { values: (v.values || []).map(str), exam: !!v.exam }; })
      };
      if (task.story && !storyFits(task.story, task.givens)) task.story = null;
      var orig = task.givens.map(function (g) { return g.value; });
      var o = task.title && task.givens.length && task.lines.length && task.result ? answer(task, orig) : null;
      if (o == null) return null;
      var said = parse(classAnswer);
      task.originalVerified = said != null && Math.abs(said - o) <= Math.max(Math.abs(o) * 0.005, 0.005);
      var seen = {};
      task.variants = task.variants.filter(function (v) {
        var key = v.values.join("|");
        if (key === orig.join("|") || seen[key]) return false;
        seen[key] = 1;
        var x = answer(task, v.values);
        if (x == null || (x >= 0) !== (o >= 0) || Math.abs(x) >= 1e9 || !options(task, v.values, 1)) return false;
        return !v.values.some(function (d) { var y = parse(d); return y != null && Math.abs(y - x) <= Math.max(Math.abs(x) * 0.005, 1e-9); });
      });
      if (task.variants.length < 4) return null;
      if (!task.originalVerified) task.original = "";
      return task;
    }
    return { parse: parse, fmt: fmt, evaluate: evaluate, run: run, answer: answer, options: options, solution: solution, story: story, storyFits: storyFits, example: example, checked: checked };
  })();
  window.eduTrainerMath = TM;

  // postęp w jednym typie zadania (TrainerProgress)
  var TP = {
    goal: 5, returnAfter: 2,
    fresh: function () { return { started: false, done: 0, missed: 0, streak: 0, used: [], back: [], lastOK: null, current: null, currentBack: false }; },
    record: function (p, ok, index, exam) {
      if (index < 0) p.started = true;
      p.lastOK = ok; p.lastAt = Date.now();
      if (ok) { p.done++; p.streak++; if (p.streak >= TP.goal && !p.masteredAt) p.masteredAt = Date.now(); }
      else { p.missed++; p.streak = 0; p.back.push({ at: p.done + p.missed + TP.returnAfter, exam: exam }); }
      p.current = null; p.currentBack = false;
    },
    next: function (p, task) {
      if (p.current != null) return { index: p.current, back: p.currentBack };
      if (p.streak >= TP.goal) return null;
      if (!p.started && task.original) { p.current = -1; return { index: -1, back: false }; }
      var unused = task.variants.map(function (_, i) { return i; }).filter(function (i) { return p.used.indexOf(i) < 0; });
      var pick = null, isBack = false, answered = p.done + p.missed;
      var due = p.back.findIndex(function (b) { return b.at <= answered; });
      if (due >= 0) {
        var b = p.back.splice(due, 1)[0];
        pick = unused.filter(function (i) { return task.variants[i].exam === b.exam; })[0];
        if (pick == null) pick = unused[0];
        isBack = pick != null;
      }
      if (pick == null) {
        var want = p.lastOK === false ? false : p.streak >= 2 ? true : null;
        pick = unused.filter(function (i) { return want == null || task.variants[i].exam === want; })[0];
        if (pick == null) pick = unused[0];
      }
      if (pick == null) { p.used = []; pick = task.variants.length ? 0 : null; }
      if (pick == null) return null;
      p.used.push(pick); p.current = pick; p.currentBack = isBack;
      return { index: pick, back: isBack };
    },
    again: function (p) { p.streak = Math.min(p.streak, TP.goal - 2); p.current = null; }
  };

  // przepisy, postęp i zajęcia bez zadania: w pamięci przeglądarki
  var TS_KEY = "edunote.trener.v1", TS = null;
  function trStore() {
    if (TS) return TS;
    try { TS = JSON.parse(localStorage.getItem(TS_KEY) || "null"); } catch (e) {}
    if (!TS || typeof TS !== "object") TS = {};
    TS.tasks = TS.tasks || {}; TS.progress = TS.progress || {}; TS.none = TS.none || {};
    return TS;
  }
  function trSave() { try { localStorage.setItem(TS_KEY, JSON.stringify(trStore())); } catch (e) {} }
  function trKey(n) { return String(n.id).toLowerCase(); }
  function trProgress(n) { var s = trStore(), k = trKey(n); return s.progress[k] || (s.progress[k] = TP.fresh()); }

  // tekst notatki AI (bez tekstu zajęć), jak ExamPrepStore.notesText
  function noteAIText(n) {
    return ((n.raw && n.raw.blocks) || []).filter(function (b) { return b.sourceRaw === "ai" && b.kindRaw !== "transcript" && b.text; }).map(function (b) { return String(b.text).trim(); }).join("\n\n");
  }
  function mayHaveNumbers(n) {
    if (n.raw && n.raw.isMath) return true;
    var t = noteAIText(n);
    return t.indexOf("=") >= 0 && /\d/.test(t);
  }
  function textHash(t) { var h = 5381; for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(16); }
  function trCandidates(scope) {
    var s = trStore();
    return scope.filter(function (n) { var k = trKey(n); return !s.tasks[k] && !TR.working[k] && mayHaveNumbers(n) && s.none[k] !== textHash(noteAIText(n)); })
      .sort(function (a, b) { return b.at - a.at; });
  }
  function lessonLabel(n) { var t = typeOf(n.type); return (t[0] === "inne" ? "Zajęcia" : t[2]) + (n._no ? " " + n._no : ""); }
  function trSource(n) { var dt = n.lesson_date ? new Date(n.lesson_date + "T12:00:00") : null; return lessonLabel(n) + (dt ? ", " + dt.getDate() + " " + MONTHS[dt.getMonth()] : ""); }

  // nazwiska prowadzących zostają w przeglądarce: AI dostaje „Osoba A” (jak PersonNames w aplikacji)
  function personMask() {
    var names = {};
    (ME.m ? ME.m.slots : []).forEach(function (x) { if (x.teacher) names[String(x.teacher).trim()] = 1; });
    (ME.m ? ME.m.subjects : []).forEach(function (s) { s.notes.forEach(function (n) { if (n.raw && n.raw.teacher) names[String(n.raw.teacher).trim()] = 1; }); });
    var list = [];
    Object.keys(names).filter(function (x) { return x.length > 3; }).forEach(function (full, i) {
      var tag = "Osoba " + String.fromCharCode(65 + (i % 26)) + (i >= 26 ? Math.floor(i / 26) : "");
      var words = full.replace(/^(prof\.|dr|hab\.|mgr|inż\.|\s)+/gi, "").split(/\s+/).filter(function (w) { return w.length > 2; });
      list.push([full, tag]);
      if (words.length) list.push([words[words.length - 1], tag]);
    });
    list.sort(function (a, b) { return b[0].length - a[0].length; });
    return {
      mask: function (t) { list.forEach(function (x) { t = t.split(x[0]).join(x[1]); }); return t; },
      unmask: function (t) { var back = {}; list.forEach(function (x) { if (!back[x[1]] || x[0].length > back[x[1]].length) back[x[1]] = x[0]; }); Object.keys(back).forEach(function (k) { t = t.split(k).join(back[k]); }); return t; }
    };
  }

  var TR_SCHEMA = (function () {
    function s(d) { return { type: "string", description: d }; }
    function strs(d) { return { type: "array", description: d, items: { type: "string" } }; }
    function obj(p) { return { type: "object", properties: p, required: Object.keys(p), additionalProperties: false }; }
    return obj({
      title: s("Nazwa typu zadania w 2–5 słowach; pusty napis, gdy w notatce nie ma zadania z liczeniem"),
      original: s("Zadanie z zajęć przepisane czysto, z liczbami z zajęć, bez rozwiązania"),
      classAnswer: s("Wynik z zajęć, sama liczba po polsku; pusty napis, gdy notatka go nie podaje"),
      givens: { type: "array", description: "Dane zadania po kolei", items: obj({ name: s("Symbol bez spacji używany w rachunku, np. MPC, dI, p_0"), label: s("Nazwa słowami, np. krańcowa skłonność do konsumpcji"), unit: s("Jednostka albo pusty napis"), value: s("Liczba z zajęć po polsku, np. 0,75") }) },
      lines: strs("Rachunek linia po linii: „nazwa = działanie” w nazwach z „givens” i wcześniejszych linii"),
      result: s("Nazwa wyniku (ostatnia linia rachunku)"),
      unit: s("Jednostka wyniku albo pusty napis"),
      story: s("Pełna treść zadania jak na kolokwium: sytuacja, dane jako {nazwa} z „givens”, polecenie z tym, co znaczy wynik; bez cyfr poza {nazwa}"),
      ask: s("Samo pytanie jednym zdaniem, bez liczb"),
      why: s("Dlaczego tak: 1–2 zdania jak ze ściągi, co znaczy wynik i skąd taki wzór, bez liczb"),
      formula: s("Wzór jedną linią, jak na kartce"),
      steps: strs("2–3 kroki w trybie rozkazującym, bez liczb"),
      variants: { type: "array", description: "12 zestawów nowych liczb: 5 łatwiejszych, potem 7 jak na kolokwium", items: obj({ exam: { type: "boolean", description: "true: jak na kolokwium; false: łatwiejszy, równe liczby i prosty wynik" }, values: strs("Nowe liczby po polsku, w kolejności jak w „givens”") }) },
      mistakes: strs("3 typowe błędy jako działania w tych samych nazwach")
    });
  })();
  // ta sama umowa co ExamTrainerAI.schema: pola z JSONSchema w aplikacji (obiekty z kompletem „required”)

  function trPrompt(s, n) {
    var lines = ["Przedmiot i zajęcia: " + s.name + " · " + [lessonLabel(n), n.topic].filter(Boolean).join(" · ")];
    var hints = ((n.content || {}).exam || []).slice(0, 8);
    if (hints.length) lines = lines.concat(["", "Prowadzący o kolokwium (z tych zajęć):"], hints.map(function (h) { return "- " + h; }));
    return lines.concat(["", "Notatka z zajęć:", noteAIText(n).slice(0, 24000)]).join("\n");
  }
  function trAsk(prompt) {
    var pm = personMask();
    return AU.ready().then(function () { return AU.session(); }).then(function (sess) {
      if (!sess) throw { msg: "Zaloguj się ponownie." };
      return fetch(SUPABASE + "/functions/v1/ai-proxy/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + sess.access_token, apikey: KEY },
        body: JSON.stringify({ task: "examTrainer", fmt: 1, messages: [{ role: "user", content: [{ type: "text", text: pm.mask(prompt) }] }],
          max_tokens: 6000, stream: true, output_config: { effort: "low", format: { type: "json_schema", schema: TR_SCHEMA } } })
      });
    }).then(function (r) {
      return r.text().then(function (body) {
        if (!r.ok) { var m = ""; try { m = JSON.parse(body).error.message; } catch (e) {} throw { status: r.status, msg: m || "Nie udało się połączyć z AI." }; }
        var text = "";
        body.split("\n").forEach(function (line) {
          if (line.indexOf("data:") !== 0) return;
          try { var ev = JSON.parse(line.slice(5)); if (ev.type === "content_block_delta" && ev.delta && ev.delta.type === "text_delta") text += ev.delta.text; if (ev.type === "error") throw ev; } catch (e) { if (e && e.type === "error") throw { msg: "AI przerwało odpowiedź." }; }
        });
        if (!text && body.trim().charAt(0) === "{") { try { text = (JSON.parse(body).content || []).map(function (c) { return c.text || ""; }).join(""); } catch (e) {} }
        var a = text.indexOf("{"), b = text.lastIndexOf("}");
        if (a < 0 || b < a) throw { msg: "AI odpowiedziało nieczytelnie." };
        return JSON.parse(pm.unmask(text.slice(a, b + 1)));
      });
    });
  }

  // kolejka AI: najwyżej 4 zajęcia na jedno wejście, od najnowszych, po kolei
  var TR = { working: {}, running: false, error: "", listeners: [] };
  function trNotify() { TR.listeners.forEach(function (f) { try { f(); } catch (e) {} }); }
  function trFill(s, scope) {
    if (TR.running) return;
    var queue = trCandidates(scope).slice(0, 4);
    if (!queue.length) return;
    TR.running = true; TR.error = "";
    queue.forEach(function (n) { TR.working[trKey(n)] = 1; });
    trNotify();
    var st = trStore();
    (function step(i) {
      if (i >= queue.length) { TR.running = false; trNotify(); return; }
      var n = queue[i], k = trKey(n);
      trAsk(trPrompt(s, n)).then(function (obj) {
        var t = TM.checked(obj, obj.classAnswer);
        if (t) { t.id = k; t.seed = parseInt(k.slice(0, 6), 16) || 0; t.at = Date.now(); st.tasks[k] = t; delete st.none[k]; }
        else st.none[k] = textHash(noteAIText(n));
        trSave(); delete TR.working[k]; trNotify(); step(i + 1);
      }).catch(function (e) {
        // brak sieci, limit albo serwer: spróbuje przy następnym wejściu
        queue.slice(i).forEach(function (x) { delete TR.working[trKey(x)]; });
        TR.running = false; TR.error = String((e && e.msg) || "Nie udało się połączyć z AI.").replace(/([^.!?])$/, "$1."); trNotify();
      });
    })(0);
  }

  function trScope(m, s) {
    var ex = m.exams.filter(function (e) { return e.subject === s; })[0];
    subjectNotes(s);
    return { ex: ex, notes: (ex ? examScope(ex) : s.notes).slice() };
  }
  // typy zadań z zakresu: po jednym z zajęć, od najstarszych („Zadanie 1, 2…”)
  function trEntries(scope) {
    var st = trStore(), out = [];
    scope.slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (n) {
      var k = trKey(n), t = st.tasks[k];
      if (!t && !TR.working[k]) return;
      out.push({ note: n, key: k, task: t, number: out.length + 1, source: trSource(n), working: !t });
    });
    return out;
  }
  function boldNums(t) { return esc(t).replace(/([−-]?\d[\d\s  ]*(?:[.,]\d+)?\s?(?:%|mld zł|mln zł|tys\. zł|zł)?)/g, function (m) { return "<b>" + m.trim() + "</b>" + (/\s$/.test(m) ? " " : ""); }); }

  function trainerScreen(c, m, dir, pick) {
    var s0 = c.subj, sc = trScope(m, s0), ex = sc.ex, scope = sc.notes, sel = null, alive = true;
    var cards = ex ? scopedCards(s0, scope).length : cardsFor(s0).length;
    var s = fieldScreen(s0.place, "web kob qzs trn",
      band({ over: esc(s0.name), right: ex ? '<b class="bnr">' + esc(ex.title) + " " + inDays(daysTo(ex.date)) + "</b>" : "", title: "Zadania z zajęć", html: '<div class="kolka" id="trk"></div><div class="tpy" id="tops"></div>' }) +
      '<div class="qz" id="tBody"></div>', dir || "push");
    function entries() { return trEntries(scope); }
    function tops(bump) {
      var es = entries();
      $("#tops", s).innerHTML = es.map(function (e) {
        if (e.working) return '<span class="wk">Układam ' + e.number + "</span>";
        var p = trProgress(e.note), ms = p.streak >= TP.goal;
        return '<button class="press' + (e.key === sel ? " on" : "") + (bump === e.key ? " bump" : "") + '"' + (e.key === sel ? ' aria-current="true"' : "") + ' data-act="trtopic" data-k="' + e.key + '">Zadanie ' + e.number + (ms ? " \u2713" : "") + "</button>";
      }).join("") + (cards ? '<a class="press" href="/zeszyty/#z/' + s0.id8 + (ex ? "/kolos" : "/fiszki") + '" data-link>Fiszki ' + cards + "</a>" : "");
      var on = $("#tops .on", s); if (on && on.scrollIntoView && !SHOT) on.scrollIntoView({ inline: "center", block: "nearest" });
      // tytuł i kółka w nagłówku należą do wybranego zadania
      var cur = es.filter(function (e) { return e.key === sel && e.task; })[0], h = $(".bnd h1", s), t = cur ? cur.task.title : "Zadania z zajęć";
      h.innerHTML = bezSierotek(esc(t)); h.style.setProperty("--w", (longest(t) * 0.76).toFixed(2));
      $("#trk", s).innerHTML = cur ? segs(trProgress(cur.note)) : "";
    }
    function segs(p) { var st = Math.min(p.streak, TP.goal); return [0, 1, 2, 3, 4].map(function (j) { return '<i class="' + (j < st ? "f" : j === st ? "c" : "") + '"></i>'; }).join("") + (st ? "<span>" + st + " z 5 z rzędu</span>" : "<span>5 z rzędu i umiesz</span>"); }
    function body() {
      var es = entries(), ready = es.filter(function (e) { return e.task; });
      var B = $("#tBody", s);
      if (!sel || !ready.some(function (e) { return e.key === sel; })) {
        var firstOpen = ready.filter(function (e) { return trProgress(e.note).streak < TP.goal; })[0] || ready[0];
        sel = firstOpen ? firstOpen.key : null;
        if (sel) tops();
      }
      if (!sel) {
        if (es.length || TR.running) { B.innerHTML = '<h2>Układam zadania z Twoich zajęć</h2><ul class="trl">' + es.map(function (e) { return "<li>" + esc(e.source) + "</li>"; }).join("") + '</ul><div class="odp kr"><i class="sk"></i><i class="sk"></i><i class="sk"></i><i class="sk"></i></div>'; return; }
        if (TR.error) { B.innerHTML = "<h2>Nie udało się ułożyć zadań</h2><p>" + esc(TR.error) + '</p><button class="jkey ink" data-act="trretry">Spróbuj jeszcze raz</button>'; return; }
        B.innerHTML = "<h2>Bez zadań z liczeniem</h2><p>W notatkach " + (ex ? "z zakresu kolokwium" : "z tego zeszytu") + " nie ma nic do liczenia.</p>" + (cards ? '<a class="jkey ink" href="/zeszyty/#z/' + s0.id8 + (ex ? "/kolos" : "/fiszki") + '" data-link>Powtórz pojęcia</a>' : "");
        return;
      }
      var e = ready.filter(function (x) { return x.key === sel; })[0], t = e.task, p = trProgress(e.note);
      var nx = TP.next(p, t), v = nx && TM.example(t, nx.index, nx.back);
      if (nx && !v) { p.current = null; t.variants.splice(nx.index, 1); trSave(); return body(); }
      trSave();
      var noteHref = "/zeszyty/#z/" + s0.id8 + "/n/" + e.note._id8;
      if (!v) {
        var nextOpen = ready.filter(function (x) { return x.key !== sel && trProgress(x.note).streak < TP.goal; })[0];
        B.innerHTML = '<div class="wyn"><span class="d sl">Opanowane</span></div><p>' + plural(p.done + p.missed, "przykład", "przykłady", "przykładów") + ", ostatnie 5 dobrze z rzędu.</p>" +
          (nextOpen ? '<button class="jkey ink" data-act="trtopic" data-k="' + nextOpen.key + '">Zadanie ' + nextOpen.number + "</button>" : "") + '<button class="jln" data-act="tragain">Ćwicz jeszcze</button>';
        return;
      }
      var head;
      function cap(t, link) { return '<div class="qzc"><span>' + t + '</span><a class="jln" href="' + noteHref + '" data-link>' + link + "</a></div>"; }
      if (v.level === "original") {
        head = cap("Tak było na zajęciach", esc(e.source)) + '<h2 class="ln">' + boldNums(t.original) + "</h2>";
      } else {
        var day = e.source.split(", ")[1];
        head = cap("Przykład " + (p.done + p.missed + (t.original ? 0 : 1)) + ", " + (v.back ? "wraca" : v.level === "exam" ? "jak na kolokwium" : "łatwiejszy"), day ? "Z zajęć " + esc(day) : "Pokaż w notatce") +
          (v.story ? '<h2 class="ln">' + boldNums(v.story) + "</h2>" :
            '<h2 class="ln">' + esc(v.ask) + '</h2><div class="dane">' + v.facts.map(function (f) { return "<span>" + esc(f.name) + " <b>" + esc(f.value + (f.unit === "%" ? "%" : f.unit ? " " + f.unit : "")) + "</b></span>"; }).join("") + "</div>");
      }
      B.innerHTML = head + '<div class="odp kr" id="opts">' + v.options.map(function (o) { return '<button class="press" data-v="' + esc(o) + '"><span>' + esc(o) + (t.unit && t.unit !== "%" ? " <small>" + esc(t.unit) + "</small>" : t.unit === "%" ? "%" : "") + '</span><i class="mk"></i></button>'; }).join("") + "</div>" +
        '<div id="sfb"></div><button class="jkey ink" id="snext" style="display:none">Następny przykład</button>';
      var done = false;
      $$("#opts button", s).forEach(function (bt) {
        bt.onclick = function () {
          if (done) return; done = true;
          var ok = bt.dataset.v === v.answer;
          $("#opts", s).classList.add("dn");
          $$("#opts button", s).forEach(function (x) { if (x.dataset.v === v.answer) x.classList.add("ok"); });
          if (!ok) bt.classList.add("bad");
          TP.record(p, ok, v.index, v.level === "exam"); trSave();
          var sol = '<div class="czemu"><b class="d">Jak to zrobić</b>' + (t.why ? "<p>" + esc(t.why) + "</p>" : "") +
            (t.formula ? '<div class="wzor">' + esc(t.formula) + "</div>" : "") +
            (t.steps.length ? "<ol>" + t.steps.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ol>" : "") +
            v.solution.map(function (r, j) { return '<div class="hr" style="animation-delay:' + (j * 0.18) + 's"><span>' + esc(r[0]) + "</span><em>" + esc(r[1]) + "</em></div>"; }).join("") + "<p>Podobny wróci za 2 przykłady, najpierw łatwiejszy.</p></div>";
          $("#sfb", s).innerHTML = ok ? '<div class="czemu"><b class="d">Dobrze</b>' + (t.why || v.level === "original" ? "<p>" + esc(t.why || "Teraz to samo zadanie na innych liczbach.") + "</p>" : "") + "</div>" : sol;
          tops(ok ? sel : null);
          var nb = $("#snext", s);
          nb.textContent = v.level === "original" ? "Ćwicz na innych liczbach" : p.streak >= TP.goal ? "Dalej" : "Następny przykład";
          nb.style.display = "";
          nb.onclick = function () { body(); window.scrollTo(0, 0); };
        };
      });
    }
    s._tr = {
      topic: function (k) { sel = k; tops(); body(); },
      again: function () { var e = entries().filter(function (x) { return x.key === sel; })[0]; if (e) { TP.again(trProgress(e.note)); trSave(); } body(); },
      retry: function () { TR.error = ""; trFill(s0, scope); }
    };
    if (pick) sel = pick;
    var refresh = function () { if (!alive || current !== s) { alive = false; TR.listeners = TR.listeners.filter(function (f) { return f !== refresh; }); return; } var had = sel; tops(); if (!had || !$("#opts", s)) body(); };
    TR.listeners.push(refresh);
    tops(); body();
    trFill(s0, scope);
    return s;
  }
  // wiersz trenera w kartach kolokwium (Dziś, Nauka): tylko gdy w zakresie są zajęcia z liczeniem
  function trainerRow(s, scope, cls) {
    var st = trStore(), done = scope.filter(function (n) { return st.tasks[trKey(n)]; }).map(function (n) { return st.tasks[trKey(n)]; });
    if (!done.length && !scope.some(mayHaveNumbers)) return "";
    var label = done.length > 1 ? plural(done.length, "zadanie", "zadania", "zadań") + " z liczeniem na kolokwium" : done.length ? "Zadanie: " + done[0].title : "Zadania z liczeniem z Twoich zajęć";
    return '<a class="' + (cls || "dlis") + ' press" href="/zeszyty/#z/' + s.id8 + '/trener" data-link><span>' + esc(label) + '</span><span class="go">Trenuj ›</span></a>';
  }

  // ---------- podcasty (Nauka › Posłuchaj, odtwarzacz jak w prototypie) ----------
  // Odcinki z konta (tabela podcasts: tytuł, meta, scenariusz); plik daje podcast-play { mine: true } na godzinę.
  function podList() {
    if (ME.pods) return Promise.resolve(ME.pods);
    if (ME.podsP) return ME.podsP;
    ME.podsP = AU.ready().then(function () {
      return AU.client().from("podcasts").select("episode_id,created_at,title,meta,script").order("created_at", { ascending: false }).limit(60);
    }).then(function (r) {
      ME.podsP = null;
      if (r.error) return [];
      ME.pods = (r.data || []).map(podItem).filter(Boolean);
      return ME.pods;
    }).catch(function () { ME.podsP = null; return []; });
    return ME.podsP;
  }
  function podItem(row) {
    var id = String(row.episode_id || ""), meta = row.meta || {}, m = ME.m;
    var nm = /^note-([0-9a-f-]{36})$/i.exec(id), note = null, subj = null;
    if (nm && m) m.subjects.forEach(function (s) { s.notes.forEach(function (n) { if (String(n.id).toLowerCase() === nm[1].toLowerCase()) { note = n; subj = s; } }); });
    if (!subj && m && meta.subject) subj = m.subjects.filter(function (s) { return V.fold(s.name) === V.fold(meta.subject); })[0] || null;
    if (subj) subjectNotes(subj);
    var words = String(row.script || "").split(/\s+/).filter(Boolean).length;
    var title = String(row.title || (note && note.topic) || meta.topic || "Podcast").trim();
    return { id: id, title: title, subject: subj ? subj.name : String(meta.subject || "").trim(), subj: subj, note: note,
      place: subj ? subj.place : placeFor(meta.subject || title, {}), lesson: meta.lesson || (note && note.lesson_date) || "",
      min: meta.seconds ? Math.max(1, Math.round(meta.seconds / 60)) : words ? Math.max(1, Math.round(words / 150)) : 0, script: row.script || "",
      meta: meta, summary: String(meta.summary || ""), format: String(meta.format || ""), seconds: +meta.seconds || 0, created: row.created_at };
  }
  // „Posłuchaj” w Nauce: jeden odcinek, najpierw z zakresu najbliższego kolokwium
  function podSection(root, m, line) {
    var slot = $(".pod-slot", root);
    if (!slot) return;
    podList().then(function (list) {
      if (!list.length || !root.isConnected) return;
      var ex = m.exams[0], scope = ex ? examScope(ex).map(function (n) { return String(n.id).toLowerCase(); }) : [];
      var p = list.filter(function (x) { return x.note && scope.indexOf(String(x.note.id).toLowerCase()) >= 0; })[0] || list[0];
      slot.outerHTML = line("Podcast", esc(p.title), "/zeszyty/#sluchaj/" + esc(p.id));
    });
  }
  // wiersz „Posłuchaj w drodze” w karcie kolokwium na Dziś
  function podRow(root, scope) {
    var slot = $(".dpod-slot", root);
    if (!slot) return;
    var ids = scope.map(function (n) { return String(n.id).toLowerCase(); });
    podList().then(function (list) {
      var p = list.filter(function (x) { return x.note && ids.indexOf(String(x.note.id).toLowerCase()) >= 0; })[0];
      if (!p || !root.isConnected) return;
      slot.outerHTML = '<a class="dlis press" href="/zeszyty/#sluchaj/' + esc(p.id) + '" data-link><span class="el">' + esc(p.title) + '</span><span class="go">' + (p.min ? p.min + " min · " : "") + "Posłuchaj ›</span></a>";
    });
  }

  function mmss(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }

  function naukaScreen(m, dir) {
    var ex = m.exams[0], due = dueCards(m), subjN = {}, first = due[0];
    due.forEach(function (c) { subjN[c._s.id] = 1; });
    var subj = ex ? ex.subject : first ? first._s : m.subjects[0], scope = [], cards = 0, home = subj ? "/zeszyty/#z/" + subj.id8 : "/zeszyty/";
    if (ex) { subjectNotes(subj); scope = examScope(ex); cards = scopedCards(subj, scope).length; }
    function line(t, sub, href, cls) { return '<a class="nkw press ' + (cls || "") + '" href="' + href + '" data-link><b class="d">' + t + "</b><span>" + sub + "</span>" + I.chev + "</a>"; }
    // lewa strona: termin i droga do niego; bez kolokwium zostaje sama liczba fiszek na dziś
    var left = ex ? '<span class="nks">' + esc(subj.name) + '</span><h1 class="d" style="--w:' + (longest(ex.title) * 0.86).toFixed(2) + '">' + esc(ex.title) + "<br>" + inDays(daysTo(ex.date)) + '</h1><span class="nks">' + capital(dayLong(isoDay(ex.date))).replace(",", "") + "</span>" +
        '<div class="nkk"><a class="jkey pap" href="' + home + (cards ? "/kolos" : "") + '" data-link>' + (cards ? "Ucz się" : "Otwórz zeszyt") + "</a>" + HEAD + "</div>" +
        '<div class="nkl">' + (trainerRow(subj, scope) ? line("Trener", "Zadania z Twoich zajęć", home + "/trener") : "") + (scope.length ? line("Zakres", plural(scope.length, "notatka", "notatki", "notatek"), home) : "") + '<span class="pod-slot"></span></div>'
      : '<h1 class="d">Nauka</h1><span class="nks">' + (m.subjects.length ? "Bez kolokwiów w planie" : "Fiszki przyjdą razem z pierwszą notatką") + '</span><div class="nkk"><span></span>' + HEAD + '</div><div class="nkl"><span class="pod-slot"></span></div>';
    var today = due.length ? '<a class="nkf press" href="/zeszyty/#fiszki" data-link><span class="nkn"><span class="d">' + due.length + '</span><span><b class="d">' + plural(due.length, "fiszka", "fiszki", "fiszek").replace(/^\d+ /, "") + " na dziś</b><span>z " + plural(Object.keys(subjN).length, "przedmiotu", "przedmiotów", "przedmiotów") + '</span></span></span><span class="nkq" style="' + fieldVars(first._s.place) + '"><span>' + esc(first._s.name) + '</span><b class="d" style="--w:' + (longest(first.front) * 0.76).toFixed(2) + '">' + bezSierotek(esc(first.front)) + '</b><span class="pill dbf">Pokaż odpowiedź</span></span></a>'
      : m.subjects.length ? '<div class="nkf"><b class="d nkz">Na dziś wszystko powtórzone</b></div>' : "";
    var zal = m.exams.slice(ex ? 1 : 0, 8).map(function (e) {
      subjectNotes(e.subject);
      return '<a class="dzr press" href="/zeszyty/#z/' + e.subject.id8 + (examScope(e).some(mayHaveNumbers) ? "/trener" : "") + '" data-link><span class="dzm"><img src="/app/m/ikona-' + e.subject.place + '.svg" width="38" height="38" alt=""></span><span class="dzt"><b class="d">' + esc(e.subject.name) + "</b><span>" + esc(e.title) + ", " + e.date.getDate() + " " + MONTHS[e.date.getMonth()] + '</span></span><span class="dzw">' + inDays(daysTo(e.date)) + "</span></a>";
    }).join("");
    var sets = m.subjects.map(function (s) { return { s: s, n: cardsFor(s).length }; }).filter(function (x) { return x.n; }).slice(0, 8).map(function (x) {
      return '<a class="zest press" style="' + fieldVars(x.s.place) + '" href="/zeszyty/#z/' + x.s.id8 + '/fiszki" data-link><span class="d">' + x.n + '</span><b class="d">' + bezSierotek(esc(x.s.name)) + "</b></a>";
    }).join("");
    function part(t, html) { return html ? '<div class="nkb"><h2 class="d">' + t + "</h2>" + html + "</div>" : ""; }
    var ns = fieldScreen(subj ? subj.place : "athens", "kol nau", tabTop() + '<div class="nk"><div class="nka">' + left + '</div><div class="nkp">' + today + part("Fiszki z zeszytów", sets && '<div class="zesty">' + sets + "</div>") + part(ex ? "Kolejne terminy" : "Zaliczenia", zal) + "</div></div>", dir);
    podSection(ns, m, line);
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
    return AU.ready().then(function () { var c = AU.client(); return Promise.all([c.rpc("duo_pairs"), c.rpc("duo_partner_notes", { p_limit: 200 })]).then(function (r) {
      var ns = ((r[1] && r[1].data) || []).slice().sort(function (x, y) { var a = duoIso(x) || "", b = duoIso(y) || ""; return a === b ? (y.start_minute || 0) - (x.start_minute || 0) : a < b ? 1 : -1; });
      ME.duo = { pairs: (r[0] && r[0].data) || [], notes: ns };
      // wygląd znaku każdej osoby z jej profilu (lista par go nie niesie)
      ME.duo.pairs.forEach(function (p) { c.rpc("duo_partner_profile", { p_partner: p.partner_id }).then(function (x) { if (x && x.data) eduInk(p.partner_id, x.data.ink); }, function () {}); });
      return ME.duo;
    }); });
  }
  function duoScreen(m, dir) {
    screen("pad", tabTop() + h1("Duo") + '<div class="sk" style="height:84px;margin-top:20px"></div><div class="sk" style="height:120px;margin-top:14px"></div>', dir);
    return Promise.all([duoData(), duoLive()]).then(function (rr) {
      var du = rr[0], lv = rr[1];
      var ppl = '<button class="pp add press" data-act="invite"><span class="av">' + mono("+", 56) + '</span><span>Zaproś</span></button>' +
        du.pairs.map(function (p) { return '<a class="pp press" href="/zeszyty/#duo/o/' + esc(p.partner_id) + '" data-link><span class="av">' + mono(p.name || "?", 56, !!lv[String(p.partner_id)], p.partner_id) + "</span><span>" + esc(String(p.name || "").split(" ")[0]) + "</span>" + (lv[String(p.partner_id)] ? '<span class="lvs">notuje</span>' : "") + "</a>"; }).join("") + savedPeople();
      // zajęcia znajomych jako pasy w kolorze przedmiotu, z miastem po prawej (jak Dziś)
      var lastDay = "";
      var feed = du.notes.slice(0, 30).map(function (n) {
        var day = duoIso(n), sep = "", t = n.topic || "Notatka z zajęć";
        if (day && day !== lastDay) { lastDay = day; var dd = daysTo(d(day) || new Date()); sep = '<h2 class="d dzien">' + (dd === 0 ? "Dziś" : dd === -1 ? "Wczoraj" : capital(dayLong(day))) + "</h2>"; }
        return sep + '<a class="dpz press" style="' + fieldVars(duoPlace(n)) + '" href="/zeszyty/#duo/n/' + esc(n.id) + '" data-link><span class="dpo">' + mono(n.owner_name || "?", 38, false, n.owner_id) + "<span><b>" + esc(String(n.owner_name || "").split(" ")[0]) + "</b>" + (n.start_minute >= 0 ? ", " + hm(n.start_minute) : "") + '</span></span><b class="d" style="--w:' + (longest(t) * 0.76).toFixed(2) + '">' + bezSierotek(esc(t)) + '</b><span class="dpc">' + esc([n.subject_name, n.lesson_type].filter(Boolean).join(", ")) + "</span></a>";
      }).join("");
      screen("pad duos", tabTop() + h1("Duo") + '<div class="duo2"><aside><div class="ppl">' + ppl + '</div></aside><div class="dfeed">' +
        (feed || '<div class="zpole" style="' + fieldVars("wenecja") + '"><h2 class="d">' + (du.pairs.length ? "Jeszcze cicho" : "Razem łatwiej") + "</h2><p>" + (du.pairs.length ? "Gdy ktoś z Duo zanotuje zajęcia, notatka pojawi się tutaj." : "Notatki osoby z roku będą tutaj obok Twoich.") + "</p>" + (du.pairs.length ? "" : '<button class="jkey pap" data-act="invite">Zaproś</button>') + "</div>") + "</div></div>", null);
    }).catch(function () { lost("net"); });
  }
  // data notatki z Duo: serwer daje sekundy od 2001 (jak aplikacja), dane testowe bywają ISO
  function duoDate(n) { return typeof n.date === "number" ? SY.date(n.date) : d(String(n.date || "").slice(0, 10)) || (n.ready_at ? new Date(n.ready_at) : null); }
  function duoIso(n) { return isoDay(duoDate(n)); }
  // miejsce (okładka, kolor) przedmiotu z Duo: jak Twój przedmiot, gdy jest połączony, inaczej z nazwy
  function myById(id) { if (!ME.m || !id) return null; id = String(id); return ME.m.byId[id] || ME.m.byId[id.toLowerCase()] || ME.m.byId[id.toUpperCase()] || null; }
  function duoPlace(n) { var mine = myById(n.my_subject_id); return mine ? mine.place : placeFor(n.subject_name || "", {}); }
  // zajęcia z planu (aplikacja albo Duo) w danym dniu: dzień tygodnia, parzystość, „tylko w dniach”, od–do
  function slotsFilter(list, day, par) {
    var wd = (day.getDay() + 6) % 7 + 1, d0 = dayStart(day).getTime(), even = null;
    if (par && typeof par.referenceMonday === "number") {
      var ref = dayStart(SY.date(par.referenceMonday)).getTime(), mon = d0 - (wd - 1) * 864e5;
      even = (Math.abs(Math.round((mon - ref) / (7 * 864e5))) % 2 === 0) === !!par.referenceIsEven;
    }
    return list.filter(function (x) {
      if (x.onlyDates && x.onlyDates.length) return x.onlyDates.some(function (o) { return dayStart(SY.date(o)).getTime() === d0; });
      if (x.weekday !== wd) return false;
      if (typeof x.validFrom === "number" && dayStart(SY.date(x.validFrom)).getTime() > d0) return false;
      if (typeof x.validUntil === "number" && dayStart(SY.date(x.validUntil)).getTime() < d0) return false;
      if (even !== null && x.parityRaw === "even" && !even) return false;
      if (even !== null && x.parityRaw === "odd" && even) return false;
      return true;
    }).sort(function (x, y) { return x.startMinute - y.startMinute; });
  }
  // nadchodzące kolokwia osoby z Duo (widzą je automatycznie osoby z Duo); bez funkcji na serwerze po prostu pusto
  function duoExams(id) {
    ME.duoEx = ME.duoEx || {};
    if (ME.duoEx[id]) return Promise.resolve(ME.duoEx[id]);
    return AU.ready().then(function () { return AU.client().rpc("duo_exams_of", { p_partner: id }); }).then(function (r) { ME.duoEx[id] = (r && !r.error && r.data) || []; return ME.duoEx[id]; }, function () { return []; });
  }
  // wszystko o jednej osobie z Duo: profil (kierunek, rok, uczelnia), jej plan i notatki, które widzisz
  // kto z Duo naprawdę teraz notuje (duo_live_now: ping z Maca/iPada co minutę, zgoda obu stron); nigdy z planu,
  // bo zajęcia bywają odwołane. Brak funkcji albo błąd = nikt.
  function duoLive() {
    if (ME.live && Date.now() - ME.live.t < 30000) return Promise.resolve(ME.live.by);
    return AU.ready().then(function () { return AU.client().rpc("duo_live_now"); }).then(function (r) {
      var by = {}; ((r && !r.error && r.data && r.data.live) || []).forEach(function (x) { by[String(x.user_id)] = { my: x.my_subject_id ? String(x.my_subject_id).toLowerCase() : null }; });
      ME.live = { t: Date.now(), by: by }; return by;
    }, function () { return {}; });
  }
  function duoPersonData(id) {
    ME.duoP = ME.duoP || {};
    if (ME.duoP[id]) return Promise.resolve(ME.duoP[id]);
    return AU.ready().then(function () { return duoPersonLoad(id, AU.client()); });
  }
  function duoPersonLoad(id, c) {
    function soft(pr) { return Promise.resolve(pr).then(function (r) { return r && !r.error ? r.data : null; }, function () { return null; }); }
    return Promise.all([duoData(), soft(c.rpc("duo_partner_profile", { p_partner: id })), soft(c.rpc("duo_plan_of", { p_partner: id })), myData().catch(function () { return null; }), duoExams(id)]).then(function (r) {
      var du = r[0], p = du.pairs.filter(function (x) { return String(x.partner_id) === id; })[0];
      if (!p) return null;
      var prof = r[1] || {}, plan = r[2] || {}, m = r[3];
      var name = String(prof.name || p.name || "Osoba z Duo").trim();
      var notes = du.notes.filter(function (n) { return String(n.owner_id || "") === id || (!n.owner_id && n.owner_name === p.name); });
      // jej przedmioty: z planu, z udostępnionych w Duo i z notatek; miejsce jak Twój przedmiot, gdy to ten sam
      var subs = [], byId = {}, taken = {};
      function add(sid, nm, mine) {
        sid = String(sid || "").toLowerCase(); nm = String(nm || "").trim();
        var key = sid || nm.toLowerCase();
        if (!key || !nm) return byId[key];
        if (!byId[key]) { byId[key] = { id: sid, id8: short8(sid || hash(nm).toString(16)), name: nm, notes: [], mine: null }; subs.push(byId[key]); }
        if (mine && m && !byId[key].mine) byId[key].mine = myById(mine);
        return byId[key];
      }
      (p.theirs || []).forEach(function (t) { add(t.subject_id, t.subject_name, t.my_subject_id); });
      notes.forEach(function (n) { var s = add(n.subject_id, n.subject_name, n.my_subject_id); if (s) s.notes.push(n); });
      (plan.subjects || []).forEach(function (t) { add(t.id, t.name); });
      subs.forEach(function (s) {
        if (!s.mine && m) s.mine = m.subjects.filter(function (x) { return x.name.toLowerCase() === s.name.toLowerCase(); })[0] || null;
        if (s.mine) { s.place = s.mine.place; taken[s.place] = 1; }
      });
      subs.sort(function (a, b) { return b.notes.length - a.notes.length; });
      subs.forEach(function (s) { if (!s.place) s.place = placeFor(s.name, taken); });
      var slots = (plan.slots || []).map(function (x) {
        return { subject: byId[String(x.subject_id || "").toLowerCase()], weekday: x.weekday, startMinute: x.start_minute, endMinute: x.end_minute, parityRaw: x.parity, room: x.room, lessonType: x.lesson_type,
          onlyDates: x.only_dates || [], validFrom: x.valid_from, validUntil: x.valid_until };
      }).filter(function (x) { return x.subject && typeof x.startMinute === "number"; });
      var exams = (r[4] || []).map(function (e) { var dt = typeof e.date === "number" ? SY.date(e.date) : d(String(e.date || "")); return { title: String(e.title || "Kolokwium"), subject: add(e.subject_id, e.subject_name), date: dt }; })
        .filter(function (e) { return e.subject && e.date && daysTo(e.date) >= 0; }).sort(function (a, b) { return a.date - b.date; });
      exams.forEach(function (e) { if (!e.subject.place) e.subject.place = e.subject.mine ? e.subject.mine.place : placeFor(e.subject.name, taken); });
      ME.duoP[id] = { id: id, pair: p, name: name, prof: prof, notes: notes, subs: subs, slots: slots, exams: exams, m: m };
      return ME.duoP[id];
    });
  }
  // ---------- plan jak Kalendarz na iPhonie: dni tygodnia u góry, zajęcia wybranego dnia w dół według godzin ----------
  var CAL = {}, LET7 = ["P", "W", "Ś", "C", "P", "S", "N"];
  function monday(x) { var t = dayStart(x); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return t; }
  function calMount(root, o) {
    // o: { on(day) -> zajęcia, href(slot, day) -> adres albo "", sel: Date }
    if (!root) return;
    var key = "c" + Math.random().toString(36).slice(2, 7);
    root.setAttribute("data-cal", key);
    var st = CAL[key] = { o: o, root: root, sel: dayStart(o.sel || new Date()) };
    // zakres godzin z całego tygodnia, żeby siatka nie skakała między dniami
    calDraw(key, 0);
    var x0 = 0, y0 = 0, el = null;
    root.addEventListener("touchstart", function (e) { var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; el = e.target.closest(".cwk") ? "wk" : "day"; }, { passive: true });
    root.addEventListener("touchend", function (e) {
      var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      var step = (dx < 0 ? 1 : -1) * (el === "wk" ? 7 : 1), n = new Date(st.sel); n.setDate(n.getDate() + step);
      calSel(key, n);
    }, { passive: true });
  }
  function calSel(key, day) {
    var st = CAL[key]; if (!st) return;
    day = dayStart(day);
    var dir = day > st.sel ? 1 : day < st.sel ? -1 : 0;
    st.sel = day; calDraw(key, dir);
  }
  function calDraw(key, dir) {
    var st = CAL[key], o = st.o, sel = st.sel, mon = monday(sel), today = dayStart(new Date()).getTime();
    var week = [], lo = 24 * 60, hi = 0;
    for (var i = 0; i < 7; i++) { var dd = new Date(mon); dd.setDate(mon.getDate() + i); var l = o.on(dd); week.push({ d: dd, l: l }); l.forEach(function (x) { lo = Math.min(lo, x.startMinute); hi = Math.max(hi, x.endMinute); }); }
    if (hi <= lo) { lo = 8 * 60; hi = 16 * 60; }
    lo = Math.floor(lo / 60) * 60; hi = Math.max(lo + 4 * 60, Math.ceil(hi / 60) * 60);
    var list = o.on(sel), PX = 1.05, tops = o.top ? o.top(sel) : [];
    var strip = '<div class="cwk">' + week.map(function (w, i) {
      var t = w.d.getTime();
      return '<button class="cd press' + (t === sel.getTime() ? " on" : "") + (t === today ? " today" : "") + '" data-act="calday" data-t="' + t + '" aria-label="' + DAYS[w.d.getDay()] + " " + w.d.getDate() + '"><span>' + LET7[i] + "</span><b>" + w.d.getDate() + "</b><i" + (o.top && o.top(w.d).length ? ' class="ex"' : w.l.length ? ' class="has"' : "") + "></i></button>";
    }).join("") + "</div>";
    var head = '<div class="cdh"><b>' + DAYS[sel.getDay()].charAt(0).toUpperCase() + DAYS[sel.getDay()].slice(1) + ", " + sel.getDate() + " " + MONTHS[sel.getMonth()] + "</b><span>" + (list.length ? plural(list.length, "zajęcia", "zajęcia", "zajęć") : tops.length ? "" : "bez zajęć") + "</span></div>";
    var body, topH = tops.map(function (x) { return '<div class="ctop" style="--k:' + x.k + '">' + esc(x.t) + "</div>"; }).join("");
    if (!list.length) {
      var nx = null; for (var k = 1; k < 15 && !nx; k++) { var d2 = new Date(sel); d2.setDate(sel.getDate() + k); if (o.on(d2).length) nx = d2; }
      body = tops.length ? "" : '<div class="cfree"><b>Wolne</b>' + (nx ? '<button class="pill w sm press" data-act="calday" data-t="' + nx.getTime() + '">Następne: ' + DAYS[nx.getDay()] + " " + nx.getDate() + "." + (nx.getMonth() + 1) + "</button>" : "") + "</div>";
    } else {
      // nakładające się zajęcia obok siebie
      var cols = [], ends = [];
      list.forEach(function (x) { var c = 0; while (ends[c] > x.startMinute) c++; ends[c] = x.endMinute; cols.push(c); });
      var ncol = Math.max.apply(null, cols) + 1;
      var lines = "";
      for (var h = lo; h <= hi; h += 60) lines += '<div class="hl" style="top:' + Math.round((h - lo) * PX) + 'px"><span>' + hm(h) + "</span></div>";
      var nowM = new Date(), nm = nowM.getHours() * 60 + nowM.getMinutes();
      var nowLine = sel.getTime() === today && nm >= lo && nm <= hi ? '<div class="cnow" style="top:' + Math.round((nm - lo) * PX) + 'px"></div>' : "";
      var evs = list.map(function (x, j) {
        var top = Math.round((x.startMinute - lo) * PX), ht = Math.max(34, Math.round((x.endMinute - x.startMinute) * PX) - 3);
        var t = typeOf(typeKey(x.lessonType)), href = o.href(x, sel);
        var past = sel.getTime() < today || (sel.getTime() === today && x.endMinute <= nm), live = st.o.live && sel.getTime() === today && x.startMinute <= nm && x.endMinute > nm;
        var w = 100 / ncol, tag = href ? "a" : "div";
        return "<" + tag + ' class="cev' + (href ? " press" : "") + (past ? " past" : "") + (live ? " live2" : "") + '"' + (href ? ' href="' + href + '" data-link' : "") + ' style="top:' + top + "px;height:" + ht + "px;left:calc(" + (cols[j] * w) + "% + 52px);width:calc(" + w + "% - 54px - " + (ncol > 1 ? 0 : 0) + "px);" + fieldVars(x.subject.place || "paris") + '">' +
          "<b>" + esc(x.subject.name) + "</b><span>" + esc([t[0] !== "inne" ? t[0] : x.lessonType, x.room].filter(Boolean).join(" · ")) + "</span>" + (ht > 60 ? "<em>" + hm(x.startMinute) + "–" + hm(x.endMinute) + "</em>" : "") + "</" + tag + ">";
      }).join("");
      body = '<div class="cgrid" style="height:' + (Math.round((hi - lo) * PX) + 14) + 'px">' + lines + evs + nowLine + "</div>";
    }
    st.root.innerHTML = strip + '<div class="cbody' + (dir > 0 ? " cin-r" : dir < 0 ? " cin-l" : "") + '">' + head + topH + body + "</div>";
  }

  // osoba z Duo: jej profil jak w prototypie (zeszyty, kolokwium, dziś, semestr)
  function duoPerson(id, sub, dir) {
    tabBar(null);
    if (!signedIn()) { replaceTo("/zeszyty/#zaloguj", "up"); return; }
    if (!sub) loading();
    return Promise.all([duoPersonData(id), duoLive()]).then(function (rr) {
      var P = rr[0], L = rr[1][id] || null;
      if (!P) return lost("subject");
      var zm = /^z\/([0-9a-f]{8})$/.exec(sub || "");
      if (zm) return duoSubject(P, zm[1], dir);
      var first = P.name.split(" ")[0], pr = P.prof, m = P.m;
      var since = P.pair.since ? new Date(P.pair.since) : null;
      var line = [pr.field, pr.year ? pr.year + " rok" : ""].filter(Boolean).join(", ");
      line = [line, pr.university].filter(Boolean).join(" · ") || (since && !isNaN(since) ? "W Duo od " + since.getDate() + " " + MONTHS[since.getMonth()] : "W Duo");
      var withNotes = P.subs.filter(function (s) { return s.notes.length; });
      // kolokwium: najbliższe jej (widać je w Duo), a bez tego Twoje z przedmiotu, który macie oboje
      var hx = P.exams[0] || null, ex = null, exSub = null;
      if (m) m.exams.some(function (e) { var s0 = P.subs.filter(function (x) { return x.mine === e.subject && (!hx || x === hx.subject); })[0]; if (s0) { ex = e; exSub = s0; } return !!s0; });
      if (!hx && ex) hx = { title: ex.title, subject: exSub, date: ex.date };
      function examNote(s0) { var e = P.exams.filter(function (x) { return x.subject === s0; })[0] || (ex && s0 === exSub ? ex : null); return e ? " · " + e.title.toLowerCase() + " " + e.date.getDate() + " " + MONTHS[e.date.getMonth()] : ""; }
      var car = P.subs.slice(0, 12).map(function (s) {
        return '<a class="press" href="/zeszyty/#duo/o/' + esc(id) + "/z/" + s.id8 + '" data-link>' + cover(s.name, s.place, 1.06, s.notes.length) + '<div class="cnt">' + examNote(s).replace(/^ · /, "") + "</div></a>";
      }).join("");
      var exCard = "";
      if (hx) {
        var sq = "";
        if (ex) {
          var scope = examScope(ex), days = {}, have = 0;
          exSub.notes.forEach(function (n) { days[duoIso(n)] = 1; });
          scope.forEach(function (n) { if (days[n.lesson_date]) have++; });
          var tot = Math.max(scope.length, 1), shown = Math.min(tot, 8);
          sq = Array.apply(null, Array(shown)).map(function (_, i) { return '<i class="' + (i < Math.round(have * shown / tot) ? "f" : "") + '"></i>'; }).join("") + "<span>" + esc(first) + " ma " + have + " z " + scope.length + " " + (scope.length === 1 ? "tematu" : "tematów") + "</span>";
        } else sq = "<span style=\"margin-left:0\">" + plural(hx.subject.notes.length, "notatka", "notatki", "notatek") + " " + esc(first) + " z tego przedmiotu</span>";
        var exHref = ex ? "/zeszyty/#z/" + ex.subject.id8 + "/kolos" : "/zeszyty/#duo/o/" + esc(id) + "/z/" + hx.subject.id8;
        exCard = '<div class="zpole dex" style="' + fieldVars(hx.subject.place || "paris") + '"><h2 class="d">' + esc(hx.title) + " " + inDays(daysTo(hx.date)) + "</h2><p>" + esc(hx.subject.name) + ", " + hx.date.getDate() + " " + MONTHS[hx.date.getMonth()] + '</p><div class="sq">' + sq + '</div><a class="jkey pap" href="' + exHref + '" data-link>Ucz się</a></div>';
      }
      // plan: jak Kalendarz na iPhonie; teraz trwające zajęcia na górze
      var now = new Date(), mins = now.getHours() * 60 + now.getMinutes(), par = m && m.parity;
      function on(day) { return slotsFilter(P.slots, day, par); }
      // „teraz” tylko z prawdziwego notowania; przedmiot: Twój dopięty, a bez tego ten z jej planu na tę godzinę
      var cur = null;
      if (L) {
        var mineS = L.my && m ? myById(L.my) : null, slotS = on(now).filter(function (x) { return x.startMinute <= mins && x.endMinute > mins; })[0];
        cur = { name: mineS ? mineS.name : slotS ? slotS.subject.name : "", room: !mineS && slotS ? slotS.room : "" };
      }
      var byDay = {};
      P.notes.forEach(function (n) { byDay[duoIso(n) + "|" + String(n.subject_id || n.subject_name).toLowerCase()] = n; });
      var planHtml = P.slots.length || P.exams.length ? '<div class="sec"><h2 class="d">Plan</h2><span class="more">' + esc(first) + "</span></div>" +
        '<div class="cal"></div>' : "";
      // semestr: jej notatki po kolei, najnowsze u góry
      var tl = P.notes.slice(0, 8).map(function (n) {
        var dt = duoDate(n), s = P.subs.filter(function (x) { return x.notes.indexOf(n) >= 0; })[0] || { name: n.subject_name || "", place: "paris" }, t = typeOf(typeKey(n.lesson_type));
        return '<a class="dzr press" href="/zeszyty/#duo/n/' + esc(n.id) + '" data-link><span class="dzm"><img src="/app/m/ikona-' + s.place + '.svg" width="38" height="38" alt=""></span><span class="dzt"><b class="d">' + esc(n.topic || t[2]) + "</b><span>" + esc(s.name) + ", " + esc(t[0] !== "inne" ? t[2].toLowerCase() : n.lesson_type || "zajęcia") + '</span></span><span class="dzw">' + (dt ? dt.getDate() + " " + MON3[dt.getMonth()] : "") + "</span></a>";
      }).join("");
      var s = screen("pad web", topBar({ back: true, title: "Duo" }) +
        '<div class="hdr"><div class="who"><div class="av62">' + mono(P.name, 64, !!cur, P.id) + "</div>" +
        '<div><h1 class="d' + (P.name.length > 16 ? " long" : "") + '">' + esc(P.name) + '</h1><div class="nick">' + esc(line) + "</div>" +
        (cur ? '<div class="lvn">Notuje teraz' + (cur.name ? " · " + esc([cur.name, cur.room].filter(Boolean).join(" · ")) : "") + "</div>" : "") + "</div></div>" +
        '<div class="meta1"><b>' + P.notes.length + "</b> " + plural(P.notes.length, "notatka", "notatki", "notatek").replace(/^\d+ /, "") + " · <b>" + P.subs.length + "</b> " + plural(P.subs.length, "przedmiot", "przedmioty", "przedmiotów").replace(/^\d+ /, "") + "</div>" +
        '<div class="acts"><button class="pill w grow press fr" data-act="duomenu">' + I.ok.replace('class="tick"', 'class="tk"').replace(/width="22" height="22"/, 'width="18" height="18"') + "<span>W Duo</span></button>" +
        '<button class="circ press" data-act="duomenu" aria-label="Więcej">' + I.dots + "</button></div></div>" +
        // telefon: zeszyty, kolokwium i plan, semestr; komputer: kolokwium i plan w prawej kolumnie
        '<div class="wc wper"><div class="a"><h2 class="d" style="margin-top:28px">Zeszyty</h2>' + (car ? '<div class="car">' + car + "</div>" : '<p class="mut" style="margin-top:8px">' + esc(first) + " nie ma jeszcze zeszytów, które widzisz.</p>") +
        '</div><div class="b">' + exCard + planHtml + '</div><div class="c">' + (tl ? '<h2 class="d">Notatki</h2><div>' + tl + "</div>" : "") + "</div></div>" +
        (!withNotes.length && P.subs.length ? '<p class="mut" style="margin-top:14px">Notatki ' + esc(first) + " zobaczysz, gdy połączycie przedmioty w aplikacji na Macu albo iPadzie.</p>" : "") +
        '<div style="height:40px"></div>', dir);
      s._duo = { id: id, name: P.name, kind: P.pair.kind };
      calMount($(".cal", s), { sel: now, on: on, live: !!cur, top: function (day) {
        return P.exams.filter(function (e) { return isoDay(e.date) === isoDay(day); }).map(function (e) { return { t: e.title + " · " + e.subject.name, k: PLACES[e.subject.place || "paris"][0] }; });
      }, href: function (x, day) {
        var n = byDay[isoDay(day) + "|" + String(x.subject.id || x.subject.name).toLowerCase()];
        return n ? "/zeszyty/#duo/n/" + n.id : "/zeszyty/#duo/o/" + id + "/z/" + x.subject.id8;
      } });
    }).catch(function () { lost("net"); });
  }
  // zeszyt osoby z Duo: jej notatki z jednego przedmiotu, jak zeszyt w aplikacji
  function duoSubject(P, sid8, dir) {
    var s = P.subs.filter(function (x) { return x.id8 === sid8; })[0];
    if (!s) return lost("subject");
    return subjectView(duoList(P, s), dir);
  }
  function duoList(P, s) {
    var notes = subjectNotes({ notes: s.notes.map(function (n) { return { id: n.id, topic: String(n.topic || "").trim(), type: typeKey(n.lesson_type), lesson_date: duoIso(n), content: {} }; }) });
    return { kind: "o", subject: s.name, author: P.name.split(" ")[0], place: s.place, notes: notes, subj: s.mine, base: "/zeszyty/#duo/o/" + P.id + "/z/" + s.id8 };
  }
  function duoMenu() {
    var cur = current && current._duo;
    if (!cur) return;
    sheet('<h3 class="d">' + esc(cur.name) + '</h3><button class="mrow press" data-act="duoreport"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#2A2A22" stroke-width="1.7" stroke-linecap="round"><path d="M4 17V3.5M4 4h10l-2 3.5 2 3.5H4"/></svg>Zgłoś profil</button>' +
      '<button class="mrow press" data-act="duoremove"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#2A2A22" stroke-width="1.7" stroke-linecap="round"><circle cx="8" cy="7" r="3.3"/><path d="M2.5 17c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5M13.5 9.5h5"/></svg>Usuń z Duo</button>' +
      '<button class="mrow red press" data-act="duoblock"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#B4472F" stroke-width="1.8" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="M5 5l10 10"/></svg>Zablokuj</button>');
  }
  function duoConfirm(what) {
    var cur = current && current._duo, first = cur ? esc(cur.name.split(" ")[0]) : "";
    sheet(what === "block"
      ? '<h2 class="d">Zablokować tę osobę?</h2><p class="mut" style="margin-top:8px">' + first + ' nie zobaczy Twoich notatek ani planu, a Ty jej. Zniknie z Twojego Duo.</p><button class="jkey pap full" data-act="duoblockok">Zablokuj</button><button class="skip" data-act="closesheet">Anuluj</button>'
      : '<h2 class="d">Usunąć tę osobę z Duo?</h2><p class="mut" style="margin-top:8px">' + first + ' i Ty przestaniecie widzieć swoje nowe notatki i plan. Możecie połączyć się znowu kodem.</p><button class="jkey pap full" data-act="duoremoveok">Usuń z Duo</button><button class="skip" data-act="closesheet">Anuluj</button>', "ink");
  }
  function duoEnd(fn, done) {
    var cur = current && current._duo;
    if (!cur) return;
    sheet(null);
    AU.client().rpc(fn, { p_user: cur.id }).then(function (r) {
      if (r && r.error) throw r.error;
      ME.duo = null; if (ME.duoP) delete ME.duoP[cur.id];
      toast(done); replaceTo("/zeszyty/#duo", "back");
    }).catch(function () { toast(fn === "duo_remove" ? "Usunąć może osoba, która dodała Was do paczki" : "Nie udało się. Spróbuj jeszcze raz"); });
  }
  function duoNote(id, sub, dir, book) {
    tabBar(null);
    var open = current && current._book && $('.lec[data-n="' + short8(id) + '"]', current) ? current._list : null;
    if (!open) loading();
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
      var place = duoPlace(n);
      var note = { topic: n.topic, lesson_date: duoIso(n), content: co, type: typeKey(n.lesson_type) };
      var dctx = { kind: "d", subject: n.subject_name || "", author: String(n.owner_name || "").split(" ")[0], place: place, note: note, base: "/zeszyty/#duo/n/" + id };
      if (sub === "fiszki") return cardsScreen(dctx, V.cardsOf(co), dir);
      if (!wide()) return noteView(dctx, dir);
      return Promise.resolve(book || open || duoBook(id)).then(function (L) {
        if (!L) return noteView(dctx, dir);
        var ln = L.notes.filter(function (x) { return x._id8 === short8(id); })[0] || {};
        dctx.note.id = id; dctx.note._id8 = short8(id); dctx.note._no = ln._no; dctx.note._of = ln._of; dctx.notes = null; dctx.place = L.place;
        var s = bookView(L, dctx, dir); s._list = L; s._up = L.base.replace(/\/z\/[0-9a-f]{8}$/, "");
        return s;
      });
    }).catch(function () { lost("net"); });
  }
  // zeszyt osoby z Duo, w którym jest ta notatka
  function duoBook(id) {
    return duoData().then(function (du) {
      var row = du.notes.filter(function (n) { return String(n.id) === String(id); })[0];
      return row ? duoPersonData(String(row.owner_id)) : null;
    }).then(function (P) {
      var s = P && P.subs.filter(function (x) { return x.notes.some(function (n) { return String(n.id) === String(id); }); })[0];
      return s ? duoList(P, s) : null;
    }).catch(function () { return null; });
  }

  // ---------- szukaj, konto ----------
  function ikona(place) { return '<img class="ikm" src="/app/m/ikona-' + place + '.svg" width="38" height="38" alt="">'; }
  function searchScreen(dir) {
    tabBar(null);
    return myData().then(function (m) {
      var s = screen("pad szuk", '<div class="srch"><label class="sfield">' + SEARCH + '<input id="sq" type="search" placeholder="Temat, pojęcie, osoba" autocomplete="off" enterkeyhint="search"></label><button class="skip2 press" data-back>Anuluj</button></div><div id="sres"></div>', dir);
      var q = $("#sq", s), res = $("#sres", s), du = null;
      if (signedIn()) duoData().then(function (x) { du = x; run(); }).catch(function () {});
      // podświetlenie znalezionego fragmentu bez zgadywania odmiany: szukamy w tekście bez polskich znaków
      function mark(text, t) {
        text = String(text || ""); var f = SY.fold(text), k = f.indexOf(t);
        return k < 0 ? esc(text) : esc(text.slice(0, k)) + "<mark>" + esc(text.slice(k, k + t.length)) + "</mark>" + esc(text.slice(k + t.length));
      }
      // przed pisaniem: ostatnie notatki i zeszyty, żeby ekran nie był pusty
      function start() {
        var last = [];
        (m ? m.subjects : []).forEach(function (sb) { sb.notes.slice(0, 5).forEach(function (n) { last.push({ s: sb, n: n }); }); });
        if (!last.length) return "";
        last.sort(function (a, b) { return b.n.at - a.n.at; });
        return '<h2 class="d sgh">Ostatnie notatki</h2>' + last.slice(0, 5).map(function (x) {
          return '<a class="srow press" href="/zeszyty/#z/' + x.s.id8 + "/n/" + x.n._id8 + '" data-link>' + ikona(x.s.place) + '<span class="sx"><b>' + esc(x.n.topic || typeOf(x.n.type)[2]) + "</b><span>" + esc(x.s.name) + " · " + esc(dayShort(x.n.lesson_date)) + "</span></span></a>";
        }).join("") + '<h2 class="d sgh">Zeszyty</h2><div class="zesty">' + m.subjects.filter(function (sb) { return sb.notes.length; }).map(function (sb) {
          return '<a class="zest press" style="' + fieldVars(sb.place) + '" href="/zeszyty/#z/' + sb.id8 + '" data-link><span class="d">' + sb.notes.length + '</span><b class="d">' + bezSierotek(esc(sb.name)) + "</b></a>";
        }).join("") + "</div>";
      }
      function run() {
        var t = SY.fold(q.value).trim();
        if (t.length < 2) { res.innerHTML = start(); return; }
        var to = pastedLink(q.value);
        if (to) { res.innerHTML = '<a class="srow press" href="' + esc(to) + '" data-link style="margin-top:14px"><span class="sx"><b>Otwórz ten link</b><span>' + esc(q.value.trim().replace("https://", "")) + "</span></span></a>"; return; }
        var notes = [], cards = [], ppl = [];
        (m ? m.subjects : []).forEach(function (sb) {
          sb.notes.forEach(function (n) {
            var co = n.content || {}, hay = SY.fold([sb.name, n.topic, co.summary].concat((co.concepts || []).map(function (k) { return k.term; })).join(" "));
            if (hay.indexOf(t) >= 0) notes.push('<a class="srow press" href="/zeszyty/#z/' + sb.id8 + "/n/" + n._id8 + '" data-link>' + ikona(sb.place) + '<span class="sx"><b>' + mark(n.topic || typeOf(n.type)[2], t) + '</b><span>' + esc(sb.name) + " · " + esc(typeOf(n.type)[2].toLowerCase() + " " + n._no) + "</span></span></a>");
          });
          (sb.cards || []).forEach(function (c) {
            if (cards.length < 8 && SY.fold(c.front + " " + c.back).indexOf(t) >= 0) cards.push('<a class="srow press" href="/zeszyty/#z/' + sb.id8 + (c.from && sb.notes.some(function (n) { return n._id8 === short8(c.from); }) ? "/n/" + short8(c.from) : "") + '/fiszki" data-link>' + ikona(sb.place) + '<span class="sx"><b>' + mark(c.front, t) + "</b><span>" + esc(String(c.back).slice(0, 80)) + "</span></span></a>");
          });
        });
        if (du) {
          du.notes.forEach(function (n) {
            if (SY.fold([n.topic, n.subject_name, n.summary].join(" ")).indexOf(t) >= 0) notes.push('<a class="srow press" href="/zeszyty/#duo/n/' + esc(n.id) + '" data-link>' + ikona(duoPlace(n)) + '<span class="sx"><b>' + mark(n.topic || "Notatka z zajęć", t) + "</b><span>" + esc([n.subject_name, n.lesson_type, String(n.owner_name || "").split(" ")[0]].filter(Boolean).join(" · ")) + "</span></span></a>");
          });
          du.pairs.forEach(function (p) {
            var nm = String(p.name || ""), has = du.notes.filter(function (n) { return n.owner_id === p.partner_id && SY.fold([n.topic, n.summary].join(" ")).indexOf(t) >= 0; }).length;
            if (SY.fold(nm).indexOf(t) >= 0 || has) ppl.push('<a class="srow press" href="/zeszyty/#duo/o/' + esc(p.partner_id) + '" data-link>' + mono(nm || "?", 42, false, p.partner_id) + '<span class="sx"><b>' + mark(nm, t) + "</b><span>" + (has ? "W Duo · " + plural(has, "notatka", "notatki", "notatek") + " o tym" : "W Duo") + "</span></span></a>");
          });
        }
        function grp(h, l, max) { return l.length ? '<h2 class="d sgh">' + h + "</h2>" + l.slice(0, max).join("") : ""; }
        res.innerHTML = grp("Notatki", notes, 30) + grp("Fiszki", cards, 8) + grp("Osoby", ppl, 8) || '<p class="mut" style="margin-top:18px">Nic nie znalazłem.</p>';
      }
      q.addEventListener("input", run);
      run();
      if (!SHOT) setTimeout(function () { q.focus(); }, 300);
    });
  }
  // Twój profil jak w prototypie: to samo imię, kierunek i opis widzą osoby z Duo (Mac, iPad, strona)
  function meScreen(dir) {
    tabBar(null);
    var who = AU && AU.peek();
    if (!who) { replaceTo("/zeszyty/#zaloguj", "up"); return; }
    return AU.ready().then(function () {
      var c = AU.client();
      return Promise.all([c.rpc("duo_profile_get"), c.from("shared_profiles").select("code"), myData().catch(function () { return null; }), c.rpc("duo_privacy_get").then(function (x) { return x; }, function () { return null; })]);
    }).then(function (r) {
      var pr = (r[0] && !r[0].error && r[0].data) || {}, code = r[1] && r[1].data && r[1].data[0] && r[1].data[0].code, m = r[2];
      var pv = r[3] && !r[3].error && r[3].data ? r[3].data : null;
      var name = String(pr.name || (m && m.name) || who.name || "").trim();
      var line = [[pr.field, pr.year ? pr.year + " rok" : ""].filter(Boolean).join(", "), pr.university].filter(Boolean).join(" · ");
      var s = fieldScreen("athens", "kob mej", band({ cls: "mbn", over: "Twój profil", html: '<div class="who"><div class="av62">' + mono(name || who.email, 64, false, who.id) + '</div><div><h1 class="d' + (name.length > 16 ? " long" : "") + '">' + esc(name || "Twoje konto") + '</h1><div class="nick">' + esc(line || (/@privaterelay\.appleid\.com$/i.test(who.email) ? "konto Apple" : who.email)) + '</div></div></div><button class="pill w dbf press" data-act="meedit">Edytuj profil</button>' }) + '<div class="mjp">' +
        '<button class="card mbio press" data-act="meedit"><span class="fl">Opis</span><span>' + (pr.bio ? esc(pr.bio) : '<span class="mut">Kierunek, rok, czego się uczysz</span>') + "</span></button>" +
        (code ? '<button class="jkey ink full" data-act="meshare" style="margin-top:16px">Udostępnij profil</button>' : "") +
        (pv ? whoSees(pv, code, m) : "") +
        '<h2 class="d" style="margin-top:30px">Konto</h2><div class="card" style="padding:4px 16px;margin-top:12px"><a class="zrow press" href="/konto/"><span style="flex:1"><b>Konto i urządzenia</b><div class="mut small">' + esc(/@privaterelay\.appleid\.com$/i.test(who.email) ? "Apple · ukryty e-mail" : who.email) + "</div></span>" + I.chev + '</a><a class="zrow press" href="/#o-edunote" data-link><span style="flex:1"><b>O EduNote</b></span>' + I.chev + "</a></div>" +
        '<button class="pill s dbf press" data-act="signout" style="margin-top:26px">Wyloguj się</button></div>', dir);
      s._me = { pr: pr, name: name, code: code, pv: pv };
    }).catch(function () { lost("net"); });
  }
  // „Kto co widzi”: plan i „teraz” dla osób z Duo albo nikogo, przedmioty ukryte przed wszystkimi z Duo
  function whoSees(pv, code, m) {
    var hid = (pv.hidden_subjects || []).map(function (x) { return String(x).toLowerCase(); });
    var subs = m ? m.subjects : [];
    return '<div class="sec"><h2 class="d">Kto co widzi</h2></div><div class="card set" style="padding:0">' +
      '<div class="r"><span>Zeszyty i notatki</span><span class="v">' + (code ? "każdy z linkiem" : "osoby z Duo") + "</span></div>" +
      '<div class="r"><span>Plan i „teraz”</span><div class="chooser"><button class="press' + (pv.plan_hidden ? "" : " on") + '" data-act="pvplan" data-v="0">Duo</button><button class="press' + (pv.plan_hidden ? " on" : "") + '" data-act="pvplan" data-v="1">Nikt</button></div></div></div>' +
      (subs.length ? '<div class="sec"><h2 class="d">Ukryj przedmiot</h2></div><div class="card set" style="padding:0">' + subs.map(function (x) {
        var off = hid.indexOf(String(x.id).toLowerCase()) >= 0;
        return '<div class="r">' + ikona(x.place) + '<span style="flex:1;min-width:0">' + esc(x.name) + '</span><button class="sw press' + (off ? " on" : "") + '" data-act="pvsub" data-id="' + esc(String(x.id).toLowerCase()) + '" aria-label="Ukryj ' + esc(x.name) + '"></button></div>';
      }).join("") + "</div>" : "");
  }
  function pvSave(change) {
    var cur = current && current._me; if (!cur || !cur.pv) return;
    var pv = { plan_hidden: !!cur.pv.plan_hidden, hidden_subjects: (cur.pv.hidden_subjects || []).slice() };
    change(pv);
    var y = window.scrollY;
    AU.client().rpc("duo_privacy_set", { p_plan_hidden: pv.plan_hidden, p_hidden_subjects: pv.hidden_subjects }).then(function (r) {
      if (r && r.error) throw r.error;
      cur.pv = r.data || pv; toast("Zapisane"); render(null, y);
    }).catch(function () { toast("Nie udało się zapisać"); });
  }
  function meEdit() {
    var cur = current && current._me; if (!cur) return;
    var pr = cur.pr;
    sheet('<h3 class="d">Twój profil</h3><p class="mut small" style="margin-top:4px">Widzą go osoby z Duo.</p>' +
      '<label class="ef"><span>Imię</span><input id="eName" maxlength="40" value="' + esc(cur.name) + '"></label>' +
      '<label class="ef"><span>Kierunek</span><input id="eField" maxlength="80" placeholder="np. Zarządzanie" value="' + esc(pr.field || "") + '"></label>' +
      '<div class="ef"><span>Rok</span><div class="eyear">' + [1, 2, 3, 4, 5].map(function (y) { return '<button class="press' + (pr.year === y ? " on" : "") + '" data-act="meyear" data-y="' + y + '">' + y + "</button>"; }).join("") + "</div></div>" +
      '<label class="ef"><span>Uczelnia</span><input id="eUni" maxlength="120" placeholder="np. UŁ" value="' + esc(pr.university || "") + '"></label>' +
      '<label class="ef"><span>Opis</span><input id="eBio" maxlength="80" placeholder="np. Makro i statystyka" value="' + esc(pr.bio || "") + '"></label>' +
      '<button class="jkey ink full" data-act="mesave" style="margin-top:18px">Zapisz</button>');
  }
  function meSave() {
    var cur = current && current._me; if (!cur) return;
    var pr = cur.pr, y = $(".eyear .on"), v = function (id) { var e = $("#" + id); return e ? e.value.trim() : ""; };
    var args = { p_name: v("eName") || cur.name, p_field: v("eField"), p_year: y ? +y.dataset.y : null, p_grp: pr.grp || "", p_university: v("eUni"), p_bio: v("eBio"), p_portrait: pr.portrait || 0, p_ink: typeof pr.ink === "number" ? pr.ink : -1 };
    AU.client().rpc("duo_profile_set", args).then(function (r) {
      if (r && r.error) throw r.error;
      sheet(null); toast("Zapisane"); render(null, 0);
    }).catch(function () { toast("Nie udało się zapisać"); });
  }
  function inviteSheet() {
    sheet('<h3 class="d">Zaproś do Duo</h3><p class="mut">Wyślij link do EduNote osobie z roku. Parę łączycie w aplikacji na Macu albo iPadzie, a jej notatki zobaczysz tutaj.</p><button class="jkey pap full" data-act="sharelink">Wyślij link</button>', "wenecja");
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
      if (sameBook(href)) { replaceTo(href, "pane"); return; }
      nav(href, ln.dataset.dir || "push", ln.hasAttribute("data-vt")); return;
    }
    if (!a) return;
    var act = a.dataset.act, cur = current && current._profile;
    if (act === "install") installSheet();
    // strona startowa: zadanie do spróbowania
    if (act === "sttask") {
      var tk = a.closest(".st-task"), good = a.dataset.v === "1", an = $(".st-ans", tk);
      a.classList.add(good ? "ok" : "no");
      an.hidden = false;
      $("b", an).textContent = good ? "Dobrze" : "Jeszcze nie";
      $("span", an).textContent = good ? "1 : (1 − 0,75) = 4, a 4 · 20 = 80 mld zł" : "Policz najpierw mnożnik: 1 : (1 − 0,75)";
      if (good) tk.querySelectorAll(".st-opts button").forEach(function (b) { b.disabled = true; });
    }
    else if ((act === "apple" || act === "googlewait") && PREVIEW) toast("Apple i Google działają na edunote.pl. Tutaj zaloguj się kodem z e-maila.");
    else if (act === "apple") {
      AU.signInApple(location.origin + "/zaloguj/").then(function (s) { if (s) signedInDone(s); }).catch(function (er) { var el = $("#lerr"); if (el && er && er.message) el.textContent = er.message; });
    }
    else if (act === "googlewait") toast("Chwila, wczytuję logowanie Google");
    else if (act === "invite") inviteSheet();
    else if (act === "ytsheet") ytSheet();
    else if (act === "ytadd") ytAdd();
    else if (act === "duomenu") duoMenu();
    else if (act === "meedit") meEdit();
    else if (act === "mesave") meSave();
    else if (act === "meyear") { $$(".eyear button").forEach(function (b) { b.classList.toggle("on", b === a && !a.classList.contains("on")); }); }
    else if (act === "meshare") { var mc = current && current._me; if (mc && mc.code) share(mc.name + " · EduNote", mc.name + ": zeszyty i notatki z zajęć w EduNote", location.origin + "/u/#" + mc.code); }
    else if (act === "calday") { var ck = a.closest("[data-cal]"); if (ck) calSel(ck.getAttribute("data-cal"), new Date(+a.dataset.t)); }
    else if (act === "duoblock") duoConfirm("block");
    else if (act === "duoremove") duoConfirm("remove");
    else if (act === "duoblockok") duoEnd("duo_block", "Zablokowane");
    else if (act === "duoremoveok") { var dk = current && current._duo; duoEnd(dk && dk.kind === "friend" ? "duo_disconnect" : "duo_remove", "Usunięte z Duo"); }
    else if (act === "duoreport") { var dr = current && current._duo; sheet(null); if (dr) AU.client().rpc("duo_report", { p_user: dr.id, p_reason: "", p_context: "profile-web" }).then(function () { toast("Zgłoszenie wysłane"); }, function () { toast("Nie udało się wysłać"); }); }
    else if (act === "plan") { var rl = $(".rail.fold, .rail.open"); if (rl) { rl.classList.toggle("fold"); rl.classList.toggle("open"); a.classList.toggle("on"); } }
    else if (act === "ktab") {
      $$(".ktabs button").forEach(function (b) { b.classList.toggle("on", b === a); });
      $$(".lgrp").forEach(function (g) { g.hidden = !!a.dataset.k && g.dataset.k !== a.dataset.k; });
    }
    else if (act === "sharelink") { sheet(null); share("EduNote", "Uczę się z EduNote. Dołącz, wymienimy się notatkami:", location.origin + "/"); }
    else if (act === "signout") {
      var uid = ME.uid;
      eduInk(null); myMark = null; AU.signOut().then(function () { return uid ? SY.clear(uid) : null; }).then(function () { ME.m = null; ME.duo = null; ME.pods = null; TS = null; try { localStorage.removeItem(TS_KEY); } catch (e) {} replaceTo("/zeszyty/", "back"); toast("Wylogowano"); });
    }
    else if (act === "closesheet") { sheet(null); $("#arrowhint").classList.remove("on"); }
    else if (act === "openbrowser") openBrowser();
    else if (act === "copylink") { copy(location.href.replace(/[?&]inapp\b/, "")); }
    else if (act === "join") join(parse(location).code);
    else if (act === "getapp") { if (parse(location).page === "subject" && V.recordClick) V.recordClick("record_subject_click", parse(location).code); }
    else if (act === "retry") render("up");
    else if (act === "trtopic" && current && current._tr) current._tr.topic(a.dataset.k);
    else if (act === "tragain" && current && current._tr) current._tr.again();
    else if (act === "trretry" && current && current._tr) current._tr.retry();
    else if (act === "pvplan") pvSave(function (pv) { pv.plan_hidden = a.dataset.v === "1"; });
    else if (act === "pvsub") pvSave(function (pv) { var id = a.dataset.id, i = pv.hidden_subjects.indexOf(id); if (i >= 0) pv.hidden_subjects.splice(i, 1); else pv.hidden_subjects.push(id); });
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
        libSave(kind === "p" ? { kind: "p", code: r.code, subject: cache && cache.subject, author: cache && cache.author, lessons: cache && (cache.notes || []).length, expires_at: cache && cache.expires_at, place: cache && placeOf(cache) }
          : { kind: "n", code: r.code, subject: cache && cache.subject, topic: cache && cache.topic, expires_at: cache && cache.expires_at });
        toast(standalone() ? "Zapisane w Zeszytach" : "Zapisane. Dodaj EduNote do ekranu, żeby mieć je pod ręką");
      }
      libSync();
      if (kind === "p") { render(null, window.scrollY); return; } // wraca „Dołącz”
      $$(".bm").forEach(function (b) { b.outerHTML = bmIcon(libHas(kind, r.code)); });
      bump();
    }
  });
  function bump() { $$(".bm").forEach(function (b) { if (b.animate) b.animate([{ transform: "scale(1)" }, { transform: "scale(1.35)" }, { transform: "scale(1)" }], { duration: 320, easing: "ease-out" }); }); }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { if ($("#sh").classList.contains("on")) sheet(null); else goBack(); } });

  // klawiatura na komputerze: spacja odsłania fiszkę, 1-3 to ocena; w pytaniach 1-4 albo A-D wybiera, Enter idzie dalej
  document.addEventListener("keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || $("#sh").classList.contains("on")) return;
    var f = document.activeElement, k = e.key.toLowerCase(), go = k === " " || k === "enter", b = null;
    if (f && (/^(input|textarea|select)$/i.test(f.tagName) || (go && /^(a|button)$/i.test(f.tagName) && !f.closest("#qo, #qc, #rate")))) return;
    var qc = $("#qc"), n = k.length === 1 ? "1234".indexOf(k) : -1;
    if (qc && $("#rate")) b = !qc.classList.contains("open") ? (go ? $("#fshow") : null) : n >= 0 ? $$("#rate button")[n] : null;
    else if ($("#qo")) { if (n < 0 && k.length === 1) n = "abcd".indexOf(k); b = n >= 0 ? $$("#qo .opt")[n] : go && $("#qnext") && $("#qnext").style.display !== "none" ? $("#qnext") : null; }
    if (b) { e.preventDefault(); b.click(); }
  });

  // ---------- wspólne dla podcasty.js ----------
  window.EDU = { esc: esc, screen: screen, tabTop: tabTop, tabBar: tabBar, h1: h1, subjectNotes: subjectNotes, ME: ME, PLACES: PLACES, d: d,
    MONTHS: MONTHS, MON3: MON3, myData: myData, podList: podList, loading: loading, lost: lost, current: function () { return current; },
    noteAIText: noteAIText, typeOf: typeOf, toast: toast, sheet: sheet, nav: nav, replaceTo: replaceTo, plural: plural, AU: AU,
    SUPABASE: SUPABASE, KEY: KEY, daysTo: daysTo, parse: parse, signedIn: signedIn, share: share, rpc: rpc, placeFor: placeFor,
    openBar: openBar, I: I, subjBy: subjBy, noteBy: noteBy, fieldVars: fieldVars, poleOf: function (p) { return FIELDS[p][0]; }, fieldScreen: fieldScreen, paint: paint, longest: longest, bezSierotek: bezSierotek };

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
