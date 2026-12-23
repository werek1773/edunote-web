// Znak osoby jak DuoMonogram i DuoMarkStyle na Macu i iPadzie: litera na kształcie w kolorze osoby. Bez wyboru w profilu
// kolor idzie z imienia, z wyborem (`ink`) przychodzi kolor albo dwa kolory, kształt i czcionka. Wspólny dla aplikacji i /konto/.
(function () {
  "use strict";
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var SMUDGE = ["M13 17.5c12-1.6 26-1.8 39-.6", "M11 32.5c13-1.4 28-1.6 42-.4", "M14 47.5c12-1.3 25-1.5 37-.5"];
  // zestaw „Jasne” (markFills, markLetters): 0–2 cieplejsze, 3–5 chłodniejsze, 6 neutralny
  var FILLS = [0xFF9F86, 0xFFD95E, 0xD6A6DA, 0x8EC2F2, 0xA3DB7E, 0xF2BE5C, 0xE0DAC6];
  var LETTERS = [0x632113, 0x6E4E06, 0x4C1F45, 0x163860, 0x255016, 0x5B3A06, 0x4A473D];
  // paleta własnych znaków (DuoMarkStyle.palette, ta sama kolejność)
  var PAL = [0xBF1D1F, 0xFF4A11, 0xFFAD29, 0xFED239, 0x69B232, 0x00833A, 0x00A886, 0x8A6239, 0x7C6A4B, 0xD7C4A4, 0xEEEEEE, 0x9F978E, 0x2C2925, 0x101820,
    0xE2189F, 0xD5185E, 0x9A1770, 0x462E8D, 0x29348F, 0x2056AE, 0x0083BF];
  var INK = 0x2A2A22, PAPER = 0xFFFEFA, CUSTOM = 0x1000000, STYLE = 0x2000000;
  // szeroka jak nagłówki strony, szeryfowa i okrągła: systemowe na urządzeniach Apple. cap = wysokość wielkiej litery
  var FACES = [{ f: "Archivo,sans-serif", w: 700, s: "font-stretch:125%", cap: .686 },
    { f: "ui-serif,'New York',Georgia,serif", w: 700, s: "", cap: .7 }, { f: "ui-rounded,'SF Pro Rounded',system-ui,sans-serif", w: 800, s: "", cap: .705 }];

  function hex(n) { return "#" + ("00000" + n.toString(16)).slice(-6).toUpperCase(); }
  function rgb(n) { return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function pack(c) { return Math.round(c[0]) << 16 | Math.round(c[1]) << 8 | Math.round(c[2]); }
  function lum(n) {
    var c = rgb(n).map(function (v) { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
  }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
  function dark(n) {
    var c = rgb(n).map(function (v) { return v * .45; }), i = 0;
    while (contrast(pack(c), n) < 4.5 && i++ < 30) c = c.map(function (v) { return v * .88; });
    return pack(c);
  }
  // kolor zapisany przez inną wersję mógł być za ciemny albo za jasny: ta sama poprawka co customInk
  function readable(n) {
    var c = rgb(n), i = 0;
    while (lum(pack(c)) < .3 && i++ < 40) c = c.map(function (v) { return v + (255 - v) * .06; });
    i = 0;
    while (lum(pack(c)) > .82 && i++ < 40) c = c.map(function (v) { return v * .96; });
    return pack(c);
  }

  var MALE_A = " kuba barnaba kosma bonawentura jarema zawisza mustafa luca nikita joshua ilja sasza ";
  var FEMALE = " beatrycze noemi miriam nicole abigail ingrid karmen dagmar rut estera ines ruth carmen kim lili nel iris ";
  var BOTH = " alex aleks sasha nikola robin ari andrea charlie sam jordan kai noa eden ";
  function fold(s) { return String(s).toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[^\p{L}]/gu, ""); }
  function byName(name) {
    var n = fold(name.split(" ")[0]), h = 0, all = fold(name), has = function (l) { return l.indexOf(" " + n + " ") >= 0; };
    for (var i = 0; i < all.length; i++) h = (h * 31 + all.charCodeAt(i)) & 0xFFFF;
    if (n.length < 2 || has(BOTH)) return 6;
    return !has(MALE_A) && (has(FEMALE) || /a$/.test(n)) ? h % 3 : 3 + h % 3;
  }
  function look(name, ink) {
    var c = ink - STYLE;
    if (c >= 0 && c < 0x4000 && PAL[c & 31] !== undefined && PAL[c >> 5 & 31] !== undefined && (c >> 12 & 3) < 3) {
      var a = PAL[c & 31], b = PAL[c >> 5 & 31], worst = function (l) { return Math.min(contrast(l, a), contrast(l, b)); };
      var l = worst(INK) >= worst(PAPER) ? INK : PAPER;
      return { a: a, b: b, letter: l, edge: worst(l) < 3 ? (l === INK ? PAPER : INK) : null, shape: c >> 10 & 3, face: c >> 12 & 3 };
    }
    if (ink >= CUSTOM && ink < STYLE) { var own = readable(ink - CUSTOM); return { a: own, b: own, letter: dark(own), shape: 0, face: 0 }; }
    var i = ink >= 0 && ink < 7 ? ink : byName(name);
    return { a: FILLS[i], b: FILLS[i], letter: LETTERS[i], shape: 0, face: 0 };
  }
  // kształt powiększony o `grow` z każdej strony (obwódka, obrys „na żywo”)
  function shape(k, paint, grow) {
    if (!k) return '<g transform="rotate(-3 32 32)" fill="none" stroke-linecap="round" style="stroke:' + paint + '" stroke-width="' + (19 + 2 * grow) + '">' + SMUDGE.map(function (d) { return '<path d="' + d + '"/>'; }).join("") + "</g>";
    var at = ' style="fill:' + paint + ";stroke:" + paint + '" stroke-width="' + 2 * grow + '" stroke-linejoin="round"';
    if (k === 1) return '<rect x="4" y="9" width="56" height="46" rx="13" transform="translate(32 32) rotate(-4) skewX(-9) translate(-32 -32)"' + at + "/>";
    if (k === 2) return '<path d="M24 5h16a19 19 0 0 1 19 19v16a19 19 0 0 1-19 19H10a5 5 0 0 1-5-5V24A19 19 0 0 1 24 5z"' + at + "/>";
    return '<rect x="4" y="4" width="56" height="56" rx="17"' + at + "/>";
  }

  var seq = 0;
  // id: czyj to znak; gdy wybór z profilu dojdzie później, eduInk podmienia narysowane już znaki
  function mono(name, size, live, id) {
    name = String(name || "?").trim();
    var kept = id && inks()[id]; if (kept && kept.n) name = kept.n;
    var L = (Array.from(name)[0] || "?").toUpperCase(), m = look(name, kept ? kept.i : -1);
    var f = FACES[m.face], cap = size < 30 ? 25 : 24, g = "zn" + (++seq), defs = "", fill = hex(m.a);
    if (m.a !== m.b) {
      defs += '<linearGradient id="' + g + '" gradientUnits="userSpaceOnUse" x1="6" y1="8" x2="58" y2="56"><stop offset=".12" stop-color="' + hex(m.a) + '"/><stop offset=".88" stop-color="' + hex(m.b) + '"/></linearGradient>';
      fill = "url(#" + g + ")";
    }
    // „na żywo”: obrys z przelewem kolorów wokół znaku, tylko gdy osoba naprawdę notuje (duo_live_now)
    if (live) defs += '<linearGradient id="' + g + 'l" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="64" y2="64"><stop offset="0" stop-color="#6B8131"/><stop offset=".5" stop-color="#F2C12E"/><stop offset="1" stop-color="#E2725B"/><animateTransform attributeName="gradientTransform" type="rotate" from="0 32 32" to="360 32 32" dur="9s" repeatCount="indefinite"/></linearGradient>';
    return '<svg class="mono' + (live ? " lv" : "") + '" viewBox="0 0 64 64" width="' + size + '" height="' + size + '" aria-hidden="true"' + (id ? ' data-o="' + esc(id) + '" data-n="' + esc(name) + '"' : "") + ">" + (defs ? "<defs>" + defs + "</defs>" : "") +
      (live ? shape(m.shape, "url(#" + g + "l)", 9.7) + shape(m.shape, "var(--ringc,#FFFEFA)", 3.2) : '<g class="ob">' + shape(m.shape, "var(--ob,transparent)", 4.4) + "</g>") + shape(m.shape, fill, 0) +
      '<text x="32" y="' + (32.5 + cap / 2) + '" text-anchor="middle" fill="' + hex(m.letter) + '"' + (m.edge !== null && m.edge !== undefined ? ' stroke="' + hex(m.edge) + '" stroke-width="3" stroke-linejoin="round" paint-order="stroke"' : "") +
      ' style="font-family:' + f.f + ";font-weight:" + f.w + ";font-size:" + (cap / f.cap).toFixed(1) + "px;letter-spacing:0;" + f.s + '">' + esc(L) + "</text></svg>";
  }

  // wybory z profili zapamiętane na tym urządzeniu, żeby znak od razu miał dobry kolor
  var KEY = "edunote.znaki", memo = null;
  function inks() {
    if (!memo) { try { memo = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { memo = {}; } }
    return memo;
  }
  // eduInk(id, wygląd, imię z profilu); eduInk(null) zapomina wszystko przy wylogowaniu
  function setInk(id, ink, name) {
    if (!id) { memo = {}; try { localStorage.removeItem(KEY); } catch (e) { /* nic nie było */ } return; }
    var old = inks()[id], now = { i: typeof ink === "number" ? ink : -1, n: String(name || "").trim() };
    if (old && old.i === now.i && old.n === now.n) return;
    memo[id] = now;
    try { localStorage.setItem(KEY, JSON.stringify(memo)); } catch (e) { /* bez pamięci: kolor dojdzie z serwera */ }
    document.querySelectorAll("svg.mono[data-o]").forEach(function (s) {
      if (s.getAttribute("data-o") === String(id)) s.outerHTML = mono(s.getAttribute("data-n"), +s.getAttribute("width"), s.classList.contains("lv"), id);
    });
  }
  window.eduMono = mono;
  window.eduInk = setInk;
})();
