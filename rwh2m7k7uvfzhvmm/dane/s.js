(function () {
  "use strict";
  var P = window.eduDane = { subject: "9D4GLH6AMD", note: "SN2PYTWLKP", demo: /9D4GLH6AMD|SN2PYTWLKP/i, blocked: [] };
  var real = window.fetch.bind(window), HOST = "https://fjpbdwsbktiylkborxvf.supabase.co";
  var READ = /^\/rest\/v1\/rpc\/(get_shared_(subject|note|profile|series|subjects_news)|get_share_preview|duo_(profile_get|privacy_get|pairs|partner_notes|partner_note|partner_profile|plan_of|exams_of|live_now))$/;
  function say(o, st) { return new Response(JSON.stringify(o), { status: st || 200, headers: { "Content-Type": "application/json" } }); }
  function stop(what) { P.blocked.push(what); return say({ error: "blocked", message: "Tego tutaj nie zapisujemy." }, 403); }
  window.fetch = function (input, init) {
    var req = input instanceof Request ? input : null, u = new URL(req ? req.url : String(input), location.href);
    if (u.origin === location.origin) return real(input, init);
    var m = ((init && init.method) || (req && req.method) || "GET").toUpperCase();
    var text = init && init.body != null ? Promise.resolve(typeof init.body === "string" ? init.body : null) : req && m !== "GET" ? req.clone().text() : Promise.resolve("");
    return text.then(function (b) {
      var what = m + " " + u.pathname;
      if (u.origin !== HOST || b === null) return stop(what);
      var j = {}; try { j = JSON.parse(b) || {}; } catch (e) {}
      var rpc = (/^\/rest\/v1\/rpc\/(\w+)$/.exec(u.pathname) || [])[1], code = j.p_code || u.searchParams.get("p_code");
      if (code === P.subject || code === P.note) {
        if (rpc === "get_share_preview") return real("/rwh2m7k7uvfzhvmm/dane/przedmiot.json").then(function (r) { return r.json(); }).then(function (s) { return say({ subject: s.subject, place: s.meta.place, notes: s.notes.length }); });
        if (rpc === "get_shared_subject" && code === P.subject) return real("/rwh2m7k7uvfzhvmm/dane/przedmiot.json");
        if (rpc === "get_shared_note" && code === P.note) return real("/rwh2m7k7uvfzhvmm/dane/notatka.json");
      }
      if (rpc === "get_shared_subjects_news" && P.demo.test(b)) {
        j.p_codes = (j.p_codes || []).filter(function (c) { return !P.demo.test(c); }); b = JSON.stringify(j);
        if (!j.p_codes.length) return say([]);
        return real(u.href, { method: "POST", headers: { apikey: init.headers.apikey, "Content-Type": "application/json" }, body: b });
      }
      if (P.demo.test(u.href + b)) return stop(what + "");
      var ok = ((m === "GET" || m === "HEAD") && /^\/(rest\/v1|auth\/v1|storage\/v1)\//.test(u.pathname)) || (m === "POST" && (
        READ.test(u.pathname) || /^\/auth\/v1\/(token|logout)$/.test(u.pathname) || u.pathname === "/functions/v1/account-apple" || u.pathname === "/rest/v1/library_items" ||
        (u.pathname === "/functions/v1/account-email" && (j.action === "send" || j.action === "verify"))));
      return ok ? real(input, init) : stop(what);
    });
  };
  if (navigator.sendBeacon) navigator.sendBeacon = function (u) { stop("BEACON " + u); return false; };
})();

(function () {
  "use strict";
  var P = Storage.prototype, K = "rwh2m7k7uvfzhvmm.", g = P.getItem, s = P.setItem, r = P.removeItem;
  P.getItem = function (k) { return g.call(this, K + k); }; P.setItem = function (k, v) { return s.call(this, K + k, v); }; P.removeItem = function (k) { return r.call(this, K + k); };
})();
