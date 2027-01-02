// Przyciski zależne od urządzenia i konta. W App Store nie ma nic dla Androida i Windowsa, a do wydania 1.2.1 także dla iPhone'a,
// więc tam zamiast „Pobierz” jest przykład notatki, zeszyty i gotowa wiadomość do kogoś z roku.
(function () {
  "use strict";
  var q = function (s) { return document.querySelector(s); };
  try { if (JSON.parse(localStorage.getItem("edunote.konto") || "null")) { q("#konto").textContent = "Moje zeszyty"; q("#konto").href = "/zeszyty/"; } } catch (e) {}
  var iphone = !!document.documentElement.dataset.iphone, na = window.eduPlatform ? eduPlatform() : "mac";
  if (na === "mac" || na === "ipad" || (na === "iphone" && iphone)) return;
  var PRZYKLAD = "/n/#przyklad", ust = function (a, t, h) { if (a) { a.textContent = t; a.href = h; } };
  ust(q("#gora [data-sklep]"), "Przykład", PRZYKLAD);
  ust(q("#otw [data-sklep]"), "Zobacz przykład", PRZYKLAD);
  ust(q("#cena [data-sklep]"), "Zobacz przykład", PRZYKLAD);
  ust(q("#konc [data-sklep]"), "Moje zeszyty", "/zeszyty/");
  q("#konc small").textContent = "Notuje jedna osoba, uczy się cały rok";
  var a = q("#pak [data-sklep]");
  if (!a) return;
  a.textContent = "Poproś kogoś z\u00a0roku"; a.href = "#"; a.setAttribute("role", "button"); a.classList.add("prosba");
  var TEKST = "Hej, możesz notować nam wykład w EduNote, jeśli prowadzący się zgodzi? EduNote słucha zajęć i od razu robi z nich notatki. "
    + "Ty masz gotową notatkę, fiszki i quiz, a reszta roku uczy się z linku, bez instalowania. Tak to wygląda:", URL_ = "https://edunote.pl/";
  a.addEventListener("click", function (e) {
    e.preventDefault();
    var kopia = function () { navigator.clipboard.writeText(TEKST + "\n" + URL_).then(function () { a.textContent = "Skopiowano"; setTimeout(function () { a.textContent = "Poproś kogoś z\u00a0roku"; }, 1800); }); };
    if (navigator.share) navigator.share({ text: TEKST, url: URL_ }).catch(function (x) { if (!x || x.name !== "AbortError") kopia(); }); else kopia();
  });
})();
