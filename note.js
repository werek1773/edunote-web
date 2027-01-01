// Strona udostępnionej notatki: czyta ją z Supabase po kodzie z adresu (…/n/#kod) i rysuje jak w aplikacji, z nauką
// fiszek w przeglądarce (study.js). Przykładowa notatka ze strony głównej (…/n/#przyklad) leży w n/przyklad.json.
// Notatka z linku do przedmiotu ma adres …/n/#KODPRZEDMIOTU-1a2b3c4d (początek identyfikatora notatki) i wraca do
// listy zajęć (…/p/#KODPRZEDMIOTU). Strona przedmiotu (subject.js) korzysta z tych samych funkcji (window.eduNoteView).
(function () {
  "use strict";
  var SUPABASE = "https://fjpbdwsbktiylkborxvf.supabase.co";
  // klucz publiczny (publishable) – ten sam co w aplikacji, nie jest sekretem
  var KEY = "sb_publishable_XtknqXVtb-T-5Wd-oKFxEA_NINWbDsE";
  // adres: …/n/#KOD, a po przełączeniu zakładki …/n/#KOD/fiszki albo …/n/#KOD/quiz (odświeżenie wraca do tej zakładki)
  // krótki adres …/n/KOD (z podglądem na czacie): kod w ścieżce, zakładka po „#” (…/n/KOD#fiszki)
  var pathCode = (/^\/n\/([A-Za-z0-9]+)\/?$/.exec(location.pathname) || [])[1] || "";
  var hashParts = (location.hash || "").replace(/^#/, "").split("/");
  if (pathCode) hashParts = [pathCode].concat(hashParts[0] ? hashParts : []);
  var code = hashParts[0].replace(/[^A-Za-z0-9-]/g, ""), startTab = hashParts[1] || "";
  var inSubject = /^([A-Za-z0-9]+)-([0-9a-f]{8})$/.exec(code);
  var subjectCode = inSubject ? inSubject[1] : "";
  // ruch (motion.js); bez niego wszystko działa tak samo, tylko bez animacji
  var M = window.eduMotion || null;

  function rpc(name, args) {
    return fetch(SUPABASE + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: { "apikey": KEY, "Content-Type": "application/json" },
      body: JSON.stringify(args)
    }).then(function (r) { return r.ok ? r.json() : null; });
  }

  function el(tag, attrs, children) {
    var e = document.createElement(tag);
    for (var k in (attrs || {})) {
      if (k === "text") e.textContent = attrs[k]; else if (k === "class") e.className = attrs[k]; else e.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }

  // te same kolory symboli co w aplikacji (VisualExplanation.symbolColors)
  var SYMBOL_COLORS = ["#6B8131", "#E2725B", "#3F7FBF", "#A97C14", "#6A3357"];

  function highlighted(latex) {
    SYMBOL_COLORS.forEach(function (hex, i) { latex = latex.split("\\hl" + (i + 1) + "{").join("\\color{" + hex + "}{"); });
    return latex.replace(/\\hl[0-9]*\{/g, "{");
  }

  function math(latex, display) {
    var span = el("span", { class: "m" });
    latex = highlighted(latex);
    try {
      katex.render(latex, span, { displayMode: !!display, throwOnError: false, output: "html" });
      // kolory symboli z \color{#…} jako zmienne CSS, żeby w ciemnym wyglądzie były jaśniejsze (jak na wykresach)
      Array.prototype.forEach.call(span.querySelectorAll("[style*=color]"), function (n) {
        var hex = (n.style.color || "").replace(/rgb\((\d+), (\d+), (\d+)\)/, function (m, r, g, b) {
          return "#" + [r, g, b].map(function (x) { return ("0" + Number(x).toString(16)).slice(-2); }).join("").toUpperCase();
        });
        if (THEMED[hex]) n.style.color = THEMED[hex];
      });
    } catch (e) {
      span.textContent = latex;
    }
    return span;
  }

  // „27 października”, a z rokiem tylko wtedy, gdy to inny rok niż teraz
  function shortDate(iso) {
    if (!iso) return "";
    var d = new Date(iso + "T12:00:00"), opts = { day: "numeric", month: "long" };
    if (d.getFullYear() !== new Date().getFullYear()) opts.year = "numeric";
    return d.toLocaleDateString("pl-PL", opts);
  }

  // MARK: link do przedmiotu

  // Rodzaje zajęć w kolejności zakładek: [nazwa zakładki, pojedyncze zajęcia]
  var TYPES = [["wykład", "Wykłady", "Wykład"], ["ćwiczenia", "Ćwiczenia", "Ćwiczenia"], ["laboratorium", "Laboratoria", "Laboratorium"],
               ["seminarium", "Seminaria", "Seminarium"], ["", "Pozostałe", "Zajęcia"]];
  function typeInfo(type) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i][0] === (type || "")) return { tab: TYPES[i][1], one: TYPES[i][2], order: i };
    return { tab: "Pozostałe", one: "Zajęcia", order: TYPES.length };
  }

  // Numer zajęć w swoim rodzaju, od najstarszych („wykład 5”): { id notatki: numer }
  function numbers(notes) {
    var count = {}, out = {};
    notes.slice().sort(function (a, b) {
      return (a.lesson_date || "").localeCompare(b.lesson_date || "") || (a.start || 0) - (b.start || 0);
    }).forEach(function (n) {
      var t = n.type || "";
      count[t] = (count[t] || 0) + 1;
      out[n.id] = count[t];
    });
    return out;
  }

  // Przedmiot z linku do przedmiotu: z pamięci tej karty (strona przedmiotu właśnie go wczytała), a bez niej z serwera.
  // Pamięć żyje 10 minut, więc powrót do listy i otwarcie kolejnej notatki są od razu, bez czekania na sieć.
  function subjectData(sc, fresh) {
    var key = "edunote.przedmiot." + sc;
    if (!fresh) {
      try {
        var cached = JSON.parse(sessionStorage.getItem(key) || "null");
        if (cached && Date.now() - cached.at < 10 * 60 * 1000) return Promise.resolve(cached.data);
      } catch (e) {}
    }
    return rpc("get_shared_subject", { p_code: sc }).then(function (d) {
      if (d) { try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), data: d })); } catch (e) {} }
      return d;
    });
  }

  // Notatka z przedmiotu w tym samym kształcie co z get_shared_note, z numerem zajęć i sąsiednimi zajęciami tego rodzaju
  function noteFromSubject(s, key) {
    var notes = s.notes || [], nums = numbers(notes);
    var n = notes.filter(function (x) { return String(x.id).slice(0, 8) === key; })[0];
    if (!n) return null;
    var info = typeInfo(n.type);
    function near(step) {
      var m = notes.filter(function (x) { return (x.type || "") === (n.type || "") && nums[x.id] === nums[n.id] + step; })[0];
      return m ? { key: String(m.id).slice(0, 8), label: info.one + " " + nums[m.id], topic: m.topic } : null;
    }
    // powrót do zakładki tych zajęć (…/p/#KOD/cwiczenia), tak jak w subject.js
    var tab = fold(info.tab).replace(/[^a-z]+/g, "-");
    return { subject: s.subject, topic: n.topic, lesson_date: n.lesson_date, content: n.content, updated_at: n.updated_at,
             expires_at: s.expires_at, inSubject: { code: subjectCode, tab: tab, label: info.one + " " + nums[n.id], prev: near(-1), next: near(1) } };
  }

  // MARK: wykres – ta sama prosta składnia wzorów co w aplikacji (MathExpression.swift)

  var FUNCS = ["arcsin", "arccos", "arctan", "log2", "asin", "acos", "atan", "sqrt", "cbrt", "sign", "ceil", "floor",
               "sin", "cos", "tan", "cot", "ctg", "abs", "exp", "log", "sgn", "tg", "ln"];

  function normalize(s) {
    var i = s.lastIndexOf("=");
    if (i >= 0) s = s.slice(i + 1);
    // \frac{a}{b} → ((a)/(b)), od końca
    for (var p = s.lastIndexOf("\\frac"); p >= 0; p = s.lastIndexOf("\\frac", p - 1)) {
      var g1 = group(s, p + 5), g2 = g1 && group(s, g1.end);
      if (g2) s = s.slice(0, p) + "((" + g1.body + ")/(" + g2.body + "))" + s.slice(g2.end);
      if (p === 0) break;
    }
    var rep = [["\\cdot", "*"], ["\\times", "*"], ["·", "*"], ["×", "*"], ["−", "-"], ["–", "-"], ["÷", "/"],
               ["\\left", ""], ["\\right", ""], ["\\pi", "pi"], ["π", "pi"], ["√", "sqrt"], ["\\", ""],
               ["{", "("], ["}", ")"], ["[", "("], ["]", ")"], ["²", "^2"], ["³", "^3"], [",", "."]];
    rep.forEach(function (r) { s = s.split(r[0]).join(r[1]); });
    return s.toLowerCase();
  }

  function group(s, start) {
    if (s[start] !== "{") return null;
    var depth = 0;
    for (var i = start; i < s.length; i++) {
      if (s[i] === "{") depth++;
      if (s[i] === "}" && --depth === 0) return { body: s.slice(start + 1, i), end: i + 1 };
    }
    return null;
  }

  function tokenize(s) {
    var out = [], i = 0, names = FUNCS.concat(["pi", "e", "x"]).sort(function (a, b) { return b.length - a.length; });
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) {
        var j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++;
        var v = parseFloat(s.slice(i, j)); if (isNaN(v)) throw "liczba";
        out.push({ k: "n", v: v }); i = j;
      } else if (/[a-z]/.test(c)) {
        var name = null;
        for (var n = 0; n < names.length; n++) if (s.startsWith(names[n], i)) { name = names[n]; break; }
        if (!name) throw "nazwa";
        out.push({ k: "f", t: name }); i += name.length;
      } else if ("+-*/^()".indexOf(c) >= 0) { out.push({ k: "s", t: c }); i++; }
      else throw "znak";
    }
    return out;
  }

  function compile(text) {
    var t = tokenize(normalize(text)), p = 0;
    if (!t.length) throw "pusty";
    function eat(sym) { if (p < t.length && t[p].k === "s" && t[p].t === sym) { p++; return true; } return false; }
    function expr() { var l = term(); for (;;) { if (eat("+")) { var a = l, b = term(); l = function (x) { return a(x) + b(x); }; } else if (eat("-")) { var c = l, d = term(); l = function (x) { return c(x) - d(x); }; } else return l; } }
    function starts() { return p < t.length && (t[p].k === "n" || t[p].k === "f" || (t[p].k === "s" && t[p].t === "(")); }
    function term() { var l = unary(); for (;;) { var a = l, b; if (eat("*")) { b = unary(); l = mul(a, b); } else if (eat("/")) { b = unary(); l = div(a, b); } else if (starts()) { b = power(); l = mul(a, b); } else return l; } }
    function mul(a, b) { return function (x) { return a(x) * b(x); }; }
    function div(a, b) { return function (x) { var d = b(x); return d === 0 ? NaN : a(x) / d; }; }
    function unary() { if (eat("-")) { var u = unary(); return function (x) { return -u(x); }; } if (eat("+")) return unary(); return power(); }
    function power() { var b = primary(); if (eat("^")) { var e = unary(); return function (x) { return pow(b(x), e(x)); }; } return b; }
    function pow(l, r) {
      if (l < 0 && r !== Math.round(r)) { var d = Math.round(1 / r); if (Math.abs(1 / d - r) < 1e-9 && d % 2 !== 0) return -Math.pow(-l, 1 / d); }
      return Math.pow(l, r);
    }
    function primary() {
      if (p >= t.length) throw "koniec";
      var tk = t[p++];
      if (tk.k === "n") return function () { return tk.v; };
      if (tk.k === "s") { if (tk.t !== "(") throw "nawias"; var e = expr(); if (!eat(")")) throw "nawias"; return e; }
      if (tk.t === "x") return function (x) { return x; };
      if (tk.t === "pi") return function () { return Math.PI; };
      if (tk.t === "e") return function () { return Math.E; };
      var ex = null; if (eat("^")) ex = primary();
      var arg = power(), f = fn(tk.t);
      var g = function (x) { return f(arg(x)); };
      return ex ? function (x) { return Math.pow(g(x), ex(x)); } : g;
    }
    var r = expr();
    if (p < t.length) throw "nadmiar";
    return r;
  }

  function fn(n) {
    switch (n) {
      case "sin": return Math.sin; case "cos": return Math.cos; case "tan": case "tg": return Math.tan;
      case "cot": case "ctg": return function (v) { return 1 / Math.tan(v); };
      case "asin": case "arcsin": return Math.asin; case "acos": case "arccos": return Math.acos; case "atan": case "arctan": return Math.atan;
      case "sqrt": return function (v) { return v < 0 ? NaN : Math.sqrt(v); }; case "cbrt": return Math.cbrt; case "abs": return Math.abs;
      case "ln": return function (v) { return v <= 0 ? NaN : Math.log(v); }; case "log": return function (v) { return v <= 0 ? NaN : Math.log10(v); };
      case "log2": return function (v) { return v <= 0 ? NaN : Math.log2(v); }; case "exp": return Math.exp;
      case "floor": return Math.floor; case "ceil": return Math.ceil; case "sign": case "sgn": return Math.sign;
    }
    return function () { return NaN; };
  }

  var COLORS = ["#6B8131", "#E2725B", "#3F7FBF"];
  var NS = "http://www.w3.org/2000/svg";

  // Kolory rysunków idą przez zmienne CSS (style.css), żeby wykresy, mapy pojęć i osie lekcji miały w ciemnym
  // wyglądzie jasny tusz i jaśniejsze kolory symboli; atrybut fill/stroke nie przyjmuje var(), więc styl
  var THEMED = { "#2A2A22": "var(--ink)", "#6E6B5F": "var(--muted)", "#E2DFD3": "var(--line)", "#FFFEFA": "var(--paper)",
                 "#F7F5EE": "var(--page)", "#6B8131": "var(--sym1)", "#E2725B": "var(--sym2)", "#3F7FBF": "var(--sym3)",
                 "#A97C14": "var(--sym4)", "#6A3357": "var(--sym5)" };
  function themed(v) { return THEMED[String(v).toUpperCase()] || v; }

  function svg(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) {
      if ((k === "fill" || k === "stroke") && THEMED[String(attrs[k]).toUpperCase()]) e.style.setProperty(k, themed(attrs[k]));
      else e.setAttribute(k, attrs[k]);
    }
    return e;
  }

  function niceStep(span, count) {
    var raw = span / count, mag = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / mag;
    return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
  }

  function graph(slide) {
    // Na telefonie wykres rysuje się w rozmiarze ekranu (1 jednostka = 1 px), żeby napisy miały 13–15 px, a nie
    // zmniejszały się o połowę razem z całym wykresem; 38 to marginesy i ramka .sketch
    var doc = document.querySelector("main.doc"), cs = doc && getComputedStyle(doc);
    var avail = doc ? doc.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 38 : 680;
    var narrow = avail < 560;
    var W = narrow ? Math.max(260, Math.round(avail)) : 680, H = narrow ? Math.round(W * 0.88) : 380;
    // podpis osi X stoi pod liczbami na osi, żeby linia wykresu go nie przecinała
    var L = narrow ? 40 : 52, R = narrow ? 16 : 20, T = 30, B = (narrow ? 34 : 40) + (slide.xLabel ? (narrow ? 20 : 26) : 0);
    var size = narrow ? { tick: 13, point: 15, axis: 14 } : { tick: 17, point: 20, axis: 18 };
    var x0 = slide.xMin, x1 = slide.xMax, lines = [], ys = [];
    slide.plots.forEach(function (pl, i) {
      var f; try { f = compile(pl.expression); } catch (e) { return; }
      var pts = [];
      for (var k = 0; k < 500; k++) { var x = x0 + (x1 - x0) * k / 499, y = f(x); pts.push([x, y]); if (isFinite(y)) ys.push(y); }
      lines.push({ i: i, pts: pts });
    });
    slide.points.forEach(function (p) { ys.push(p.y); });
    ys.sort(function (a, b) { return a - b; });
    var lo = ys.length > 40 ? ys[Math.floor(ys.length * 0.03)] : (ys[0] || -5);
    var hi = ys.length > 40 ? ys[Math.floor(ys.length * 0.97)] : (ys[ys.length - 1] || 5);
    if (hi - lo < 1e-6) { lo -= 1; hi += 1; }
    var span = hi - lo;
    if (lo > 0 && lo < span * 0.6) lo = 0;
    if (hi < 0 && -hi < span * 0.6) hi = 0;
    var pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
    function sx(x) { return L + (x - x0) / (x1 - x0) * (W - L - R); }
    function sy(y) { return T + (hi - y) / (hi - lo) * (H - T - B); }

    var s = svg("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Wykres funkcji" });
    var clip = svg("clipPath", { id: "plot" + Math.random().toString(36).slice(2) });
    clip.appendChild(svg("rect", { x: L, y: T, width: W - L - R, height: H - T - B }));
    s.appendChild(clip);
    var xs = niceStep(x1 - x0, narrow ? 4 : 8), ysStep = niceStep(hi - lo, narrow ? 4 : 6);
    for (var gx = Math.ceil(x0 / xs) * xs; gx <= x1 + 1e-9; gx += xs) {
      s.appendChild(svg("line", { x1: sx(gx), x2: sx(gx), y1: T, y2: H - B, stroke: "#E2DFD3", "stroke-width": 1 }));
      var tx = svg("text", { x: sx(gx), y: H - B + (narrow ? 26 : 32), "text-anchor": "middle", "font-size": size.tick, fill: "#6E6B5F" });
      tx.textContent = +gx.toFixed(6); s.appendChild(tx);
    }
    for (var gy = Math.ceil(lo / ysStep) * ysStep; gy <= hi + 1e-9; gy += ysStep) {
      s.appendChild(svg("line", { x1: L, x2: W - R, y1: sy(gy), y2: sy(gy), stroke: "#E2DFD3", "stroke-width": 1 }));
      var ty = svg("text", { x: L - 8, y: sy(gy) + 5, "text-anchor": "end", "font-size": size.tick, fill: "#6E6B5F" });
      ty.textContent = +gy.toFixed(6); s.appendChild(ty);
    }
    if (lo < 0 && hi > 0) s.appendChild(svg("line", { x1: L, x2: W - R, y1: sy(0), y2: sy(0), stroke: "#2A2A22", "stroke-opacity": 0.6, "stroke-width": 1.3 }));
    if (x0 < 0 && x1 > 0) s.appendChild(svg("line", { x1: sx(0), x2: sx(0), y1: T, y2: H - B, stroke: "#2A2A22", "stroke-opacity": 0.6, "stroke-width": 1.3 }));
    var jump = (hi - lo) * 1.5;
    lines.forEach(function (ln) {
      var d = "", prev = null;
      ln.pts.forEach(function (p) {
        if (!isFinite(p[1])) { prev = null; return; }
        var move = prev === null || Math.abs(p[1] - prev) > jump;
        d += (move ? "M" : "L") + sx(p[0]).toFixed(1) + " " + sy(p[1]).toFixed(1) + " ";
        prev = p[1];
      });
      s.appendChild(svg("path", { d: d, fill: "none", stroke: COLORS[ln.i % 3], "stroke-width": 2.8, "stroke-linecap": "round",
                                  "stroke-linejoin": "round", "clip-path": "url(#" + clip.id + ")" }));
    });
    slide.points.forEach(function (p) {
      if (p.x < x0 || p.x > x1 || p.y < lo || p.y > hi) return;
      s.appendChild(svg("circle", { cx: sx(p.x), cy: sy(p.y), r: 4.5, fill: "#2A2A22" }));
      if (p.label) {
        // podpis nad punktem i w prawo, a gdy nie zmieściłby się w wykresie, pod punktem i w lewo
        var fits = sx(p.x) + 9 + p.label.length * size.point * 0.6 <= W - R;
        var t = svg("text", { x: fits ? sx(p.x) + 9 : sx(p.x) - 9, y: fits ? sy(p.y) - 10 : sy(p.y) + size.point + 6,
                              "text-anchor": fits ? "start" : "end", "font-size": size.point, "font-weight": 700, fill: "#2A2A22",
                              stroke: "#FFFEFA", "stroke-width": 4, "paint-order": "stroke" });
        t.textContent = p.label; s.appendChild(t);
      }
    });
    // podpisy osi (opcjonalne pola xLabel i yLabel slajdu)
    if (slide.xLabel) { var xl = svg("text", { x: W - R, y: H - 6, "text-anchor": "end", "font-size": size.axis, "font-weight": 700, fill: "#2A2A22" }); xl.textContent = slide.xLabel; s.appendChild(xl); }
    if (slide.yLabel) { var yl = svg("text", { x: L + 8, y: T - 10, "font-size": size.axis, "font-weight": 700, fill: "#2A2A22" }); yl.textContent = slide.yLabel; s.appendChild(yl); }
    var box = el("div", { class: "sketch graph" }, []);
    box.appendChild(s);
    var legend = el("div", { class: "legend" });
    slide.plots.forEach(function (pl, i) {
      var item = el("span", {}, [el("span", { class: "sw", style: "background:" + themed(COLORS[i % 3]) }), math(pl.label || pl.expression)]);
      legend.appendChild(item);
    });
    return el("div", {}, [box, legend]);
  }

  // MARK: mapa pojęć i oś lekcji – ten sam układ co w aplikacji (ConceptMapView, LessonPathView)

  var TONES = ["var(--tone1)", "var(--tone2)", "var(--tone3)", "var(--tone4)", "var(--tone5)"];

  function noise(seed) { var x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); }

  function mapLayout(nodes, links, width, nw, nh, gap) {
    var ids = nodes.map(function (n) { return n.id; }), incoming = {}, level = {};
    links.forEach(function (l) { incoming[l.to] = true; });
    var roots = ids.filter(function (id) { return !incoming[id]; });
    if (!roots.length && ids.length) roots = [ids[0]];
    var queue = roots.slice();
    roots.forEach(function (r) { level[r] = 0; });
    while (queue.length) {
      var id = queue.shift();
      links.forEach(function (l) { if (l.from === id && level[l.to] === undefined) { level[l.to] = level[id] + 1; queue.push(l.to); } });
    }
    var deepest = Math.max.apply(null, [0].concat(Object.keys(level).map(function (k) { return level[k]; })));
    ids.forEach(function (id) { if (level[id] === undefined) level[id] = deepest + 1; });
    var maxLevel = Math.max.apply(null, ids.map(function (id) { return level[id]; })), rows = [];
    for (var lv = 0; lv <= maxLevel; lv++) {
      var inLevel = nodes.filter(function (n) { return level[n.id] === lv; });
      for (var k = 0; k < inLevel.length; k += 4) rows.push(inLevel.slice(k, k + 4));
    }
    function order(r, by) {
      if (!rows[by]) return;
      var pos = {};
      rows[by].forEach(function (n, i) { pos[n.id] = (i + 0.5) / rows[by].length; });
      var keyed = rows[r].map(function (n, i) {
        var near = [];
        links.forEach(function (l) { if (l.to === n.id && pos[l.from] !== undefined) near.push(pos[l.from]); if (l.from === n.id && pos[l.to] !== undefined) near.push(pos[l.to]); });
        return { k: near.length ? near.reduce(function (a, b) { return a + b; }, 0) / near.length : (i + 0.5) / rows[r].length, i: i, n: n };
      });
      keyed.sort(function (a, b) { return a.k - b.k || a.i - b.i; });
      rows[r] = keyed.map(function (x) { return x.n; });
    }
    for (var pass = 0; pass < 2; pass++) {
      for (var r1 = 1; r1 < rows.length; r1++) order(r1, r1 - 1);
      for (var r2 = rows.length - 2; r2 >= 0; r2--) order(r2, r2 + 1);
    }
    var out = {};
    rows.forEach(function (row, r) {
      var step = width / row.length;
      row.forEach(function (n, i) { out[n.id] = { x: step * (i + 0.5), y: nh / 2 + 8 + r * gap, level: level[n.id], node: n }; });
    });
    return out;
  }

  function conceptMap(nodes, links) {
    var W = 728, NW = 158, NH = 66, GAP = 122, at = mapLayout(nodes, links, W, NW, NH, GAP);
    function far(a, b) { return Math.abs(a.y - b.y) < 1 && Math.abs(a.x - b.x) > NW * 1.9; }
    var maxY = 0, arcs = false;
    Object.keys(at).forEach(function (k) { maxY = Math.max(maxY, at[k].y); });
    links.forEach(function (l) { if (at[l.from] && at[l.to] && far(at[l.from], at[l.to])) arcs = true; });
    var H = maxY + NH / 2 + (arcs ? 60 : 12);
    var s = svg("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Mapa pojęć" });
    function ends(a, b) {
      var h = NH / 2 + 3, w = NW / 2 + 3;
      if (Math.abs(a.y - b.y) < 1) {
        if (far(a, b)) return [{ x: a.x, y: a.y + h }, { x: b.x, y: b.y + h }];
        var d = b.x > a.x ? 1 : -1;
        return [{ x: a.x + d * w, y: a.y }, { x: b.x - d * w, y: b.y }];
      }
      var dy = b.y > a.y ? 1 : -1;
      return [{ x: a.x, y: a.y + dy * h }, { x: b.x, y: b.y - dy * h }];
    }
    function control(p, q, seed) {
      var mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      if (Math.abs(p.y - q.y) < 1 && Math.abs(p.x - q.x) > NW * 1.9) return { x: mid.x, y: mid.y + NH + 40 };
      var dx = q.x - p.x, dy = q.y - p.y, len = Math.max(Math.hypot(dx, dy), 1), bend = (noise(seed * 7 + 3) - 0.5) * Math.min(len * 0.18, 26);
      return { x: mid.x - dy / len * bend, y: mid.y + dx / len * bend };
    }
    var labels = [];
    links.forEach(function (l, i) {
      var a = at[l.from], b = at[l.to];
      if (!a || !b) return;
      var e = ends(a, b), p = e[0], q = e[1], c = control(p, q, i), ang = Math.atan2(q.y - c.y, q.x - c.x);
      var d = "M" + p.x + " " + p.y + " Q" + c.x + " " + c.y + " " + q.x + " " + q.y;
      [-1, 1].forEach(function (side) { var t = ang + Math.PI - side * 0.45; d += " M" + q.x + " " + q.y + " L" + (q.x + 10 * Math.cos(t)) + " " + (q.y + 10 * Math.sin(t)); });
      s.appendChild(svg("path", { d: d, fill: "none", stroke: "#2A2A22", "stroke-opacity": 0.75, "stroke-width": 1.6, "stroke-linecap": "round" }));
      if (l.label) labels.push({ x: 0.25 * p.x + 0.5 * c.x + 0.25 * q.x, y: 0.25 * p.y + 0.5 * c.y + 0.25 * q.y, t: l.label });
    });
    labels.forEach(function (lb) {
      var t = svg("text", { x: lb.x, y: lb.y + 4, "text-anchor": "middle", "font-size": 12, "font-style": "italic", fill: "#6E6B5F",
                            stroke: "#F7F5EE", "stroke-width": 5, "paint-order": "stroke" });
      t.textContent = lb.t; s.appendChild(t);
    });
    var i = 0;
    Object.keys(at).forEach(function (k) {
      var n = at[k], root = n.level === 0;
      var fo = svg("foreignObject", { x: n.x - NW / 2, y: n.y - NH / 2, width: NW, height: NH });
      var box = document.createElement("div");
      box.className = "mapnode";
      box.style.background = TONES[root ? 0 : 1 + (i++ % 4)];
      box.style.borderWidth = root ? "2px" : "1.4px";
      box.appendChild(el("b", { text: n.node.label }));
      if (n.node.detail) box.appendChild(el("small", { text: n.node.detail }));
      fo.appendChild(box);
      s.appendChild(fo);
    });
    var wrap = el("div", { class: "diagram" }); wrap.appendChild(s);
    return wrap;
  }

  function lessonPath(stages) {
    var W = 728, H = 270, line = H / 2, n = stages.length, margin = 70;
    var stops = stages.map(function (_, i) {
      return { x: n === 1 ? W / 2 : margin + (W - 2 * margin) * i / (n - 1), y: line + (noise(i * 13 + 5) - 0.5) * 10 };
    });
    var s = svg("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Oś lekcji" });
    var f = stops[0], last = stops[n - 1];
    var d = "M18 " + (f.y + 6) + " Q40 " + (f.y + 12) + " " + f.x + " " + f.y;
    for (var i = 1; i < n; i++) {
      var a = stops[i - 1], b = stops[i], wave = i % 2 === 0 ? 22 : -22;
      d += " C" + (a.x + (b.x - a.x) * 0.35) + " " + (a.y + wave) + " " + (a.x + (b.x - a.x) * 0.65) + " " + (b.y - wave) + " " + b.x + " " + b.y;
    }
    var endX = W - 24, endY = last.y - 4, cx = last.x + 30, cy = last.y - 12, ang = Math.atan2(endY - cy, endX - cx);
    d += " Q" + cx + " " + cy + " " + endX + " " + endY;
    [-1, 1].forEach(function (side) { var t = ang + Math.PI - side * 0.45; d += " M" + endX + " " + endY + " L" + (endX + 10 * Math.cos(t)) + " " + (endY + 10 * Math.sin(t)); });
    s.appendChild(svg("path", { d: d, fill: "none", stroke: "#6B8131", "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round" }));
    var spacing = n > 1 ? (W - 140) / (n - 1) : W, lw = Math.min(190, spacing * 1.7);
    stages.forEach(function (st, i) {
      var p = stops[i];
      s.appendChild(svg("circle", { cx: p.x, cy: p.y, r: 14, fill: "#FFFEFA", stroke: "#2A2A22", "stroke-width": 1.6 }));
      var num = svg("text", { x: p.x, y: p.y + 4.5, "text-anchor": "middle", "font-size": 13, "font-weight": 700, fill: "#2A2A22" });
      num.textContent = i + 1; s.appendChild(num);
      var above = i % 2 === 0, x = Math.min(Math.max(p.x, lw / 2), W - lw / 2);
      var fo = svg("foreignObject", { x: x - lw / 2, y: above ? p.y - 108 : p.y + 24, width: lw, height: 84 });
      var box = document.createElement("div");
      box.className = "stage " + (above ? "above" : "below");
      box.appendChild(el("b", { text: st.title }));
      if (st.detail) box.appendChild(el("small", { text: st.detail }));
      fo.appendChild(box); s.appendChild(fo);
    });
    var wrap = el("div", { class: "diagram" }); wrap.appendChild(s);
    return wrap;
  }

  function visual(v) {
    var wrap = el("section", {}, [el("h2", { text: v.title ? "Wyjaśnienie: " + v.title : "Wyjaśnienie wizualne" })]);
    (v.slides || []).forEach(function (s) {
      var slide = el("div", { class: "slide" }, [s.heading ? el("h3", { text: s.heading }) : null]);
      if (s.kind === "formula" && s.latex) {
        var f = el("div", { class: "sketch formula" }); f.appendChild(math(s.latex, true)); slide.appendChild(f);
        if (s.symbols && s.symbols.length) {
          var g = el("div", { class: "symbols" });
          s.symbols.forEach(function (sym, i) {
            var hex = SYMBOL_COLORS[i % SYMBOL_COLORS.length], m = math("\\color{" + hex + "}{" + sym.latex + "}");
            m.style.background = hex + "29"; m.style.borderRadius = "6px"; m.style.padding = "0 6px";
            g.appendChild(m); g.appendChild(el("span", { class: "muted", text: sym.meaning }));
          });
          slide.appendChild(g);
        }
      } else if (s.kind === "graph" && s.plots && s.plots.length) {
        slide.appendChild(graph(s));
      } else if (s.kind === "map" && s.nodes && s.nodes.length) {
        slide.appendChild(conceptMap(s.nodes, s.links || []));
      } else if (s.kind === "path" && s.stages && s.stages.length) {
        slide.appendChild(lessonPath(s.stages));
      } else if (s.kind === "steps" && s.steps && s.steps.length) {
        var ol = el("ol", { class: "steps" });
        s.steps.forEach(function (st) {
          var l = el("div", { class: "l" }); l.appendChild(math(st.latex));
          ol.appendChild(el("li", {}, [el("div", {}, [l, st.comment ? el("div", { class: "c", text: st.comment }) : null])]));
        });
        slide.appendChild(ol);
      }
      if (s.text) slide.appendChild(el("p", { text: s.text }));
      wrap.appendChild(slide);
    });
    return wrap;
  }

  // Rysunek w sekcji notatki („Notatki szyte na przedmiot”, NoteShare.Content.figures): jak w aplikacji, pod pierwszym
  // akapitem sekcji, z etykietą „WYKRES · tytuł” nad rysunkiem i podpisem pod nim. Rodzaj, którego strona nie umie
  // narysować (arkusz obliczeń), zostaje pominięty, a nie pokazany pusty.
  var FIGURE_WORD = { map: "Mapa pojęć", formula: "Wzór", graph: "Wykres", steps: "Rachunek", path: "Oś zajęć",
    worksheet: "Arkusz", timeline: "Oś czasu", process: "Schemat", compare: "Porównanie", causes: "Przyczyny i skutki",
    codeTrace: "Kod", derive: "Wyprowadzenie", chart: "Wykres", model: "Model", tree: "Klasyfikacja" };

  // Rysunki etapu 3 (jak FigureKindsViews.swift w aplikacji): wykres danych, wykres modelu bez liczb, klasyfikacja
  function figNum(v, unit) {
    var n = Number(v).toLocaleString("pl-PL", { maximumFractionDigits: 2 });
    return !unit ? n : unit === "%" ? n + "%" : n + "\u00a0" + unit;
  }
  // jak w aplikacji: dziesiąte części procenta metodą największych reszt, więc udziały sumują się do 100%;
  // przy równych resztach dziesiątą dostaje mniejszy udział (2 z 70 to 2,9%, a nie 2,8%)
  function figPercents(values) {
    var sum = values.reduce(function (a, b) { return a + b; }, 0);
    if (!(sum > 0)) return values.map(function () { return ""; });
    var raw = values.map(function (v) { return v / sum * 1000; }), tenths = raw.map(Math.floor);
    var left = 1000 - tenths.reduce(function (a, b) { return a + b; }, 0);
    raw.map(function (r, i) { return i; }).sort(function (a, b) { var d = (raw[b] - tenths[b]) - (raw[a] - tenths[a]); return Math.abs(d) > 1e-9 ? d : raw[a] - raw[b]; })
      .slice(0, Math.max(left, 0)).forEach(function (i) { tenths[i] += 1; });
    return tenths.map(function (t) { return (t / 10).toLocaleString("pl-PL", { maximumFractionDigits: 1 }) + "%"; });
  }
  function dataChart(s) {
    var items = (s.items || []).filter(function (it) { return it && it.label && isFinite(it.value); });
    if (items.length < 2) return null;
    var unit = s.unit || "", values = items.map(function (it) { return Number(it.value); });
    if (s.chartType === "shares") {
      var pc = figPercents(values), sum = values.reduce(function (a, b) { return a + b; }, 0), n = items.length;
      var shade = function (i) { return n <= 1 ? 1 : 1 - 0.62 * i / (n - 1); };
      var bar = el("div", { class: "nchart-share", role: "img", "aria-label": items.map(function (it, i) { return it.label + " " + pc[i]; }).join(", ") },
        items.map(function (it, i) {
          var part = el("span", {}); part.style.flexGrow = String(Number(it.value) / sum); part.style.opacity = String(shade(i));
          return part;
        }));
      return el("div", { class: "nchart" }, [bar, el("ul", { class: "nchart-legend" }, items.map(function (it, i) {
        var dot = el("i", {}); dot.style.opacity = String(shade(i));
        return el("li", {}, [dot, el("b", { text: pc[i] }), el("span", { text: it.label }), el("small", { text: figNum(it.value, unit) })]);
      }))]);
    }
    if (s.chartType === "line" && items.length >= 3) {
      var W = 520, H = 200, L = 14, R = 14, T = 28, B = 34, vmin = Math.min.apply(null, values), hi = Math.max.apply(null, values), lo;
      // jak w aplikacji (lineFloor): wysoko i blisko siebie leżące wartości dostają oś od okrągłej liczby poniżej najmniejszej
      if (vmin >= 0 && vmin > 0.4 * hi) {
        var gap = Math.max((hi - vmin) * 0.6, Math.abs(hi) * 0.02), step = Math.pow(10, Math.floor(Math.log10(gap)));
        lo = Math.max(0, Math.floor((vmin - gap) / step) * step);
      } else lo = Math.min(0, vmin);
      if (hi - lo < 1e-9) hi = lo + 1;
      var pt = function (i) { return [L + (W - L - R) * i / (items.length - 1), T + (H - T - B) * (1 - (values[i] - lo) / (hi - lo))]; };
      var g = svg("svg", { viewBox: "0 0 " + W + " " + H, class: "nchart-line", role: "img",
        "aria-label": items.map(function (it, i) { return it.label + ": " + figNum(values[i], unit); }).join(", ") });
      g.appendChild(svg("line", { x1: L, y1: H - B, x2: W - R, y2: H - B, stroke: "#E2DFD3" }));
      if (lo > 0) { var from = svg("text", { x: L, y: H - B - 5, class: "t" }); from.textContent = "oś od " + figNum(lo, unit); g.appendChild(from); }
      g.appendChild(svg("polyline", { points: items.map(function (_, i) { return pt(i).join(","); }).join(" "), fill: "none", class: "ln" }));
      items.forEach(function (it, i) {
        var p = pt(i), anchor = i === 0 ? "start" : i === items.length - 1 ? "end" : "middle";
        g.appendChild(svg("circle", { cx: p[0], cy: p[1], r: 4, class: "dot" }));
        var nb = [values[i - 1], values[i + 1]].filter(function (x) { return x !== undefined; });
        var below = nb.length && values[i] < nb.reduce(function (a, b) { return a + b; }, 0) / nb.length && p[1] + 24 < H - B;
        var v = svg("text", { x: p[0], y: below ? p[1] + 20 : p[1] - 9, "text-anchor": anchor, class: "v" }); v.textContent = figNum(values[i], unit); g.appendChild(v);
        var t = svg("text", { x: p[0], y: H - B + 18, "text-anchor": anchor, class: "t" }); t.textContent = it.label; g.appendChild(t);
      });
      return g;
    }
    var top = Math.max.apply(null, values.map(Math.abs)) || 1, peak = values.map(Math.abs).indexOf(top);
    return el("div", { class: "nchart-bars" }, items.map(function (it, i) {
      // jak w aplikacji: wartość tuż za końcem słupka, miejsce na nią zarezerwowane
      var fill = el("span", { class: "fill" }); fill.style.width = "max(2px, calc((100% - 96px) * " + (Math.abs(values[i]) / top) + "))";
      if (i !== peak) fill.style.opacity = ".6";
      return el("div", { class: "row" }, [el("span", { class: "t", text: it.label }),
        el("span", { class: "track" }, [fill, el("b", { text: figNum(values[i], unit) })])]);
    }));
  }
  function modelChart(s) {
    var curves = (s.curves || []).filter(function (c) { return c && c.shape; }).slice(0, 4);
    if (!curves.length) return null;
    // krzyż keynesowski (linia 45°) w kwadratowej ramce, jak w aplikacji
    var square = curves.some(function (c) { return c.shape === "diagonal"; });
    var W = 460, H = square ? 300 : 260, f = { x: 14, y: 30, w: W - 74, h: H - 70 };
    if (square) f.w = Math.min(f.w, f.h);
    var shape = function (sh, t) {
      switch (sh) {
        case "rising": return [0.2 + 0.6 * t, 0.14 + 0.68 * t];
        case "diagonal": return [0.04 + 0.9 * t, 0.04 + 0.9 * t];
        case "shallow": return [0.04 + 0.9 * t, 0.28 + 0.4 * (0.04 + 0.9 * t)];
        case "falling": return [0.2 + 0.6 * t, 0.82 - 0.68 * t];
        case "flat": return [0.04 + 0.82 * t, 0.5];
        case "vertical": return [0.46, 0.06 + 0.86 * t];
        case "u": return [0.12 + 0.68 * t, 0.22 + 2.4 * Math.pow(t - 0.5, 2)];
        default: return [0.12 + 0.68 * t, 0.78 - 2.4 * Math.pow(t - 0.5, 2)];
      }
    };
    var shifts = { left: [-0.18, 0], right: [0.18, 0], up: [0, 0.18], down: [0, -0.18] };
    var pts = curves.map(function (c) {
      var d = shifts[c.shift] || [0, 0], out = [];
      for (var i = 0; i <= 40; i++) {
        // część za osią obcinamy, bez zagięcia przy krawędzi
        var u = shape(c.shape, i / 40), x = u[0] + d[0], y = u[1] + d[1];
        if (x >= 0 && x <= 1 && y >= 0 && y <= 1) out.push([f.x + f.w * x, f.y + f.h * (1 - y)]);
      }
      return out;
    });
    var g = svg("svg", { viewBox: "0 0 " + W + " " + H, class: "nmodel", role: "img",
      "aria-label": "Wykres modelu: " + curves.map(function (c) { return c.label; }).join(", ") });
    g.appendChild(svg("path", { d: "M" + f.x + " " + (f.y - 8) + " V" + (f.y + f.h) + " H" + (f.x + f.w + 8), class: "ax" }));
    g.appendChild(svg("path", { d: "M" + (f.x - 4) + " " + (f.y - 1) + " L" + f.x + " " + (f.y - 9) + " L" + (f.x + 4) + " " + (f.y - 1), class: "ax" }));
    g.appendChild(svg("path", { d: "M" + (f.x + f.w) + " " + (f.y + f.h - 4) + " L" + (f.x + f.w + 8) + " " + (f.y + f.h) + " L" + (f.x + f.w) + " " + (f.y + f.h + 4), class: "ax" }));
    var ya = svg("text", { x: f.x + 10, y: f.y - 6, "text-anchor": "start", class: "axl" }); ya.textContent = s.yAxis || ""; g.appendChild(ya);
    var xa = svg("text", { x: f.x + f.w + 8, y: f.y + f.h + 20, "text-anchor": "end", class: "axl" }); xa.textContent = s.xAxis || ""; g.appendChild(xa);
    var cross = function (a, b) {
      var k = [a, b].sort().join("+");
      return ["falling+rising", "falling+vertical", "rising+vertical", "falling+flat", "flat+rising",
        "diagonal+shallow", "diagonal+falling", "diagonal+flat"].indexOf(k) >= 0;
    };
    var meet = function (a, b) {
      for (var i = 1; i < a.length; i++) for (var j = 1; j < b.length; j++) {
        var p = a[i - 1], r = [a[i][0] - p[0], a[i][1] - p[1]], q = b[j - 1], t2 = [b[j][0] - q[0], b[j][1] - q[1]];
        var den = r[0] * t2[1] - r[1] * t2[0]; if (Math.abs(den) < 1e-9) continue;
        var t = ((q[0] - p[0]) * t2[1] - (q[1] - p[1]) * t2[0]) / den, u = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / den;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return [p[0] + t * r[0], p[1] + t * r[1]];
      }
      return null;
    };
    var eqs = [];
    curves.forEach(function (a, i) { curves.forEach(function (b, j) {
      if (j <= i || !cross(a.shape, b.shape)) return;
      var m = meet(pts[i], pts[j]); if (!m) return;
      g.appendChild(svg("path", { d: "M" + f.x + " " + m[1] + " H" + m[0] + " V" + (f.y + f.h), class: "guide" }));
      g.appendChild(svg("circle", { cx: m[0], cy: m[1], r: 4, class: "eq" }));
      eqs.push(m);
    }); });
    // jak w aplikacji: punkty równowagi E (E₁, E₂ przy kilku) po lewej stronie kropki
    var obstacles = [].concat.apply([], pts);
    eqs.forEach(function (m) {
      for (var x = f.x; x <= m[0]; x += 6) obstacles.push([x, m[1]]);
      for (var y = m[1]; y <= f.y + f.h; y += 6) obstacles.push([m[0], y]);
    });
    var room = function (c) { return Math.min.apply(null, obstacles.map(function (o) { return Math.hypot(o[0] - c[0], o[1] - c[1]); })); };
    eqs.forEach(function (m, n) {
      // [środek podpisu, x, y, wyrównanie]: dół-lewo, dół-prawo, nad, góra-lewo, góra-prawo, prawo (jak labelSpot w aplikacji)
      var spots = [[[m[0] - 18, m[1] + 12], m[0] - 8, m[1] + 16, "end"], [[m[0] + 17, m[1] + 12], m[0] + 8, m[1] + 16, "start"],
        [[m[0], m[1] - 17], m[0], m[1] - 9, "middle"], [[m[0] - 18, m[1] - 12], m[0] - 8, m[1] - 6, "end"], [[m[0] + 17, m[1] - 12], m[0] + 8, m[1] - 6, "start"],
        [[m[0] + 19, m[1]], m[0] + 9, m[1] + 4, "start"]];
      var best = spots.filter(function (sp) { return room(sp[0]) >= 12; })[0] ||
        spots.slice().sort(function (a, b) { return room(b[0]) - room(a[0]); })[0];
      var e = svg("text", { x: best[1], y: best[2], "text-anchor": best[3], class: "cl" });
      e.textContent = eqs.length === 1 ? "E" : "E" + "₀₁₂₃₄₅₆₇₈₉"[n + 1]; g.appendChild(e);
    });
    // podpisy końców krzywych rozsunięte w pionie (co najmniej 18), gdy stoją blisko siebie, jak spreadLabels w aplikacji
    var ends = pts.map(function (p) { return p.length ? p[p.length - 1].slice() : null; });
    var byY = ends.map(function (e, i) { return i; }).filter(function (i) { return ends[i]; }).sort(function (a, b) { return ends[a][1] - ends[b][1]; });
    for (var k = 1; k < byY.length; k++) {
      var pe = ends[byY[k - 1]], ce = ends[byY[k]];
      if (Math.abs(ce[0] - pe[0]) < 80 && ce[1] - pe[1] < 18) ce[1] = pe[1] + 18;
    }
    curves.forEach(function (c, i) {
      var moved = c.shift && c.shift !== "none", p = pts[i];
      if (!p.length) return;
      g.appendChild(svg("polyline", { points: p.map(function (q) { return q.join(","); }).join(" "), fill: "none", class: moved ? "cv moved" : "cv" }));
      var end = ends[i], lab = svg("text", { x: end[0] + 6, y: end[1] + 5, class: moved ? "cl moved" : "cl" }); lab.textContent = c.label; g.appendChild(lab);
      if (moved) {
        var base = curves.findIndex(function (b) { return b.shape === c.shape && (!b.shift || b.shift === "none"); });
        if (base >= 0 && pts[base].length) {
          var d2 = shifts[c.shift] || [0, 0], a = pts[base][Math.floor(pts[base].length / 2)], b2 = [a[0] + d2[0] * f.w, a[1] - d2[1] * f.h], s1 = [a[0] + (b2[0] - a[0]) * 0.18, a[1] + (b2[1] - a[1]) * 0.18], s2 = [a[0] + (b2[0] - a[0]) * 0.82, a[1] + (b2[1] - a[1]) * 0.82];
          g.appendChild(svg("line", { x1: s1[0], y1: s1[1], x2: s2[0], y2: s2[1], class: "arr" }));
          var ang = Math.atan2(s2[1] - s1[1], s2[0] - s1[0]), h = 7;
          g.appendChild(svg("path", { d: "M" + (s2[0] - h * Math.cos(ang - 0.5)) + " " + (s2[1] - h * Math.sin(ang - 0.5)) + " L" + s2[0] + " " + s2[1] +
            " L" + (s2[0] - h * Math.cos(ang + 0.5)) + " " + (s2[1] - h * Math.sin(ang + 0.5)), class: "arr" }));
        }
      }
    });
    return g;
  }
  function classTree(s) {
    var br = (s.branches || []).filter(function (b) { return b && b.label; });
    if (br.length < 3) return null;
    var kids = function (parent) {
      var ch = br.filter(function (b) { return b.parent === parent; });
      return ch.length ? el("ul", {}, ch.map(function (b) { return el("li", {}, [el("span", { text: b.label }), kids(b.label)]); })) : null;
    };
    return el("div", { class: "ntree" }, [el("b", { class: "root", text: br[0].label }), kids(br[0].label)]);
  }

  function figureDrawing(s) {
    var list = function (a) { return a || []; };
    switch (s.kind) {
      case "formula":
        if (!s.latex) return null;
        var f = el("div", { class: "nfig-formula" }); f.appendChild(math(s.latex, true));
        if (list(s.symbols).length) {
          var g = el("div", { class: "symbols" });
          s.symbols.forEach(function (sym, i) {
            var hex = SYMBOL_COLORS[i % SYMBOL_COLORS.length], m = math("\\color{" + hex + "}{" + sym.latex + "}");
            g.appendChild(m); g.appendChild(el("span", { class: "muted", text: sym.meaning }));
          });
          f.appendChild(g);
        }
        return f;
      case "graph": return list(s.plots).length ? graph(s) : null;
      case "map": return list(s.nodes).length > 1 ? conceptMap(s.nodes, s.links || []) : null;
      case "path": return list(s.stages).length ? lessonPath(s.stages) : null;
      case "steps": case "derive":
        if (!list(s.steps).length) return null;
        var ol = el("ol", { class: "steps" });
        s.steps.forEach(function (st) {
          var l = el("div", { class: "l" }); l.appendChild(math(st.latex));
          ol.appendChild(el("li", {}, [el("div", {}, [l, st.comment ? el("div", { class: "c", text: st.comment }) : null])]));
        });
        return ol;
      case "process":
        if (!list(s.stages).length) return null;
        return el("ol", { class: "nfig-process" + (s.isCycle ? " cycle" : "") }, s.stages.map(function (st) {
          return el("li", {}, [el("b", { text: st.title }), st.value ? el("span", { class: "v", text: st.value }) : null,
            st.detail ? el("small", { text: st.detail }) : null]);
        }));
      case "timeline":
        if (!list(s.events).length) return null;
        return el("ol", { class: "nfig-time" }, s.events.map(function (e) {
          return el("li", {}, [el("span", { class: "when", text: e.when }), el("b", { text: e.title }),
            e.detail ? el("small", { text: e.detail }) : null]);
        }));
      case "compare":
        var cols = list(s.compareColumns), rows = list(s.compareRows);
        if (!cols.length || !rows.length) return null;
        return el("div", { class: "cmp-wrap" }, [el("table", { class: "cmp" }, [
          el("thead", {}, [el("tr", {}, [el("th", { text: "" })].concat(cols.map(function (h) { return el("th", { text: h }); })))]),
          el("tbody", {}, rows.map(function (r) {
            return el("tr", {}, [el("td", { text: r.label })].concat(list(r.cells).map(function (c, j) {
              return el("td", { "data-col": cols[j] || "" }, [rich(c)]);
            })));
          }))
        ])]);
      case "causes":
        if (!list(s.causes).length && !list(s.effects).length) return null;
        var col = function (title, items) {
          return el("div", {}, [el("p", { class: "nfig-sub", text: title }),
            el("ul", { class: "pts" }, items.map(function (t) { return el("li", {}, [rich(t)]); }))]);
        };
        return el("div", { class: "nfig-causes" }, [col("Przyczyny", list(s.causes)), col("Skutki", list(s.effects))]);
      case "codeTrace":
        if (!s.code) return null;
        var pre = el("pre", { class: "nfig-code" }, [el("code", { text: s.code })]);
        return el("div", {}, [pre, list(s.trace).length ? el("ol", { class: "nfig-trace" }, s.trace.map(function (t) {
          return el("li", {}, [el("span", { class: "when", text: "linia " + t.line }), document.createTextNode(t.state)]);
        })) : null]);
      case "chart": return dataChart(s);
      case "model": return modelChart(s);
      case "tree": return classTree(s);
      default: return null;
    }
  }

  function noteFigure(s) {
    var drawing = s && figureDrawing(s);
    if (!drawing) return null;
    var word = FIGURE_WORD[s.kind] || "Rysunek";
    var label = el("p", { class: "nfig-label" }, [el("span", { class: "k", text: word }),
      s.heading ? document.createTextNode(" · " + s.heading) : null]);
    return el("figure", { class: "nfig", "aria-label": word + (s.heading ? ": " + s.heading : "") }, [label,
      el("div", { class: "nfig-body" }, [drawing]), s.text ? el("figcaption", {}, [rich(s.text)]) : null]);
  }

  // Tablica z zajęć (tylko w linku do przedmiotu, gdy autor ją dodał): obrazek na całą szerokość, stuknięcie powiększa.
  // Wymiary z danych rezerwują miejsce, więc strona nie skacze, gdy obrazek się wczyta.
  function boardFigure(b) {
    var label = b.title ? "Tablica: " + b.title : "Tablica z zajęć";
    var img = el("img", { src: b.url, alt: label, loading: "lazy", decoding: "async" });
    if (b.width > 0 && b.height > 0) { img.width = b.width; img.height = b.height; }
    var open = el("a", { class: "board-open", href: b.url, target: "_blank", rel: "noopener" }, [img]);
    open.addEventListener("click", function (e) { e.preventDefault(); zoomBoard(b, label, img); });
    // do wczytania w ramce jest „Wczytuję tablicę…” z połyskiem, wczytany obrazek wyłania się z niej (style.css),
    // a gdy się nie wczyta, prośba o odświeżenie
    var fig = el("figure", { class: "board" }, [open, el("figcaption", {}, [
      el("span", { class: "board-title", text: label }), el("span", { class: "board-hint", text: "Stuknij, żeby powiększyć" })])]);
    img.addEventListener("load", function () { fig.classList.add("ready"); });
    img.addEventListener("error", function () { fig.classList.add("failed"); });
    return fig;
  }

  // Powiększenie na cały ekran: tablica wyrasta z miniatury (motion.js), najpierw cała, a stuknięcie w nią pokazuje
  // pełną rozdzielczość tak, że stuknięte miejsce zostaje pod palcem (przewijanie w obie strony, na telefonie też
  // szczypanie). Esc albo „Zamknij” wraca do notatki, a tablica wraca na swoje miejsce w notatce.
  function zoomBoard(b, label, thumb) {
    var opener = document.activeElement, moving = !!(M && M.ok());
    var img = el("img", { src: b.url, alt: label });
    if (b.width > 0 && b.height > 0) { img.width = b.width; img.height = b.height; }
    var close = el("button", { class: "btn btn-light btn-sm zoom-close", type: "button", text: "Zamknij" });
    var hint = el("p", { class: "zoom-hint", "aria-hidden": "true", text: "Stuknij w tablicę, żeby powiększyć" });
    var bg = el("div", { class: "zoom-bg" });
    var box = el("div", { class: "zoom", role: "dialog", "aria-modal": "true", "aria-label": label }, [
      bg, el("div", { class: "zoom-in" }, [img]), close, hint]);
    var closing = false;
    function shut() {
      if (closing) return;
      closing = true;
      document.removeEventListener("keydown", onKey);
      function gone() {
        box.remove();
        if (thumb) thumb.style.visibility = "";
        document.documentElement.classList.remove("zoomed");
        if (opener && opener.focus) opener.focus({ preventScroll: true });
      }
      if (!moving) return gone();
      var home = thumb && thumb.getBoundingClientRect();
      M.fade(close, false, { duration: 140 });
      M.fade(hint, false, { duration: 140 });
      if (!box.classList.contains("full") && M.onScreen(home)) {
        thumb.style.visibility = "hidden";
        M.fade(bg, false, { duration: 360 });
        M.morphTo(img, home, { duration: 400 }).then(gone);
      } else {
        M.fade(box, false, { duration: 220 }).then(gone);
      }
    }
    function onKey(e) { if (e.key === "Escape") shut(); }
    img.addEventListener("click", function (e) {
      var before = img.getBoundingClientRect();
      var full = box.classList.toggle("full");
      hint.textContent = full ? "Stuknij, żeby zobaczyć całą tablicę" : "Stuknij w tablicę, żeby powiększyć";
      // w pełnej rozdzielczości stuknięte miejsce zostaje tam, gdzie był palec
      var now = img.getBoundingClientRect();
      if (full && before.width && before.height) {
        box.scrollLeft += now.left + (e.clientX - before.left) / before.width * now.width - e.clientX;
        box.scrollTop += now.top + (e.clientY - before.top) / before.height * now.height - e.clientY;
        now = img.getBoundingClientRect();
      }
      if (moving) M.morph(img, before, now, { duration: 460 });
    });
    close.addEventListener("click", shut);
    document.addEventListener("keydown", onKey);
    var from = thumb && thumb.getBoundingClientRect();
    document.documentElement.classList.add("zoomed");
    document.body.appendChild(box);
    close.focus({ preventScroll: true });
    if (!moving) return;
    M.fade(bg, true, { duration: 380 });
    if (M.onScreen(from)) {
      thumb.style.visibility = "hidden";
      M.morph(img, from, img.getBoundingClientRect(), { duration: 520 });
    } else {
      M.enter(img, { y: 16, scale: 0.97 });
    }
    M.fade(close, true, { delay: 180 });
    M.fade(hint, true, { delay: 300 });
  }

  // Link do EduNote w Mac App Store z kampanią (ct): „share” z przycisku pod notatką, „mail” z linku wysłanego sobie
  // na Maca. App Store Connect pokazuje pobrania z każdej kampanii. Ten sam identyfikator co w aplikacji
  // (ProAccess.appStoreURL) i na stronie głównej.
  var APP_STORE = "https://apps.apple.com/pl/app/id6824044215";

  function storeLink(campaign) {
    return APP_STORE + (APP_STORE.indexOf("?") < 0 ? "?" : "&") + "ct=" + campaign;
  }

  // Ostatni dzień, w którym link działa („15 marca 2027”); serwer trzyma chwilę wygaśnięcia, np. 16 marca o północy
  function lastDay(iso) {
    var end = new Date(new Date(iso).getTime() - 1000);
    return end.toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Warsaw" });
  }

  // KaTeX tylko przy notatkach ze wzorami (slajdy z wzorem, wykresem albo krokami), żeby pozostałe nie pobierały
  // niepotrzebnie ok. 300 KB. Leży na naszym serwerze (web/vendor, wersja w nazwie folderu), obok note.js, więc strona
  // nie łączy się z obcym CDN. Gdy się nie wczyta, wzór zostaje tekstem (math).
  var KATEX = new URL("vendor/katex-0.16.11/", (document.currentScript && document.currentScript.src) || location.href).href;

  function needsMath(c) {
    function mathy(s) { return s && (s.kind === "formula" || s.kind === "graph" || s.kind === "steps" || s.kind === "derive"); }
    return !!((c.visual && (c.visual.slides || []).some(mathy)) ||
      (c.figures || []).some(function (f) { return mathy(f && f.slide); }));
  }

  function loadMath() {
    return new Promise(function (resolve) {
      document.head.appendChild(el("link", { rel: "stylesheet", href: KATEX + "katex.min.css" }));
      var js = el("script", { src: KATEX + "katex.min.js" });
      js.onload = js.onerror = function () { resolve(); };
      document.head.appendChild(js);
    });
  }

  // odpowiedź porównana jak w aplikacji (folded): bez wielkości liter, polskich znaków i spacji na brzegach
  function fold(s) {
    return (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u0142\u0141]/g, "l").toLowerCase().trim();
  }

  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // Ostatni wynik quizu w tej przeglądarce (jak wynik fiszek w study.js): { v: 1, at, good, total }
  function quizResult(key, value) {
    try {
      if (value) { localStorage.setItem("edunote.quiz." + key, JSON.stringify(value)); return value; }
      var d = JSON.parse(localStorage.getItem("edunote.quiz." + key) || "null");
      return d && d.v === 1 ? d : null;
    } catch (e) { return null; }
  }

  // Quiz: odpowiedzi w nowej, losowej kolejności przy każdym podejściu (w danych dobra bywa zawsze pierwsza), obok
  // koloru ✓ i ✗, a po wyniku „Tylko błędne”, „Jeszcze raz” i dalsze kroki.
  // opts.key: pod jakim kluczem zapamiętać wynik całego quizu (kod notatki)
  // opts.after: zdanie pod wynikiem (na Macu zaproszenie do EduNote, gdzie indziej termin ważności linku)
  // opts.next: [[tekst, akcja]] – przyciski pod wynikiem, np. powtórka fiszek
  function quiz(items, opts) {
    var box = el("div", { class: "card quiz" });
    var last = opts.key && quizResult(opts.key);
    var sub = el("p", { class: "muted quiz-sub" });
    var retry = el("div", { class: "quiz-retry" });
    var section = el("section", { id: "quiz" }, [el("h2", { text: "Sprawdź się" }), sub, retry, box]);
    function header(list) {
      sub.textContent = list === items
        ? eduStudy.plural(items.length, "pytanie", "pytania", "pytań") + (last ? " · ostatnio " + last.good + " z " + last.total : " · wyjaśnienie po każdej odpowiedzi")
        : eduStudy.plural(list.length, "pytanie", "pytania", "pytań") + " · tylko błędne z poprzedniego podejścia";
      retry.innerHTML = "";
      var missed = list === items && last && last.wrong ? items.filter(function (q) { return last.wrong.indexOf(q.prompt) >= 0; }) : [];
      if (missed.length) retry.appendChild(button("Rozwiąż błędne z ostatniego razu (" + missed.length + ")", "btn btn-secondary", function () { again(missed); }));
    }

    function mark(b, ok) {
      b.classList.add(ok ? "right" : "wrong");
      b.appendChild(el("span", { class: "qmark", "aria-hidden": "true", text: ok ? "✓" : "✗" }));
      b.appendChild(el("span", { class: "sr", text: ok ? " (dobra odpowiedź)" : " (Twoja odpowiedź, zła)" }));
    }

    function round(list) {
      header(list);
      box.innerHTML = "";
      var answered = 0, wrong = [];
      var result = el("div", { class: "quiz-result hidden", role: "status" });
      list.forEach(function (q, qi) {
        var wrap = el("div", { class: "quiz-q" }, [el("p", { class: "quiz-prompt", text: (qi + 1) + ". " + eduStudy.tidy(q.prompt) })]);
        var options = el("div", { class: "quiz-options" });
        var why = el("p", { class: "muted quiz-why hidden", text: eduStudy.tidy(q.explanation || "") });
        shuffle(q.options || []).forEach(function (o) {
          var b = el("button", { class: "quiz-option", type: "button" }, [el("span", { text: eduStudy.tidy(o) })]);
          if (fold(o) === fold(q.answer)) b.dataset.right = "1";
          b.addEventListener("click", function () {
            if (wrap.dataset.answered) return;
            wrap.dataset.answered = "1";
            var ok = !!b.dataset.right;
            if (!ok) wrong.push(q);
            Array.prototype.forEach.call(options.children, function (x) {
              x.disabled = true;
              if (x.dataset.right) mark(x, true);
            });
            if (!ok) mark(b, false);
            // dobra odpowiedź lekko się nadyma, zła kręci głową, a wyjaśnienie rozwija się pod pytaniem
            if (M) { if (ok) M.pop(b); else M.shake(b); }
            if (q.explanation) { why.classList.remove("hidden"); if (M) M.expand(why); }
            if (++answered === list.length) score(list, wrong, result);
          });
          options.appendChild(b);
        });
        wrap.appendChild(options); wrap.appendChild(why); box.appendChild(wrap);
      });
      box.appendChild(result);
    }

    // nowe podejście od pierwszego pytania, bez płynnego przewijania; pytania wchodzą po kolei
    function again(list) {
      round(list);
      var html = document.documentElement;
      html.style.scrollBehavior = "auto";
      section.scrollIntoView({ block: "start" });
      html.style.scrollBehavior = "";
      if (M) M.stagger(box.children, { y: 10, step: 45, max: 5 });
    }

    function score(list, wrong, result) {
      var good = list.length - wrong.length;
      if (opts.key && list === items) {
        last = quizResult(opts.key, { v: 1, at: new Date().toISOString(), good: good, total: list.length,
          wrong: wrong.map(function (q) { return q.prompt; }) });
      }
      // wynik dochodzi do liczby (motion.js); czytnik ekranu dostaje od razu cały wynik
      var counter = el("span", { "aria-hidden": "true", text: good + " z " + list.length });
      result.appendChild(el("p", { class: "quiz-score num" }, [counter, el("span", { class: "sr", text: good + " z " + list.length })]));
      result.appendChild(el("p", { class: "muted", text: (wrong.length
        ? eduStudy.plural(wrong.length, "błąd", "błędy", "błędów") + ". Wyjaśnienia są pod pytaniami."
        : "Bez błędów.") + (opts.after ? " " + opts.after : "") }));
      var row = el("div", { class: "quiz-actions" });
      if (wrong.length) row.appendChild(button("Tylko błędne (" + wrong.length + ")", "btn btn-primary", function () { again(wrong); }));
      row.appendChild(button("Rozwiąż od nowa", wrong.length ? "btn btn-secondary" : "btn btn-primary", function () { again(items); }));
      (opts.next || []).forEach(function (n) { row.appendChild(button(n[0], "btn btn-ghost", n[1])); });
      result.appendChild(row);
      result.classList.remove("hidden");
      if (!M || !M.ok()) return;
      // wynik pod ostatnim pytaniem: gdy jest pod ekranem, strona płynnie zjeżdża tak, żeby było go widać
      var r = result.getBoundingClientRect(), over = r.bottom - window.innerHeight + 24;
      if (over > 0) window.scrollBy({ top: Math.max(0, Math.min(over, r.top - 150)), behavior: "smooth" });
      M.expand(result);
      M.count(counter, good, function (n) { return n + " z " + list.length; });
    }

    round(items);
    return section;
  }

  // Fiszki do nauki w przeglądarce: prawdziwe fiszki z aplikacji (pole `cards`), a w starych linkach bez nich pojęcia
  // (termin → definicja) i pytania do nauki (pytanie → odpowiedź). Definicja dłuższa niż 16 słów nie jest fiszką:
  // koleżanki Marcina dostawały całe akapity na tyle (17.11), taka definicja zostaje w „Pojęciach”.
  function cardsOf(c) {
    var out = [];
    (c.cards || []).forEach(function (k) { if (k.front && k.back) out.push({ front: k.front, back: k.back }); });
    if (out.length) return out;
    (c.concepts || []).forEach(function (k) {
      if (k.term && k.definition && k.definition.split(/\s+/).length <= 16) out.push({ front: k.term, back: k.definition });
    });
    (c.questions || []).forEach(function (q) { if (q.question && q.answer) out.push({ front: q.question, back: q.answer }); });
    return out;
  }

  // Quizlet i Anki przyjmują tekst: pojęcie, tabulator, definicja, każda fiszka w osobnej linii. Te same funkcje
  // ma strona przedmiotu dla fiszek z całego zakresu (eduNoteView.copyCards i downloadCards).
  function tsv(cards) {
    var clean = function (s) { return String(s).replace(/[\t\r\n]+/g, " ").trim(); };
    return cards.map(function (k) { return clean(k.front) + "\t" + clean(k.back); }).join("\n");
  }
  function copyCards(cards) {
    eduCopy(tsv(cards), "Fiszki do Quizleta", {
      hint: "W Quizlecie na komputerze: Utwórz zestaw → Importuj, wklej i zostaw „Tabulator” między pojęciem a definicją.",
      button: "Kopiuj fiszki", done: "Skopiowano fiszki. Wklej je w Quizlecie.", rows: 6
    });
  }
  // plik dla Anki (Plik → Importuj) i dla tych, którzy wolą wgrać plik do Quizleta; name: z czego są fiszki
  function downloadCards(cards, name) {
    var a = el("a", { href: URL.createObjectURL(new Blob([tsv(cards)], { type: "text/plain;charset=utf-8" })),
      download: "fiszki-" + (fold(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "edunote") + ".txt" });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // Tekst z indeksami: znaki indeksu dolnego i górnego (yₜ₋₁, x²) jako <sub>/<sup> ze zwykłymi literami, a litera
  // z kreską lub daszkiem (x̄, ŷ) jako span. Na części telefonów te znaki Unicode wychodziły jako kwadraty.
  var SUB = "₀₁₂₃₄₅₆₇₈₉₋₊ᵢⱼₙₜₖₑᵤₓₒₐᵣₘₚₛ", SUB_TO = "0123456789−+ijntkeuxoarmps";
  var SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺ⁿ", SUP_TO = "0123456789−+n";
  function rich(text) {
    var span = el("span"), t = eduStudy.tidy(String(text)).normalize("NFD"), buf = "", i = 0;
    function flush() { if (buf) { span.appendChild(document.createTextNode(buf.normalize("NFC"))); buf = ""; } }
    while (i < t.length) {
      var ch = t[i], kind = SUB.indexOf(ch) >= 0 ? "sub" : SUP.indexOf(ch) >= 0 ? "sup" : "";
      if (kind) {
        var from = kind === "sub" ? SUB : SUP, to = kind === "sub" ? SUB_TO : SUP_TO, run = "";
        while (i < t.length && from.indexOf(t[i]) >= 0) { run += to[from.indexOf(t[i])]; i++; }
        flush(); span.appendChild(el(kind, { text: run })); continue;
      }
      if ((t[i + 1] === "\u0304" || t[i + 1] === "\u0302") && /[A-Za-z]/.test(ch)) {
        flush(); span.appendChild(el("span", { class: t[i + 1] === "\u0304" ? "ov" : "hat", text: ch })); i += 2; continue;
      }
      buf += ch; i++;
    }
    flush();
    return span;
  }

  // Bloki „Autora” (notatki szyte na przedmiot, etap 2; te same zasady co SectionMarkup.swift): „Blok: rodzaj [podtyp]
  // – tytuł” z wierszami „| …”, „Kod: język” z liniami „> ”, „Cytat:”, „Zapamiętaj:”, „Liczba: wartość – zdanie”.
  // Zepsuty blok spada do zwykłej tabeli, a gdy i ta się nie składa, do akapitów: nic z treści nie znika.
  var BLOCKS = [
    { key: "karta", word: "Karta", max: 6 }, { key: "oś czasu", word: "Oś czasu", max: 10 },
    { key: "dwie strony", word: "Dwie strony", max: 7 }, { key: "macierz", word: "Macierz", max: 5 },
    { key: "konto", word: "Konto", max: 9 }, { key: "dekret", word: "Dekret", max: 8 },
    { key: "słówka", word: "Słówka", max: 10 }, { key: "kroki", word: "Kroki", max: 8 }
  ];
  function rowCells(line) {
    var cells = line.replace(/^\|/, "").replace(/\|$/, "").split("|").map(function (x) { return x.trim(); });
    return cells.every(function (x) { return /^:?-{2,}:?$/.test(x); }) ? [] : cells;
  }
  function nonEmpty(list) { return list.filter(function (x) { return x; }); }
  // wiersze pasują do rodzaju bloku (nadmiar ucięty); null, gdy blok się nie składa
  function blockRows(kind, title, rows) {
    var k = kind.key, axes, fields, ok;
    if (k === "karta" || k === "oś czasu") {
      rows = rows.filter(function (r) { return r.length >= 2 && r[0] && (k === "karta" || r[0].length <= 24); })
        .map(function (r) { return [r[0], nonEmpty(r.slice(1)).join(" · ")]; });
      if (rows.length < 2) return null;
    } else if (k === "dwie strony") {
      if (rows.length < 2 || !rows.every(function (r) { return r.length === 2; }) || !rows[0][0] || !rows[0][1]) return null;
    } else if (k === "macierz") {
      axes = rows.filter(function (r) { return r.length === 3 && fold(r[0]) === "osie"; })[0];
      fields = rows.filter(function (r) { return r.length >= 2 && r[0] && fold(r[0]) !== "osie"; })
        .map(function (r) { return [r[0], r.slice(1).join("; ")]; });
      if (fields.length !== 4) return null;
      rows = (axes ? [axes] : []).concat(fields);
    } else if (k === "konto") {
      ok = [];
      rows.forEach(function (r) {
        var side = fold(r[0] || "");
        if ((side === "wn" || side === "ma") && r.length === 3 && r[2]) ok.push([side === "wn" ? "Wn" : "Ma", r[1], r[2]]);
        else if (side === "saldo" && r.length >= 2) ok.push(["Saldo", r.slice(1).join(" ")]);
      });
      if (!title || !ok.some(function (r) { return r.length === 3; })) return null;
      rows = ok;
    } else if (k === "dekret") {
      rows = rows.filter(function (r) { return fold(r[0] || "").indexOf("operacja") !== 0; });
      if (!rows.length || !rows.every(function (r) { return r.length === 4; })) return null;
    } else if (k === "słówka") {
      rows = rows.filter(function (r) { return r.length >= 2 && r[0]; }).map(function (r) { return r.slice(0, 3); });
      if (rows.length < 2) return null;
    } else if (k === "kroki") {
      rows = rows.map(function (r) { return [nonEmpty(r).join(" · ")]; }).filter(function (r) { return r[0]; });
      if (rows.length < 2) return null;
    }
    return rows.slice(0, kind.max);
  }
  // „karta kazus – Sprzedaż roweru”: {kind, label, title, rows} albo {fallback: [węzły]}
  function parseBlock(head, raw) {
    var rows = raw.filter(function (r) { return r.length && r.some(function (x) { return x; }); });
    var m = head.match(/^(.*?)\s+[–—-]\s+(.*)$/), kindText = (m ? m[1] : head).trim(), title = m && m[2].trim() || null;
    var f = fold(kindText), kind = BLOCKS.filter(function (b) { return f === fold(b.key) || f.indexOf(fold(b.key) + " ") === 0; })[0];
    if (kind) {
      var rest = kindText.slice(kind.key.length).trim(), ok = blockRows(kind, title, rows);
      if (ok) return { kind: kind, label: rest ? rest[0].toUpperCase() + rest.slice(1) : null, title: title, rows: ok };
    }
    var out = [];
    if (title) out.push(el("p", {}, [rich(title)]));
    var cols = rows.length ? rows[0].length : 0;
    if (rows.length >= 2 && cols >= 2 && rows.every(function (r) { return r.length === cols; })) out.push(table(rows));
    else rows.forEach(function (r) { out.push(el("p", {}, [rich(nonEmpty(r).join(" · "))])); });
    return { fallback: out };
  }
  function table(rows) {
    var head = rows[0];
    return el("div", { class: "cmp-wrap" }, [el("table", { class: "cmp" }, [
      el("thead", {}, [el("tr", {}, head.map(function (h) { return el("th", { text: h }); }))]),
      el("tbody", {}, rows.slice(1).map(function (r) {
        return el("tr", {}, r.map(function (c, j) { return el("td", j ? { "data-col": head[j] } : {}, [rich(c)]); }));
      }))
    ])]);
  }
  function blockLabel(word, title) {
    return el("p", { class: "nblk-label" }, [el("span", { class: "k", text: word }), title ? document.createTextNode(" · " + title) : null]);
  }
  function blockBox(cls, word, title, children) {
    return el("div", { class: "nblk " + cls }, [blockLabel(word, title)].concat(children));
  }
  // jeden blok jako węzeł strony
  function blockView(b) {
    var k = b.kind.key, word = b.label || b.kind.word;
    if (k === "karta") {
      return blockBox("nblk-card", word, b.title, [el("dl", {}, b.rows.map(function (r) {
        return el("div", {}, [el("dt", { text: r[0] }), el("dd", {}, [rich(r[1])])]);
      }))]);
    }
    if (k === "oś czasu") {
      return blockBox("nblk-time", word, b.title, [el("ol", {}, b.rows.map(function (r) {
        return el("li", {}, [el("b", { text: r[0] }), el("span", {}, [rich(r[1])])]);
      }))]);
    }
    if (k === "dwie strony") {
      var bad = /^(źle|zle|błędnie|bledni)/i.test(b.rows[0][0]);
      return blockBox("nblk-two", word, b.title, [el("div", { class: "nblk-two-grid" }, [0, 1].map(function (j) {
        return el("div", { class: j === 0 && bad ? "bad" : "" }, [el("p", { class: "side", text: b.rows[0][j] })]
          .concat(b.rows.slice(1).map(function (r) { return r[j] ? el("p", {}, [rich(r[j])]) : null; })));
      }))]);
    }
    if (k === "macierz") {
      var axes = b.rows[0].length === 3 ? b.rows[0] : null, fields = axes ? b.rows.slice(1) : b.rows;
      var grid = el("div", { class: "nblk-matrix" }, fields.map(function (f) {
        return el("div", {}, [el("p", { class: "f", text: f[0] }), el("ul", {}, f[1].split(";").map(function (x) { return x.trim(); })
          .filter(function (x) { return x; }).slice(0, 3).map(function (x) { return el("li", {}, [rich(x)]); }))]);
      }));
      return blockBox("nblk-mx", word, b.title, [axes ? el("p", { class: "nblk-axes", text: axes[1] + " · " + axes[2] }) : null, grid]);
    }
    if (k === "dekret") {
      return blockBox("nblk-grid", word, b.title, [table([["Operacja", "Wn", "Ma", "Kwota"]].concat(b.rows))]);
    }
    if (k === "słówka") {
      var cols = Math.max.apply(null, b.rows.map(function (r) { return r.length; }));
      var head = ["Słowo", "Znaczenie", "Przykład"].slice(0, cols);
      return blockBox("nblk-grid", word, b.title, [table([head].concat(b.rows.map(function (r) {
        while (r.length < cols) r = r.concat([""]);
        return r;
      })))]);
    }
    if (k === "kroki") {
      return blockBox("nblk-steps", word, b.title, [el("ol", {}, b.rows.map(function (r) { return el("li", {}, [rich(r[0])]); }))]);
    }
    return null;
  }
  // konta teowe obok siebie
  function accountsView(list) {
    return el("div", { class: "nblk nblk-acc" }, [blockLabel(list.length > 1 ? "Konta" : "Konto", null),
      el("div", { class: "nblk-acc-grid" }, list.map(function (b) {
        var side = function (s) {
          return el("ul", {}, b.rows.filter(function (r) { return r[0] === s; }).map(function (r) {
            return el("li", { class: /^\(/.test(r[1]) ? "op" : "" }, [el("span", { text: r[1] }), el("b", { text: r[2] })]);
          }));
        };
        var saldo = b.rows.filter(function (r) { return r[0] === "Saldo"; })[0];
        return el("div", { class: "t" }, [el("p", { class: "t-title", text: b.title }),
          el("div", { class: "t-sides" }, [el("div", {}, [el("p", { class: "s", text: "Wn" }), side("Wn")]),
            el("div", {}, [el("p", { class: "s", text: "Ma" }), side("Ma")])]),
          saldo ? el("p", { class: "t-saldo", text: saldo[1] }) : null]);
      }))]);
  }
  var CODE_WORDS = /\b(def|return|if|else|elif|while|for|in|import|from|class|function|var|let|const|public|private|static|void|int|new|select|from|where|join|insert|update|delete|true|false|null|none|True|False|None)\b/g;
  function codeView(language, lines) {
    var pre = el("pre", { class: "nblk-code" }), code = el("code");
    lines.forEach(function (l, n) {
      var last = 0, m;
      CODE_WORDS.lastIndex = 0;
      while ((m = CODE_WORDS.exec(l))) {
        code.appendChild(document.createTextNode(l.slice(last, m.index)));
        code.appendChild(el("b", { text: m[0] }));
        last = m.index + m[0].length;
      }
      code.appendChild(document.createTextNode(l.slice(last) + (n < lines.length - 1 ? "\n" : "")));
    });
    pre.appendChild(code);
    return blockBox("nblk-kod", "Kod", language || null, [pre]);
  }

  // Sekcja z liniami z prefiksem (docs/notatki-jakosc-projekt.md, 2.2): „- ” lista, „Wzór:”, „gdzie:”, „Przykład:” z
  // „Dane/Obliczenie/Wynik:”, „Uwaga:”, „| ” tabela. Bez prefiksów wychodzą same akapity, jak w starych notatkach.
  function markup(body) {
    var out = [], accounts = [], lines = String(body || "").split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean), i = 0;
    function pref(line, names) {
      var m = line.match(/^([A-Za-zÀ-ž]+)\s*:\s*(.*)$/);
      if (!m) return null;
      var k = fold(m[1]);
      return names.indexOf(k) >= 0 ? { key: k, rest: m[2] } : null;
    }
    // konta teowe jedno po drugim w jedną grupę (obok siebie na ekranie)
    function push(node) {
      if (accounts.length) { out.push(accountsView(accounts)); accounts = []; }
      if (node) out.push(node);
    }
    function bad(f) { return /\\|_\{|\^\{|\$/.test(f) || (f.match(/[([{]/g) || []).length !== (f.match(/[)\]}]/g) || []).length; }
    while (i < lines.length) {
      var line = lines[i], p;
      if (/^[-•–*]\s+/.test(line)) {
        var items = [];
        while (i < lines.length && /^[-•–*]\s+/.test(lines[i])) { items.push(lines[i].replace(/^[-•–*]\s+/, "")); i++; }
        if (items.length === 1) { push(el("p", {}, [rich(items[0])])); continue; }
        push(el("ul", { class: "pts" }, items.map(function (t) { return el("li", {}, [rich(t)]); })));
        continue;
      }
      if ((p = pref(line, ["blok"]))) {
        i++;
        var braw = [];
        while (i < lines.length && /^\|/.test(lines[i])) { braw.push(rowCells(lines[i])); i++; }
        var b = parseBlock(p.rest, braw);
        if (b.fallback) { b.fallback.forEach(push); continue; }
        if (b.kind.key === "konto") { accounts.push(b); continue; }
        push(blockView(b));
        continue;
      }
      if ((p = pref(line, ["kod"]))) {
        var code = [];
        i++;
        while (i < lines.length && /^>/.test(lines[i])) { code.push(lines[i].slice(1).replace(/^ /, "")); i++; }
        // bez linii kodu to zwykłe zdanie („Kod: …” w starej notatce)
        push(code.length ? codeView(p.rest, code.slice(0, 30)) : el("p", {}, [rich(line)]));
        continue;
      }
      if ((p = pref(line, ["cytat"])) && p.rest) {
        var q = p.rest.match(/^[„"“](.+?)[”"“]\s*(?:\((.+)\))?\.?$/);
        push(el("blockquote", { class: "nblk-quote" }, [el("p", {}, [rich(q ? q[1].trim() : p.rest)]),
          q && q[2] && q[2].trim() ? el("cite", { text: q[2].trim() }) : null]));
        i++;
        continue;
      }
      if ((p = pref(line, ["zapamietaj"])) && p.rest) {
        push(el("div", { class: "nblk-remember" }, [el("p", { class: "nblk-label" }, [el("span", { class: "k", text: "Zapamiętaj" })]),
          el("p", {}, [rich(p.rest)])]));
        i++;
        continue;
      }
      if ((p = pref(line, ["liczba"]))) {
        var nm = p.rest.match(/^(.*?)\s+[–—-]\s+(.*)$/), value = nm && nm[1].trim(), said = nm && nm[2].trim();
        // liczba z cyfrą (najwyżej 24 znaki) albo złożoność („O(log n)”)
        if (nm && said && value.length <= 24 && (/\d/.test(value) || /^[OΘΩ]\(.+\)$/.test(value))) {
          push(el("div", { class: "nblk-number" }, [blockLabel("Liczba"), el("b", { text: value }), el("p", {}, [rich(said)])]));
        } else push(el("p", {}, [rich(line)]));
        i++;
        continue;
      }
      if (/^\|/.test(line)) {
        var rows = [];
        while (i < lines.length && /^\|/.test(lines[i])) {
          var cells = lines[i].replace(/^\||\|$/g, "").split("|").map(function (x) { return x.trim(); });
          if (!cells.every(function (x) { return /^:?-{2,}:?$/.test(x); })) rows.push(cells);
          i++;
        }
        var cols = rows.length ? rows[0].length : 0;
        if (rows.length < 2 || cols < 2 || rows.some(function (r) { return r.length !== cols; })) {
          rows.forEach(function (r) { push(el("p", { text: r.join(" · ") })); });
          continue;
        }
        var head = rows[0];
        push(el("div", { class: "cmp-wrap" }, [el("table", { class: "cmp" }, [
          el("thead", {}, [el("tr", {}, head.map(function (h) { return el("th", { text: h }); }))]),
          el("tbody", {}, rows.slice(1).map(function (r) {
            return el("tr", {}, r.map(function (c, j) { return el("td", j ? { "data-col": head[j] } : {}, [rich(c)]); }));
          }))
        ])]));
        continue;
      }
      if ((p = pref(line, ["wzor"]))) {
        i++;
        if (bad(p.rest)) { push(el("p", {}, [rich(p.rest)])); continue; }
        var eq = p.rest.split(" = "), box = el("div", { class: "fx" });
        // „nazwa = wyrażenie”: nazwa słowami nad wzorem, gdy to słowa, a nie symbol
        if (eq.length > 1 && /[a-ząćęłńóśźż]{3,}\s/i.test(eq[0])) {
          box.appendChild(el("p", { class: "fx-name", text: eq[0] }));
          box.appendChild(el("p", { class: "fx-expr" }, [rich(eq.slice(1).join(" = "))]));
        } else box.appendChild(el("p", { class: "fx-expr" }, [rich(p.rest)]));
        if (i < lines.length && (p = pref(lines[i], ["gdzie"]))) { box.appendChild(el("p", { class: "fx-where" }, [rich("gdzie: " + p.rest)])); i++; }
        push(box);
        continue;
      }
      if ((p = pref(line, ["przyklad", "dane", "obliczenie", "wynik"]))) {
        var ex = el("div", { class: "ex" }, [el("p", { class: "ex-label", text: "Przykład" })]), dl = el("dl", { class: "ex-rows" });
        if (p.key === "przyklad") { ex.appendChild(el("p", { class: "ex-text" }, [rich(p.rest)])); i++; }
        var LABEL = { dane: "Dane", obliczenie: "Obliczenie", wynik: "Wynik" };
        while (i < lines.length && (p = pref(lines[i], ["dane", "obliczenie", "wynik"]))) {
          dl.appendChild(el("div", { class: p.key === "wynik" ? "res" : "" }, [el("dt", { text: LABEL[p.key] }), el("dd", {}, [rich(p.rest)])]));
          i++;
        }
        if (dl.childNodes.length) ex.appendChild(dl);
        push(ex);
        continue;
      }
      if ((p = pref(line, ["uwaga"]))) {
        push(el("p", { class: "warn" }, [el("strong", { text: "Uwaga: " }), rich(p.rest)]));
        i++;
        continue;
      }
      push(el("p", {}, [rich(line)]));
      i++;
    }
    return out;
  }

  // Treść notatki jak w aplikacji: działy, własne dopiski, tablice, wyjaśnienie wizualne, pojęcia na kartach, „Może być
  // na kolokwium”, zadania i pytania, zadanie domowe. „W skrócie” każda strona stawia sama. Pojęcia i pytania są
  // zwinięte: rozwinięte wydłużały notatkę na telefonie o kilka ekranów, a gdy fiszki powstają z nich samych
  // (aplikacja nie wysłała własnych), te same definicje i zadania są w zakładce Fiszki.
  // opts.sample: przykładowa notatka (inny dopisek pod „Może być na kolokwium”)
  function noteBody(c, opts) {
    opts = opts || {};
    var out = [], cards = cardsOf(c), fromNote = !(c.cards || []).some(function (k) { return k.front && k.back; });
    function folded(title, meta, children) {
      return el("section", { class: "section" }, [el("details", { class: "fold" }, [
        el("summary", {}, [el("span", { class: "fold-title", text: title }),
          el("span", { class: "fold-meta", text: meta + (fromNote && cards.length ? " · są też w fiszkach" : "") })])
      ].concat(children))]);
    }
    // „Najważniejsze” z nowych notatek (keyPoints); stare notatki mają tylko streszczenie, które stawia sama strona
    if (c.keyPoints && c.keyPoints.length) {
      out.push(el("section", { class: "brief key-brief" }, [el("p", { class: "brief-label", text: "Najważniejsze" }),
        el("ol", { class: "key" }, c.keyPoints.map(function (t) { return el("li", {}, [rich(t)]); }))]));
    }
    var sections = (c.sections || []).filter(function (s) { return s.heading || s.body; });
    var base = "s" + Math.random().toString(36).slice(2, 6);
    // spis sekcji od czterech: na telefonie notatka ma kilka ekranów
    if (sections.length >= 4) {
      out.push(el("nav", { class: "toc", "aria-label": "Sekcje notatki" }, sections.map(function (s, i) {
        var a = el("a", { href: "#" + base + (i + 1), text: s.heading || "Sekcja " + (i + 1) });
        // przewijamy na miejscu, bez zmiany adresu: po „#” siedzi kod notatki, a nowy „#s…” gubił notatkę (strona błędu)
        a.addEventListener("click", function (e) {
          var target = document.getElementById(base + (i + 1));
          if (!target) return;
          e.preventDefault();
          target.scrollIntoView({ block: "start" });
        });
        return a;
      })));
    }
    // rysunki sekcji po numerze sekcji z aplikacji (liczonym przed odfiltrowaniem pustych)
    var figs = {};
    (c.figures || []).forEach(function (f) { if (f && f.slide && !(f.section in figs)) figs[f.section] = f.slide; });
    var all = c.sections || [];
    sections.forEach(function (s, i) {
      var h = el("h2", { id: base + (i + 1) }, [el("span", { class: "sec-no", text: ("0" + (i + 1)).slice(-2) }), document.createTextNode(s.heading)]);
      var body = markup(s.body), fig = noteFigure(figs[all.indexOf(s)]);
      // jak w aplikacji: pod pierwszym akapitem (albo pierwszym elementem) sekcji
      if (fig) body.splice(Math.min(1, body.length), 0, fig);
      out.push(el("section", { class: "section" }, [h].concat(body)));
    });
    (c.notes || []).forEach(function (t) {
      out.push(el("p", { class: "warn" }, [el("strong", { text: "Poprawione w notatce: " }), rich(t)]));
    });
    (c.own || []).forEach(function (t) { out.push(el("p", { class: "own", text: t })); });
    (c.boards || []).forEach(function (b) { if (b && b.url) out.push(boardFigure(b)); });
    if (c.visual && c.visual.slides && c.visual.slides.length) out.push(visual(c.visual));
    if (c.concepts && c.concepts.length) {
      // lista definicji, kluczowe najpierw; definicja w kolorze tekstu, bo to treść do nauki
      var list = c.concepts.filter(function (k) { return k.important; }).concat(c.concepts.filter(function (k) { return !k.important; }));
      var dl = el("dl", { class: "terms" });
      list.forEach(function (k) {
        dl.appendChild(el("div", {}, [
          el("dt", {}, [document.createTextNode(k.term), k.important ? el("span", { class: "key-chip", text: "kluczowe" }) : null]),
          el("dd", {}, [rich(k.definition)]),
          k.formula ? el("dd", { class: "fx-inline" }, [rich(k.formula)]) : null
        ]));
      });
      if (list.length <= 8) {
        out.push(el("section", { class: "section" }, [el("h2", { text: "Pojęcia" }), dl]));
      } else {
        out.push(folded("Pojęcia", eduStudy.plural(list.length, "definicja", "definicje", "definicji"), [dl]));
      }
    }
    if (c.exam && c.exam.length) {
      var ul = el("ul", { class: "plain" });
      c.exam.forEach(function (t) { ul.appendChild(el("li", { text: t })); });
      // to wybór AI z wykładu, a nie lista od prowadzącego, więc „może być”, z odesłaniem do sylabusu
      out.push(el("section", { class: "exam" }, [el("p", { class: "exam-label", text: "Może być na kolokwium" }), ul,
        el("p", { class: "exam-hint", text: opts.sample ? "W prawdziwej notatce AI wybiera to z treści zajęć. Zakres zawsze sprawdź w sylabusie."
          : "Wybrane przez AI z treści zajęć. Zakres sprawdź w sylabusie." })]));
    }
    if (c.questions && c.questions.length) {
      var qs = el("div", { class: "questions" });
      c.questions.forEach(function (q) {
        qs.appendChild(el("details", { class: "q" }, [el("summary", { text: eduStudy.tidy(q.question) }), el("p", { text: eduStudy.tidy(q.answer) })]));
      });
      out.push(folded("Zadania i pytania do nauki", eduStudy.plural(c.questions.length, "pytanie", "pytania", "pytań") + " z odpowiedziami",
        [el("p", { class: "muted small", text: "Najpierw spróbuj rozwiązać, potem rozwiń odpowiedź." }), qs]));
    }
    if (c.homework && c.homework.length) {
      var hw = el("ul", { class: "plain" });
      c.homework.forEach(function (t) { hw.appendChild(el("li", { text: t })); });
      out.push(el("section", { class: "section" }, [el("h2", { text: "Zadanie domowe" }), hw]));
    }
    return out;
  }

  function button(text, cls, action) {
    var b = el("button", { class: cls, type: "button", text: text });
    b.addEventListener("click", action);
    return b;
  }

  function $(id) { return document.getElementById(id); }

  // ikona z zestawu w n/index.html przed tekstem przycisku
  function withIcon(node, id) {
    var ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), use = document.createElementNS(ns, "use");
    svg.setAttribute("aria-hidden", "true");
    use.setAttribute("href", "#" + id);
    svg.appendChild(use);
    node.insertBefore(svg, node.firstChild);
    return node;
  }

  function render(data) {
    var c = data.content || {};
    var title = data.topic || data.subject || "Notatka z zajęć";
    var label = data.topic && data.subject ? data.subject + ": " + data.topic : title;
    var mac = eduPlatform() === "mac";
    // notatkę z linku przedmiotu (KOD-klucz) da się otworzyć tylko przez „#”; zwykłą wysyłamy krótkim adresem z podglądem
    var url = /-/.test(code) ? location.origin + location.pathname + "#" + code : location.origin + "/n/" + code;
    // dokładna data zamiast „do końca sesji”
    var until = data.expires_at ? "Link działa do " + lastDay(data.expires_at) + "." : "";
    var cards = cardsOf(c), hasQuiz = !!(c.quiz && c.quiz.length);
    var what = [cards.length ? eduStudy.plural(cards.length, "fiszka", "fiszki", "fiszek") : "", hasQuiz ? "quiz" : ""]
      .filter(Boolean).join(" i ");
    document.title = title + " · EduNote";

    // nagłówek jak w aplikacji: przedmiot z kropką i data, temat, oznaczenie treści z AI (AI Act, art. 50) przy każdej
    // notatce, którą pisało AI, a nie tylko autor; minuty to długość nagrania (starsze linki nie mają tych pól)
    // Przy przykładzie AI oznacza już żółty baner, więc bez drugiej etykiety pod tytułem i trzeciej w stopce.
    // W stopce zamiast tego, gdzie zgłosić błąd (prawdziwe notatki mają tam „Zgłoś treść”).
    if (data.sample) {
      $("sample").classList.remove("hidden");
      var origin = $("origin");
      origin.textContent = "Widzisz błąd w przykładzie? ";
      origin.appendChild(el("a", { href: "mailto:marcin@rozycki.pro?subject=" + encodeURIComponent("Błąd w przykładowej notatce"),
        text: "Napisz do autora EduNote" }));
    }
    // gdzie jesteś: biblioteka, a w notatce z linku do przedmiotu także przedmiot (powrót do listy zajęć);
    // w nagłówku notatki z przedmiotu „Wykład 5 · 12 listopada”
    var crumbs = $("crumbs");
    if (data.sample) {
      crumbs.classList.add("hidden");
    } else if (data.inSubject) {
      crumbs.appendChild(el("span", { class: "sep", "aria-hidden": "true", text: "›" }));
      crumbs.appendChild(el("a", { href: "../p/#" + data.inSubject.code + "/" + data.inSubject.tab, text: data.subject || "Przedmiot" }));
    }
    remember(data);
    $("subject").textContent = [data.inSubject ? data.inSubject.label : data.subject,
      data.sample ? "przykład" : shortDate(data.lesson_date)].filter(Boolean).join(" · ");
    $("topic").textContent = title;
    var ai = c.fromRecording || c.summary || (c.sections && c.sections.length) || (c.concepts && c.concepts.length) || c.visual;
    if (ai && !data.sample) {
      $("ai-text").textContent = (c.fromRecording
        ? "Notatka z AI z " + (c.minutes > 0 ? (c.minutes === 1 ? "1 minuty" : c.minutes + " minut") + " zajęć" : "zajęć") + " w EduNote na Macu"
        : "Notatka przygotowana z pomocą AI") + " · może zawierać błędy";
    } else {
      $("ai-note").classList.add("hidden");
    }

    // Podgląd linku na czacie jest taki sam dla każdej notatki, więc temat i zawartość niesie tekst wiadomości,
    // razem z uczciwym dopiskiem, że to nieoficjalna notatka z AI (żeby nikt nie wziął jej za materiał prowadzącego)
    function shareNote() {
      eduShare(data.sample
        ? title + " (" + (data.subject || "").toLowerCase() + "): " + what + ", ok. " + eduStudy.minutes(cards) + " min. "
          + "To przykład z EduNote, nie nasz wykład. Działa w przeglądarce, bez logowania:"
        : label + (what ? " · " + what : "") + ". Nieoficjalna notatka z AI, sprawdźcie z wykładem. Działa w przeglądarce, bez logowania:",
        url, "Wyślij na grupę roku");
    }
    var share = $("share-top");
    withIcon(share, "i-share").addEventListener("click", shareNote);
    share.classList.remove("hidden");

    // Zakładki jak przełącznik w aplikacji: Notatka, Fiszki, Quiz. Adres się nie zmienia, bo po „#” stoi kod notatki.
    // Pigułka pod wybraną zakładką przesuwa się do nowej, a nowa zakładka wsuwa się z boku, z którego przyszła.
    var tabs = $("tabs"), panels = { note: $("panel-note"), cards: $("panel-cards"), quiz: $("panel-quiz") }, buttons = {};
    var current = "note", order = ["note", "cards", "quiz"], place = null;
    function tab(id, text, count) {
      var b = el("button", { type: "button", role: "tab", id: "tab-" + id, "aria-controls": "panel-" + id, "aria-selected": "false" },
        [document.createTextNode(text), count ? el("span", { class: "count num", text: String(count) }) : null]);
      b.addEventListener("click", function () { show(id, true); });
      buttons[id] = b;
      tabs.appendChild(b);
    }
    // po przełączeniu treść zaczyna się tuż pod zakładkami, także gdy notatka była przewinięta w dół
    function show(id, byUser) {
      var dir = order.indexOf(id) - order.indexOf(current);
      current = id;
      Object.keys(buttons).forEach(function (k) {
        buttons[k].setAttribute("aria-selected", String(k === id));
        panels[k].hidden = k !== id;
      });
      if (place) place(!!byUser);
      var name = { cards: "fiszki", quiz: "quiz" }[id];
      try { history.replaceState(null, "", pathCode ? location.pathname + (name ? "#" + name : "") : "#" + code + (name ? "/" + name : "")); } catch (e) {}
      if (id === "cards" && !panels.cards.firstChild) studyIntro();
      var top = $("tabs-anchor").getBoundingClientRect().top + window.scrollY - document.querySelector(".bar").offsetHeight;
      if (window.scrollY > top) window.scrollTo(0, top);
      if (byUser && dir && M) M.swap(panels[id], dir > 0 ? 1 : -1);
    }
    tab("note", "Notatka");
    if (cards.length) tab("cards", "Fiszki", cards.length);
    // przy zakładce Fiszki: ile fiszek czeka na powtórkę (z ostatniego razu w tej przeglądarce)
    function due() {
      if (!buttons.cards) return;
      var count = buttons.cards.querySelector(".count"), p = eduStudy.progress(code, cards);
      count.classList.toggle("due", !!(p && p.hard.length));
      count.textContent = p && p.hard.length ? p.hard.length + " do powtórki" : String(cards.length);
    }
    due();
    if (hasQuiz) tab("quiz", "Quiz", c.quiz.length);
    buttons.note.setAttribute("aria-selected", "true");
    if (cards.length || hasQuiz) tabs.classList.remove("hidden");

    // Fiszki: krótki wstęp z ostatnim wynikiem, a nauka toczy się w tej samej zakładce. animate: po „Zakończ”
    // wstęp wraca płynnie (przy przełączeniu zakładki wsuwa się cała zakładka).
    function studyIntro(animate) {
      var p = eduStudy.progress(code, cards), resume = p && p.rest.length, again = p && !resume && p.hard.length;
      var intro = el("div", { class: "study-intro" }, [
        el("p", { class: "eyebrow", text: !p ? what + " · ok. " + eduStudy.minutes(cards) + " min · bez logowania"
          : resume ? "Przerobione " + p.seen + " z " + p.total + " fiszek"
          : "Ostatnio " + p.ok + " z " + p.total + " za pierwszym razem" + (p.fixed ? " · " + p.fixed + " powtórzone" : "") }),
        el("h2", { text: !p ? "Przepytaj się z tej notatki" : resume ? "Dokończ fiszki" : "Fiszki z tej notatki" }),
        el("p", { class: "muted", text: "Najpierw spróbuj sobie przypomnieć odpowiedź, potem ją odkryj i oceń się. "
          + "Fiszki, których nie pamiętasz, wracają na koniec. Zadania liczysz na kartce." })
      ]);
      // po powrocie najpierw dokończenie przerwanej nauki albo powtórka tego, czego ostatnio nie było
      if (resume) intro.appendChild(button("Kontynuuj (zostało " + p.rest.length + ")", "btn btn-primary btn-lg", function () { learn(p.rest, "resume"); }));
      else if (again) intro.appendChild(button("Powtórz trudne (" + p.hard.length + ")", "btn btn-primary btn-lg", function () { learn(p.hard, "hard"); }));
      intro.appendChild(button(p ? "Od początku" : "Zacznij", p && (resume || again) ? "btn btn-secondary btn-lg" : "btn btn-primary btn-lg",
        function () { learn(); }));
      due();
      // wynik zostaje w przeglądarce, a przeglądarka w Messengerze czy Instagramie potrafi go zgubić
      if (/FBAN|FBAV|FB_IAB|Messenger|Instagram/i.test(navigator.userAgent)) {
        intro.appendChild(el("p", { class: "muted small", text: "Otwierasz w Messengerze? Wybierz „Otwórz w przeglądarce”, żeby wynik się zapisał." }));
      }
      intro.appendChild(el("p", { class: "export" }, [
        button("Kopiuj do Quizleta", "link", function () { copyCards(cards); }),
        button("Pobierz plik dla Anki (.txt)", "link", function () { downloadCards(cards, title); })
      ]));
      panels.cards.innerHTML = "";
      panels.cards.appendChild(intro);
      // po „Zakończ” wstęp zaczyna się tuż pod zakładkami, a nie gdzieś w połowie ekranu
      var top = $("tabs-anchor").getBoundingClientRect().top + window.scrollY - document.querySelector(".bar").offsetHeight;
      if (window.scrollY > top) window.scrollTo(0, top);
      if (animate && M) M.swap(intro, 0);
    }
    // only i mode: dokończenie przerwanej nauki („resume”) albo same trudne („hard”); bez nich nowe podejście
    function learn(only, mode) {
      var stage = el("div", { class: "study-stage" });
      panels.cards.innerHTML = "";
      panels.cards.appendChild(stage);
      eduStudy.start(cards, { container: stage, key: code, only: only, mode: mode, done: afterStudy, onExit: function () { studyIntro(true); },
        offset: function () { return document.querySelector(".bar").offsetHeight + tabs.offsetHeight; } });
      // fiszka i przyciski od razu na ekranie, tuż pod paskiem i zakładkami
      var top = stage.getBoundingClientRect().top + window.scrollY - document.querySelector(".bar").offsetHeight - tabs.offsetHeight - 8;
      window.scrollTo(0, Math.max(0, top));
    }
    function afterStudy(result) {
      due();
      var box = el("div", { class: "done-actions" });
      if (hasQuiz) {
        box.appendChild(button("Quiz z tej notatki", result.hard.length ? "btn btn-secondary" : "btn btn-primary",
          function () { show("quiz", true); }));
      }
      if (!mac && until) box.appendChild(el("p", { class: "muted small", text: "Wróć tu przed kolokwium. " + until }));
      if (mac) box.appendChild(appInvite(true, "btn btn-secondary"));
      return box;
    }

    if (c.summary) $("summary").textContent = c.summary; else $("brief").classList.add("hidden");
    var body = $("body");
    noteBody(c, { sample: data.sample }).forEach(function (n) { body.appendChild(n); });
    // notatka z przedmiotu: poprzednie i następne zajęcia tego rodzaju, żeby czytać po kolei
    if (data.inSubject && (data.inSubject.prev || data.inSubject.next)) {
      var nav = el("nav", { class: "lesson-nav", "aria-label": "Sąsiednie zajęcia" });
      [["prev", "← "], ["next", ""]].forEach(function (p) {
        var s = data.inSubject[p[0]];
        if (!s) { nav.appendChild(el("span")); return; }
        nav.appendChild(el("a", { class: "lesson-nav-" + p[0], href: "#" + subjectCode + "-" + s.key }, [
          el("span", { class: "lesson-nav-label", text: p[1] + s.label + (p[0] === "next" ? " →" : "") }),
          el("span", { class: "lesson-nav-topic", text: s.topic || "" })]));
      });
      body.appendChild(nav);
    }
    if (hasQuiz) {
      panels.quiz.appendChild(quiz(c.quiz, {
        key: code,
        after: mac ? "Chcesz te pytania jako fiszki z powtórkami? EduNote przypomni je, zanim wylecą z głowy."
          : until && "Wróć tu przed kolokwium. " + until,
        next: cards.length ? [["Powtórz fiszki", function () { show("cards", true); learn(); }]] : []
      }));
    }

    // Na końcu jedna spokojna linijka: na Macu przycisk do App Store, gdzie indziej „Czym jest EduNote?”.
    // Prośby do osoby z Makiem i do prowadzącego oraz zapis na inne urządzenia są na stronie głównej.
    var slot = $("cta-slot");
    if (mac) slot.appendChild(appInvite(true, "btn btn-secondary btn-sm"));
    else slot.appendChild(el("a", { class: "link", href: "../", text: "Czym jest EduNote?" }));
    // pierwsza notatka w tej przeglądarce: jedno zdanie, do czego są zakładki (znika po pierwszym przełączeniu)
    if (!data.sample && (cards.length || hasQuiz)) {
      var hintKey = "edunote.n.wskazowka", seenHint = false;
      try { seenHint = !!localStorage.getItem(hintKey); } catch (e) {}
      if (!seenHint) {
        var hint = $("tabs-hint");
        hint.textContent = "Najpierw przeczytaj notatkę. " + (cards.length && hasQuiz ? "Potem przećwicz ją w zakładkach Fiszki i Quiz."
          : cards.length ? "Potem przećwicz ją w zakładce Fiszki." : "Potem sprawdź się w zakładce Quiz.");
        hint.classList.remove("hidden");
        tabs.addEventListener("click", function () {
          try { localStorage.setItem(hintKey, "1"); } catch (e) {}
          hint.classList.add("hidden");
        }, { once: true });
      }
    }
    // zapis notatki na później: drukowanie albo PDF z przeglądarki, z rozwiniętymi rozwiązaniami
    $("print").addEventListener("click", function () {
      show("note");
      window.print();
    });
    // przykład nie wygasa, więc mówi, jak długo działają prawdziwe linki
    $("valid").textContent = until || (data.sample
      ? "Prawdziwe linki działają do końca sesji poprawkowej: z semestru zimowego do 15 marca, z letniego do 30 września." : "");
    var report = $("report");
    if (sample) report.classList.add("hidden"); else report.href = "../zglos/#n=" + (subjectCode || code);
    $("loading").classList.add("hidden");
    if (window.eduTypo) eduTypo($("note"));
    $("note").classList.remove("hidden");
    if (M && (cards.length || hasQuiz)) place = M.pill(tabs);
    // po odświeżeniu ta sama zakładka co przedtem
    var fromHash = { fiszki: "cards", quiz: "quiz" }[startTab];
    if (fromHash && buttons[fromHash]) show(fromHash);
    // nagłówek, zakładki i treść wchodzą po kolei, a zakreślacz pod „W skrócie” przeciąga się tylko przy tym pierwszym
    // wejściu, nie po każdym powrocie do zakładki (style.css: #note.entering)
    if (M && M.ok()) {
      M.stagger([$("sample"), $("crumbs"), $("subject"), $("topic"), $("ai-note"), tabs, panels[current]], { step: 50, y: 12 });
      var article = $("note");
      article.classList.add("entering");
      setTimeout(function () { article.classList.remove("entering"); }, 1600);
    }
  }

  // Notatka w bibliotece tej przeglądarki (library.js). Notatka z linku do przedmiotu zapisuje cały przedmiot (z jego
  // danych w pamięci karty), a pojedyncza notatka siebie. Przykład ze strony głównej się nie zapisuje.
  function remember(data) {
    if (!window.eduLibrary || data.sample) return;
    var host = $("welcome");
    if (data.inSubject) {
      var s = subjectCache(subjectCode);
      if (!s) return;
      var list = (s.notes || []).filter(function (n) { return n && n.content; }), nums = numbers(list), latest = list[0], cards = 0, qs = 0;
      list.forEach(function (n) { cards += cardsOf(n.content || {}).length; qs += ((n.content || {}).quiz || []).length; });
      eduLibrary.offer(host, { kind: "p", code: subjectCode, subject: s.subject || "", author: s.author || "", lessons: list.length, cards: cards,
        questions: qs, expires_at: s.expires_at || "", updated_at: s.updated_at || "",
        latest: latest ? { label: typeInfo(latest.type).one + " " + nums[latest.id], topic: latest.topic || "", date: latest.lesson_date || "" } : null },
        { what: "cały przedmiot" });
      return;
    }
    var c = data.content || {};
    eduLibrary.offer(host, { kind: "n", code: code, subject: data.subject || "", topic: data.topic || "", cards: cardsOf(c).length,
      questions: (c.quiz || []).length, expires_at: data.expires_at || "", updated_at: data.updated_at || "",
      latest: { label: "", topic: data.topic || "", date: data.lesson_date || "" } }, { what: "tę notatkę" });
  }

  // przedmiot z pamięci karty (subjectData zapisuje go tam przy każdym wczytaniu)
  function subjectCache(sc) {
    try { var c = JSON.parse(sessionStorage.getItem("edunote.przedmiot." + sc) || "null"); return c && c.data; } catch (e) { return null; }
  }

  // Na wydruku i w PDF rozwiązania zadań są rozwinięte; po wydruku wracają do stanu sprzed
  var closed = [];
  window.addEventListener("beforeprint", function () {
    closed = Array.prototype.filter.call(document.querySelectorAll("details.q, details.fold"), function (d) { return !d.open; });
    closed.forEach(function (d) { d.open = true; });
  });
  window.addEventListener("afterprint", function () { closed.forEach(function (d) { d.open = false; }); });

  // Przycisk do EduNote: do App Store tylko na Macu. Na telefonie i na Windowsie strona „tylko na Maca” w App Store
  // to ślepa uliczka, więc zamiast niej link do wysłania sobie na Maca.
  function appInvite(mac, cls) {
    return invite(mac, cls, sample ? "przyklad" : subjectCode ? "przedmiot" : "share", recordClick);
  }

  // campaign: kampania w App Store („share”, „przedmiot”, „przyklad”), onClick: licznik kliknięć w aplikacji autora
  function invite(mac, cls, campaign, onClick) {
    var a = el("a", { class: cls });
    if (mac) {
      a.textContent = "Pobierz EduNote na Maca";
      a.href = storeLink(campaign);
    } else {
      a.textContent = "Wyślij sobie link na Maca";
      a.href = "mailto:?subject=" + encodeURIComponent("EduNote na Maca")
        + "&body=" + encodeURIComponent("EduNote w Mac App Store: " + storeLink("mail"));
    }
    if (onClick) a.addEventListener("click", onClick);
    return a;
  }

  // Kliknięcie „EduNote” pod udostępnioną notatką (licznik w aplikacji autora); keepalive: zapytanie dojdzie,
  // nawet gdy przeglądarka już przechodzi do App Store. Notatka z przedmiotu liczy się do linku przedmiotu.
  function recordClick() {
    if (sample) return;
    recordAppClick(subjectCode ? "record_subject_click" : "record_share_click", subjectCode || code);
  }

  function recordAppClick(fn, c) {
    fetch(SUPABASE + "/rest/v1/rpc/" + fn, {
      method: "POST", keepalive: true,
      headers: { "apikey": KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ p_code: c })
    }).catch(function () {});
  }

  function missing() {
    document.getElementById("loading").classList.add("hidden");
    document.getElementById("missing").classList.remove("hidden");
    if (M) M.enter(document.getElementById("missing"));
  }

  // Wspólne funkcje dla strony przedmiotu (subject.js): treść notatki, quiz, fiszki, eksport fiszek, przedmiot z serwera
  window.eduNoteView = {
    el: el, button: button, withIcon: withIcon, body: noteBody, quiz: quiz, cardsOf: cardsOf, needsMath: needsMath,
    loadMath: loadMath, lastDay: lastDay, shortDate: shortDate, fold: fold, shuffle: shuffle, invite: invite,
    recordClick: recordAppClick, subjectData: subjectData, numbers: numbers, typeInfo: typeInfo, types: TYPES,
    copyCards: copyCards, downloadCards: downloadCards
  };
  // dalej już tylko strona jednej notatki
  if (!document.getElementById("note")) return;

  // Przykładowa notatka ze strony głównej (/n/#przyklad) leży obok strony, a nie w bazie
  var sample = code === "przyklad";
  if (!code) { missing(); return; }
  // Notatka z przedmiotu: z przedmiotu w pamięci karty, a gdy jej tam nie ma (nowa notatka), z serwera
  function fromSubject() {
    var key = inSubject[2];
    return subjectData(subjectCode).then(function (s) {
      return (s && noteFromSubject(s, key)) || subjectData(subjectCode, true).then(function (f) { return f && noteFromSubject(f, key); });
    });
  }
  if (inSubject) {
    // „← Wykład 4” i „Wykład 6 →” zmieniają tylko adres po „#”: obecna notatka gaśnie, a nowa wchodzi od góry strony
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.addEventListener("hashchange", function () {
      var next = (location.hash || "").replace(/^#/, "").split("/")[0];
      if (next === code) return;
      var go = function () { window.scrollTo(0, 0); location.reload(); };
      if (M) M.leave(document.getElementById("note"), { y: -8, duration: 180 }).then(go); else go();
    });
  }
  var load = sample ? fetch("przyklad.json").then(function (r) { return r.ok ? r.json() : null; })
    : inSubject ? fromSubject()
    : rpc("get_shared_note", { p_code: code });
  load.then(function (d) {
    if (!d) return missing();
    return (needsMath(d.content || {}) ? loadMath() : Promise.resolve()).then(function () { render(d); });
  }).catch(missing);
})();
