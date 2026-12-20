// Panel admina: jedna funkcja na przegląd (admin_przeglad) i jedna na osobę (admin_osoba). Serwer sprawdza, że to
// konto Marcina; każde inne dostaje 42501 i strona pokazuje „brak dostępu”. Adres #demo pokazuje zmyślone dane
// (do zrzutów ekranu), bez logowania i bez serwera.
(function () {
  "use strict";
  var A = window.eduAuth;
  var DEMO = location.hash.indexOf("#demo") === 0;
  var data = null, tests = false, filter = "all", sortKey = "last_active", sortAsc = false, query = "", shown = 60;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function n(v) { return Number(v) || 0; }
  function usd(micro, digits) { var d = n(micro) / 1e6; return "$" + d.toFixed(digits == null ? (d < 10 ? 2 : 0) : digits); }
  function int(v) { return n(v).toLocaleString("pl-PL"); }
  function pct(a, b) { return b ? Math.min(100, Math.round(100 * a / b)) : 0; }

  var DAY = 86400000;
  function ago(iso) {
    if (!iso) return "—";
    var d = new Date(iso), min = Math.round((Date.now() - d) / 60000);
    if (min < 2) return "przed chwilą";
    if (min < 60) return min + " min temu";
    if (min < 60 * 24) return Math.round(min / 60) + " godz. temu";
    var days = Math.round(min / 1440);
    if (days < 8) return days === 1 ? "wczoraj" : days + " dni temu";
    return d.toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
  }
  function date(iso) { return iso ? new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" }) : "—"; }
  function dateTime(iso) { return iso ? new Date(iso).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"; }
  function shortWeek(k) { var p = String(k).split("-"); return p.length === 3 ? (+p[2]) + "." + p[1] : k; }

  // Konta testowe (serwer: admin_powod_testu) są domyślnie ukryte; przycisk „Pokaż testowe” je dokłada z powodem.
  var TEST = { ty: "Ty", test: "konto testowe", skrypt: "skrypt", urzadzenie: "Twoje urządzenie" };

  var VIA = { apple: "Apple", google: "Google", email: "e‑mail", anonymous: "bez konta" };
  var PLATFORM = { mac: "Mac", ipad: "iPad", iphone: "iPhone", web: "Strona" };
  var KIND = { lesson: "z zajęć", free: "własna", inbox: "do rozłożenia", "?": "inna" };
  var FAMILY = { ekonomia: "ekonomia", ogolne: "ogólne", rachunkowosc: "rachunkowość", scisle: "ścisłe", zarzadzanie: "zarządzanie", prawo: "prawo", jezyki: "języki" };

  function label(p) {
    if (!p.is_anonymous && p.email) return p.email;
    return (p.is_anonymous ? "Bez konta · " : "Konto · ") + String(p.id).slice(0, 6);
  }
  function initial(p) {
    if (p.is_anonymous || !p.email || /privaterelay/i.test(p.email)) return p.is_anonymous ? "·" : "A";
    return p.email.charAt(0).toUpperCase();
  }

  // MARK: dane

  function load() {
    $("reload").classList.add("busy");
    // zgłoszenia osobno (admin_zgloszenia), bo mają pole contact: formularz „Chcę więcej podcastów” zapisuje
    // tam własne słowa osoby; bez tej funkcji zostaje lista z przeglądu
    var job = DEMO ? Promise.resolve(demoOverview()) : Promise.all([
      A.client().rpc("admin_przeglad", tests ? { p_wszyscy: true } : undefined).then(function (r) { if (r.error) throw r.error; return r.data; }),
      A.client().rpc("admin_zgloszenia", tests ? { p_wszyscy: true } : undefined).then(function (r) { return r.error ? null : r.data; }, function () { return null; })
    ]).then(function (x) { if (x[1]) x[0].zgloszenia = x[1]; return x[0]; });
    return job.then(function (d) {
      data = d;
      data.osoby.forEach(function (p) {
        p.who = label(p).toLowerCase();
        p.study = n(p.tutor) + n(p.mocks);
        p.devices = n(p.devices);
      });
      var hid = n(d.ukryte);
      $("tests").textContent = tests ? "Ukryj testowe" : "Pokaż testowe" + (hid ? " (" + int(hid) + ")" : "");
      $("tests").setAttribute("aria-pressed", tests ? "true" : "false");
      $("tests").title = hid ? Object.keys(d.ukryte_powody || {}).map(function (k) { return (TEST[k] || k) + ": " + int(d.ukryte_powody[k]); }).join(" · ") : "";
      $("stamp").textContent = "stan na " + new Date(d.teraz).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });
      $("gate").classList.add("hidden");
      $("app").classList.remove("hidden"); $("tools").classList.remove("hidden");
      renderKpis(); renderCharts(); renderPeople(); renderFeedback();
    }).catch(function (e) {
      $("app").classList.add("hidden");
      $("gate").classList.remove("hidden");
      var denied = e && (e.code === "42501" || /właściciel/.test(e.message || ""));
      $("gate-text").textContent = denied ? "To konto nie ma dostępu do panelu." : "Nie udało się wczytać danych: " + ((e && e.message) || e);
      $("gate-login").classList.toggle("hidden", !denied);
      $("gate-login").textContent = "Zaloguj się innym kontem";
    }).then(function () { $("reload").classList.remove("busy"); });
  }

  // MARK: liczby u góry

  function renderKpis() {
    var r = data.razem, box = $("kpis");
    box.textContent = "";
    var items = [
      [int(r.aktywni_7d), "aktywni w 7 dni", "z " + int(r.instalacje) + " instalacji", true],
      [int(r.konta), "konta", "Apple, Google, e‑mail"],
      [int(r.aktywni_ai_tydzien), "osób z AI w tym tygodniu", "od " + shortWeek(data.tydzien)],
      [usd(r.koszt_tydzien), "koszt AI w tym tygodniu", "razem " + usd(r.koszt_razem)],
      [int(r.notatki), "notatek w synchronizacji", int(r.fiszki) + " fiszek"],
      [int(r.podcasty), "podcastów", int(r.kredyty_podcastow) + " kredytów · " + int(r.duo_pary) + " par Duo · " + int(r.wyswietlenia) + " wyśw. linków"]
    ];
    items.forEach(function (it) {
      var k = el("div", "kpi" + (it[3] ? " lead" : ""));
      k.appendChild(el("b", null, it[0])); k.appendChild(el("span", null, it[1])); k.appendChild(el("small", null, it[2]));
      box.appendChild(k);
    });
  }

  // MARK: wykresy (jeden kolor danych: mech; podpowiedź po najechaniu)

  var tip = null;
  function showTip(ev, text) {
    if (!tip) { tip = el("div", "tip"); document.body.appendChild(tip); }
    tip.textContent = text; tip.style.display = "block";
    var x = Math.min(ev.clientX + 12, innerWidth - tip.offsetWidth - 8);
    tip.style.left = x + "px"; tip.style.top = (ev.clientY - 38) + "px";
  }
  function hideTip() { if (tip) tip.style.display = "none"; }

  // rows: [{label, value, under?, tip, valueText?}]; under = jaśniejsza część pod spodem (np. bez konta)
  function bars(host, rows, opts) {
    host.textContent = ""; opts = opts || {};
    var max = Math.max.apply(null, rows.map(function (r) { return r.value + (r.under || 0); }).concat([1]));
    var every = Math.max(1, Math.ceil(rows.length / (opts.labels || 8)));
    host.classList.toggle("has-labels", true);
    rows.forEach(function (r, i) {
      var b = el("div", "bar");
      // ułożone od góry: jasna część (np. bez konta), 2 px przerwy, ciemna (z kontem) przy osi
      if (r.under) { var u = el("i", "light"); u.style.height = (100 * r.under / max) + "%"; b.appendChild(u); }
      if (r.value) {
        var m = el("i"); m.style.height = (100 * r.value / max) + "%";
        if (r.under) { m.style.borderRadius = "0"; m.style.marginTop = "2px"; }
        b.appendChild(m);
      }
      if (i % every === 0 || i === rows.length - 1) b.appendChild(el("span", "lbl", r.label));
      if (opts.values && (r.value + (r.under || 0)) > 0) {
        var v = el("span", "val", r.valueText || String(r.value));
        v.style.bottom = "calc(" + (100 * (r.value + (r.under || 0)) / max) + "% + 3px)";
        b.appendChild(v);
      }
      b.addEventListener("mousemove", function (ev) { showTip(ev, r.tip); });
      b.addEventListener("mouseleave", hideTip);
      host.appendChild(b);
    });
  }

  function renderCharts() {
    bars($("chart-cost"), data.tygodnie.map(function (w) {
      return { label: shortWeek(w.tydzien), value: n(w.koszt), valueText: usd(w.koszt),
        tip: "Tydzień od " + shortWeek(w.tydzien) + ": " + usd(w.koszt) + " · " + int(w.osoby) + " osób · " + int(w.zapytania) + " zapytań" };
    }), { values: true });
    // 30 dni, także dni bez nowych osób
    var byDay = {}; (data.nowe_dni || []).forEach(function (d) { byDay[d.dzien] = d; });
    var rows = [], today = new Date(); today.setHours(12, 0, 0, 0);
    for (var i = 29; i >= 0; i--) {
      var d = new Date(today - i * DAY), key = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
      var x = byDay[key] || { instalacje: 0, konta: 0 };
      rows.push({ label: d.getDate() + "." + ("0" + (d.getMonth() + 1)).slice(-2), value: n(x.konta), under: n(x.instalacje) - n(x.konta),
        tip: d.toLocaleDateString("pl-PL", { day: "numeric", month: "long" }) + ": " + int(x.instalacje) + " instalacji, " + int(x.konta) + " z kontem" });
    }
    bars($("chart-new"), rows, { labels: 6 });
  }

  // MARK: tabela osób

  function visible() {
    var now = Date.now();
    return data.osoby.filter(function (p) {
      if (filter === "konto" && p.is_anonymous) return false;
      if (filter === "7d" && !(p.last_active && now - new Date(p.last_active) < 7 * DAY)) return false;
      if (filter === "ai" && !(n(p.req_week) > 0)) return false;
      if (filter === "notes" && !(n(p.notes) > 0)) return false;
      if (query && p.who.indexOf(query) < 0 && String(p.id).indexOf(query) < 0) return false;
      return true;
    }).sort(function (a, b) {
      var x = a[sortKey], y = b[sortKey];
      if (sortKey === "last_active") { x = x ? +new Date(x) : 0; y = y ? +new Date(y) : 0; }
      else if (sortKey === "who") { return (sortAsc ? 1 : -1) * String(y).localeCompare(String(x)); }
      else { x = n(x); y = n(y); }
      return sortAsc ? x - y : y - x;
    });
  }

  function cell(tr, value, cls) { var td = el("td", cls, value); tr.appendChild(td); return td; }
  function numCell(tr, v, text) { return cell(tr, n(v) ? (text || int(v)) : "0", "num" + (n(v) ? "" : " zero")); }

  function meter(used, limit) {
    var box = el("span", "meter"), p = pct(used, limit);
    if (p >= 100) box.classList.add("full"); else if (p >= 70) box.classList.add("warn");
    var t = el("span", "track"), f = el("span", "fill"); f.style.width = (limit ? p : 0) + "%"; t.appendChild(f);
    box.appendChild(t); box.appendChild(el("span", "t", limit ? usd(used) + " / " + usd(limit) : usd(used)));
    return box;
  }

  function renderPeople() {
    var list = visible(), body = $("people").tBodies[0];
    body.textContent = "";
    $("people-count").textContent = int(list.length);
    list.slice(0, shown).forEach(function (p) {
      var tr = el("tr" , p.test ? "is-test" : null); tr.tabIndex = 0;
      var td = el("td"), who = el("div", "who"), av = el("span", "av" + (p.is_anonymous ? " anon" : ""), initial(p)), txt = el("div");
      var name = el("b", null, label(p));
      if (p.test) name.appendChild(el("span", "tag test", TEST[p.test] || p.test));
      txt.appendChild(name);
      txt.appendChild(el("small", null, (p.is_anonymous ? "bez konta" : (p.providers || "").split(",").map(function (v) { return VIA[v] || v; }).join(", ")) + " · od " + date(p.created_at)));
      who.appendChild(av); who.appendChild(txt); td.appendChild(who); tr.appendChild(td);
      cell(tr, ago(p.last_active), p.last_active ? "" : "zero");
      var dv = el("td");
      if (p.devices) (p.platforms || "").split(",").forEach(function (pl) { dv.appendChild(el("span", "tag " + pl, PLATFORM[pl] || pl)); });
      if (p.app_version) dv.appendChild(el("small", "muted", String(p.app_version).split(" ")[0]));
      if (!p.devices) { dv.textContent = "bez synchr."; dv.className = "zero"; }
      tr.appendChild(dv);
      var m = el("td", "num"); m.appendChild(meter(n(p.micro_week), n(p.limit_micro))); tr.appendChild(m);
      numCell(tr, p.micro_all, usd(p.micro_all));
      numCell(tr, p.notes); numCell(tr, p.subjects); numCell(tr, p.cards); numCell(tr, p.podcasts);
      numCell(tr, p.study, n(p.tutor) + " + " + n(p.mocks));
      numCell(tr, p.duo);
      numCell(tr, p.links, int(p.links) + " · " + int(p.views) + " wyśw.");
      tr.addEventListener("click", function () { openPerson(p); });
      tr.addEventListener("keydown", function (e) { if (e.key === "Enter") openPerson(p); });
      body.appendChild(tr);
    });
    $("more").classList.toggle("hidden", list.length <= shown);
  }

  function renderFeedback() {
    var ul = $("feedback"); ul.textContent = "";
    if (!data.zgloszenia.length) { ul.appendChild(el("li", "empty", "Na razie nic.")); return; }
    data.zgloszenia.forEach(function (f) {
      var li = el("li"), meta = el("div", "meta");
      meta.appendChild(el("span", "kind " + f.kind, f.kind === "problem" ? "Problem" : f.kind === "pomysl" ? "Pomysł" : f.kind));
      meta.appendChild(el("span", null, dateTime(f.created_at) + (f.app_version ? " · " + f.app_version : "")));
      var p = data.osoby.find(function (o) { return o.id === f.user_id; });
      if (p) { var a = el("a", null, label(p)); a.href = "#"; a.addEventListener("click", function (e) { e.preventDefault(); openPerson(p); }); meta.appendChild(a); }
      li.appendChild(meta); fillFeedback(li, f);
      ul.appendChild(li);
    });
  }

  // Treść zgłoszenia: własne słowa osoby (pole contact w prośbie o podcasty) na górze, tekst automatyczny niżej,
  // bez linii technicznych („Konto: …”, „Aby dać więcej: …”)
  function fillFeedback(li, f) {
    var msg = String(f.message || "").split("\n").filter(function (l) { return !/^(Konto:|Aby dać więcej:)/.test(l); }).join("\n").trim();
    var own = String(f.contact || "").trim();
    if (own) { var q = el("p", "own", own); li.appendChild(q); }
    if (msg) li.appendChild(el("p", own ? "auto" : null, msg));
  }

  // MARK: szczegóły osoby

  function section(title) { var s = el("section", "d-sec"); s.appendChild(el("h2", null, title)); return s; }
  function rowsList(items) {
    var ul = el("ul", "rows");
    if (!items.length) { ul.appendChild(el("li", "empty", "Nic.")); return ul; }
    items.forEach(function (it) { var li = el("li"); li.appendChild(el("span", null, it[0])); li.appendChild(el("span", null, it[1])); ul.appendChild(li); });
    return ul;
  }

  function openPerson(p) {
    var body = $("d-body");
    body.textContent = "";
    var head = el("div", "d-head");
    head.appendChild(el("span", "av" + (p.is_anonymous ? " anon" : ""), initial(p)));
    var h = el("div"); var t = el("h1", null, label(p)); t.id = "d-title"; h.appendChild(t);
    h.appendChild(el("div", "muted small", (p.is_anonymous ? "bez konta" : "konto przez " + (p.providers || "").split(",").map(function (v) { return VIA[v] || v; }).join(", ")) + " · od " + date(p.created_at) + " · ID " + p.id));
    head.appendChild(h); body.appendChild(head);
    var g = el("div", "d-grid");
    [[ago(p.last_active), "ostatnio"], [usd(p.micro_week) + (n(p.limit_micro) ? " / " + usd(p.limit_micro) : ""), "AI w tym tygodniu"], [usd(p.micro_all), "AI razem · " + int(p.req_all) + " zapytań"],
     [int(p.notes), "notatek"], [int(p.cards), "fiszek"], [int(p.podcasts), "podcastów"]].forEach(function (k) {
      var d = el("div", "kpi"); d.appendChild(el("b", null, k[0])); d.appendChild(el("span", null, k[1])); g.appendChild(d);
    });
    body.appendChild(g);
    var wait = el("p", "muted small", "Wczytuję szczegóły…"); body.appendChild(wait);
    $("drawer").classList.add("open"); $("drawer").setAttribute("aria-hidden", "false");
    $("d-close").focus();

    var job = DEMO ? Promise.resolve(demoPerson(p)) : A.client().rpc("admin_osoba", { p_user: p.id }).then(function (r) { if (r.error) throw r.error; return r.data; });
    job.then(function (d) {
      wait.remove();
      var s = section("AI w tygodniach"), host = el("div", "bars");
      s.appendChild(host); body.appendChild(s);
      var weeks = (d.ai || []).filter(function (w) { return /^\d{4}-\d{2}-\d{2}$/.test(w.tydzien); });
      if (weeks.length) bars(host, weeks.map(function (w) { return { label: shortWeek(w.tydzien), value: n(w.koszt), valueText: usd(w.koszt),
        tip: shortWeek(w.tydzien) + ": " + usd(w.koszt) + " · " + int(w.zapytania) + " zapytań · " + int(n(w.wej) + n(w.wyj)) + " tokenów" }; }), { values: true });
      else { host.replaceWith(el("p", "empty", "Jeszcze nie używa AI.")); }

      s = section("Notatki: kiedy (ostatnie 13 tygodni)"); body.appendChild(s);
      var cal = el("div", "cal"), per = {}; (d.notatki_dni || []).forEach(function (x) { per[x.dzien] = n(x.n); });
      // kolumna = tydzień od poniedziałku, 13 tygodni do dziś
      var start = new Date(); start.setHours(12, 0, 0, 0);
      start = new Date(start - (((start.getDay() + 6) % 7) + 12 * 7) * DAY);
      var total = Math.round((Date.now() - start) / DAY) + 1;
      for (var i = 0; i < total; i++) {
        var day = new Date(+start + i * DAY), key = day.getFullYear() + "-" + ("0" + (day.getMonth() + 1)).slice(-2) + "-" + ("0" + day.getDate()).slice(-2);
        var c = per[key] || 0, cell = el("i", c >= 3 ? "l3" : c === 2 ? "l2" : c === 1 ? "l1" : "");
        cell.title = day.toLocaleDateString("pl-PL", { day: "numeric", month: "long" }) + ": " + c;
        cal.appendChild(cell);
      }
      s.appendChild(cal);

      s = section("Notatki: jakie"); body.appendChild(s);
      s.appendChild(rowsList((d.notatki_rodzaje || []).map(function (r) {
        var bits = [KIND[r.rodzaj] || r.rodzaj];
        if (r.zajecia && r.zajecia !== "?") bits.push(r.zajecia);
        if (r.rodzina) bits.push(FAMILY[r.rodzina] || r.rodzina);
        return [bits.join(" · "), int(r.n)];
      })));

      var f = d.fiszki || {}, other = d.inne || {};
      s = section("Nauka i reszta"); body.appendChild(s);
      s.appendChild(rowsList([
        ["Fiszki", int(f.razem) + " · powtarzane " + int(f.powtarzane) + (f.ostatnia_powtorka ? " · ostatnio " + ago(f.ostatnia_powtorka) : "")],
        ["Korepetycje (Tutor)", int((d.nauka || []).filter(function (x) { return x.pool === "tutor"; }).length)],
        ["Próbne kolokwia", int((d.nauka || []).filter(function (x) { return x.pool === "mock"; }).length)],
        ["Przedmioty · zajęcia w planie", int(other.subject) + " · " + int(other.slot)],
        ["Tablice · zaliczenia · materiały", int(other.board) + " · " + int(other.exam) + " · " + int(other.material)]
      ]));

      s = section("Podcasty"); body.appendChild(s);
      s.appendChild(rowsList((d.podcasty || []).map(function (x) { return [dateTime(x.created_at) + (x.regenerated_at ? " · zrobiony ponownie" : ""), int(x.kredyty) + " kredytów"]; })));

      s = section("Urządzenia"); body.appendChild(s);
      s.appendChild(rowsList((d.urzadzenia || []).map(function (x) { return [(PLATFORM[x.platform] || x.platform) + " · " + (x.app_version || "?"), "widziane " + ago(x.last_seen)]; })));

      s = section("Udostępnione linki"); body.appendChild(s);
      s.appendChild(rowsList((d.linki || []).map(function (x) {
        return [x.rodzaj + " · " + date(x.created_at) + (x.blocked_at ? " · zablokowany" : ""), int(x.views) + " wyśw. · " + int(x.app_clicks) + " klik. do aplikacji"];
      })));

      s = section("Duo"); body.appendChild(s);
      var duo = (d.duo || []).map(function (x) { return [(x.kind || "para") + " od " + date(x.created_at), x.ended_at ? "zakończone " + date(x.ended_at) : "trwa"]; });
      duo.push(["Wiadomości wysłane", int(d.duo_wiadomosci)]);
      s.appendChild(rowsList(duo));

      var mine = (data.zgloszenia || []).filter(function (x) { return x.user_id === p.id; });
      if (!mine.length && !DEMO) mine = d.zgloszenia || [];
      if (DEMO) mine = d.zgloszenia || [];
      if (mine.length) {
        s = section("Zgłoszenia"); body.appendChild(s);
        var ul = el("ul", "feedback");
        mine.forEach(function (x) {
          var li = el("li"), meta = el("div", "meta");
          meta.appendChild(el("span", "kind " + x.kind, x.kind === "problem" ? "Problem" : "Pomysł"));
          meta.appendChild(el("span", null, dateTime(x.created_at)));
          li.appendChild(meta); fillFeedback(li, x); ul.appendChild(li);
        });
        s.appendChild(ul);
      }
    }).catch(function (e) { wait.className = "err"; wait.textContent = "Nie udało się: " + ((e && e.message) || e); });
  }
  function closeDrawer() { $("drawer").classList.remove("open"); $("drawer").setAttribute("aria-hidden", "true"); hideTip(); }

  // MARK: zdarzenia

  $("d-close").addEventListener("click", closeDrawer);
  $("drawer").addEventListener("click", function (e) { if (e.target === $("drawer")) closeDrawer(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawer(); });
  $("reload").addEventListener("click", function () { load(); });
  $("tests").addEventListener("click", function () { tests = !tests; shown = 60; load(); });
  $("more").addEventListener("click", function () { shown += 100; renderPeople(); });
  $("search").addEventListener("input", function () { query = this.value.trim().toLowerCase(); shown = 60; renderPeople(); });
  Array.prototype.forEach.call(document.querySelectorAll(".chip"), function (c) {
    c.addEventListener("click", function () {
      document.querySelectorAll(".chip").forEach(function (x) { x.classList.toggle("on", x === c); });
      filter = c.dataset.f; shown = 60; renderPeople();
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll("#people th"), function (th) {
    th.addEventListener("click", function () {
      var k = th.dataset.s;
      if (sortKey === k) sortAsc = !sortAsc; else { sortKey = k; sortAsc = k === "who"; }
      document.querySelectorAll("#people th").forEach(function (x) { x.classList.toggle("sorted", x === th); x.classList.toggle("asc", x === th && sortAsc); });
      renderPeople();
    });
  });

  // MARK: start

  if (DEMO) { load().then(function () { if (location.hash === "#demo-osoba") openPerson(data.osoby.filter(function (o) { return o.notes && !o.is_anonymous; })[1]); }); return; }
  A.session().then(function (s) {
    if (!s) { $("gate").classList.remove("hidden"); return; }
    load();
  }).catch(function () { $("gate").classList.remove("hidden"); });

  // MARK: zmyślone dane do zrzutów (#demo). Imiona wymyślone, adresy w domenie example.

  function demoOverview() {
    var names = ["ola.k", "kuba.m", "zosia.n", "wiktor.p", "maja.l", "tymek.r", "hania.s", "igor.w", "lena.d", "filip.z", "nina.c", "adam.b"];
    var now = Date.now(), osoby = [];
    function rnd(seed) { var x = Math.sin(seed * 9301 + 49297) * 233280; return x - Math.floor(x); }
    for (var i = 0; i < 48; i++) {
      var acct = i < 12, r = rnd(i + 1), active = now - Math.round(r * r * 20 * DAY);
      var notes = acct ? Math.round(rnd(i + 7) * 40) : (r > .6 ? Math.round(rnd(i + 3) * 6) : 0);
      var limit = i === 0 ? 5000000 : 500000, week = Math.round(rnd(i + 11) * (i % 5 === 0 ? 480000 : 220000));
      osoby.push({
        id: "d" + (1000 + i) + "e7f2-0000-4000-8000-00000000000" + (i % 10), email: acct ? names[i] + "@example.com" : null, is_anonymous: !acct,
        providers: acct ? ["apple", "google", "email"][i % 3] : null, created_at: new Date(now - (30 + i * 2) * DAY).toISOString(),
        last_active: new Date(active).toISOString(), plan: "trial", micro_week: r < .7 ? week : 0, req_week: r < .7 ? 4 + i : 0,
        micro_all: week * (2 + (i % 4)), req_all: 20 + i * 7, limit_micro: limit,
        devices: acct ? 1 + (i % 2) : 0, platforms: acct ? (i % 3 === 0 ? "ipad,mac" : "mac") : null, app_version: acct ? "1.1.0 (202612141926)" : null,
        notes: notes, subjects: notes ? 3 + (i % 5) : 0, cards: notes * 3, podcasts: acct ? i % 4 : 0, tutor: acct ? i % 3 : 0, mocks: acct ? i % 2 : 0,
        duo: acct && i % 3 === 1 ? 1 : 0, links: acct && i % 4 === 2 ? 2 : 0, views: acct && i % 4 === 2 ? 17 + i : 0, feedback: i === 1 ? 1 : 0
      });
    }
    if (tests) [["ty", "twoje.konto@example.com"], ["test", "konto-b@test.example.invalid"], ["urzadzenie", null], ["urzadzenie", null], ["skrypt", null]].forEach(function (t, j) {
      osoby.splice(j * 2, 0, { id: "t" + j + "00e7f2-0000-4000-8000-000000000000", email: t[1], is_anonymous: !t[1], providers: t[1] ? "email" : null, test: t[0],
        created_at: new Date(now - (10 + j) * DAY).toISOString(), last_active: new Date(now - j * 3600000).toISOString(), micro_week: 40000 * (j + 1), req_week: 3, micro_all: 300000 * (j + 1), req_all: 30, limit_micro: 500000,
        devices: t[1] ? 1 : 0, platforms: t[1] ? "mac" : null, notes: t[1] ? 12 : 0 });
    });
    var weeks = [["2026-11-16", 6, 69, 553544], ["2026-11-23", 18, 134, 2505215], ["2026-11-30", 38, 732, 5047313], ["2026-12-07", 61, 930, 2742727], ["2026-12-14", 20, 247, 325759]];
    var days = []; for (var k = 29; k >= 0; k--) { var d = new Date(now - k * DAY); var inst = Math.round(rnd(k + 40) * (k < 9 ? 14 : 4)); days.push({ dzien: d.toISOString().slice(0, 10), instalacje: inst, konta: Math.round(inst * rnd(k + 2) * .4) }); }
    return {
      teraz: new Date().toISOString(), tydzien: "2026-12-14", ukryte: 513, ukryte_powody: { ty: 1, test: 2, skrypt: 8, urzadzenie: 502 },
      razem: { instalacje: 495, konta: 13, aktywni_7d: 64, aktywni_ai_tydzien: 20, koszt_tydzien: 325759, koszt_razem: 7582699, notatki: 102, fiszki: 142, podcasty: 8, kredyty_podcastow: 9120, duo_pary: 4, linki: 11, wyswietlenia: 213 },
      tygodnie: weeks.map(function (w) { return { tydzien: w[0], osoby: w[1], zapytania: w[2], koszt: w[3] }; }),
      nowe_dni: days, osoby: osoby,
      zgloszenia: [
        { id: 3, user_id: osoby[2].id, kind: "pomysl", message: "Chcę więcej podcastów z lektorką (wykorzystano 1 z 1 w 7 dni).\nKonto: 0000\nAby dać więcej: tabela podcast_bonus (extra_units).", contact: "Super aplikacja, słucham w tramwaju!", app_version: "1.1.0", created_at: new Date(now - 3600000).toISOString() },
        { id: 1, user_id: osoby[1].id, kind: "pomysl", message: "Fajnie by było, gdyby fiszki dało się powtarzać też na telefonie w autobusie.", app_version: "1.1.0", created_at: new Date(now - 2 * DAY).toISOString() },
        { id: 2, user_id: null, kind: "problem", message: "Po zmianie planu zajęć jedna notatka trafiła do złego przedmiotu.", app_version: "1.0.6", created_at: new Date(now - 6 * DAY).toISOString() }
      ]
    };
  }
  function demoPerson(p) {
    var now = Date.now(), dni = [];
    for (var i = 0; i < 90; i++) if ((i * 7) % 5 < 2 && (i % 7) < 5) dni.push({ dzien: new Date(now - i * DAY).toISOString().slice(0, 10), n: 1 + (i % 3 === 0 ? 1 : 0) });
    return {
      ai: [["2026-11-23", 12, 210000], ["2026-11-30", 31, 460000], ["2026-12-07", 22, 380000], ["2026-12-14", 6, 120000]].map(function (w) { return { tydzien: w[0], zapytania: w[1], koszt: w[2], wej: w[1] * 9000, wyj: w[1] * 1400 }; }),
      urzadzenia: [{ platform: "mac", app_version: "1.1.0 (202612141926)", last_seen: new Date(now - 3600000).toISOString() }, { platform: "ipad", app_version: "1.1.0 (202612141926)", last_seen: new Date(now - 2 * DAY).toISOString() }],
      notatki_rodzaje: [{ rodzaj: "lesson", zajecia: "wykład", rodzina: "zarzadzanie", n: 14 }, { rodzaj: "lesson", zajecia: "ćwiczenia", rodzina: "ekonomia", n: 9 }, { rodzaj: "inbox", zajecia: "?", rodzina: "", n: 4 }, { rodzaj: "free", zajecia: "?", rodzina: "", n: 2 }],
      notatki_dni: dni, fiszki: { razem: 87, powtarzane: 31, ostatnia_powtorka: new Date(now - DAY).toISOString() },
      inne: { subject: 6, slot: 11, board: 3, exam: 2, material: 4 },
      podcasty: [{ created_at: new Date(now - 3 * DAY).toISOString(), kredyty: 1180 }, { created_at: new Date(now - 9 * DAY).toISOString(), kredyty: 1090, regenerated_at: new Date(now - 8 * DAY).toISOString() }],
      nauka: [{ pool: "tutor" }, { pool: "tutor" }, { pool: "mock" }],
      linki: [{ rodzaj: "przedmiot", created_at: new Date(now - 12 * DAY).toISOString(), views: 23, app_clicks: 4 }],
      duo: [{ kind: "duo", created_at: new Date(now - 10 * DAY).toISOString() }], duo_wiadomosci: 7,
      zgloszenia: p.feedback ? [{ kind: "pomysl", message: "Fajnie by było, gdyby fiszki dało się powtarzać też na telefonie w autobusie.", created_at: new Date(now - 2 * DAY).toISOString() }] : []
    };
  }
})();
