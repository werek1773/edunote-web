// Podcasty na stronie edunote.pl (21.12.2026, Marcin: „najważniejsze, aby to było dostępne od razu na stronie, bo
// stamtąd ludzie będą słuchali, tworzyli swoje generacje i się dzielili”). To samo co w aplikacji 1.2.0 na iPadzie:
// zakładka z okładkami przedmiotów, płyta przedmiotu z częściami „do kolokwium”, mały odtwarzacz nad paskiem kart,
// pełny odtwarzacz z „Tekst” (Wiktor po lewej, Weronika po prawej, słowo po słowie z timing.json) i „Rozdziały”,
// odcinek z notatki (ta sama droga co PodcastDialogue.swift: audioDialogue → bezpieczniki → tts z kwestiami)
// i udostępnianie przez shared_series (/s/KOD otwiera płytę albo jeden odcinek bez logowania).
// Wzór ekranów: docs/podcasty-proste/zrzuty/ipad-pion-*.png. Ładuje się przed app.js; app.js daje window.EDU.
(function () {
  "use strict";
  var E = function () { return window.EDU; };
  var POD = window.EDUPOD = {};
  var DIALOGUE = "rozmowa";
  var STORE = "edunote.podcasty.v1";
  var SLOTS = ["7e5c0001-0000-4000-8000-000000000008"]; // PodcastTopics.State (synchronizacja ustawień)
  POD.topicsPref = SLOTS[0];

  function esc(s) { return E().esc(s); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function mmss(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function minLeft(s) { var m = Math.max(1, Math.round((s || 0) / 60)); return "zostało " + m + " min"; }
  function fold(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[łŁ]/g, "l").toLowerCase().trim(); }

  // ---------- pamięć słuchania (na tym urządzeniu) ----------
  function st() { try { var x = JSON.parse(localStorage.getItem(STORE) || "null"); if (x && x.v === 1) return x; } catch (e) {} return { v: 1, pos: {}, done: {}, vote: {}, rate: 1 }; }
  function stSave(f) { var x = st(); f(x); try { localStorage.setItem(STORE, JSON.stringify(x)); } catch (e) {} return x; }
  function done(id) { return !!st().done[id]; }
  function pos(id) { return st().pos[id] || 0; }

  // ---------- kolory okładek: lekki odcień koloru miejsca na papierze ----------
  function mix(hex, k) {
    var a = parseInt(hex.slice(1), 16), b = 0xFFFEFA;
    var c = [16, 8, 0].map(function (sh) { var x = (a >> sh) & 255, y = (b >> sh) & 255; return Math.round(x * k + y * (1 - k)); });
    return "rgb(" + c.join(",") + ")";
  }
  function ink(place) { return (E().PLACES[place] || ["#2F527A"])[0]; }
  function tint(place, k) { return mix(ink(place), k || 0.13); }
  function pcover(name, place, cls) {
    return '<div class="pcv ' + (cls || "") + '" style="--t:' + tint(place) + ";--k:" + ink(place) + '"><b class="d">' + esc(String(name || "").toUpperCase()) + '</b><img src="/app/m/' + place + '.webp" alt="" loading="lazy"></div>';
  }
  function semester(now) {
    var d = now || new Date(), y = d.getFullYear(), m = d.getMonth();
    if (m >= 8) return "Semestr zimowy " + y + "/" + String(y + 1).slice(-2);
    if (m <= 1) return "Semestr zimowy " + (y - 1) + "/" + String(y).slice(-2);
    return "Semestr letni " + (y - 1) + "/" + String(y).slice(-2);
  }
  function dayText(iso) { var e = E(), x = e.d(iso); return x ? x.getDate() + " " + e.MONTHS[x.getMonth()] : ""; }

  // ---------- tematy przedmiotu (PodcastTopics.plan z aplikacji) ----------
  function clean(groups) {
    var used = {}, out = [];
    groups.slice().filter(function (g) { return g && Array.isArray(g.lessons) && g.lessons.length >= 2 && g.lessons.length <= 3; })
      .sort(function (a, b) { return b.lessons.length - a.lessons.length || (a.lessons.join() < b.lessons.join() ? -1 : 1); })
      .forEach(function (g) {
        var ls = g.lessons.map(function (x) { return String(x).toLowerCase(); });
        if (ls.some(function (x) { return used[x]; })) return;
        ls.forEach(function (x) { used[x] = 1; });
        out.push({ lessons: ls, title: String(g.title || "") });
      });
    return out;
  }
  function plan(order, groups, episodes) {
    var known = {}; order.forEach(function (id) { known[id] = 1; });
    function own(id) { return episodes["note-" + id] ? "note-" + id : null; }
    var made = Object.keys(episodes).sort().map(function (key) {
      var cov = episodes[key];
      if (!cov || cov.length < 2) return null;
      var first = cov.filter(function (x) { return "note-" + x === key; })[0];
      if (!first) return null;
      return { lessons: cov.filter(function (x) { return x === first || !own(x); }), title: "" };
    }).filter(Boolean);
    var used = {}, byFirst = {};
    made.concat(clean(groups)).forEach(function (g) {
      var ids = order.filter(function (id) { return g.lessons.indexOf(id) >= 0 && known[id] && !used[id]; });
      var withOwn = ids.filter(own);
      if (withOwn.length > 1) ids = ids.filter(function (id) { return !own(id) || id === withOwn[0]; });
      if (ids.length < 2) return;
      ids.forEach(function (id) { used[id] = 1; });
      byFirst[ids[0]] = { lessons: ids, title: g.title || null, episode: ids.map(own).filter(Boolean)[0] || null };
    });
    return order.map(function (id) { return byFirst[id] || (used[id] ? null : { lessons: [id], title: null, episode: own(id) }); }).filter(Boolean);
  }
  var EP_RE = /^note-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
  // Tematy jednego przedmiotu po kolei w czasie: { key, title, notes, ep, date, no }
  function topicsOf(s, list) {
    var e = E(), notes = e.subjectNotes(s).slice().sort(function (a, b) { return a.at - b.at; });
    var byId = {}; notes.forEach(function (n) { byId[String(n.id).toLowerCase()] = n; });
    var episodes = {}, items = {};
    list.forEach(function (p) {
      var m = EP_RE.exec(p.id);
      if (!m || !byId[m[1]]) return;
      var ls = ((p.meta && p.meta.lessons) || []).map(function (x) { return String(x).toLowerCase(); });
      episodes[p.id] = ls.indexOf(m[1]) >= 0 ? ls : [m[1]];
      items[p.id] = p;
    });
    var pref = (e.ME.m && e.ME.m.podGroups) || {};
    var groups = ((pref.subjects || {})[String(s.id).toLowerCase()] || (pref.subjects || {})[String(s.id).toUpperCase()] || {}).groups || [];
    return plan(notes.map(function (n) { return String(n.id).toLowerCase(); }), groups, episodes).map(function (pl, i) {
      var ns = pl.lessons.map(function (id) { return byId[id]; }).filter(Boolean);
      var key = pl.episode || "note-" + pl.lessons[0], ep = items[key] || null;
      var types = {}; ns.forEach(function (n) { types[n.type || "inne"] = 1; });
      return { key: key, no: i + 1, title: (ep && ep.title) || pl.title || (ns[0] && ns[0].topic) || "Zajęcia", notes: ns, ep: ep,
        date: ns[0] ? ns[0].lesson_date : "", both: Object.keys(types).length > 1, s: s };
    });
  }
  // Części według terminów z Zaliczeń: temat należy do pierwszego terminu po dacie zajęć
  function partsOf(s, topics) {
    var e = E(), exams = ((e.ME.m && e.ME.m.allExams) || []).filter(function (x) { return x.subject === s; }).sort(function (a, b) { return a.date - b.date; });
    if (!exams.length) return [{ exam: null, topics: topics }];
    var parts = exams.map(function (x) { return { exam: x, topics: [] }; }), rest = { exam: null, topics: [] };
    topics.forEach(function (t) {
      var dt = e.d(t.date), p = null;
      for (var i = 0; i < parts.length; i++) if (!dt || parts[i].exam.date >= dt) { p = parts[i]; break; }
      (p || rest).topics.push(t);
    });
    return parts.concat(rest.topics.length ? [rest] : []).filter(function (p) { return p.topics.length; });
  }
  function listenedOf(topics) { return topics.filter(function (t) { return t.ep && done(t.ep.id); }).length; }
  function noteText(n) {
    var e = E(), t = e.noteAIText(n);
    if (t.length < 200) t = ((n.raw && n.raw.blocks) || []).filter(function (b) { return b.text && b.kindRaw !== "transcript"; }).map(function (b) { return String(b.text).trim(); }).join("\n\n") || t;
    return t;
  }
  function canMake(t) { return t.notes.reduce(function (a, n) { return a + noteText(n).length; }, 0) >= 200; }

  // ---------- lista odcinków konta ----------
  function load() {
    var e = E();
    return e.myData().then(function (m) { return m ? e.podList() : []; });
  }
  function itemOf(id) { var l = E().ME.pods || []; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }

  // ---------- zakładka Podcasty: okładki przedmiotów ----------
  POD.tab = function (m, dir) {
    var e = E();
    var s = e.screen("pad podt", e.tabTop() + e.h1("Podcasty") + '<div class="pgrid" id="pgrid">' + [0, 1, 2, 3].map(function () { return '<div><div class="sk" style="aspect-ratio:1;border-radius:18px"></div></div>'; }).join("") + "</div>", dir);
    return load().then(function (list) {
      if (!s.isConnected) return;
      var cards = m.subjects.map(function (sub) {
        var tp = topicsOf(sub, list);
        if (!tp.length) return "";
        var heard = listenedOf(tp), ex = m.exams.filter(function (x) { return x.subject === sub; })[0];
        var seg = tp.map(function (t) { return '<i class="' + (t.ep ? (done(t.ep.id) ? "h" : "m") : "x") + '"></i>'; }).join("");
        return '<a class="pcard press" href="/zeszyty/#podcasty/' + sub.id8 + '" data-link>' + pcover(sub.name, sub.place) +
          '<div class="pseg2">' + seg + "</div><b>" + esc(sub.name) + '</b><span>Wysłuchano ' + heard + " z " + tp.length + "</span>" +
          (ex ? '<span class="pex">' + esc(ex.title.toLowerCase()) + " " + ex.date.getDate() + " " + e.MON3[ex.date.getMonth()] + "</span>" : "") + "</a>";
      }).join("");
      $("#pgrid", s).outerHTML = cards ? '<div class="pgrid">' + cards + "</div>"
        : '<div class="pempty"><p>Tu będą odcinki z Twoich notatek. Otwórz notatkę i stuknij „Odcinek”.</p><a class="pill w press" href="/zeszyty/" data-link>Moje zeszyty</a></div>';
    });
  };

  // ---------- płyta przedmiotu ----------
  POD.album = function (sid, dir) {
    var e = E();
    e.tabBar("podcasty");
    if (!e.ME.m) e.loading();
    return e.myData().then(function (m) {
      var sub = m && m.subjects.filter(function (x) { return x.id8 === sid; })[0];
      if (!sub) return e.lost("subject");
      return load().then(function (list) { albumDraw(sub, list, dir); });
    }).catch(function () { e.lost("net"); });
  };
  function albumDraw(sub, list, dir, keepY) {
    var e = E(), tp = topicsOf(sub, list), parts = partsOf(sub, tp), heard = listenedOf(tp);
    var missing = tp.filter(function (t) { return !t.ep && canMake(t); });
    var next = tp.filter(function (t) { return t.ep && !done(t.ep.id); })[0] || tp.filter(function (t) { return t.ep; })[0];
    var playing = PL.cur && PL.cur.subjId === sub.id && !PL.a.paused;
    var main = next ? '<button class="pill m key press" data-pact="albumplay">' + (playing ? PAUSE_S + "Pauza" : PLAY_S + (heard ? "Słuchaj dalej" : "Słuchaj")) + " · odcinek " + (playing && PL.cur.no ? PL.cur.no : next.no) + "</button>" : "";
    var html = '<div class="palb" style="--t:' + tint(sub.place, 0.2) + '">' +
      '<a class="pback press" href="/zeszyty/#podcasty" data-link data-dir="back">' + CHEV_L + "Podcasty</a>" +
      '<div class="phead">' + pcover(sub.name, sub.place, "big") + '<div class="pinfo"><div class="mut small" style="font-weight:600">' + semester() + '</div><h1 class="d">' + esc(sub.name) + '</h1><div class="mut">Wysłuchano ' + heard + " z " + tp.length + "</div></div></div>" +
      '<div class="pbtns">' + main + (missing.length ? '<button class="pill s key press" data-pact="makeall">Dorób brakujące (' + missing.length + ")</button>" : "") +
      (tp.some(function (t) { return t.ep; }) ? '<button class="circ press" data-pact="sharealbum" aria-label="Udostępnij">' + e.I.share + "</button>" : "") + "</div></div>" +
      parts.map(function (p, pi) {
        var h = p.exam ? '<div class="ppart"><span><b class="d">Część ' + (pi + 1) + "</b> · do " + esc(p.exam.title.toLowerCase()) + " " + p.exam.date.getDate() + " " + e.MONTHS[p.exam.date.getMonth()] + '</span><span class="mut">' + listenedOf(p.topics) + " z " + p.topics.length + "</span></div>"
          : parts.length > 1 ? '<div class="ppart"><span><b class="d">Część ' + (pi + 1) + '</b></span><span class="mut">' + listenedOf(p.topics) + " z " + p.topics.length + "</span></div>" : "";
        return h + '<div class="plist">' + p.topics.map(rowHtml).join("") + "</div>";
      }).join("");
    var s = e.screen("pad palbs", html, dir);
    s._album = { sub: sub, tp: tp, next: next, missing: missing };
    if (keepY != null) window.scrollTo(0, keepY);
    return s;
  }
  function rowHtml(t) {
    var cur = PL.cur && t.ep && PL.cur.id === t.ep.id, job = JOBS[t.key];
    var right, num = '<span class="pn">' + t.no + "</span>", cls = "";
    if (job) { right = '<span class="pmk"><i></i>' + esc(job.msg) + "</span>"; num = '<span class="pn dash">' + t.no + "</span>"; cls = " miss"; }
    else if (cur) { num = '<span class="pn">' + BARS + "</span>"; cls = " cur"; right = '<span class="pr on">' + minLeft((PL.dur() || 0) - (PL.a.currentTime || 0)) + "</span>"; }
    else if (t.ep && done(t.ep.id)) right = '<span class="pr">' + OK_S + "wysłuchany</span>";
    else if (t.ep && pos(t.ep.id) > 5) right = '<span class="pr">' + minLeft((t.ep.seconds || t.ep.min * 60) - pos(t.ep.id)) + "</span>";
    else if (t.ep) right = '<span class="pr">' + (t.ep.min ? t.ep.min + " min" : "") + "</span>";
    else { num = '<span class="pn dash">' + t.no + "</span>"; cls = " miss"; right = canMake(t) ? '<button class="pill s sm key press" data-pact="make" data-k="' + esc(t.key) + '">Dorób</button>' : '<span class="pr mut">mało notatek</span>'; }
    return '<div class="prow' + cls + '" data-k="' + esc(t.key) + '"' + (t.ep ? ' data-pact="row" role="button" tabindex="0"' : "") + ">" + num +
      '<span class="pt">' + esc(t.title) + (t.both ? '<em>wykład + ćwiczenia</em>' : "") + '</span><span class="pd">' + esc(dayText(t.date)) + "</span>" + right + "</div>";
  }
  function refreshRows() {
    var s = E().current(), al = s && s._album;
    if (!al) return;
    al.tp.forEach(function (t) { var r = $('.prow[data-k="' + t.key + '"]', s); if (r) r.outerHTML = rowHtml(t); });
  }

  // ---------- silnik odtwarzania (jeden na całą stronę) ----------
  var PL = POD.pl = { a: null, cur: null, timing: null, queue: [], saveT: 0, listeners: [] };
  function audio() {
    if (PL.a) return PL.a;
    var a = PL.a = new Audio(); a.preload = "metadata";
    ["timeupdate", "play", "pause", "loadedmetadata", "ended", "seeked"].forEach(function (ev) { a.addEventListener(ev, tick); });
    a.addEventListener("ended", function () {
      if (!PL.cur) return;
      var id = PL.cur.id;
      if (PL.cur.own) stSave(function (x) { x.done[id] = 1; delete x.pos[id]; });
      var i = PL.queue.map(function (q) { return q.id; }).indexOf(id), nx = PL.queue[i + 1];
      if (nx) play(nx, { queue: PL.queue });
      else tick();
    });
    a.addEventListener("error", function () { if (PL.cur) E().toast("Nie udało się odtworzyć odcinka"); });
    return a;
  }
  PL.a = null;
  PL.dur = function () { var a = PL.a; return a && isFinite(a.duration) && a.duration > 0 ? a.duration : (PL.cur && PL.cur.seconds) || 0; };
  function tick() {
    var a = PL.a, c = PL.cur;
    if (c && c.own && a && a.currentTime > 3 && Date.now() - PL.saveT > 4000) { PL.saveT = Date.now(); var id = c.id, t = a.currentTime; stSave(function (x) { x.pos[id] = t; }); }
    mini();
    PL.listeners.forEach(function (f) { try { f(); } catch (e) {} });
  }
  // ctx: { id, title, subject, place, summary, no, own, code, seconds, subjId, item }
  function play(ctx, opt) {
    var a = audio(), e = E();
    opt = opt || {};
    if (opt.queue) PL.queue = opt.queue;
    if (PL.cur && PL.cur.id === ctx.id && a.src) { if (a.paused) a.play().catch(function () {}); return Promise.resolve(); }
    if (PL.cur && PL.cur.own && a.currentTime > 3) { var pid = PL.cur.id, pt = a.currentTime; stSave(function (x) { x.pos[pid] = pt; }); }
    a.pause();
    PL.cur = ctx; PL.timing = null; PL.err = "";
    a.removeAttribute("src");
    a.playbackRate = st().rate || 1;
    mini(); tick();
    return urlOf(ctx).then(function (r) {
      if (PL.cur !== ctx) return;
      a.src = r.url;
      var from = ctx.own ? pos(ctx.id) : 0;
      if (from > 5 && !done(ctx.id)) a.addEventListener("loadedmetadata", function once() { a.removeEventListener("loadedmetadata", once); try { a.currentTime = from; } catch (x) {} });
      a.playbackRate = st().rate || 1;
      media(ctx);
      if (r.timing) fetch(r.timing).then(function (x) { return x.ok ? x.json() : null; }).then(function (t) { if (PL.cur === ctx) { PL.timing = t; tick(); } }).catch(function () {});
      // odsłuchanie z serii liczy sama funkcja podcast-play (kluczem serwera)
      return a.play();
    }).catch(function (err) {
      if (PL.cur !== ctx) return;
      PL.err = (err && err.message) || "Nie udało się wczytać odcinka.";
      e.toast(PL.err); tick();
    });
  }
  POD.play = play;
  function urlOf(ctx) {
    var e = E();
    var body = ctx.code ? { code: ctx.code, episode: ctx.id } : { mine: true, episode: ctx.id };
    return (ctx.code ? Promise.resolve(null) : e.AU.ready().then(function () { return e.AU.session(); })).then(function (sess) {
      return fetch(e.SUPABASE + "/functions/v1/podcast-play", { method: "POST", headers: { "Content-Type": "application/json", apikey: e.KEY, Authorization: "Bearer " + (sess ? sess.access_token : e.KEY) }, body: JSON.stringify(body) });
    }).then(function (r) { return r.json().then(function (j) { if (!r.ok || !j.url) throw new Error(j.error || "Nie udało się wczytać odcinka."); return j; }); });
  }
  function media(ctx) {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: ctx.title, artist: ctx.subject || "EduNote", album: "EduNote · podcasty", artwork: [{ src: location.origin + "/app/m/" + ctx.place + ".webp", sizes: "512x512", type: "image/webp" }] });
      navigator.mediaSession.setActionHandler("play", function () { PL.a.play(); });
      navigator.mediaSession.setActionHandler("pause", function () { PL.a.pause(); });
      navigator.mediaSession.setActionHandler("seekbackward", function () { skip(-15); });
      navigator.mediaSession.setActionHandler("seekforward", function () { skip(30); });
      navigator.mediaSession.setActionHandler("seekto", function (d) { seek(d.seekTime); });
    } catch (x) {}
  }
  function toggle() { var a = audio(); if (!PL.cur) return; if (a.paused) { if (!a.src) play(PL.cur); else a.play().catch(function () {}); } else a.pause(); }
  function skip(d) { var a = audio(); if (!a.src) return; a.currentTime = Math.max(0, Math.min(PL.dur() - 0.5, (a.currentTime || 0) + d)); tick(); }
  function seek(t) { var a = audio(); if (!a.src) return; a.currentTime = Math.max(0, Math.min(PL.dur() - 0.2, t)); tick(); }
  function closePlayer() { var a = audio(); if (PL.cur && PL.cur.own && a.currentTime > 3) { var id = PL.cur.id, t = a.currentTime; stSave(function (x) { x.pos[id] = t; }); } a.pause(); a.removeAttribute("src"); PL.cur = null; PL.timing = null; mini(); tick(); }

  // ---------- mały odtwarzacz nad paskiem kart ----------
  var miniEl = null;
  function mini() {
    var c = PL.cur, r = E() && E().parse(location);
    var hide = !c || (r && (r.page === "sluchaj" || (r.page === "series" && r.ep)));
    if (!miniEl) {
      miniEl = document.createElement("div"); miniEl.className = "pmini"; miniEl.setAttribute("role", "region"); miniEl.setAttribute("aria-label", "Odtwarzacz");
      document.body.appendChild(miniEl);
    }
    document.body.classList.toggle("has-mini", !hide);
    miniEl.classList.toggle("on", !hide);
    if (hide) return;
    var a = PL.a, left = PL.dur() ? minLeft(PL.dur() - (a.currentTime || 0)) : "";
    var key = c.id + "|" + (a.paused ? 0 : 1);
    if (miniEl._key !== key) {
      miniEl._key = key;
      miniEl.innerHTML = '<a class="pmi-open" href="' + playerHref(c) + '" data-link data-dir="up"><span class="pmi-cv" style="background:' + tint(c.place) + '"><img src="/app/m/' + c.place + '.webp" alt=""></span><span class="pmi-t"><b>' + esc(c.title) + "</b><span>" + esc([c.subject, c.no ? "odcinek " + c.no : ""].filter(Boolean).join(" · ")) + '</span></span><span class="pmi-l"></span></a>' +
        '<button class="pmi-pp press" data-pact="toggle" aria-label="' + (a.paused ? "Odtwarzaj" : "Pauza") + '">' + (a.paused ? PLAY_W : PAUSE_W) + '</button><button class="pmi-x press" data-pact="close" aria-label="Zamknij odtwarzacz">' + X_S + "</button>";
    }
    var l = $(".pmi-l", miniEl); if (l) l.textContent = left;
  }
  function playerHref(c) { return c.code ? "/s/" + c.code + "#" + c.id : "/zeszyty/#sluchaj/" + c.id; }

  // ---------- pełny odtwarzacz ----------
  // „Tekst”: kwestie jak w Apple Music (Wiktor B po lewej, Weronika A po prawej), bieżąca pełnym tuszem słowo po słowie;
  // „Rozdziały”: z timing.json; przełączniki zamieniają okładkę (pion iPada 1.2.0).
  POD.player = function (ctx, dir, back) {
    var e = E();
    e.tabBar(null);
    var mode = POD.mode || "cover";
    var s = e.screen("pad plr2", "", dir || "up");
    s._back = back;
    function draw() {
      if (!s.isConnected) return;
      var c = PL.cur && PL.cur.id === ctx.id ? PL.cur : ctx;
      var vote = st().vote[c.id];
      var head = mode === "cover"
        ? '<div class="pbig" style="--t:' + tint(c.place, 0.16) + '"><div class="pbig-t"><b class="d">' + esc(String(c.subject || "EduNote").toUpperCase()) + "</b><span>" + esc(semester().replace(/^Semestr /, "").replace(/ \d{4}\/\d\d$/, "")) + " " + new Date().getFullYear() + '</span></div><img src="/app/m/' + c.place + '.webp" alt=""></div>' +
          '<h1 class="d ptitle">' + esc(c.title) + "</h1>" + (c.summary ? '<p class="psum">' + esc(c.summary) + "</p>" : "")
        : '<div class="pmh"><span class="pmi-cv" style="background:' + tint(c.place) + '"><img src="/app/m/' + c.place + '.webp" alt=""></span><span class="pmi-t"><b class="d">' + esc(c.title) + "</b><span>" + esc([c.subject, c.no ? "odcinek " + c.no : ""].filter(Boolean).join(" · ")) + "</span></span></div>" +
          '<div class="plyr" id="plyr"></div>';
      s.innerHTML = '<div class="ptop"><button class="circ bare press" data-back aria-label="Zamknij">' + DOWN + "</button><span></span>" +
        '<button class="circ bare press" data-pact="share" aria-label="Udostępnij">' + e.I.share + "</button></div>" + head +
        '<div class="pbar" id="pbar"><div class="pfill" id="pfill"></div><div class="pknob" id="pknob"></div></div><div class="ptimes"><span id="pt0">0:00</span><span id="pt1"></span></div>' +
        '<div class="pctl"><button class="pill s sm key press" data-pact="rate" id="prate">' + String(st().rate || 1).replace(".", ",") + '×</button><button class="circ bare press" data-pact="b15" aria-label="Cofnij 15 sekund">' + B15 + '</button><button class="pbig-pp key press" data-pact="toggle" id="ppp" aria-label="Odtwarzaj">' + PLAY_W + '</button><button class="circ bare press" data-pact="f30" aria-label="Dalej 30 sekund">' + F30 + "</button>" +
        '<button class="circ bare press" data-pact="more" aria-label="Więcej">' + DOTS + "</button></div>" +
        (mode === "cover" && c.own ? '<div class="pvote"><span>Jak Ci się podobał?</span><button class="circ press' + (vote === "super" ? " on" : "") + '" data-pact="vote" data-v="super" aria-label="Podobał się">' + UP + '</button><button class="circ press' + (vote === "do_poprawy" ? " on" : "") + '" data-pact="vote" data-v="do_poprawy" aria-label="Do poprawy">' + DOWNV + "</button></div>" : "") +
        (mode === "cover" && c.code && POD._cards && POD._cards[c.id] ? '<div class="pvote"><span>' + E().plural(POD._cards[c.id].cards.length, "fiszka", "fiszki", "fiszek") + ' z tego tematu</span><button class="pill m sm key press" data-pact="cards" data-c="' + esc(c.id) + '">Sprawdź się</button></div>' : "") +
        (mode === "cover" && c.code && !E().signedIn() ? '<a class="pcta press" href="/" data-link><b>Zrób takie odcinki ze swoich notatek</b><span>EduNote na iPada i Maca, za darmo</span></a>' : "") +
        '<div class="pmodes"><button class="pill w key press' + (mode === "text" ? " on" : "") + '" data-pact="mode" data-m="text">' + TXT + 'Tekst</button><button class="pill w key press' + (mode === "chap" ? " on" : "") + '" data-pact="mode" data-m="chap">' + LIST + "Rozdziały</button></div>";
      bar();
      if (mode !== "cover") lyr(true);
      upd();
    }
    var lastTurn = -1, holdUntil = 0, lyrKey = "";
    function lyr(fresh) {
      var box = $("#plyr", s); if (!box) return;
      var segs = segments(ctx);
      var key = mode + "|" + segs.length + "|" + (PL.timing ? 1 : 0);
      if (fresh || lyrKey !== key) {
        lyrKey = key; lastTurn = -1;
        if (mode === "text") {
          box.innerHTML = segs.turns.length ? segs.turns.map(function (t, i) {
            return '<p class="ply ' + (t.speaker === "A" ? "ra" : "lb") + '" data-i="' + i + '">' + t.words.map(function (w, j) { return '<span data-j="' + j + '">' + esc(w.w) + "</span>"; }).join(" ") + "</p>";
          }).join("") : '<p class="mut" style="margin-top:20px">Tekst tego odcinka pojawi się, gdy go włączysz.</p>';
          box.onscroll = null;
          box.addEventListener("wheel", function () { holdUntil = Date.now() + 4000; }, { passive: true });
          box.addEventListener("touchmove", function () { holdUntil = Date.now() + 4000; }, { passive: true });
        } else {
          box.innerHTML = segs.chapters.length ? '<div class="pchs">' + segs.chapters.map(function (ch, i) {
            return '<button class="pch press" data-pact="seek" data-t="' + ch.start + '" data-i="' + i + '"><span class="pn">' + (i + 1) + '</span><span class="pt">' + esc(ch.title) + '</span><span class="pr">' + mmss(ch.len) + "</span></button>";
          }).join("") + "</div>" : '<p class="mut" style="margin-top:20px">Ten odcinek nie ma rozdziałów.</p>';
        }
      }
      var t = (PL.cur && PL.cur.id === ctx.id && PL.a) ? PL.a.currentTime || 0 : 0;
      if (mode === "text" && segs.turns.length) {
        var cur = -1; for (var i = 0; i < segs.turns.length; i++) if (segs.turns[i].start <= t + 0.05) cur = i;
        if (cur !== lastTurn) {
          $$(".ply", box).forEach(function (p, i) { p.classList.toggle("now", i === cur); p.classList.toggle("past", i < cur); p.classList.toggle("far", i > cur + 1); });
          lastTurn = cur;
          var el = $('.ply[data-i="' + Math.max(0, cur) + '"]', box);
          if (el && Date.now() > holdUntil && PL.cur) box.scrollTo({ top: Math.max(0, el.offsetTop - box.clientHeight * 0.28), behavior: SHOTMODE() ? "auto" : "smooth" });
        }
        if (cur >= 0) {
          var tw = segs.turns[cur];
          $$('.ply[data-i="' + cur + '"] span', box).forEach(function (sp, j) { sp.classList.toggle("lit", tw.words[j] && tw.words[j].t <= t + 0.02); });
        }
      } else if (mode === "chap" && segs.chapters.length) {
        var ci = -1; segs.chapters.forEach(function (ch, i) { if (ch.start <= t + 0.05) ci = i; });
        $$(".pch", box).forEach(function (b, i) {
          b.classList.toggle("past", i < ci); b.classList.toggle("cur", i === ci);
          var n = $(".pn", b), r = $(".pr", b), ch = segs.chapters[i];
          n.innerHTML = i === ci ? BARS : String(i + 1);
          r.textContent = i === ci ? "−" + mmss(Math.max(0, ch.start + ch.len - t)) : mmss(ch.len);
        });
      }
    }
    function bar() {
      var b = $("#pbar", s); if (!b) return;
      function at(ev) { var r = b.getBoundingClientRect(), x = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left) / r.width; return Math.max(0, Math.min(1, x)) * PL.dur(); }
      var drag = false;
      b.addEventListener("pointerdown", function (ev) { if (!PL.cur || PL.cur.id !== ctx.id) return; drag = true; b.setPointerCapture(ev.pointerId); seek(at(ev)); });
      b.addEventListener("pointermove", function (ev) { if (drag) seek(at(ev)); });
      b.addEventListener("pointerup", function () { drag = false; });
    }
    function upd() {
      if (!s.isConnected) { PL.listeners = PL.listeners.filter(function (f) { return f !== upd; }); return; }
      var mine = PL.cur && PL.cur.id === ctx.id, a = PL.a;
      var d = mine ? PL.dur() : (ctx.seconds || 0), t = mine && a ? a.currentTime || 0 : 0;
      var f = d ? t / d : 0;
      $("#pfill", s).style.width = f * 100 + "%"; $("#pknob", s).style.left = f * 100 + "%";
      $("#pt0", s).textContent = mmss(t); $("#pt1", s).textContent = d ? "−" + mmss(d - t) : "";
      var paused = !mine || !a || a.paused;
      var pp = $("#ppp", s); if (pp._p !== paused) { pp._p = paused; pp.innerHTML = paused ? PLAY_W : PAUSE_W; pp.setAttribute("aria-label", paused ? "Odtwarzaj" : "Pauza"); }
      if (mode !== "cover") lyr(false);
    }
    s._pl = {
      mode: function (m) { mode = POD.mode = mode === m ? "cover" : m; draw(); },
      ctx: ctx, upd: upd
    };
    PL.listeners.push(upd);
    if (!PL.raf) (function loop() { PL.raf = requestAnimationFrame(loop); if (PL.a && !PL.a.paused) PL.listeners.forEach(function (f) { try { f(); } catch (x) {} }); })();
    draw();
    if (!PL.cur || PL.cur.id !== ctx.id) {
      if (POD.autoplay !== false) play(ctx, { queue: ctx.queue || [ctx] });
      else { PL.cur = ctx; mini(); }
    }
    return s;
  };
  function SHOTMODE() { return document.documentElement.classList.contains("shot"); }

  // Kwestie, słowa z czasami i rozdziały z timing.json (gdy go nie ma: szacunek z długości tekstu)
  function segments(ctx) {
    var T = PL.cur && PL.cur.id === ctx.id ? PL.timing : null, d = (PL.cur && PL.cur.id === ctx.id && PL.dur()) || ctx.seconds || 0;
    var key = (T ? "t" : "s") + d;
    if (ctx._segs && ctx._segs.key === key) return ctx._segs;
    var turns = [], chapters = [];
    if (T && T.characters && T.starts) {
      var text = Array.isArray(T.characters) ? T.characters.join("") : String(T.characters);
      var marks = (T.turns && T.turns.length) ? T.turns : [{ speaker: "A", from: 0 }];
      if (!T.turns || !T.turns.length) { // jedna lektorka: akapity
        marks = []; var re = /[^\n]+/g, mm; while ((mm = re.exec(text))) marks.push({ speaker: "A", from: mm.index, solo: true });
      }
      marks.forEach(function (tm, i) {
        var from = tm.from, to = i + 1 < marks.length ? marks[i + 1].from : text.length;
        var words = [], re2 = /\S+/g, w, part = text.slice(from, to);
        while ((w = re2.exec(part))) words.push({ w: w[0], t: T.starts[from + w.index] || 0 });
        if (words.length) turns.push({ speaker: tm.solo ? "S" : tm.speaker, start: words[0].t, words: words });
      });
      (T.chapters || []).forEach(function (c, i, all) { chapters.push({ title: c.title, start: c.start, len: ((all[i + 1] && all[i + 1].start) || d || c.start) - c.start }); });
    } else {
      var script = String(ctx.script || ""), paras = script.split(/\n{2,}/).map(function (p) { return p.trim(); }).filter(Boolean);
      var total = paras.reduce(function (a, p) { return a + p.length; }, 0) || 1, acc = 0, dialog = ctx.format === DIALOGUE;
      paras.forEach(function (p, i) {
        var t0 = d * acc / total, words = p.split(/\s+/).map(function (w, j, all) { return { w: w, t: t0 + (d * p.length / total) * j / all.length }; });
        turns.push({ speaker: dialog ? (i % 2 ? "B" : "A") : "S", start: t0, words: words }); acc += p.length;
      });
    }
    ctx._segs = { key: key, turns: turns, chapters: chapters };
    return ctx._segs;
  }

  // ---------- odcinek z notatki: karta i robienie ----------
  var JOBS = POD.jobs = {};
  function holiday() { var n = new Date(); return n >= new Date("2026-12-21T00:00:00+01:00") && n < new Date("2026-12-30T00:00:00+01:00"); }
  function tts(path, body) {
    var e = E();
    return e.AU.ready().then(function () { return e.AU.session(); }).then(function (sess) {
      if (!sess) throw new Error("Zaloguj się ponownie.");
      return fetch(e.SUPABASE + "/functions/v1/tts" + path, { method: "POST", headers: { "Content-Type": "application/json", apikey: e.KEY, Authorization: "Bearer " + sess.access_token }, body: JSON.stringify(body || {}) });
    });
  }
  function quotaLine(el) {
    if (holiday()) { el.textContent = "Bez limitów do 29 grudnia"; return; }
    tts("/quota").then(function (r) { return r.ok ? r.json() : null; }).then(function (q) {
      if (!q) return;
      var left = Math.max(0, Math.floor(((q.limit || 0) + (q.bonus || 0) - (q.used || 0)) / 0.5 + 0.001));
      el.textContent = left ? E().plural(left, "odcinek został", "odcinki zostały", "odcinków zostało") + " w tym tygodniu" : "Limit odcinków na ten tydzień się skończył";
    }).catch(function () {});
  }
  // Karta „Odcinek z tej notatki”: jedno pole i jeden przycisk; potem linia tuszu i „Słuchaj”
  POD.noteSheet = function (sub, note) {
    var e = E();
    load().then(function (list) {
      var t = topicsOf(sub, list).filter(function (x) { return x.notes.indexOf(note) >= 0; })[0];
      if (!t) { e.toast("Ta notatka nie ma jeszcze treści na odcinek"); return; }
      if (t.ep && !JOBS[t.key]) { e.nav("/zeszyty/#sluchaj/" + t.ep.id, "up"); return; }
      sheetFor(t);
    });
  };
  function sheetFor(t) {
    var e = E(), job = JOBS[t.key];
    if (job && job.state !== "blad") {
      e.sheet('<div class="pmake"><h2 class="d">Odcinek z tej notatki</h2><div class="pink"><i></i></div><p class="mut">' + esc(job.msg) + " · zwykle dwie minuty</p><p class=\"mut small\">Możesz zamknąć, odcinek zrobi się dalej.</p></div>");
      return;
    }
    if (!canMake(t)) { e.sheet('<div class="pmake"><h2 class="d">Odcinek z tej notatki</h2><p class="mut">W tej notatce jest za mało treści na odcinek.</p></div>'); return; }
    e.sheet('<div class="pmake"><h2 class="d">Odcinek z tej notatki</h2>' + (t.notes.length > 1 ? '<p class="mut small">' + esc(t.title) + " · wykład i ćwiczenia razem</p>" : "") +
      '<label class="pfield"><span>Na czym się skupić? (możesz pominąć)</span><textarea id="pfocus" rows="2" maxlength="300" placeholder="np. wzór na elastyczność"></textarea></label>' +
      (job && job.state === "blad" ? '<p class="perr">' + esc(job.msg) + "</p>" : "") +
      '<button class="pill m full key press" data-pact="go" data-k="' + esc(t.key) + '">Zrób odcinek</button><p class="mut small pq" id="pq"></p></div>');
    quotaLine($("#pq"));
    POD._sheetTopic = t;
  }
  POD.make = function (t, focus) {
    if (JOBS[t.key] && JOBS[t.key].state !== "blad") return JOBS[t.key].p;
    var job = JOBS[t.key] = { state: "pisze", msg: "Piszę rozmowę" };
    function step(state, msg) { job.state = state; job.msg = msg; refreshRows(); var sh = $("#sh.on .pmake"); if (sh && POD._sheetTopic === t) sheetFor(t); }
    refreshRows();
    job.p = writeTalk(t, focus).then(function (talk) {
      step("glos", "Weronika i Wiktor nagrywają");
      return speakTalk(t, talk);
    }).then(function (item) {
      delete JOBS[t.key];
      E().ME.pods = null;
      return E().podList().then(function () {
        refreshRows();
        var s = E().current(); if (s && s._album) albumDraw(s._album.sub, E().ME.pods, null, window.scrollY);
        var ok = $("#sh.on .pmake");
        if (ok && POD._sheetTopic === t) E().sheet('<div class="pmake"><h2 class="d">Odcinek gotowy</h2><p class="mut">' + esc(item.title) + '</p><a class="pill m full key press" href="/zeszyty/#sluchaj/' + esc(item.id) + '" data-link data-dir="up">Słuchaj</a></div>');
        else E().toast("Odcinek gotowy: " + item.title);
        return item;
      });
    }).catch(function (err) {
      step("blad", (err && err.message) || "Nie udało się zrobić odcinka.");
      setTimeout(function () { if (JOBS[t.key] && JOBS[t.key].state === "blad") { delete JOBS[t.key]; refreshRows(); } }, 8000);
      E().toast(job.msg);
      throw err;
    });
    return job.p;
  };
  POD.makeAll = function (list) {
    var i = 0;
    (function next() { var t = list[i++]; if (!t) return; POD.make(t, "").then(next, function () {}); })();
  };

  // Nazwiska z zajęć nie wychodzą z przeglądarki: AI i lektorzy dostają „prowadzący” (jak PersonNames.spoken w aplikacji)
  function hideNames() {
    var e = E(), names = {};
    (e.ME.m ? e.ME.m.slots : []).forEach(function (x) { if (x.teacher) names[String(x.teacher).trim()] = 1; });
    (e.ME.m ? e.ME.m.subjects : []).forEach(function (s) { s.notes.forEach(function (n) { if (n.raw && n.raw.teacher) names[String(n.raw.teacher).trim()] = 1; }); });
    var list = [];
    Object.keys(names).filter(function (x) { return x.length > 3; }).forEach(function (full) {
      list.push(full);
      var ws = full.replace(/^(prof\.|dr|hab\.|mgr|inż\.|\s)+/gi, "").split(/\s+/).filter(function (w) { return w.length > 2; });
      if (ws.length) list.push(ws[ws.length - 1]);
    });
    list.sort(function (a, b) { return b.length - a.length; });
    return function (t) { list.forEach(function (x) { t = t.split(x).join("prowadzący"); }); return t; };
  }
  function material(t) {
    var e = E();
    if (t.notes.length === 1) {
      var n = t.notes[0];
      return ["Przedmiot: " + t.s.name, n.topic ? "Temat: " + n.topic : "", "", noteText(n)].filter(function (x, i) { return x || i === 2; }).join("\n").slice(0, 40000);
    }
    return ["Przedmiot: " + t.s.name, "Temat: " + t.title, ""].concat(t.notes.map(function (n) {
      var ty = e.typeOf(n.type)[2];
      return ty + (n.lesson_date ? ", " + dayText(n.lesson_date) : "") + (n.topic ? ": " + n.topic : "") + "\n" + noteText(n);
    })).join("\n\n").slice(0, 40000);
  }
  function words(s) { return (String(s).replace(/\[[^\]\n]*\]/g, " ").match(/[\p{L}\p{N}]+/gu) || []).length; }
  function oneLine(s, n) { return String(s || "").split(/\s+/).filter(Boolean).join(" ").slice(0, n); }
  function writeTalk(t, focus) {
    var e = E(), hide = hideNames(), mat = hide(material(t));
    var earlier = (e.ME.pods || []).filter(function (p) { return p.subj === t.s && p.id !== t.key; }).slice().reverse();
    var head = ["Układ: " + (earlier.length % 6 + 1)];
    var ex = e.ME.m.exams.filter(function (x) { return x.subject === t.s && e.daysTo(x.date) <= 14; })[0];
    if (ex) head.push("Zaliczenie: " + oneLine(ex.title, 40));
    var ids = t.notes.map(function (n) { return String(n.id).toLowerCase(); });
    var weak = (t.s.cards || []).filter(function (c) { return (c.lapses || 0) >= 2 && c.from && ids.indexOf(String(c.from).toLowerCase()) >= 0; })
      .sort(function (a, b) { return b.lapses - a.lapses; }).slice(0, 3).map(function (c) { return oneLine(hide(c.front), 160); });
    if (weak.length) head.push("Słuchacz myli: " + weak.join("; "));
    var f = oneLine(focus, 300); if (f) head.push("Prośba studenta: " + hide(f));
    var titles = earlier.slice(-5).map(function (p) { return oneLine(p.title, 80); }).filter(Boolean);
    if (titles.length) head.push("Wcześniejsze odcinki: " + titles.join("; "));
    var opens = earlier.map(function (p) { return oneLine(String(p.script || "").split(/\n{2,}/)[0], 200); }).filter(Boolean).slice(-3);
    if (opens.length) head.push("Wcześniejsze początki: " + opens.join(" / "));
    var prompt = head.join("\n") + "\n\n" + mat, best = null;
    function attempt(extra) {
      return ask(prompt + extra).then(function (raw) {
        var d = readScript(raw, hide), bad = problems(d, mat);
        if (!best || bad.length < best.bad) best = { d: d, bad: bad.length };
        return bad;
      });
    }
    return attempt("").then(function (bad) {
      if (!bad.length) return best.d;
      return attempt("\n\nPoprzednia wersja tej rozmowy miała " + words(best.d.script) + " słów (" + bad.join(", ") + "). Napisz ją od nowa: od 400 do 480 słów, a przy krótkich notatkach mniej, i same słowa, bez cyfr i znaków.")
        .then(function () { return best.d; }, function () { return best.d; });
    }).then(function (d) { d.layout = earlier.length % 6 + 1; d.lessons = ids; d.material = mat; return d; });
  }
  function ask(prompt) {
    var e = E();
    return e.AU.ready().then(function () { return e.AU.session(); }).then(function (sess) {
      if (!sess) throw new Error("Zaloguj się ponownie.");
      return fetch(e.SUPABASE + "/functions/v1/ai-proxy/v1/messages", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + sess.access_token, apikey: e.KEY },
        body: JSON.stringify({ task: "audioDialogue", fmt: 1, messages: [{ role: "user", content: [{ type: "text", text: prompt }] }],
          max_tokens: 24000, stream: true, output_config: { effort: "high", format: { type: "json_schema", schema: SCHEMA } } })
      });
    }).then(function (r) {
      return r.text().then(function (body) {
        if (!r.ok) { var m = ""; try { m = JSON.parse(body).error.message; } catch (x) {} throw new Error(m || "Nie udało się połączyć z AI."); }
        var text = "";
        body.split("\n").forEach(function (line) {
          if (line.indexOf("data:") !== 0) return;
          var ev; try { ev = JSON.parse(line.slice(5)); } catch (x) { return; }
          if (ev.type === "content_block_delta" && ev.delta && ev.delta.type === "text_delta") text += ev.delta.text;
          if (ev.type === "error") throw new Error("AI przerwało odpowiedź.");
        });
        if (!text && body.trim().charAt(0) === "{") { try { text = (JSON.parse(body).content || []).map(function (c) { return c.text || ""; }).join(""); } catch (x) {} }
        var a = text.indexOf("{"), b = text.lastIndexOf("}");
        if (a < 0 || b < a) throw new Error("AI odpowiedziało nieczytelnie.");
        return JSON.parse(text.slice(a, b + 1));
      });
    });
  }
  // ---- odczyt rozmowy: kopia _shared/dialogue_script.ts (readScript, dialogueProblems) ----
  var SCHEMA = (function () {
    function str(d) { return { type: "string", description: d }; }
    function obj(p) { return { type: "object", properties: p, required: Object.keys(p), additionalProperties: false }; }
    return obj({ title: str("Tytuł odcinka, 2–6 słów, konkretny, bez cudzysłowów"), summary: str("Jedno zdanie do 120 znaków: czego słuchacz się dowie"),
      chapters: { type: "array", description: "Od 3 do 6 rozdziałów po kolei", items: obj({ title: str("O czym jest rozdział, do 6 słów"),
        turns: { type: "array", description: "Kwestie rozmowy po kolei", items: obj({ speaker: { type: "string", enum: ["A", "B"], description: "Kto mówi" }, text: str("Kwestia, od jednego do czterech zdań") }) } }) } });
  })();
  var PAUSE = "[pauza]";
  function cleanT(t) { return String(t || "").replace(/\p{Extended_Pictographic}/gu, "").split("\n").map(function (l) { return l.replace(/^\s*[#*\-•>]+\s*/, ""); }).join(" ").replace(/\*\*|__|`/g, "").split(/\s+/).filter(Boolean).join(" "); }
  function tagged(t) {
    return t.replace(/\[\s*(pauza|laughs softly)\s*\]|\[[^\]]*\]/gi, function (m, k) { return k ? "[" + k.toLowerCase() + "]" : " "; })
      .replace(/(?!^)\[laughs softly\]/g, " ").replace(/\.{3,}/g, "…").replace(/\s*!+/g, ".").replace(/([.?…])\.+/g, "$1").replace(/\s+/g, " ").trim();
  }
  function split(t) { var parts = tagged(cleanT(t)).split(/\[\s*pauza\s*\]/i).map(function (p) { return p.trim(); }); return parts.map(function (p, i) { return { text: p, pause: i < parts.length - 1 }; }).filter(function (p) { return /[\p{L}\p{N}]/u.test(p.text); }); }
  function heading(t) { return cleanT(t).replace(/\[[^\]]*\]/g, "").replace(/^[„”"\s]+|[„”"\s]+$/g, "").replace(/\.$/, ""); }
  var HOSTS = /(?<![\p{L}\p{N}_])(?:Weronik(?:a|i|o|ę|ą)|Weronice|Wiktor(?:a|owi|em|ze)?)(?![\p{L}\p{N}_])(?!\s+\p{Lu})/gu;
  function keepingHosts(text, change) { var found = text.match(HOSTS); if (!found) return change(text); var i = 0; return change(text.replace(HOSTS, "\uE000")).replace(/\uE000/g, function () { return found[i++] || ""; }); }
  function readScript(raw, change) {
    var turns = [], chapters = [], pauses = 0;
    (raw && Array.isArray(raw.chapters) ? raw.chapters : []).forEach(function (c) {
      var first = turns.length, joined = false;
      (c && Array.isArray(c.turns) ? c.turns : []).forEach(function (t) {
        var sp = String((t && t.speaker) || "").trim().toUpperCase();
        if (sp !== "A" && sp !== "B") throw new Error("Nie udało się zrobić odcinka. Spróbuj jeszcze raz.");
        split(typeof t.text === "string" ? t.text : "").forEach(function (part) {
          var text = keepingHosts(part.text, change);
          if (part.pause && pauses < 3) { text += " " + PAUSE; pauses++; }
          var last = turns[turns.length - 1];
          if (last && last.speaker === sp && !/\[pauza\]$/.test(last.text)) { last.text += " " + text; joined = true; }
          else turns.push({ speaker: sp, text: text });
        });
      });
      var title = change(heading(typeof c.title === "string" ? c.title : "")).slice(0, 80), prev = chapters[chapters.length - 1];
      if (turns.length > first && title) chapters.push({ title: title, firstTurn: first });
      else if (joined && title && prev) prev.title = (prev.title + " · " + title).slice(0, 80);
    });
    if (chapters.length) chapters[0].firstTurn = 0;
    var script = turns.map(function (t) { return t.text; }).join("\n\n");
    var who = {}; turns.forEach(function (t) { who[t.speaker] = 1; });
    if (Object.keys(who).length !== 2 || words(script) < 150) throw new Error("Z tej notatki wyszła za krótka rozmowa. Dopisz więcej i spróbuj jeszcze raz.");
    if (script.length > 7600) throw new Error("Wyszła za długa rozmowa. Spróbuj jeszcze raz.");
    var tx = function (v) { return typeof v === "string" ? v : ""; };
    return { title: change(heading(tx(raw.title))), summary: change(cleanT(tx(raw.summary))), turns: turns, chapters: chapters, script: script };
  }
  var BANNED = ["zdawałam", "na twoim roku", "młody,", "siostr", "po co mi to", "drodzy słuchacze", "w dzisiejszym odcinku"];
  var SYMBOLS = /[0-9%§°=+×÷<>≤≥≠≈√∑²³€$]|\p{Script=Greek}|(?<![\p{L}\p{N}_])(?:II|III|IV|VI|VII|VIII|IX|XI|XII|XIII|XIV|XV|XVI|XVII|XVIII|XIX|XX|XXI)(?![\p{L}\p{N}_])/u;
  function problems(d, mat) {
    var out = [], text = d.script.replace(/\[[^\]\n]*\]/g, " "), n = words(d.script);
    if (SYMBOLS.test(text)) out.push("cyfry albo znaki");
    if (n > 520) out.push("za długa");
    if (n < 250 && words(mat) >= 500) out.push("za krótka");
    var low = text.toLowerCase(), notes = mat.toLowerCase();
    if (BANNED.some(function (b) { return low.indexOf(b) >= 0 && notes.indexOf(b) < 0; })) out.push("zakazany zwrot");
    return out;
  }
  function shown(t) { return t.replace(/\[[^\]]*\]/g, " ").replace(/\s*!+/g, ".").replace(/([.?…])\.+/g, "$1").replace(/\s+/g, " ").trim(); }
  function speakTalk(t, d) {
    var e = E();
    return tts("", { id: t.key, turns: d.turns, chapters: d.chapters, score: -1, words: words(d.material) }).then(function (r) {
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) {
        var m = (j && j.error && j.error.message) || j.error || "";
        if (r.status === 402 && j.next_free_at) { var nf = new Date(j.next_free_at); m = (m || "Limit odcinków się skończył") + ". Kolejny: " + nf.getDate() + " " + e.MONTHS[nf.getMonth()] + "."; }
        throw new Error(m || "Lektorzy nie odpowiadają. Spróbuj za chwilę.");
      });
      return r.blob();
    }).then(function (blob) {
      return new Promise(function (res) {
        var a = new Audio(), u = URL.createObjectURL(blob);
        a.preload = "metadata"; a.onloadedmetadata = function () { res(isFinite(a.duration) ? a.duration : 0); URL.revokeObjectURL(u); }; a.onerror = function () { res(0); }; a.src = u;
        setTimeout(function () { res(0); }, 4000);
      });
    }).then(function (seconds) {
      var first = t.notes[0], meta = { subject: t.s.name, lesson: first ? first.lesson_date : null, topic: first && first.topic ? first.topic : null, format: DIALOGUE,
        summary: d.summary || null, lessons: d.lessons, seconds: seconds ? Math.round(seconds * 10) / 10 : null, layout: d.layout };
      var title = d.title || t.title;
      return e.AU.client().from("podcasts").update({ title: title, script: d.turns.map(function (x) { return shown(x.text); }).join("\n\n"), meta: meta }).eq("episode_id", t.key)
        .then(function () { return { id: t.key, title: title }; }, function () { return { id: t.key, title: title }; });
    });
  }

  // ---------- udostępnianie: shared_series z jednym tematem albo całą płytą ----------
  function shareSeries(sub, topics, examId, title) {
    var e = E(), now = new Date();
    var payload = {
      exam_id: examId, subject: sub.name, color: "", exam_title: title || "", exam_date: null, author: "",
      topics: topics.filter(function (t) { return t.ep; }).map(function (t) {
        return { tag: t.key, title: t.title, lesson_date: t.date || null, episode: { id: t.ep.id, title: t.ep.title, seconds: Math.round(t.ep.seconds || t.ep.min * 60 || 0), script: t.ep.script || "" }, cards: [] };
      }),
      updated_at: now.toISOString(), expires_at: new Date(now.getTime() + 30 * 864e5).toISOString()
    };
    return e.AU.client().from("shared_series").upsert(payload, { onConflict: "owner,exam_id" }).select("code").then(function (r) {
      if (r.error || !r.data || !r.data[0]) throw new Error("Nie udało się zrobić linku.");
      return location.origin + "/s/" + r.data[0].code;
    });
  }
  function shareTopic(t) {
    var e = E();
    var lead = String(t.notes[0].id).toLowerCase();
    return shareSeries(t.s, [t], lead, t.ep.title).then(function (url) { e.share(t.ep.title + " · EduNote", "Posłuchaj: " + t.ep.title + " (" + t.s.name + ")", url + "#" + t.ep.id); });
  }

  // ---------- strona udostępnionej serii /s/KOD (bez logowania) ----------
  POD.series = function (code, ep, dir) {
    var e = E();
    e.tabBar(null);
    if (!code) return e.lost("subject");
    var cached = POD._ser && POD._ser.code === code ? Promise.resolve(POD._ser.data) : (e.loading(), e.rpc("get_shared_series", code));
    return cached.then(function (data) {
      if (!data) return e.lost("subject");
      POD._ser = { code: code, data: data };
      var place = e.placeFor(data.subject, {}), list = (data.topics || []).filter(function (t) { return t.episode && t.episode.id; });
      var q = list.map(function (t, i) { return { id: t.episode.id, title: t.episode.title || t.title, subject: data.subject, place: place, no: i + 1, code: code, seconds: t.episode.seconds || 0, script: t.episode.script || "", format: /\n\n/.test(t.episode.script || "") ? DIALOGUE : "", cards: t.cards || [] }; });
      var only = (data.topics || []).filter(function (t) { return !(t.episode && t.episode.id) && t.cards && t.cards.length; });
      POD._cards = {}; q.forEach(function (c) { if (c.cards.length) POD._cards[c.id] = { title: c.title, cards: c.cards }; });
      only.forEach(function (t, i) { POD._cards["f" + i] = { title: t.title, cards: t.cards }; });
      q.forEach(function (c) { c.queue = q; });
      if (ep) { var c = q.filter(function (x) { return x.id === ep; })[0]; if (c) return POD.player(PL.cur && PL.cur.id === c.id ? PL.cur : c, dir, "/s/" + code); }
      var by = data.author ? esc(data.author) : "Ktoś z roku";
      var exam = data.exam_date ? " · " + esc(String(data.exam_title || "kolokwium").toLowerCase()) + " " + dayText(data.exam_date) : "";
      var s = e.screen("pad palbs", '<div class="palb" style="--t:' + tint(place, 0.2) + '">' + e.openBar() +
        '<a class="pback press" href="/" data-link>' + CHEV_L + "EduNote</a>" +
        '<div class="phead">' + pcover(data.subject, place, "big") + '<div class="pinfo"><div class="mut small" style="font-weight:600">' + by + exam + '</div><h1 class="d">' + esc(data.subject) + '</h1><div class="mut">' + E().plural(q.length, "odcinek", "odcinki", "odcinków") + "</div></div></div>" +
        '<div class="pbtns">' + (q.length ? '<a class="pill m key press" href="/s/' + code + "#" + esc(q[0].id) + '" data-link data-dir="up">' + PLAY_S + "Słuchaj</a>" : "") +
        '<button class="circ press" data-pact="shareurl" aria-label="Udostępnij">' + e.I.share + "</button></div></div>" +
        '<div class="plist">' + q.map(function (c) {
          return '<a class="prow" href="/s/' + code + "#" + esc(c.id) + '" data-link data-dir="up"><span class="pn">' + c.no + '</span><span class="pt">' + esc(c.title) + '</span><span class="pd">' + (c.cards.length ? E().plural(c.cards.length, "fiszka", "fiszki", "fiszek") : "") + '</span><span class="pr">' + (c.seconds ? Math.max(1, Math.round(c.seconds / 60)) + " min" : "") + "</span></a>";
        }).join("") + only.map(function (t, i) {
          return '<div class="prow" data-pact="cards" data-c="f' + i + '" role="button" tabindex="0"><span class="pn dash">' + CARD_S + '</span><span class="pt">' + esc(t.title) + '</span><span class="pd">' + E().plural(t.cards.length, "fiszka", "fiszki", "fiszek") + '</span><span class="pr">Sprawdź się</span></div>';
        }).join("") + "</div>" +
        '<div class="nfoot"><span>' + (data.expires_at ? "Link działa do " + dayText(String(data.expires_at).slice(0, 10)) : "") + '</span><a href="/zglos/#s=' + esc(code) + '">Zgłoś treść</a></div>' +
        (e.signedIn() ? "" : '<a class="pcta press" href="/" data-link style="margin-top:28px"><b>Zrób takie odcinki ze swoich notatek</b><span>EduNote na iPada i Maca, za darmo</span></a>'), dir);
      return s;
    }).catch(function () { e.lost("net"); });
  };

  // Fiszki z udostępnionej serii: przód, dotknięcie pokazuje tył, „Umiem” / „Jeszcze nie”, na końcu wynik (zostaje tylko tutaj)
  function cardsSheet(set, k, good, back) {
    var e = E(), cards = set.cards; POD._cs = { set: set, k: k, good: good };
    if (k >= cards.length) {
      e.sheet('<div class="pmake"><h2 class="d">' + esc(set.title) + '</h2><div class="pscore"><b class="d">' + good + " z " + cards.length + "</b></div>" +
        '<button class="pill w key full press" data-pact="cards" data-c="' + esc(keyOf(set)) + '">Jeszcze raz</button></div>');
      return;
    }
    var c = cards[k];
    e.sheet('<div class="pmake"><div class="mut small">' + esc(set.title) + " · " + (k + 1) + " z " + cards.length + '</div>' +
      '<button class="pflash press' + (back ? " back" : "") + '" data-pact="cflip"><b>' + esc(c.front) + "</b>" + (back ? "<span>" + esc(c.back) + "</span>" : "") + "</button>" +
      (back ? '<div class="pmodes"><button class="pill w key press" data-pact="cnext" data-ok="0">Jeszcze nie</button><button class="pill m key press" data-pact="cnext" data-ok="1">Umiem</button></div>' : "") + "</div>");
  }
  function keyOf(set) { var k = ""; Object.keys(POD._cards || {}).forEach(function (x) { if (POD._cards[x] === set) k = x; }); return k; }

  // ---------- kontekst odcinka z konta ----------
  function ctxOf(p, queue) {
    var t = null;
    if (p.subj) topicsOf(p.subj, E().ME.pods || []).forEach(function (x) { if (x.ep && x.ep.id === p.id) t = x; });
    return { id: p.id, title: p.title, subject: p.subject, place: p.place, summary: p.summary || "", no: t ? t.no : 0, own: true, seconds: p.seconds || p.min * 60,
      subjId: p.subj ? p.subj.id : "", script: p.script, format: p.format, queue: queue };
  }
  POD.ownPlayer = function (id, dir) {
    var e = E();
    if (!e.signedIn()) { e.replaceTo("/zeszyty/#zaloguj", "up"); return; }
    if (PL.cur && PL.cur.id === id) return POD.player(PL.cur, dir);
    if (!e.ME.m) e.loading();
    return load().then(function (list) {
      var p = list.filter(function (x) { return x.id === id; })[0];
      if (!p) return e.lost("note");
      var q = queueFor(p, list);
      return POD.player(q.filter(function (c) { return c.id === id; })[0] || ctxOf(p), dir);
    }).catch(function () { e.lost("net"); });
  };
  function queueFor(p, list) {
    if (!p.subj) { var c = ctxOf(p); c.queue = [c]; return [c]; }
    var q = topicsOf(p.subj, list).filter(function (t) { return t.ep; }).map(function (t) { return ctxOf(t.ep); });
    q.forEach(function (c) { c.queue = q; });
    return q;
  }

  // ---------- kliknięcia ----------
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest("[data-pact]"); if (!a) return;
    var act = a.getAttribute("data-pact"), e = E(), s = e.current();
    ev.preventDefault();
    if (act === "toggle") { if (PL.cur && !PL.a.src && s && s._pl) play(PL.cur, { queue: PL.cur.queue }); else toggle(); }
    else if (act === "close") closePlayer();
    else if (act === "b15") skip(-15);
    else if (act === "f30") skip(30);
    else if (act === "seek") { if (s && s._pl && (!PL.cur || PL.cur.id !== s._pl.ctx.id)) play(s._pl.ctx).then(function () { seek(+a.dataset.t); }); else seek(+a.dataset.t); }
    else if (act === "rate") { var r = st().rate === 1 ? 1.25 : st().rate === 1.25 ? 1.5 : 1; stSave(function (x) { x.rate = r; }); if (PL.a) PL.a.playbackRate = r; a.textContent = String(r).replace(".", ",") + "×"; }
    else if (act === "mode" && s && s._pl) s._pl.mode(a.dataset.m);
    else if (act === "vote" && s && s._pl) {
      var v = a.dataset.v, id = s._pl.ctx.id;
      stSave(function (x) { x.vote[id] = v; });
      $$(".pvote .circ", s).forEach(function (b) { b.classList.toggle("on", b === a); });
      tts("/report", { id: id, reason: v, comment: "strona" }).then(function (r) { e.toast(r.ok ? "Dzięki, zapisane" : "Zapisane na tym telefonie"); }, function () { e.toast("Zapisane na tym telefonie"); });
    }
    else if (act === "more" && s && s._pl) {
      var c = s._pl.ctx;
      e.sheet('<div class="pmake"><h2 class="d">' + esc(c.title) + '</h2>' + (c.own ? '<button class="pill w full press" data-pact="share">' + e.I.share + "Udostępnij odcinek</button>" : '<button class="pill w full press" data-pact="shareurl">Udostępnij</button>') +
        (c.own && c.subjId ? '<a class="pill w full press" style="margin-top:10px" href="/zeszyty/#podcasty/' + String(c.subjId).replace(/-/g, "").slice(0, 8).toLowerCase() + '" data-link>Wszystkie odcinki przedmiotu</a>' : "") + "</div>");
    }
    else if (act === "share") {
      var cc = s && s._pl ? s._pl.ctx : PL.cur; e.sheet(null);
      if (!cc) return;
      if (!cc.own) { e.share(cc.title + " · EduNote", "Posłuchaj: " + cc.title, location.href); return; }
      var p = itemOf(cc.id), t = null;
      if (p && p.subj) topicsOf(p.subj, e.ME.pods).forEach(function (x) { if (x.ep && x.ep.id === cc.id) t = x; });
      if (!t) { e.toast("Tego odcinka nie da się udostępnić"); return; }
      e.toast("Robię link…"); shareTopic(t).catch(function (err) { e.toast(err.message); });
    }
    else if (act === "shareurl") { e.sheet(null); e.share(document.title, "Posłuchaj w EduNote", location.href.split("#")[0]); }
    else if (act === "sharealbum" && s && s._album) {
      var al = s._album; e.toast("Robię link…");
      shareSeries(al.sub, al.tp, String(al.sub.id).toLowerCase(), "").then(function (url) { e.share(al.sub.name + " · EduNote", al.sub.name + ": odcinki do posłuchania z moich notatek", url); }, function (err) { e.toast(err.message); });
    }
    else if (act === "albumplay" && s && s._album) {
      var nx = s._album.next;
      if (PL.cur && PL.cur.subjId === s._album.sub.id && PL.a.src) { toggle(); }
      else if (nx) { var q = queueFor(nx.ep, e.ME.pods); play(q.filter(function (c) { return c.id === nx.ep.id; })[0], { queue: q }); }
      setTimeout(function () { var c2 = e.current(); if (c2 && c2._album) albumDraw(c2._album.sub, e.ME.pods, null, window.scrollY); }, 60);
    }
    else if (act === "row" && s && s._album) {
      var k = a.dataset.k, tt = s._album.tp.filter(function (x) { return x.key === k; })[0];
      if (!tt || !tt.ep) return;
      if (PL.cur && PL.cur.id === tt.ep.id) { e.nav(playerHref(PL.cur), "up"); return; }
      var q2 = queueFor(tt.ep, e.ME.pods); play(q2.filter(function (c) { return c.id === tt.ep.id; })[0], { queue: q2 });
      setTimeout(refreshRows, 50);
    }
    else if (act === "make" && s && s._album) { var t2 = s._album.tp.filter(function (x) { return x.key === a.dataset.k; })[0]; if (t2) { POD._sheetTopic = t2; sheetFor(t2); } }
    else if (act === "makeall" && s && s._album) { POD.makeAll(s._album.missing); e.toast("Robię " + E().plural(s._album.missing.length, "odcinek", "odcinki", "odcinków") + " po kolei"); }
    else if (act === "go") {
      var t3 = POD._sheetTopic; if (!t3 || t3.key !== a.dataset.k) return;
      var focus = ($("#pfocus") || {}).value || "";
      POD.make(t3, focus).catch(function () {});
      sheetFor(t3);
    }
    else if (act === "cards") { var set = POD._cards && POD._cards[a.dataset.c]; if (set) cardsSheet(set, 0, 0, false); }
    else if (act === "cflip") { var st2 = POD._cs; if (st2) cardsSheet(st2.set, st2.k, st2.good, true); }
    else if (act === "cnext") { var st3 = POD._cs; if (st3) cardsSheet(st3.set, st3.k + 1, st3.good + (a.dataset.ok === "1" ? 1 : 0), false); }
    else if (act === "notepod") {
      var sub = e.subjBy(a.dataset.s), n = sub && e.noteBy(sub, a.dataset.n);
      if (n) POD.noteSheet(sub, n);
    }
  });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Enter" && ev.target.matches && ev.target.matches(".prow[data-pact]")) ev.target.click(); });
  window.addEventListener("popstate", function () { setTimeout(mini, 0); });
  POD.mini = mini;

  // ---------- ikony ----------
  var PLAY_W = '<svg width="22" height="24" viewBox="0 0 12 14"><path d="M2 1.2l9 5.8-9 5.8z" fill="#fff"/></svg>';
  var PAUSE_W = '<svg width="20" height="22" viewBox="0 0 22 24" fill="#fff"><rect x="3" y="2" width="5.5" height="20" rx="1.5"/><rect x="13.5" y="2" width="5.5" height="20" rx="1.5"/></svg>';
  var PLAY_S = '<svg width="12" height="14" viewBox="0 0 12 14"><path d="M1.5 1l9.5 6-9.5 6z" fill="currentColor"/></svg>';
  var PAUSE_S = '<svg width="12" height="14" viewBox="0 0 12 14" fill="currentColor"><rect x="1" y="1" width="3.6" height="12" rx="1"/><rect x="7.4" y="1" width="3.6" height="12" rx="1"/></svg>';
  var OK_S = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#6B8131" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 7.5l3 3 6-7"/></svg>';
  var X_S = '<svg width="14" height="14" viewBox="0 0 16 16" stroke="#2A2A22" stroke-width="2" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg>';
  var CHEV_L = '<svg width="10" height="16" viewBox="0 0 10 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2L2 8l6 6"/></svg>';
  var CARD_S = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2" y="4" width="10" height="10" rx="2"/><path d="M5 2h7a2 2 0 012 2v7"/></svg>';
  var BARS = '<svg class="bars" width="18" height="16" viewBox="0 0 18 16" fill="#6B8131"><rect x="1" y="6" width="3.6" height="10" rx="1"/><rect x="7.2" y="2" width="3.6" height="14" rx="1"/><rect x="13.4" y="8" width="3.6" height="8" rx="1"/></svg>';
  var DOWN = '<svg width="20" height="20" viewBox="0 0 18 18" fill="none" stroke="#2A2A22" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7l5.5 5.5L14.5 7"/></svg>';
  var B15 = '<svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="#2A2A22" stroke-width="1.8" stroke-linecap="round"><path d="M8 9a10 10 0 11-2.5 7"/><path d="M8 4v5h5"/><text x="10.5" y="20" font-size="8.5" fill="#2A2A22" stroke="none" font-family="-apple-system,sans-serif" font-weight="700">15</text></svg>';
  var F30 = '<svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="#2A2A22" stroke-width="1.8" stroke-linecap="round"><path d="M22 9a10 10 0 102.5 7"/><path d="M22 4v5h-5"/><text x="9.5" y="20" font-size="8.5" fill="#2A2A22" stroke="none" font-family="-apple-system,sans-serif" font-weight="700">30</text></svg>';
  var DOTS = '<svg width="22" height="6" viewBox="0 0 22 6" fill="#2A2A22"><circle cx="3" cy="3" r="2.2"/><circle cx="11" cy="3" r="2.2"/><circle cx="19" cy="3" r="2.2"/></svg>';
  var UP = '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="#2A2A22" stroke-width="1.7" stroke-linejoin="round"><path d="M6.5 9l3-6.5c1.4 0 2.3 1 2.1 2.4L11.2 8h4.4c1.1 0 1.9 1 1.7 2l-1.1 5.6c-.2.9-1 1.4-1.8 1.4H6.5zM6.5 9H3.5v8h3"/></svg>';
  var DOWNV = '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="#2A2A22" stroke-width="1.7" stroke-linejoin="round" style="transform:rotate(180deg)"><path d="M6.5 9l3-6.5c1.4 0 2.3 1 2.1 2.4L11.2 8h4.4c1.1 0 1.9 1 1.7 2l-1.1 5.6c-.2.9-1 1.4-1.8 1.4H6.5zM6.5 9H3.5v8h3"/></svg>';
  var TXT = '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3.5 4.5h13v9h-7l-4 3v-3h-2z"/><path d="M7 8h6M7 10.5h4" stroke-linecap="round"/></svg>';
  var LIST = '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7.5 5.5h9M7.5 10h9M7.5 14.5h9"/><circle cx="4" cy="5.5" r=".6" fill="currentColor"/><circle cx="4" cy="10" r=".6" fill="currentColor"/><circle cx="4" cy="14.5" r=".6" fill="currentColor"/></svg>';
  POD.icon = '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12.5V10a6.5 6.5 0 0113 0v2.5"/><rect x="2.5" y="11.5" width="4" height="6" rx="1.6"/><rect x="13.5" y="11.5" width="4" height="6" rx="1.6"/></svg>';
})();
