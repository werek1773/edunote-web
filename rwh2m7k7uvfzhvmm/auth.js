(function () {
  "use strict";
  var SUPABASE = "https://fjpbdwsbktiylkborxvf.supabase.co";
  var KEY = "sb_publishable_XtknqXVtb-T-5Wd-oKFxEA_NINWbDsE";
  var STORAGE = "edunote.konto";
  var NAME = "edunote.konto.imie";
  var PROFILE = "7e5c0001-0000-4000-8000-000000000002";
  var APPLE_CLIENT = "app.edunote.EduNote.web";
  var APPLE_SCRIPT = "https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/pl_PL/appleid.auth.js";
  var VENDOR = new URL("vendor/supabase-2.119.0.js", (document.currentScript && document.currentScript.src) || location.href).href;
  var OPEN = true;
  var GOOGLE_SCRIPT = "https://accounts.google.com/gsi/client?hl=pl";

  var client = null;
  function sb() {
    if (client) return client;
    if (!window.supabase || !window.supabase.createClient) throw new Error("Brak biblioteki supabase-js");
    client = window.supabase.createClient(SUPABASE, KEY, {
      auth: { storageKey: STORAGE, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
    return client;
  }

  function peek() {
    try {
      var d = JSON.parse(localStorage.getItem(STORAGE) || "null");
      var u = d && (d.user || (d.currentSession && d.currentSession.user));
      if (!u) return null;
      var meta = u.user_metadata || {}, mine = null;
      try { mine = JSON.parse(localStorage.getItem(NAME) || "null"); } catch (e) {}
      var own = mine && mine.id === u.id && mine.name ? mine.name : "";
      return { email: u.email || "", name: own || meta.full_name || meta.name || "", id: u.id };
    } catch (e) { return null; }
  }

  function initial(who) {
    if (!who) return "?";
    var src = who.name || (/@privaterelay\.appleid\.com$/i.test(who.email || "") ? "" : who.email) || "";
    return src.trim().charAt(0).toLocaleUpperCase("pl-PL") || "?";
  }
  function rememberName(id, name) { try { localStorage.setItem(NAME, JSON.stringify({ id: id, name: name })); } catch (e) {} }

  function personName() {
    var who = peek();
    if (!who) return Promise.resolve("");
    return ready().then(function () {
      return sb().from("sync_records").select("payload").eq("entity", "prefs").eq("id", PROFILE).maybeSingle();
    }).then(function (r) {
      var n = r && r.data && r.data.payload && r.data.payload.name;
      n = typeof n === "string" ? n.trim() : "";
      if (n) rememberName(who.id, n);
      return n || who.name;
    }).catch(function () { return who.name; });
  }

  function inApp() {
    return /FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram|Line\/|TikTok|musical_ly|Bytedance|LinkedInApp|Snapchat|; wv\)/i.test(navigator.userAgent || "");
  }

  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function nonce() {
    var raw = hex(crypto.getRandomValues(new Uint8Array(24)));
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)).then(function (h) { return { raw: raw, hashed: hex(h) }; });
  }

  var loading = {};
  function load(src) {
    if (loading[src]) return loading[src];
    loading[src] = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src; s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { delete loading[src]; s.remove(); reject(new Error("Nie udało się wczytać logowania. Sprawdź internet.")); };
      document.head.appendChild(s);
    });
    return loading[src];
  }

  function fn(name, body, token) {
    var headers = { "apikey": KEY, "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    return fetch(SUPABASE + "/functions/v1/" + name, { method: "POST", headers: headers, body: JSON.stringify(body) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) {
            var e = new Error(j.message || j.error || "Coś poszło nie tak po stronie EduNote. Spróbuj za chwilę.");
            e.code = j.error || ""; e.retryAfter = j.retry_after || 0;
            throw e;
          }
          return j;
        });
      }, function () { throw new Error("Brak połączenia z internetem. Sprawdź sieć i spróbuj jeszcze raz."); });
  }


  function sendCode(email) { return fn("account-email", { action: "send", email: email }); }

  function verifyCode(email, code) {
    return fn("account-email", { action: "verify", email: email, code: code }).then(function (j) {
      if (!j.session) throw new Error("Nie udało się zalogować. Spróbuj jeszcze raz.");
      return sb().auth.setSession({ access_token: j.session.access_token, refresh_token: j.session.refresh_token });
    }).then(function (r) {
      if (r.error) throw new Error("Nie udało się zalogować. Spróbuj jeszcze raz.");
      return r.data.session;
    });
  }

  var config = null;
  function appConfig() {
    if (!config) {
      config = fetch(SUPABASE + "/rest/v1/app_config?key=in.(google_web_client_id,apple_web_client_id)&select=key,value", { headers: { "apikey": KEY } })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (rows) { var o = {}; (rows || []).forEach(function (x) { o[x.key] = x.value; }); return o; })
        .catch(function () { return {}; });
    }
    return config;
  }


  function appleClientID() {
    return appConfig().then(function (c) { var id = c.apple_web_client_id; return id === APPLE_CLIENT ? id : ""; });
  }
  function appleEnabled() { return appleClientID().then(function (id) { return !!id; }); }

  function appleReady(redirect, n) {
    return Promise.all([appleClientID(), load(APPLE_SCRIPT)]).then(function (r) {
      if (!r[0]) throw new Error("Logowanie przez Apple jeszcze nie działa na stronie. Zaloguj się kodem z e‑maila.");
      window.AppleID.auth.init({ clientId: r[0], scope: "name email", redirectURI: redirect, nonce: n.hashed, usePopup: true });
    });
  }

  var apple = null;
  function prepareApple(redirect) {
    var n;
    return nonce().then(function (x) { n = x; return appleReady(redirect, n); })
      .then(function () { apple = { n: n, redirect: redirect }; return true; });
  }

  var APPLE_ERRORS = {
    popup_blocked_by_browser: "Przeglądarka zablokowała okno Apple. Zezwól na wyskakujące okna dla edunote.pl albo zaloguj się kodem z e‑maila.",
    user_trigger_new_signin_flow: "Okno Apple jest już otwarte. Dokończ w nim logowanie albo je zamknij i spróbuj jeszcze raz."
  };

  function signInApple(redirect) {
    var ready = apple, n, flow;
    if (ready && ready.redirect === redirect && window.AppleID) {
      apple = null;
      n = ready.n;
      flow = window.AppleID.auth.signIn();
    } else {
      flow = nonce().then(function (x) { n = x; return appleReady(redirect, n); }).then(function () { return window.AppleID.auth.signIn(); });
    }
    var result = flow.then(function (res) {
      var a = (res && res.authorization) || {};
      if (!a.id_token) throw new Error("Apple nie przysłał potwierdzenia logowania. Spróbuj jeszcze raz albo zaloguj się kodem z e‑maila.");
      return sb().auth.signInWithIdToken({ provider: "apple", token: a.id_token, nonce: n.raw }).then(function (r) {
        if (r.error) {
          if (window.console) console.warn("Apple → Supabase:", r.error);
          throw new Error("Serwer EduNote nie przyjął logowania Apple (" + (r.error.message || r.error.code || "błąd") + "). Zaloguj się kodem z e‑maila.");
        }
        var session = r.data.session;
        if (a.code && session) fn("account-apple", { authorization_code: a.code, client: "web" }, session.access_token).catch(function () {});
        return session;
      });
    }, function (e) {
      if (e && (e.error === "popup_closed_by_user" || e.error === "user_cancelled_authorize")) { var c = new Error(""); c.cancelled = true; throw c; }
      if (window.console) console.warn("Apple:", e);
      if (e && e.message) throw e;
      var code = e && e.error ? String(e.error) : "";
      throw new Error(APPLE_ERRORS[code] || ("Apple nie potwierdził logowania" + (code ? " (" + code + ")" : "") + ". Spróbuj jeszcze raz albo zaloguj się kodem z e‑maila."));
    });
    result.then(null, function () {}).then(function () { prepareApple(redirect).catch(function () {}); });
    return result;
  }


  function googleClientID() {
    return appConfig().then(function (c) {
      var id = c.google_web_client_id;
      return typeof id === "string" && /\.apps\.googleusercontent\.com$/.test(id) ? id : "";
    });
  }

  function mountGoogle(host, opts) {
    var n;
    return Promise.all([googleClientID(), nonce()]).then(function (r) {
      var id = r[0]; n = r[1];
      if (!id) return false;
      return load(GOOGLE_SCRIPT).then(function () {
        window.google.accounts.id.initialize({
          client_id: id, nonce: n.hashed, ux_mode: "popup", use_fedcm_for_button: false, auto_select: false, itp_support: true,
          callback: function (resp) {
            sb().auth.signInWithIdToken({ provider: "google", token: resp.credential, nonce: n.raw }).then(function (x) {
              if (x.error) throw x.error;
              opts.onDone(null, x.data.session);
            }).catch(function (e) { opts.onDone(e && e.message ? e : new Error("Google nie potwierdził logowania. Spróbuj jeszcze raz.")); });
          }
        });
        window.google.accounts.id.renderButton(host, opts.icon ? { type: "icon", theme: "outline", size: "large", shape: "square", locale: "pl" } : {
          type: "standard", theme: opts.dark ? "filled_black" : "outline", size: "large", text: "continue_with",
          shape: "pill", logo_alignment: "center", locale: "pl", width: Math.min(400, Math.max(240, host.clientWidth || 320))
        });
        return true;
      });
    });
  }


  function ready() { return window.supabase && window.supabase.createClient ? Promise.resolve() : load(VENDOR); }
  function session() { return ready().then(function () { return sb().auth.getSession(); }).then(function (r) { return r.data.session; }); }
  function onChange(fn) { return sb().auth.onAuthStateChange(function (event, s) { fn(event, s); }); }
  function signOut() {
    try { localStorage.removeItem(NAME); localStorage.removeItem("edunote.znaki"); } catch (e) {}
    return ready().then(function () { return sb().auth.signOut({ scope: "local" }); });
  }

  window.eduAuth = {
    client: sb, peek: peek, inApp: inApp, sendCode: sendCode, verifyCode: verifyCode, signInApple: signInApple, appleEnabled: appleEnabled,
    mountGoogle: mountGoogle, session: session, onChange: onChange, signOut: signOut, storageKey: STORAGE, ready: ready, open: OPEN,
    initial: initial, personName: personName, rememberName: rememberName, prepareApple: prepareApple
  };
})();
