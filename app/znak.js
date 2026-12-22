// Znak osoby: litera tuszem na plamie zakreślacza (jak DuoMonogram na iPadzie i Macu). Wspólny dla aplikacji i /konto/.
(function () {
  "use strict";
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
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
  function mono(name, size, live) {
    var L = (String(name || "?").trim().charAt(0) || "?").toUpperCase();
    var col = PCOLS[hash(L) % PCOLS.length];
    var dark = col === "#6A3357" || col === "#3F7FBF" || col === "#2F527A" || col === "#B04A24";
    var ink = dark ? "#FFFEFA" : "#2A2A22";
    var smudge = '<g transform="rotate(-3 32 32)" fill="none" stroke="' + col + '" stroke-width="19" stroke-linecap="round">' + SMUDGE.map(function (p) { return '<path d="' + p + '"/>'; }).join("") + "</g>";
    var letter = LET[L]
      ? '<g transform="translate(9 9) scale(1.4375)" fill="none" stroke="' + ink + '" stroke-width="' + ((size < 30 ? 6.1 : 4.5) / 1.4375).toFixed(2) + '" stroke-linecap="round" stroke-linejoin="round">' + LET[L].map(function (p) { return '<path d="' + p + '"/>'; }).join("") + "</g>"
      : '<text x="32" y="44" text-anchor="middle" font-family="Archivo,sans-serif" font-weight="800" font-size="32" fill="' + ink + '">' + esc(L) + "</text>";
    // „na żywo”: obramówka z przelewem kolorów wokół plamy, tylko gdy osoba naprawdę notuje (duo_live_now)
    var gid = "lg" + Math.random().toString(36).slice(2, 7);
    var ring = live ? '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6B8131"/><stop offset=".5" stop-color="#F2C12E"/><stop offset="1" stop-color="#E2725B"/><animateTransform attributeName="gradientTransform" type="rotate" from="0 .5 .5" to="360 .5 .5" dur="4s" repeatCount="indefinite"/></linearGradient></defs>' +
      '<g transform="rotate(-3 32 32)" fill="none" stroke-linecap="round"><g stroke="url(#' + gid + ')" stroke-width="38">' + SMUDGE.map(function (p) { return '<path d="' + p + '"/>'; }).join("") + '</g><g stroke="var(--ringc,#FFFEFA)" stroke-width="26">' + SMUDGE.map(function (p) { return '<path d="' + p + '"/>'; }).join("") + "</g></g>" : "";
    return '<svg class="mono' + (live ? " lv" : "") + '" viewBox="0 0 64 64" width="' + size + '" height="' + size + '" aria-hidden="true">' + ring + smudge + letter + "</svg>";
  }
  window.eduMono = mono;
})();
