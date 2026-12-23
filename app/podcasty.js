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
  POD.splitsPref = "7e5c0001-0000-4000-8000-000000000009"; // zajęcia rozdzielone w aplikacji: { subjects: { id: [[id, id]] } }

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

  // ---------- pole przedmiotu: kolor i miasto jak na Dziś i w Zeszytach (fieldVars z app.js) ----------
  function big(t) { return (E().longest(t) * 0.76).toFixed(2); }
  function name(t) { return E().bezSierotek(esc(t)); }
  function thumb(place) { return '<span class="pmi-cv" style="' + E().fieldVars(place) + '"></span>'; }
  function dayText(iso) { var e = E(), x = e.d(iso); return x ? x.getDate() + " " + e.MONTHS[x.getMonth()] : ""; }

  // ---------- tematy przedmiotu (PodcastTopics.plan z aplikacji) ----------
  // split: zajęcia rozdzielone w aplikacji, żadne dwa z jednej listy nie są razem
  function clean(groups, split) {
    var used = {}, out = [];
    var apart = (split || []).map(function (l) { return l.map(function (x) { return String(x).toLowerCase(); }); });
    groups.slice().filter(function (g) { return g && Array.isArray(g.lessons) && g.lessons.length >= 2 && g.lessons.length <= 3; })
      .sort(function (a, b) { return b.lessons.length - a.lessons.length || (a.lessons.join() < b.lessons.join() ? -1 : 1); })
      .forEach(function (g) {
        var ls = g.lessons.map(function (x) { return String(x).toLowerCase(); });
        if (ls.some(function (x) { return used[x]; })) return;
        if (apart.some(function (l) { return ls.filter(function (x) { return l.indexOf(x) >= 0; }).length > 1; })) return;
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
      var key = ids.map(own).filter(Boolean)[0];
      if (key) {
        // zajęcia, których gotowy odcinek grupy nie obejmuje, są osobnym tematem
        var cov = episodes[key] || [], inside = ids.filter(function (id) { return "note-" + id === key || (!own(id) && cov.indexOf(id) >= 0); });
        ids = inside.length > 1 ? inside : ids.filter(function (id) { return !own(id); });
      }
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
    function ofSubject(p) { var x = (p && p.subjects) || {}; return x[String(s.id).toLowerCase()] || x[String(s.id).toUpperCase()]; }
    var entry = ofSubject(pref) || {}, split = ofSubject(e.ME.m && e.ME.m.podSplits);
    return plan(notes.map(function (n) { return String(n.id).toLowerCase(); }), clean(entry.groups || [], split), episodes).map(function (pl, i) {
      var ns = pl.lessons.map(function (id) { return byId[id]; }).filter(Boolean);
      var key = pl.episode || "note-" + pl.lessons[0], ep = items[key] || null;
      var types = {}; ns.forEach(function (n) { if (n.type) types[n.type] = 1; });
      return { key: key, no: i + 1, title: (ep && ep.title) || pl.title || (ns[0] && ns[0].topic) || "Zajęcia", notes: ns, ep: ep,
        date: ns[0] ? ns[0].lesson_date : "", last: ns.length ? ns[ns.length - 1].lesson_date : "", both: Object.keys(types).length > 1, s: s };
    });
  }
  // Części według terminów z Zaliczeń, jak w aplikacji (PodcastAlbum.parts): temat należy do pierwszego terminu po swoich
  // ostatnich zajęciach, a wspólny odcinek wykładu i ćwiczeń sprzed kolokwium jest też przy najbliższym egzaminie (again)
  function isFinal(x) { return /egzamin/i.test(x.title); }
  function partsOf(s, topics) {
    var e = E(), exams = ((e.ME.m && e.ME.m.allExams) || []).filter(function (x) { return x.subject === s; }).sort(function (a, b) { return a.date - b.date; });
    if (!exams.length) return [{ exam: null, topics: topics, again: [] }];
    var parts = exams.map(function (x) { return { exam: x, topics: [], again: [] }; }), rest = { exam: null, topics: [], again: [] };
    topics.forEach(function (t) {
      var dt = e.d(t.last), i = 0;
      while (i < parts.length && dt && new Date(parts[i].exam.date).setHours(0, 0, 0, 0) <= dt.getTime()) i++;
      (parts[i] || rest).topics.push(t);
      if (!t.both || !parts[i] || isFinal(parts[i].exam)) return;
      for (var j = i + 1; j < parts.length; j++) if (isFinal(parts[j].exam)) { parts[j].again.push(t); break; }
    });
    return parts.concat([rest]).filter(function (p) { return p.topics.length + p.again.length; });
  }
  function listenedOf(topics) { return topics.filter(function (t) { return t.ep && done(t.ep.id); }).length; }
  // ile minut słuchania zostało w gotowych odcinkach
  function leftOf(topics) {
    return Math.round(topics.reduce(function (a, t) { return a + (t.ep && !done(t.ep.id) ? Math.max(0, (t.ep.seconds || t.ep.min * 60 || 0) - pos(t.ep.id)) : 0); }, 0) / 60);
  }
  function examOf(sub, m) { return m.exams.filter(function (x) { return x.subject === sub && E().daysTo(x.date) >= 0; }).sort(function (a, b) { return a.date - b.date; })[0]; }
  // „Kolokwium 14 stycznia, zostało 26 min”
  function lineOf(tp, ex) {
    var eps = tp.filter(function (t) { return t.ep; }).length, l = leftOf(tp);
    var what = !eps ? heardOf(tp) : listenedOf(tp) === eps ? "Wszystko wysłuchane" : l ? "Zostało " + l + " min" : heardOf(tp);
    return ex ? ex.title + " " + ex.date.getDate() + " " + E().MONTHS[ex.date.getMonth()] + ", " + what.charAt(0).toLowerCase() + what.slice(1) : what;
  }
  function segsOf(tp) { return '<span class="psg" aria-hidden="true">' + tp.map(function (t) { return '<i class="' + (t.ep ? (done(t.ep.id) ? "h" : "") : "x") + '"></i>'; }).join("") + "</span>"; }
  // liczymy tylko odcinki, które już są; „0 z 4” przy pustej płycie myliło
  function heardOf(topics, short) {
    var n = topics.filter(function (t) { return t.ep; }).length;
    if (n) return (short ? "" : "Wysłuchano ") + listenedOf(topics) + " z " + n;
    var can = short ? 0 : topics.filter(canMake).length;
    return can ? E().plural(can, "odcinek", "odcinki", "odcinków") + " do zrobienia" : short ? "" : "Jeszcze bez odcinków";
  }
  function noteText(n) {
    var e = E(), t = e.noteAIText(n);
    if (t.length < 200) t = ((n.raw && n.raw.blocks) || []).filter(function (b) { return b.text && b.kindRaw !== "transcript"; }).map(function (b) { return String(b.text).trim(); }).join("\n\n") || t;
    return t;
  }
  // serwer robi rozmowę od 150 słów notatek (tts MIN_DIALOGUE_WORDS)
  function canMake(t) { return words(t.notes.map(noteText).join("\n")) >= 150; }

  // ---------- lista odcinków konta ----------
  function load() {
    var e = E();
    return e.myData().then(function (m) { return m ? e.podList() : []; });
  }
  function itemOf(id) { var l = E().ME.pods || []; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }

  // ---------- zakładka Podcasty: ściana miast ----------
  // Kafle w kolorach przedmiotów wypełniają okno. Największy ma najbliższy termin i jedyny przycisk na ekranie.
  // --c i --r: ile z 12 kolumn i ile rzędów zajmuje kafel na szerokim ekranie.
  function wallPlan(n) {
    if (n < 1) return [];
    var side = { 1: [[6, 2]], 2: [[6, 1], [6, 1]], 3: [[6, 1], [3, 1], [3, 1]], 4: [[3, 1], [3, 1], [3, 1], [3, 1]] };
    var first = n <= 4 ? n : n === 5 ? 3 : 4, out = side[first].slice(), rest = n - first;
    while (rest > 0) { var k = rest === 4 || rest === 2 ? 2 : Math.min(rest, 3); for (var i = 0; i < k; i++) out.push([12 / k, 1]); rest -= k; }
    return out;
  }
  function wall(m, list) {
    var e = E(), all = m.subjects.map(function (sub) { return { sub: sub, tp: topicsOf(sub, list || []), ex: examOf(sub, m) }; }).filter(function (x) { return x.tp.length; });
    function has(x) { return x.tp.some(function (t) { return t.ep; }); }
    all.sort(function (a, b) { return (has(b) - has(a)) || ((a.ex ? a.ex.date : Infinity) - (b.ex ? b.ex.date : Infinity)); });
    var plan = wallPlan(all.length - 1), odd = all.length % 2 === 0;
    POD._wall = {};
    var two = all.slice(all.length > 2 && !odd ? -2 : -1).map(function (x) { return E().poleOf(x.sub.place); });
    return { place: all[0] && all[0].sub.place, end: two[0] ? "linear-gradient(90deg," + two[0] + " 50%," + (two[1] || two[0]) + " 50%)" : "", html: all.map(function (x, i) {
      var sub = x.sub, c = i ? plan[i - 1] : [all.length > 1 ? 6 : 12, 2], next = x.tp.filter(function (t) { return t.ep && !done(t.ep.id); })[0] || x.tp.filter(function (t) { return t.ep; })[0];
      var href = "/zeszyty/#podcasty/" + sub.id8;
      if (!i) POD._wall = { sub: sub, next: next };
      return '<div class="skt' + (i ? c[0] > 5 ? " wd" : "" : " main") + (odd && i === all.length - 1 ? " all" : "") + '" style="--c:' + c[0] + ";--r:" + c[1] + ";--w:" + big(sub.name) + ";" + e.fieldVars(sub.place) + '">' + (i ? "" : e.tabTop()) +
        '<a class="ska" href="' + href + '" data-link aria-label="' + esc(sub.name) + '"></a>' + (i ? "<h2" : "<h1") + ' class="d">' + name(sub.name) + (i ? "</h2>" : "</h1>") +
        "<p>" + (list ? esc(lineOf(x.tp, x.ex)) : "&nbsp;") + "</p>" + (list && has(x) ? segsOf(x.tp) : "") +
        (i || !list ? "" : next ? '<button class="jkey pap" data-pact="wallplay">' + wallKey() + "</button>" : '<a class="jkey pap" href="' + href + '" data-link>Zrób odcinek</a>') + "</div>";
    }).join("") };
  }
  function wallKey() { var w = POD._wall, on = w && w.sub && PL.cur && PL.cur.subjId === w.sub.id && !PL.paused(); return on ? PAUSE_S + "Pauza" : PLAY_S + "Słuchaj"; }
  POD.tab = function (m, dir) {
    var e = E(), w = wall(m, e.ME.pods || null);
    if (!w.html) {
      return e.fieldScreen("rome", "pad kol lostp", e.tabTop() + '<div class="lost"><h1 class="d">Podcasty</h1><p>Tu będą odcinki z Twoich notatek. Otwórz notatkę i stuknij „Odcinek”.</p><a class="jkey pap" href="/zeszyty/" data-link>Moje zeszyty</a></div><div class="lostart"></div>', dir);
    }
    var s = e.fieldScreen(w.place, "kol sci", '<div class="scw">' + w.html + "</div>", dir);
    s.style.setProperty("--dol", w.end);
    return load().then(function (list) {
      if (!s.isConnected) return;
      w = wall(m, list); $(".scw", s).innerHTML = w.html; s.style.setProperty("--dol", w.end); e.paint(w.place); s._wall = true;
    });
  };

  // ---------- płyta przedmiotu ----------
  POD.album = function (sid, dir) {
    var e = E();
    e.tabBar("podcasty");
    syncJobs();
    if (!e.ME.m) e.loading();
    return e.myData().then(function (m) {
      var sub = m && m.subjects.filter(function (x) { return x.id8 === sid; })[0];
      if (!sub) return e.lost("subject");
      return load().then(function (list) { albumDraw(sub, list, dir); });
    }).catch(function () { e.lost("net"); });
  };
  function albumDraw(sub, list, dir, keepY) {
    var e = E(), tp = topicsOf(sub, list), parts = partsOf(sub, tp);
    var missing = tp.filter(function (t) { return !t.ep && canMake(t); }), todo = missing.filter(function (t) { return !live(JOBS[t.key]); }), wait = tp.filter(function (t) { return canStop(JOBS[t.key]); });
    var next = tp.filter(function (t) { return t.ep && !done(t.ep.id); })[0] || tp.filter(function (t) { return t.ep; })[0];
    var playing = PL.cur && PL.cur.subjId === sub.id && !PL.paused();
    var first = !next && !tp.some(function (t) { return live(JOBS[t.key]); }) ? todo[0] : null;
    // gdy odcinki stoją w kolejce, w tym samym miejscu jest ich anulowanie
    var fill = wait.length > 1 ? '<button class="pill s press" data-pact="stopall">Anuluj wszystkie (' + wait.length + ")</button>" :
      todo.length > (next ? 0 : 1) ? '<button class="pill s press" data-pact="makeall">' + (next ? "Dorób brakujące (" : "Zrób wszystkie (") + todo.length + ")</button>" : "";
    var html = albumHtml({
      back: '<a class="pbk press" href="/zeszyty/#podcasty" data-link data-dir="back">' + CHEV_L + "Podcasty</a>",
      share: tp.some(function (t) { return t.ep; }) ? "sharealbum" : "", place: sub.place, name: sub.name, line: lineOf(tp, examOf(sub, e.ME.m)),
      key: next ? '<button class="jkey pap" data-pact="albumplay">' + (playing ? PAUSE_S + "Pauza" : PLAY_S + "Słuchaj") + "</button>" : first ? '<button class="jkey pap" data-pact="make" data-k="' + esc(first.key) + '">Zrób pierwszy odcinek</button>' : "",
      list: parts.map(function (p, pi) {
        var all = p.again.concat(p.topics), many = parts.length > 1 || p.exam;
        return "<div>" + '<div class="ppart"><h2 class="d">' + (many ? "Część " + (pi + 1) : "Odcinki") + "</h2><span>" + (p.exam ? esc(beforeExam(p.exam.title)) + " " + p.exam.date.getDate() + " " + e.MONTHS[p.exam.date.getMonth()] : "") + "</span>" + (pi ? "" : fill) + "</div>" +
          '<div class="plist">' + all.map(function (t) { return rowHtml(t, t === first); }).join("") + "</div></div>";
      }).join("")
    });
    var s = e.fieldScreen(sub.place, "kol nau alb", html, dir);
    s._album = { sub: sub, tp: tp, next: next, missing: missing, wait: wait, first: first, sig: sigOf(tp) };
    if (keepY != null) window.scrollTo(0, keepY);
    return s;
  }
  // po lewej pole z miastem i jednym przyciskiem, po prawej lista na papierze; tak samo wygląda płyta z linku
  function albumHtml(o) {
    return '<div class="nk"><div class="nka"><div class="pbr">' + o.back + (o.share ? '<button class="circ press" data-pact="' + o.share + '" aria-label="Udostępnij">' + E().I.share + "</button>" : "") + "</div>" + (o.over || "") +
      '<h1 class="d" style="--w:' + big(o.name) + '">' + name(o.name) + '</h1><span class="nks">' + esc(o.line) + "</span>" + (o.key || "") + '<div class="mst" aria-hidden="true"></div></div><div class="nkp">' + o.list + "</div></div>";
  }
  function rowHtml(t, only) {
    var cur = PL.cur && t.ep && PL.cur.id === t.ep.id, job = JOBS[t.key];
    var right, num = '<span class="pn d">' + t.no + "</span>", cls = "";
    // błąd: pełny tekst jest w dymku, w wierszu tylko krótko i od razu ponowienie
    if (job && job.state === "blad") { right = '<button class="pill s sm press" data-pact="make" data-k="' + esc(t.key) + '">Jeszcze raz</button>'; cls = " miss"; }
    else if (job) { right = (job.state === "czeka" ? "" : '<span class="pmk"><i></i></span>') + (canStop(job) ? '<button class="pill s sm press" data-pact="stop" data-k="' + esc(t.key) + '">Anuluj</button>' : ""); right = '<span class="pr">' + right + "</span>"; cls = " miss job"; }
    else if (cur) { num = '<span class="pn">' + BARS + "</span>"; cls = " cur"; right = '<span class="pr on">' + minLeft(PL.dur() - PL.time()) + "</span>"; }
    else if (t.ep && done(t.ep.id)) { cls = " dn"; right = '<span class="pr">' + OK_S + "wysłuchany</span>"; }
    else if (t.ep && pos(t.ep.id) > 5) right = '<span class="pr">' + minLeft((t.ep.seconds || t.ep.min * 60) - pos(t.ep.id)) + "</span>";
    else if (t.ep) right = '<span class="pr">' + (t.ep.min ? t.ep.min + " min" : "") + "</span>";
    else { cls = " miss"; right = only ? "" : canMake(t) ? '<button class="pill s sm press" data-pact="make" data-k="' + esc(t.key) + '">Dorób</button>' : '<span class="pr mut">mało notatek</span>'; }
    return '<div class="prow' + cls + '" data-k="' + esc(t.key) + '"' + (t.ep ? ' data-pact="row" role="button" tabindex="0"' : "") + ">" + num +
      '<span class="pt">' + name(t.title) + '</span><span class="pd">' + (live(job) ? esc(job.msg) : (t.both ? "wykład i ćwiczenia, " : "") + esc(dayText(t.date))) + "</span>" + right + "</div>";
  }
  function refreshRows() {
    var s = E().current(), al = s && s._album;
    if (!al) return;
    // zmienił się skład kolejki: razem z wierszami zmienia się przycisk nad listą i ten na polu
    if (al.sig !== sigOf(al.tp)) { albumDraw(al.sub, E().ME.pods, null, window.scrollY); return; }
    // wspólny odcinek bywa na płycie dwa razy: przy kolokwium i przy egzaminie
    al.tp.forEach(function (t) { s.querySelectorAll('.prow[data-k="' + t.key + '"]').forEach(function (r) { r.outerHTML = rowHtml(t, t === al.first); }); });
  }

  // ---------- silnik odtwarzania (jeden na całą stronę) ----------
  // PL.want: czy ma grać (wola osoby), PL.busy: trwa pobieranie adresu, PL.from: miejsce czekające na wczytanie dźwięku,
  // PL.at: ostatnie znane miejsce, PL.err: komunikat po polsku. Sterowanie działa zawsze, także bez sieci.
  var PL = POD.pl = { a: null, cur: null, timing: null, queue: [], saveT: 0, listeners: [], want: false, busy: false, stuck: false, from: null, at: 0, err: "", tries: 0, run: 0 };
  var FAIL = "Nie udało się wczytać odcinka", OFF = "Brak internetu";
  function audio() {
    if (PL.a) return PL.a;
    var a = PL.a = new Audio(); a.preload = "metadata";
    a.addEventListener("loadedmetadata", function () {
      if (PL.from != null) { var f = PL.from; PL.from = null; if (f > 0) try { a.currentTime = Math.min(f, PL.dur() - 0.2); } catch (x) {} }
      a.playbackRate = st().rate || 1;
    });
    a.addEventListener("timeupdate", function () { if (loaded()) { if (a.currentTime !== PL.at && !a.paused) well(); PL.at = a.currentTime; } });
    a.addEventListener("playing", well);
    ["waiting", "stalled"].forEach(function (ev) { a.addEventListener(ev, function () { if (a.readyState < 3) PL.stuck = true; }); });
    // pauza z zewnątrz (telefon, słuchawki, inna aplikacja); przy zmianie odcinka nie dotyczy
    a.addEventListener("pause", function () { if (a.paused && loaded() && !a.error) PL.want = false; });
    a.addEventListener("ended", function () {
      if (!PL.cur) return;
      var id = PL.cur.id;
      if (PL.cur.own) stSave(function (x) { x.done[id] = 1; delete x.pos[id]; });
      var i = PL.queue.map(function (q) { return q.id; }).indexOf(id), nx = PL.queue[i + 1];
      if (!nx) return;
      // otwarty odtwarzacz przechodzi na następny odcinek razem z dźwiękiem
      var s = E().current(), open = s && s._pl && s._pl.ctx.id === id;
      play(nx, { queue: PL.queue });
      if (open) E().replaceTo(playerHref(nx), "none");
    });
    a.addEventListener("error", function () { if (PL.cur && a.getAttribute("src")) broke(null); });
    ["timeupdate", "play", "pause", "loadedmetadata", "ended", "seeked", "playing", "waiting", "ratechange"].forEach(function (ev) { a.addEventListener(ev, tick); });
    window.addEventListener("online", function () { if (PL.cur && PL.want && (PL.err || PL.stuck)) { PL.tries = 0; fetchEp(); } });
    return a;
  }
  function loaded() { var a = PL.a; return !!(a && a.getAttribute("src") && a.readyState > 0 && PL.from == null); }
  function well() { PL.err = ""; PL.tries = 0; PL.stuck = false; }
  PL.dur = function () { var a = PL.a; return a && a.getAttribute("src") && isFinite(a.duration) && a.duration > 0 ? a.duration : (PL.cur && PL.cur.seconds) || 0; };
  PL.time = function () { return loaded() ? PL.a.currentTime : PL.at; };
  // przycisk pokazuje wolę osoby: w czasie wczytywania stoi już pauza
  PL.paused = function () { return !PL.a || !PL.want || !!PL.err; };
  PL.slow = function () { return PL.want && !PL.err && (PL.busy || PL.stuck || !loaded()); };
  // Urwane połączenie albo wygasły adres: bierzemy nowy adres i wracamy w to samo miejsce, dwa razy po cichu, potem komunikat.
  function broke(msg) {
    PL.at = PL.time(); PL.from = null; PL.busy = false; PL.stuck = false; PL.a.removeAttribute("src");
    if (!PL.want) return tick();
    if (!msg && navigator.onLine !== false && PL.tries < 2) {
      var run = ++PL.run; PL.busy = true;
      setTimeout(function () { if (PL.run === run && PL.cur) fetchEp(); }, 900 * Math.pow(2.5, PL.tries++));
      return tick();
    }
    PL.err = msg || (navigator.onLine === false ? OFF : FAIL);
    var s = E().current(); if (!(s && s._pl && s._pl.ctx.id === PL.cur.id)) E().toast(PL.err);
    tick();
  }
  function tick() {
    var a = PL.a, c = PL.cur;
    if (c && Date.now() - PL.saveT > 4000 && loaded()) keep();
    mini(); lock();
    PL.listeners.forEach(function (f) { try { f(); } catch (e) {} });
  }
  function keep() {
    var c = PL.cur, t = PL.time();
    if (c && c.own && t > 3 && !(PL.a && PL.a.ended)) { PL.saveT = Date.now(); stSave(function (x) { x.pos[c.id] = t; }); }
  }
  // ctx: { id, title, subject, place, summary, no, own, code, seconds, subjId, item }
  function play(ctx, opt) {
    var a = audio();
    opt = opt || {};
    if (opt.queue) PL.queue = opt.queue;
    if (PL.cur && PL.cur.id === ctx.id) { resume(); return Promise.resolve(); }
    keep(); a.pause();
    PL.cur = ctx; PL.timing = null; PL.tries = 0; PL.want = true;
    PL.at = ctx.own && !done(ctx.id) && pos(ctx.id) > 5 ? pos(ctx.id) : 0;
    media(ctx);
    return fetchEp();
  }
  // jedno wczytywanie naraz: drugie stuknięcie nie zrywa pierwszego (stąd brał się błąd „The operation was aborted.”)
  function fetchEp() {
    var a = audio(), ctx = PL.cur, run = ++PL.run;
    PL.busy = true; PL.err = ""; PL.stuck = false; PL.from = null;
    a.removeAttribute("src"); tick();
    return urlOf(ctx).then(function (r) {
      if (PL.run !== run || PL.cur !== ctx) return;
      PL.busy = false; PL.from = PL.at;
      a.src = r.url;
      a.playbackRate = st().rate || 1;
      if (r.timing && !PL.timing) fetch(r.timing).then(function (x) { return x.ok ? x.json() : null; }).then(function (t) { if (PL.cur === ctx) { PL.timing = t; tick(); } }).catch(function () {});
      // odsłuchanie z serii liczy sama funkcja podcast-play (kluczem serwera)
      if (PL.want) start();
      tick();
    }).catch(function (err) {
      if (PL.run === run && PL.cur === ctx) broke(err && err.our);
    });
  }
  // Odrzucone play() to nie błąd odcinka: przeglądarka przerwała start albo czeka na stuknięcie. Prawdziwe błędy zgłasza „error”.
  function start(again) {
    var a = PL.a, run = PL.run, p;
    try { p = a.play(); } catch (x) {}
    if (p && p.catch) p.catch(function (err) {
      if (PL.run !== run || !PL.want || !a.paused || a.error) return;
      if (err && err.name === "AbortError" && !again) return setTimeout(function () { if (PL.run === run && PL.want && a.paused) start(true); }, 250);
      PL.want = false; tick();
    });
  }
  function resume() {
    var a = audio(); if (!PL.cur) return;
    PL.want = true;
    if (PL.busy && !PL.err) return tick();
    if (PL.err || PL.stuck || a.error || !a.getAttribute("src")) { PL.tries = 0; fetchEp(); return; }
    start(); tick();
  }
  function hold() { PL.want = false; audio().pause(); tick(); }
  POD.play = play;
  // błąd z polem „our” ma tekst po polsku dla osoby; reszta (sieć, serwer) idzie na ponowienie
  function urlOf(ctx) {
    var e = E();
    var body = ctx.code ? { code: ctx.code, episode: ctx.id } : { mine: true, episode: ctx.id };
    // zapytanie, które wisi na słabym zasięgu, zrywamy po 20 s i ponawiamy
    var ab = window.AbortController ? new AbortController() : null, late = ab && setTimeout(function () { ab.abort(); }, 20000);
    return (ctx.code ? Promise.resolve(null) : e.AU.ready().then(function () { return e.AU.session(); })).then(function (sess) {
      return fetch(e.SUPABASE + "/functions/v1/podcast-play", { method: "POST", headers: { "Content-Type": "application/json", apikey: e.KEY, Authorization: "Bearer " + (sess ? sess.access_token : e.KEY) }, body: JSON.stringify(body), signal: ab ? ab.signal : undefined });
    }).then(function (r) {
      clearTimeout(late);
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.ok && j.url) return j;
        var err = new Error("podcast-play " + r.status);
        if (r.status >= 400 && r.status < 500) err.our = j.error || FAIL;
        throw err;
      });
    });
  }
  // zablokowany ekran: kwadratowa okładka w kolorze przedmiotu, czas i przyciski
  function media(ctx) {
    if (!("mediaSession" in navigator)) return;
    var ms = navigator.mediaSession;
    try { ms.metadata = new MediaMetadata({ title: ctx.title, artist: ctx.subject || "EduNote", album: "EduNote", artwork: [{ src: location.origin + "/app/m/okladka-" + ctx.place + ".jpg", sizes: "1024x1024", type: "image/jpeg" }] }); } catch (x) {}
    [["play", resume], ["pause", hold], ["seekbackward", function () { skip(-15); }], ["seekforward", function () { skip(30); }], ["seekto", function (d) { seek(d.seekTime); }]].forEach(function (h) {
      try { ms.setActionHandler(h[0], h[1]); } catch (x) {}
    });
  }
  var locked = "";
  function lock() {
    if (!("mediaSession" in navigator)) return;
    var ms = navigator.mediaSession, d = PL.dur(), t = PL.time(), state = !PL.cur ? "none" : PL.paused() ? "paused" : "playing";
    var key = [state, Math.round(d), Math.round(t / 5), PL.a && PL.a.playbackRate, PL.cur && PL.cur.id].join("|");
    if (key === locked) return; locked = key;
    try { ms.playbackState = state; if (PL.cur && d && ms.setPositionState) ms.setPositionState({ duration: d, position: Math.min(d, t), playbackRate: PL.a.playbackRate || 1 }); } catch (x) {}
  }
  function toggle() { if (PL.cur) PL.paused() ? resume() : hold(); }
  function skip(d) { seek(PL.time() + d); }
  function seek(t) {
    if (!PL.cur) return;
    t = Math.max(0, Math.min(Math.max(0, PL.dur() - 0.3), t)); PL.at = t;
    if (loaded()) PL.a.currentTime = t; else if (PL.from != null) PL.from = t;
    tick();
  }
  function closePlayer() { var a = audio(); keep(); PL.run++; PL.want = PL.busy = PL.stuck = false; PL.err = ""; a.pause(); a.removeAttribute("src"); PL.cur = null; PL.timing = null; PL.at = 0; PL.from = null; tick(); }

  // ---------- mały odtwarzacz nad paskiem kart ----------
  // przycisk na ścianie i na płycie mówi to samo co mały odtwarzacz, także gdy pauzę wciśnięto gdzie indziej
  function mainKey() {
    var b = $('[data-pact="wallplay"],[data-pact="albumplay"]'), s = b && E().current();
    if (!b) return;
    var sub = b.getAttribute("data-pact") === "wallplay" ? POD._wall && POD._wall.sub : s && s._album && s._album.sub;
    var on = !!(sub && PL.cur && PL.cur.subjId === sub.id && !PL.paused());
    if ((b.textContent === "Pauza") !== on) b.innerHTML = on ? PAUSE_S + "Pauza" : PLAY_S + "Słuchaj";
  }
  var miniEl = null;
  function mini() {
    var c = PL.cur, r = E() && E().parse(location);
    var hide = !c || (r && (r.page === "sluchaj" || (r.page === "series" && r.ep)));
    mainKey();
    if (!miniEl) {
      miniEl = document.createElement("div"); miniEl.className = "pmini"; miniEl.setAttribute("role", "region"); miniEl.setAttribute("aria-label", "Odtwarzacz");
      document.body.appendChild(miniEl);
    }
    document.body.classList.toggle("has-mini", !hide);
    miniEl.classList.toggle("on", !hide);
    if (hide) return;
    var off = PL.paused(), left = PL.dur() ? minLeft(PL.dur() - PL.time()) : "";
    var key = c.id + "|" + (off ? 0 : 1);
    if (miniEl._key !== key) {
      miniEl._key = key;
      miniEl.innerHTML = '<a class="pmi-open" href="' + playerHref(c) + '" data-link data-dir="up">' + thumb(c.place) + '<span class="pmi-t"><b>' + esc(c.title) + "</b><span>" + esc(c.subject || "") + '<span class="pmi-l"></span></span></span></a>' +
        '<button class="pmi-pp press" data-pact="toggle" aria-label="' + (off ? "Odtwarzaj" : "Pauza") + '">' + (off ? PLAY_W : PAUSE_W) + '</button><button class="pmi-x press" data-pact="close" aria-label="Zamknij odtwarzacz">' + X_S + "</button>";
    }
    var l = $(".pmi-l", miniEl); if (l) l.textContent = left ? (c.subject ? ", " : "") + left : "";
  }
  function playerHref(c) { return c.code ? "/s/" + c.code + "#" + c.id : "/zeszyty/#sluchaj/" + c.id; }

  // ---------- pełny odtwarzacz ----------
  // „Tekst”: kwestie jak w Apple Music (Wiktor B po lewej, Weronika A po prawej), bieżąca pełnym tuszem słowo po słowie;
  // „Rozdziały”: z timing.json; przełączniki zamieniają okładkę (pion iPada 1.2.0).
  POD.player = function (ctx, dir, back) {
    var e = E();
    e.tabBar(null);
    var mode = POD.mode || "cover", mq = window.matchMedia("(min-width:760px)");
    // na szerokim ekranie po prawej zawsze stoi tekst albo rozdziały; na telefonie najpierw samo miasto
    function view() { return mode === "cover" && mq.matches ? "text" : mode; }
    var s = e.fieldScreen(ctx.place, "kol nau plr", "", dir || "up");
    s._back = back;
    sendVotes();
    function draw() {
      if (!s.isConnected) return;
      var c = PL.cur && PL.cur.id === ctx.id ? PL.cur : ctx, v = view(), old = $(".pcv", s), from = old && old.offsetWidth ? old.getBoundingClientRect() : null;
      s.classList.toggle("lyr", v !== "cover");
      s.innerHTML = '<div class="nk"><div class="nka"><div class="pbr"><button class="circ press" data-back aria-label="Zamknij">' + DOWN + '</button><button class="circ press" data-pact="share" aria-label="Udostępnij">' + e.I.share + "</button></div>" +
        '<div class="phd"><button class="pcv" data-pact="mode" data-m="cover" aria-label="Okładka" style="--duze:url(/app/m/duze-' + ctx.place + '.webp)"></button><div class="ptx"><h1 class="d" style="--w:' + big(c.title) + '">' + name(c.title) + '</h1><span class="nks">' + esc([c.subject || "EduNote", c.no ? "odcinek " + c.no : ""].filter(Boolean).join(", ")) + "</span></div></div>" +
        (c.summary ? '<p class="psum">' + esc(c.summary) + "</p>" : "") + '<div class="mst" aria-hidden="true"></div></div><div class="nkp">' +
        (v === "cover" ? "" : '<div class="plyr" id="plyr" tabindex="0"></div>') +
        '<div class="pbox"><div class="pbar" id="pbar" role="slider" tabindex="0" aria-label="Miejsce w odcinku" aria-valuemin="0"><div class="pfill" id="pfill"></div><div class="pknob" id="pknob"></div></div><div class="ptimes"><span id="pt0">0:00</span><b id="perr" role="status"></b><span id="pt1"></span></div>' +
        '<div class="pctl"><button class="pill s press" data-pact="rate" id="prate" aria-label="Tempo">' + String(st().rate || 1).replace(".", ",") + '×</button><button class="circ bare press" data-pact="b15" aria-label="Cofnij 15 sekund">' + B15 + '</button><button class="jkey pgo" data-pact="toggle" id="ppp" aria-label="Odtwarzaj">' + PLAY_W + '</button><button class="circ bare press" data-pact="f30" aria-label="Dalej 30 sekund">' + F30 + "</button>" +
        '<button class="circ bare press" data-pact="more" aria-label="Więcej">' + DOTS + "</button></div></div>" +
        '<div id="pask"></div>' +
        '<div class="pmodes"><button class="pill s press' + (v === "text" ? " on" : "") + '" data-pact="mode" data-m="text" aria-pressed="' + (v === "text") + '">' + TXT + 'Tekst</button><button class="pill s press' + (v === "chap" ? " on" : "") + '" data-pact="mode" data-m="chap" aria-pressed="' + (v === "chap") + '">' + LIST + "Rozdziały</button></div></div></div>";
      asked = null;
      bar();
      if (view() !== "cover") lyr(true);
      upd();
      // okładka przechodzi z dużej w małą i z powrotem
      var cv = $(".pcv", s);
      if (from && cv.offsetWidth && cv.animate && !SHOTMODE() && !window.matchMedia("(prefers-reduced-motion:reduce)").matches) {
        var to = cv.getBoundingClientRect();
        if (Math.abs(to.width - from.width) > 2) cv.animate([{ transformOrigin: "0 0", transform: "translate(" + (from.left - to.left) + "px," + (from.top - to.top) + "px) scale(" + from.width / to.width + ")" }, { transformOrigin: "0 0", transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.9,.25,1)" });
      }
    }
    // prośba o ocenę dopiero, gdy odcinek jest w większości wysłuchany; na telefonie tylko przy okładce
    var asked = null;
    function ask(f) {
      var c = ctx, room = view() === "cover" || mq.matches, x = "";
      if (room && c.own && (f > 0.6 || done(c.id) || st().vote[c.id])) x = "vote";
      if (room && c.code) x = (POD._cards && POD._cards[c.id] ? "cards" : "") + (E().signedIn() ? "" : "join");
      if (asked === x) return; asked = x;
      $("#pask", s).innerHTML = x === "vote" ? '<div class="pvote" role="status">' + (st().vote[c.id] ? voted(false) : '<span>Jak Ci się podobał?</span><button class="circ press" data-pact="vote" data-v="super" aria-label="Podobał się">' + UP + '</button><button class="circ press" data-pact="vote" data-v="do_poprawy" aria-label="Do poprawy">' + DOWNV + "</button>") + "</div>" :
        (x.indexOf("cards") === 0 ? '<div class="pvote"><span>' + E().plural(POD._cards[c.id].cards.length, "fiszka", "fiszki", "fiszek") + ' z tego tematu</span><button class="pill w sm press" data-pact="cards" data-c="' + esc(c.id) + '">Sprawdź się</button></div>' : "") +
        (/join$/.test(x) ? '<a class="jln pcta" href="/" data-link>Zrób takie odcinki ze swoich notatek</a>' : "");
    }
    var lastTurn = -1, holdUntil = 0, lyrKey = "";
    function lyr(fresh) {
      var box = $("#plyr", s), mode = view(); if (!box) return;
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
          box.innerHTML = (ctx.summary ? '<p class="psum in">' + esc(ctx.summary) + "</p>" : "") + (segs.chapters.length ? '<div class="pchs">' + segs.chapters.map(function (ch, i) {
            return '<button class="pch press" data-pact="seek" data-t="' + ch.start + '" data-i="' + i + '"><span class="pn d">' + (i + 1) + '</span><span class="pt">' + esc(ch.title) + '</span><span class="pr">' + mmss(ch.len) + "</span></button>";
          }).join("") + "</div>" : '<p class="mut" style="margin-top:20px">Ten odcinek nie ma rozdziałów.</p>');
        }
      }
      var t = PL.cur && PL.cur.id === ctx.id ? PL.time() : 0;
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
    // przeciąganie pokazuje czas, skok dopiero po puszczeniu; klawisze strzałek przesuwają o 15 s
    var drag = null;
    function bar() {
      var b = $("#pbar", s); drag = null;
      function mine() { return PL.cur && PL.cur.id === ctx.id; }
      function at(ev) { var r = b.getBoundingClientRect(); return Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * PL.dur(); }
      b.addEventListener("pointerdown", function (ev) { if (!mine() || !PL.dur()) return; try { b.setPointerCapture(ev.pointerId); } catch (x) {} drag = at(ev); b.classList.add("drag"); upd(); });
      b.addEventListener("pointermove", function (ev) { if (drag != null) { drag = at(ev); upd(); } });
      ["pointerup", "pointercancel"].forEach(function (n) { b.addEventListener(n, function () { if (drag == null) return; var t = drag; drag = null; b.classList.remove("drag"); if (mine()) seek(t); }); });
      b.addEventListener("keydown", function (ev) { var d = { ArrowLeft: -15, ArrowRight: 15 }[ev.key]; if (d && mine()) { ev.preventDefault(); skip(d); } });
    }
    function upd() {
      if (!s.isConnected) { PL.listeners = PL.listeners.filter(function (f) { return f !== upd; }); return; }
      if (!$("#pbar", s)) return;
      var mine = PL.cur && PL.cur.id === ctx.id;
      var d = mine ? PL.dur() : (ctx.seconds || 0), t = drag != null ? drag : mine ? PL.time() : 0;
      var f = d ? Math.min(1, t / d) : 0;
      $("#pfill", s).style.width = f * 100 + "%"; $("#pknob", s).style.left = f * 100 + "%";
      put("#pt0", mmss(t)); put("#pt1", d ? "−" + mmss(Math.max(0, d - t)) : ""); put("#perr", (mine && PL.err) || "");
      var b = $("#pbar", s), now = String(Math.round(t));
      if (b._now !== now) { b._now = now; b.setAttribute("aria-valuemax", Math.round(d)); b.setAttribute("aria-valuenow", now); b.setAttribute("aria-valuetext", mmss(t)); }
      var paused = !mine || PL.paused(), pp = $("#ppp", s);
      if (pp._p !== paused) { pp._p = paused; pp.innerHTML = paused ? PLAY_W : PAUSE_W; pp.setAttribute("aria-label", paused ? "Odtwarzaj" : "Pauza"); }
      pp.classList.toggle("wait", !!(mine && PL.slow()));
      ask(f);
      if (view() !== "cover") lyr(false);
    }
    function put(q, x) { var n = $(q, s); if (n.textContent !== x) n.textContent = x; }
    s._pl = {
      mode: function (m) { mode = POD.mode = mode === m && !mq.matches ? "cover" : m; draw(); },
      ctx: ctx, upd: upd
    };
    PL.listeners.push(upd);
    if (mq.addEventListener) mq.addEventListener("change", draw);
    if (!PL.raf) (function loop() { PL.raf = requestAnimationFrame(loop); if (PL.a && !PL.a.paused) PL.listeners.forEach(function (f) { try { f(); } catch (x) {} }); })();
    draw();
    if (!PL.cur || PL.cur.id !== ctx.id) {
      if (POD.autoplay !== false) play(ctx, { queue: ctx.queue || [ctx] });
      else { PL.cur = ctx; PL.at = ctx.own && !done(ctx.id) ? pos(ctx.id) : 0; tick(); }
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
  function live(job) { return !!job && job.state !== "blad"; }
  // nagrania lektorów, które już trwa, serwer nie umie przerwać; czekające i pisane tak
  function canStop(job) { return live(job) && job.state !== "glos" && !job.stop; }
  function sigOf(tp) { return tp.map(function (t) { var j = JOBS[t.key]; return canStop(j) ? 2 : live(j) ? 1 : 0; }).join(""); }
  function tts(path, body) {
    var e = E();
    return e.AU.ready().then(function () { return e.AU.session(); }).then(function (sess) {
      if (!sess) throw new Error("Zaloguj się ponownie.");
      return fetch(e.SUPABASE + "/functions/v1/tts" + path, { method: "POST", headers: { "Content-Type": "application/json", apikey: e.KEY, Authorization: "Bearer " + sess.access_token }, body: JSON.stringify(body || {}) });
    });
  }
  // Odcinki bez limitu na stałe (Marcin 21.12): licznika nie ma, granicę wspólnej puli lektorów trzyma serwer
  function quotaLine(el) { el.textContent = "Bez limitów"; }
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
      e.sheet('<div class="pmake"><h2 class="d">Robię odcinek</h2><div class="pink"><i></i></div><p class="mut">' + esc(job.msg) + " · zwykle dwie minuty</p><p class=\"mut small\">Możesz zamknąć, odcinek zrobi się dalej.</p>" + (canStop(job) ? '<button class="pill w full press" style="margin-top:14px" data-pact="stop" data-k="' + esc(t.key) + '">Anuluj</button>' : "") + "</div>", t.s.place);
      return;
    }
    if (!canMake(t)) { e.sheet('<div class="pmake"><h2 class="d">Odcinek z tej notatki</h2><p class="mut">W tej notatce jest za mało treści na odcinek.</p></div>', t.s.place); return; }
    e.sheet('<div class="pmake"><h2 class="d">Odcinek z tej notatki</h2>' + (t.notes.length > 1 ? '<p class="mut small">' + esc(t.title) + " · wykład i ćwiczenia razem</p>" : "") +
      '<label class="pfield"><span>Na czym się skupić? (możesz pominąć)</span><textarea id="pfocus" rows="2" maxlength="300" placeholder="np. wzór na elastyczność"></textarea></label>' +
      (job && job.state === "blad" ? '<p class="perr">' + esc(job.msg) + "</p>" : "") +
      '<button class="jkey pap full" data-pact="go" data-k="' + esc(t.key) + '">Zrób odcinek</button><p class="mut small pq" id="pq"></p></div>', t.s.place);
    quotaLine($("#pq"));
    POD._sheetTopic = t;
  }
  // Odcinek robi serwer (tts /make): strona wysyła wiadomość dla przepisu, dostaje od razu odpowiedź i dalej tylko
  // pokazuje stan kolejki (/tts/jobs). Kartę i telefon można zamknąć; odcinki jednej osoby idą po kolei.
  var SAY = { czeka: "Czeka w kolejce", pisze: "Piszę rozmowę", glos: "Weronika i Wiktor nagrywają" };
  var FAILED = "Nie udało się zrobić odcinka. Spróbuj jeszcze raz.";
  function failed(t, msg) {
    JOBS[t.key] = { state: "blad", msg: msg }; refreshRows();
    var sh = $("#sh.on .pmake"); if (sh && POD._sheetTopic === t) sheetFor(t); else E().toast(msg);
    setTimeout(function () { if (JOBS[t.key] && JOBS[t.key].state === "blad") { delete JOBS[t.key]; refreshRows(); } }, 15000);
  }
  POD.make = function (t, focus) {
    var job = JOBS[t.key];
    if (live(job) && !job.plan) return Promise.resolve();
    // sent: zlecenie w drodze na serwer, więc nie ma go jeszcze na liście z /jobs
    job = JOBS[t.key] = { state: "czeka", msg: SAY.czeka, t: t }; refreshRows();
    var e = E(), r;
    try { r = request(t, focus); } catch (err) { failed(t, "Nie udało się przygotować notatki."); return Promise.resolve(); }
    return job.sent = tts("/make", { id: t.key, prompt: r.prompt, material: r.material, meta: r.meta }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) {
        if (!res.ok) {
          var m = (j && j.error && j.error.message) || "Nie udało się zlecić odcinka. Spróbuj za chwilę.";
          if (res.status === 402 && j.next_free_at) { var nf = new Date(j.next_free_at); m += ". Kolejny: " + nf.getDate() + " " + e.MONTHS[nf.getMonth()] + "."; }
          throw new Error(m);
        }
        if (JOBS[t.key] !== job) return;
        if (j.state === "gotowe") { delete JOBS[t.key]; finished([t.key]); return; }
        if (job.stop) { job.sent = null; return; }
        JOBS[t.key] = { state: j.state || "czeka", msg: SAY[j.state] || SAY.czeka, t: t }; refreshRows(); watch();
        if ($("#sh.on .pmake") && POD._sheetTopic === t) sheetFor(t);
      });
    }).catch(function (err) { if (JOBS[t.key] !== job) return; if (job.stop) { delete JOBS[t.key]; refreshRows(); return; } failed(t, (err && err.message) || "Nie udało się zlecić odcinka."); });
  };
  // „Dorób brakujące”: zlecenia po kolei (każde trwa chwilę), robi je serwer
  POD.makeAll = function (list) {
    // wszystkie od razu stoją na liście jako czekające (plan), żeby dało się je anulować, zanim pójdą na serwer
    list.forEach(function (t) { if (!live(JOBS[t.key])) JOBS[t.key] = { state: "czeka", msg: SAY.czeka, t: t, plan: true }; });
    refreshRows();
    return list.reduce(function (p, t) { return p.then(function () { if (JOBS[t.key] && JOBS[t.key].plan) return POD.make(t, ""); }); }, Promise.resolve());
  };
  // Anulowanie: niewysłane znikają od razu, wysłane zdejmuje serwer (tts /cancel)
  POD.stop = function (keys) {
    var e = E(), ask = [], sends = [], n = 0;
    keys.forEach(function (k) {
      var j = JOBS[k]; if (!canStop(j)) return;
      if (j.plan) { delete JOBS[k]; n++; return; }
      j.stop = true; j.msg = "Anuluję"; ask.push(k); if (j.sent) sends.push(j.sent);
    });
    refreshRows();
    function say(run) {
      var parts = []; if (n) parts.push(n > 1 ? "Anulowane: " + e.plural(n, "odcinek", "odcinki", "odcinków") : "Odcinek anulowany");
      if (run) parts.push(run > 1 ? "Te, które już nagrywają lektorzy, dokończą się" : "Ten, który już nagrywają lektorzy, dokończy się");
      if (parts.length) e.toast(parts.join(". "));
    }
    if (!ask.length) { say(0); return Promise.resolve(); }
    return Promise.all(sends).then(function () { return tts("/cancel", { ids: ask }); }).then(function (res) {
      if (!res.ok) throw new Error();
      return res.json();
    }).then(function (j) {
      var run = (j.running || []).filter(function (k) { return JOBS[k]; });
      ask.forEach(function (k) { if (run.indexOf(k) < 0) { if (JOBS[k]) delete JOBS[k]; } });
      run.forEach(function (k) { JOBS[k] = { state: "glos", msg: SAY.glos, t: JOBS[k].t }; });
      n += (j.cancelled || []).length; refreshRows(); say(run.length);
      // w chwili anulowania mógł się akurat skończyć: wtedy jest już na liście odcinków
      if (ask.length > run.length + (j.cancelled || []).length) { e.ME.pods = null; e.podList().then(function () { var s = e.current(); if (s && s._album) albumDraw(s._album.sub, e.ME.pods, null, window.scrollY); }); }
      if (active()) watch();
    }).catch(function () {
      ask.forEach(function (k) { if (JOBS[k]) { JOBS[k].stop = false; JOBS[k].msg = SAY[JOBS[k].state] || SAY.czeka; } });
      refreshRows(); e.toast("Nie udało się anulować. Spróbuj jeszcze raz.");
    });
  };
  // Stan kolejki z serwera: co kilka sekund, gdy strona jest widoczna i coś się robi; po powrocie na stronę od razu
  var watching = null;
  function active() { return Object.keys(JOBS).some(function (k) { return JOBS[k].state !== "blad"; }); }
  function watch() {
    if (watching) return;
    watching = setInterval(function () { if (!active()) { clearInterval(watching); watching = null; return; } if (!document.hidden) syncJobs(); }, 6000);
  }
  function syncJobs() {
    var e = E(); if (!e || !e.signedIn()) return Promise.resolve();
    return tts("/jobs", {}).then(function (res) { return res.ok ? res.json() : null; }).then(function (j) {
      if (!j || !Array.isArray(j.jobs)) return;
      var seen = {}, gone = [], added = false;
      j.jobs.forEach(function (x) {
        seen[x.id] = 1;
        var mine = JOBS[x.id] || {}; if (!JOBS[x.id]) added = true;
        if (mine.stop || mine.plan) return;
        if (x.state === "blad") { if (mine.state !== "blad") failed(mine.t || { key: x.id }, x.msg || "Nie udało się zrobić odcinka."); return; }
        JOBS[x.id] = { state: x.state, msg: x.msg || SAY[x.state] || SAY.czeka, t: mine.t };
      });
      Object.keys(JOBS).forEach(function (k) { if (!seen[k] && live(JOBS[k]) && !JOBS[k].stop && !JOBS[k].plan && !JOBS[k].sent) { delete JOBS[k]; gone.push(k); } });
      var cur = e.current();
      if (added && cur && cur._album) albumDraw(cur._album.sub, e.ME.pods, null, window.scrollY); else refreshRows();
      var sh = $("#sh.on .pmake"); if (sh && POD._sheetTopic && JOBS[POD._sheetTopic.key]) sheetFor(POD._sheetTopic);
      if (gone.length) finished(gone);
      if (active()) watch();
    }).catch(function () {});
  }
  POD.syncJobs = syncJobs;
  document.addEventListener("visibilitychange", function () { if (!document.hidden && E() && E().signedIn()) syncJobs(); });
  function finished(keys) {
    var e = E();
    e.ME.pods = null;
    return e.podList().then(function (list) {
      var s = e.current(); if (s && s._album) albumDraw(s._album.sub, e.ME.pods, null, window.scrollY);
      var lost = 0;
      keys.forEach(function (k) {
        var item = list.filter(function (p) { return p.id === k; })[0];
        // zlecenie zniknęło z kolejki, a odcinka nie ma: mówimy o tym, zamiast po cichu wracać do „Dorób”
        if (!item) { lost++; JOBS[k] = { state: "blad", msg: FAILED }; setTimeout(function () { if (JOBS[k] && JOBS[k].state === "blad") { delete JOBS[k]; refreshRows(); } }, 15000); return; }
        var sh = $("#sh.on .pmake");
        if (sh && POD._sheetTopic && POD._sheetTopic.key === k) e.sheet('<div class="pmake"><h2 class="d">Odcinek gotowy</h2><p class="mut">' + esc(item.title) + '</p><a class="jkey pap full" href="/zeszyty/#sluchaj/' + esc(item.id) + '" data-link data-dir="up">Słuchaj</a></div>', item.place);
        else e.toast("Odcinek gotowy: " + item.title);
      });
      if (lost) { refreshRows(); e.toast(lost > 1 ? "Nie udało się zrobić " + lost + " odcinków. Spróbuj jeszcze raz." : FAILED); }
    });
  }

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
  // Wiadomość dla przepisu audioDialogue (jak PodcastDialogue.request w aplikacji): nazwiska już zamienione na role
  function request(t, focus) {
    var e = E(), hide = hideNames(), mat = hide(material(t));
    var earlier = (e.ME.pods || []).filter(function (p) { return p.subj === t.s && p.id !== t.key; }).slice().reverse();
    var layout = earlier.length % 6 + 1, head = ["Układ: " + layout];
    var ex = e.ME.m.exams.filter(function (x) { return x.subject === t.s && e.daysTo(x.date) >= 0 && e.daysTo(x.date) <= 14; })[0];
    if (ex) head.push("Zaliczenie: " + oneLine(ex.title, 40));
    var ids = t.notes.map(function (n) { return String(n.id).toLowerCase(); });
    // „Słuchacz myli” tylko z prawdziwych błędów w fiszkach z tej lekcji (zasada Marcina)
    var weak = (t.s.cards || []).filter(function (c) { return (c.lapses || 0) >= 2 && c.from && ids.indexOf(String(c.from).toLowerCase()) >= 0; })
      .sort(function (a, b) { return b.lapses - a.lapses; }).slice(0, 3).map(function (c) { return oneLine(hide(c.front), 160); });
    if (weak.length) head.push("Słuchacz myli: " + weak.join("; "));
    var f = oneLine(focus, 300); if (f) head.push("Prośba studenta: " + hide(f));
    var titles = earlier.slice(-5).map(function (p) { return oneLine(p.title, 80); }).filter(Boolean);
    if (titles.length) head.push("Wcześniejsze odcinki: " + titles.join("; "));
    var opens = earlier.map(function (p) { return oneLine(String(p.script || "").split(/\n{2,}/)[0], 200); }).filter(Boolean).slice(-3);
    if (opens.length) head.push("Wcześniejsze początki: " + opens.join(" / "));
    var first = t.notes[0];
    return { prompt: head.join("\n") + "\n\n" + mat, material: mat,
      meta: { subject: t.s.name, lesson: first ? first.lesson_date : null, topic: first && first.topic ? first.topic : t.title, lessons: ids, layout: layout } };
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
    if (!code) return e.lost("series");
    var cached = POD._ser && POD._ser.code === code ? Promise.resolve(POD._ser.data) : (e.loading(), e.rpc("get_shared_series", code));
    return cached.then(function (data) {
      if (!data) return e.lost("series");
      POD._ser = { code: code, data: data };
      var place = e.placeFor(data.subject, {}), list = (data.topics || []).filter(function (t) { return t.episode && t.episode.id; });
      var q = list.map(function (t, i) { return { id: t.episode.id, title: t.episode.title || t.title, subject: data.subject, place: place, no: i + 1, code: code, seconds: t.episode.seconds || 0, script: t.episode.script || "", format: /\n\n/.test(t.episode.script || "") ? DIALOGUE : "", cards: t.cards || [] }; });
      var only = (data.topics || []).filter(function (t) { return !(t.episode && t.episode.id) && t.cards && t.cards.length; });
      POD._cards = {}; q.forEach(function (c) { if (c.cards.length) POD._cards[c.id] = { title: c.title, cards: c.cards }; });
      only.forEach(function (t, i) { POD._cards["f" + i] = { title: t.title, cards: t.cards }; });
      q.forEach(function (c) { c.queue = q; });
      if (ep) { var c = q.filter(function (x) { return x.id === ep; })[0]; if (c) return POD.player(PL.cur && PL.cur.id === c.id ? PL.cur : c, dir, "/s/" + code); }
      var by = data.author ? esc(data.author) : "Ktoś z roku";
      var exam = data.exam_date ? ", " + esc(String(data.exam_title || "kolokwium").toLowerCase()) + " " + dayText(data.exam_date) : "";
      var s = e.fieldScreen(place, "kol nau alb", e.openBar() + albumHtml({
        back: '<a class="pbk press" href="/" data-link>' + CHEV_L + "EduNote</a>", share: "shareurl", place: place, name: data.subject,
        over: '<span class="nks">' + by + exam + "</span>", line: E().plural(q.length, "odcinek", "odcinki", "odcinków"),
        key: q.length ? '<a class="jkey pap" href="/s/' + code + "#" + esc(q[0].id) + '" data-link data-dir="up">' + PLAY_S + "Słuchaj</a>" : "",
        list: '<div><div class="plist">' + q.map(function (c) {
          return '<a class="prow" href="/s/' + code + "#" + esc(c.id) + '" data-link data-dir="up"><span class="pn d">' + c.no + '</span><span class="pt">' + name(c.title) + '</span><span class="pd">' + (c.cards.length ? E().plural(c.cards.length, "fiszka", "fiszki", "fiszek") : "") + '</span><span class="pr">' + (c.seconds ? Math.max(1, Math.round(c.seconds / 60)) + " min" : "") + "</span></a>";
        }).join("") + only.map(function (t, i) {
          return '<div class="prow" data-pact="cards" data-c="f' + i + '" role="button" tabindex="0"><span class="pn">' + CARD_S + '</span><span class="pt">' + name(t.title) + '</span><span class="pd">' + E().plural(t.cards.length, "fiszka", "fiszki", "fiszek") + '</span><span class="pill s sm">Sprawdź się</span></div>';
        }).join("") + "</div>" + (e.signedIn() ? "" : '<a class="jln pcta" href="/" data-link>Zrób takie odcinki ze swoich notatek</a>') +
        '<div class="nfoot"><span>' + (data.expires_at ? "Link działa do " + dayText(String(data.expires_at).slice(0, 10)) : "") + '</span><a href="/zglos/#s=' + esc(code) + '">Zgłoś treść</a></div></div>'
      }), dir);
      POD._serPlace = place;
      return s;
    }).catch(function () { e.lost("net"); });
  };

  // Fiszki z udostępnionej serii: przód, dotknięcie pokazuje tył, „Umiem” / „Jeszcze nie”, na końcu wynik (zostaje tylko tutaj)
  function cardsSheet(set, k, good, back) {
    var e = E(), cards = set.cards; POD._cs = { set: set, k: k, good: good };
    if (k >= cards.length) {
      e.sheet('<div class="pmake"><h2 class="d">' + esc(set.title) + '</h2><div class="pscore"><b class="d">' + good + " z " + cards.length + "</b></div>" +
        '<button class="jkey pap full" data-pact="cards" data-c="' + esc(keyOf(set)) + '">Jeszcze raz</button></div>', POD._serPlace);
      return;
    }
    var c = cards[k];
    e.sheet('<div class="pmake"><div class="mut small">' + esc(set.title) + " · " + (k + 1) + " z " + cards.length + '</div>' +
      '<button class="pflash press' + (back ? " back" : "") + '" data-pact="cflip"><b>' + esc(c.front) + "</b>" + (back ? "<span>" + esc(c.back) + "</span>" : "") + "</button>" +
      (back ? '<div class="pmodes"><button class="pill w press" data-pact="cnext" data-ok="0">Jeszcze nie</button><button class="jkey pap" data-pact="cnext" data-ok="1">Umiem</button></div>' : "") + "</div>", POD._serPlace);
  }
  function keyOf(set) { var k = ""; Object.keys(POD._cards || {}).forEach(function (x) { if (POD._cards[x] === set) k = x; }); return k; }

  // „do kolokwium”, „do egzaminu”, „do projektu”; nieznana nazwa bez odmiany: „przed: Esej”
  var GEN = { kolokwium: "kolokwium", egzamin: "egzaminu", projekt: "projektu", zaliczenie: "zaliczenia", kartkówka: "kartkówki", test: "testu", prezentacja: "prezentacji", referat: "referatu", esej: "eseju", sprawdzian: "sprawdzianu" };
  function beforeExam(title) {
    var t = String(title || "").trim(), w = t.split(/\s+/), first = (w[0] || "").toLowerCase();
    if (GEN[first]) return "do " + [GEN[first]].concat(w.slice(1)).join(" ").toLowerCase();
    return t ? "przed: " + t : "do zaliczenia";
  }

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

  // ---------- ocena odcinka ----------
  // Jeden raz, jak wysłana opinia: kciuki znikają i zostaje podziękowanie z serduszkiem (te same ścieżki co InkMark.heart).
  function voted(fresh) { return "<span>Dzięki za ocenę</span>" + (fresh ? HEART.replace("pheart", "pheart draw") : HEART); }
  // Ocena, która nie doszła (np. bez internetu), idzie jeszcze raz przy następnym otwarciu odtwarzacza
  var voting = false;
  function sendVotes() {
    var left = st().unsent || {}, ids = Object.keys(left);
    if (voting || !ids.length || !E().signedIn()) return;
    voting = true;
    ids.reduce(function (before, id) {
      return before.then(function () { return tts("/report", { id: id, reason: left[id], comment: "strona" }); })
        .then(function (r) { if (r.ok) stSave(function (x) { delete x.unsent[id]; }); }).catch(function () {});
    }, Promise.resolve()).then(function () { voting = false; });
  }

  // ---------- kliknięcia ----------
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest("[data-pact]"); if (!a) return;
    var act = a.getAttribute("data-pact"), e = E(), s = e.current();
    ev.preventDefault();
    if (act === "toggle") { if (s && s._pl && (!PL.cur || PL.cur.id !== s._pl.ctx.id)) play(s._pl.ctx, { queue: s._pl.ctx.queue || [s._pl.ctx] }); else toggle(); }
    else if (act === "close") closePlayer();
    else if (act === "b15") skip(-15);
    else if (act === "f30") skip(30);
    else if (act === "seek") { if (s && s._pl && (!PL.cur || PL.cur.id !== s._pl.ctx.id)) play(s._pl.ctx); seek(+a.dataset.t); }
    else if (act === "rate") { var r = st().rate === 1 ? 1.25 : st().rate === 1.25 ? 1.5 : 1; stSave(function (x) { x.rate = r; }); if (PL.a) PL.a.playbackRate = r; a.textContent = String(r).replace(".", ",") + "×"; }
    else if (act === "mode" && s && s._pl) s._pl.mode(a.dataset.m);
    else if (act === "vote" && s && s._pl) {
      var v = a.dataset.v, id = s._pl.ctx.id;
      if (st().vote[id]) return;
      stSave(function (x) { x.vote[id] = v; (x.unsent = x.unsent || {})[id] = v; });
      a.closest(".pvote").innerHTML = voted(true);
      sendVotes();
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
    else if (act === "wallplay" && POD._wall && POD._wall.next) {
      var wn = POD._wall.next, wb = a;
      if (PL.cur && PL.cur.subjId === POD._wall.sub.id) toggle();
      else { var wq = queueFor(wn.ep, e.ME.pods); play(wq.filter(function (c) { return c.id === wn.ep.id; })[0], { queue: wq }); }
      setTimeout(function () { wb.innerHTML = wallKey(); }, 60);
    }
    else if (act === "albumplay" && s && s._album) {
      var nx = s._album.next;
      if (PL.cur && PL.cur.subjId === s._album.sub.id) { toggle(); }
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
    else if (act === "stop") { if ($("#sh.on .pmake")) e.sheet(null); POD.stop([a.dataset.k]); }
    else if (act === "stopall" && s && s._album) POD.stop(s._album.wait.map(function (x) { return x.key; }));
    else if (act === "makeall" && s && s._album) {
      var todo = s._album.missing.filter(function (x) { return !live(JOBS[x.key]); });
      POD.makeAll(todo).then(function () { if (todo.length > 1 && todo.some(function (x) { return live(JOBS[x.key]); })) e.toast("Możesz zamknąć stronę, odcinki zrobią się dalej."); });
      e.toast(todo.length > 1 ? "Robię " + E().plural(todo.length, "odcinek", "odcinki", "odcinków") + " po kolei" : todo.length ? "Robię odcinek. Możesz zamknąć stronę." : "Brakujące odcinki już się robią");
    }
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
  var OK_S = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 7.5l3 3 6-7"/></svg>';
  var X_S = '<svg width="14" height="14" viewBox="0 0 16 16" stroke="#2A2A22" stroke-width="2" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg>';
  var CHEV_L = '<svg width="10" height="16" viewBox="0 0 10 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2L2 8l6 6"/></svg>';
  var CARD_S = '<svg width="24" height="24" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2" y="4" width="10" height="10" rx="2"/><path d="M5 2h7a2 2 0 012 2v7"/></svg>';
  var BARS = '<svg class="bars" width="18" height="16" viewBox="0 0 18 16" fill="currentColor"><rect x="1" y="6" width="3.6" height="10" rx="1"/><rect x="7.2" y="2" width="3.6" height="14" rx="1"/><rect x="13.4" y="8" width="3.6" height="8" rx="1"/></svg>';
  var DOWN = '<svg width="20" height="20" viewBox="0 0 18 18" fill="none" stroke="#2A2A22" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7l5.5 5.5L14.5 7"/></svg>';
  var B15 = '<svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 9a10 10 0 11-2.5 7"/><path d="M8 4v5h5"/><text x="10.5" y="20" font-size="8.5" fill="currentColor" stroke="none" font-family="-apple-system,sans-serif" font-weight="700">15</text></svg>';
  var F30 = '<svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M22 9a10 10 0 102.5 7"/><path d="M22 4v5h-5"/><text x="9.5" y="20" font-size="8.5" fill="currentColor" stroke="none" font-family="-apple-system,sans-serif" font-weight="700">30</text></svg>';
  var DOTS = '<svg width="22" height="6" viewBox="0 0 22 6" fill="currentColor"><circle cx="3" cy="3" r="2.2"/><circle cx="11" cy="3" r="2.2"/><circle cx="19" cy="3" r="2.2"/></svg>';
  var UP = '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="#2A2A22" stroke-width="1.7" stroke-linejoin="round"><path d="M6.5 9l3-6.5c1.4 0 2.3 1 2.1 2.4L11.2 8h4.4c1.1 0 1.9 1 1.7 2l-1.1 5.6c-.2.9-1 1.4-1.8 1.4H6.5zM6.5 9H3.5v8h3"/></svg>';
  var DOWNV = '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="#2A2A22" stroke-width="1.7" stroke-linejoin="round" style="transform:rotate(180deg)"><path d="M6.5 9l3-6.5c1.4 0 2.3 1 2.1 2.4L11.2 8h4.4c1.1 0 1.9 1 1.7 2l-1.1 5.6c-.2.9-1 1.4-1.8 1.4H6.5zM6.5 9H3.5v8h3"/></svg>';
  var HEART = '<svg class="pheart" width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path class="hb" fill="#EC9683" d="M13.2 21.2 C9 18.2 5 14.6 4.9 10.4 C4.8 7.4 7 5.7 9.2 5.8 C11.2 5.9 12.6 7.2 13.2 9 C14 7 15.7 5.6 17.7 5.7 C20.2 5.8 22 7.7 21.8 10.5 C21.4 14.6 17.4 18.2 13.2 21.2 Z"/><path class="hl" pathLength="1" stroke="#2A2A22" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M12 20.2 C8 16.9 3.5 13.2 3.2 8.8 C3 5.7 5.2 3.7 7.7 3.8 C9.8 3.9 11.3 5.3 11.9 7.3 C12.8 5.1 14.5 3.5 16.6 3.6 C19.2 3.7 20.9 5.8 20.6 8.7 C20.2 12.9 16 16.8 12 20.2"/></svg>';
  var TXT = '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3.5 4.5h13v9h-7l-4 3v-3h-2z"/><path d="M7 8h6M7 10.5h4" stroke-linecap="round"/></svg>';
  var LIST = '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7.5 5.5h9M7.5 10h9M7.5 14.5h9"/><circle cx="4" cy="5.5" r=".6" fill="currentColor"/><circle cx="4" cy="10" r=".6" fill="currentColor"/><circle cx="4" cy="14.5" r=".6" fill="currentColor"/></svg>';
  POD.icon = '<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12.5V10a6.5 6.5 0 0113 0v2.5"/><rect x="2.5" y="11.5" width="4" height="6" rx="1.6"/><rect x="13.5" y="11.5" width="4" height="6" rx="1.6"/></svg>';
})();
