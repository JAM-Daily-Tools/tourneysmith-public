(function (global) {
  "use strict";

  var localePrefixes = {
    en: "",
    es: "es",
    "es-ES": "es-ES",
    "pt-BR": "pt",
    fr: "fr",
    it: "it",
  };

  function shouldAutoLocalize(pageType) {
    return pageType === "marketing" || pageType === "invite" || pageType === "player";
  }

  function localeFromLanguages(languages) {
    var values = Array.isArray(languages) ? languages : [];
    for (var index = 0; index < values.length; index += 1) {
      var language = String(values[index]).toLowerCase();
      if (language === "es-es" || language.startsWith("es-es-")) return "es-ES";
      if (language === "pt" || language.startsWith("pt-")) return "pt-BR";
      if (language === "es" || language.startsWith("es-")) return "es";
      if (language === "fr" || language.startsWith("fr-")) return "fr";
      if (language === "it" || language.startsWith("it-")) return "it";
      if (language === "en" || language.startsWith("en-")) return "en";
    }
    return "en";
  }

  function stripLocale(pathname) {
    return pathname.replace(/^\/(?:es-ES|es|pt|fr|it)(?=\/|$)/, "") || "/";
  }

  function localizedPageUrl(input, locale) {
    var parsed = new URL(input, "https://tourneysmith.com");
    var path = stripLocale(parsed.pathname).replace(/^\/+/, "/");
    var prefix = localePrefixes[locale] || "";
    var localizedPath = prefix ? "/" + prefix + (path === "/" ? "/" : path) : path;
    return localizedPath + parsed.search + parsed.hash;
  }

  function inviteToken(locationValue) {
    var parsed = new URL(locationValue, "https://tourneysmith.com");
    var queryToken = parsed.searchParams.get("invite");
    if (queryToken && queryToken.trim()) return queryToken.trim();
    var match = stripLocale(parsed.pathname).match(/^\/invite\/([^/?#]+)/);
    if (!match) return null;
    try {
      return decodeURIComponent(match[1]);
    } catch (_) {
      return null;
    }
  }

  // RF-35: the app's own rules. One path segment of exactly six code characters, read before
  // any decoding, so an escaped character or a second segment is a broken link; the query and
  // fragment are ignored. Kept apart from inviteToken: a player link never claims an invite.
  var playerCodePattern = /^[23456789BCDFGHJKLMNPQRSTVWXZ]{6}$/i;

  function playerCode(locationValue) {
    var parsed = new URL(locationValue, "https://tourneysmith.com");
    var match = stripLocale(parsed.pathname).match(/^\/player(?:\/(.*))?$/);
    if (!match) return null;
    var segment = match[1] || "";
    return playerCodePattern.test(segment)
      ? {valid: true, code: segment.toUpperCase()}
      : {valid: false};
  }

  global.TourneySite = {
    inviteToken: inviteToken,
    playerCode: playerCode,
    localeFromLanguages: localeFromLanguages,
    localizedPageUrl: localizedPageUrl,
    shouldAutoLocalize: shouldAutoLocalize,
  };

  if (!global.document) return;

  var document = global.document;
  var cookieName = "tourneysmith-preferences";
  var stored = document.cookie.match(/(?:^|; *)tourneysmith-preferences=([^;]*)/);
  var saved = new URLSearchParams(stored ? stored[1] : "");

  document.addEventListener("DOMContentLoaded", function () {
    var body = document.body;
    var currentLocale = body.dataset.locale || "en";
    var pageType = body.dataset.page || "legal";
    var currentUrl = global.location.href;
    var token = inviteToken(currentUrl);

    document.querySelectorAll("[data-current-year]").forEach(function (node) {
      node.textContent = String(new Date().getFullYear());
    });

    var languageSelect = document.querySelector("[data-language-select]");
    languageSelect.value = currentLocale;
    languageSelect.addEventListener("change", function () {
      var locale = languageSelect.value;
      if (!Object.hasOwn(localePrefixes, locale)) return;
      document.cookie = cookieName + "=language=" + locale +
        "; Path=/; Max-Age=31536000; SameSite=Lax; Secure";
      global.location.assign(localizedPageUrl(global.location.href, locale));
    });

    if (token && pageType === "marketing") pageType = "invite";

    if (shouldAutoLocalize(pageType) && currentLocale === "en") {
      var selected = saved.get("language");
      if (!selected) {
        try { selected = global.localStorage.getItem("tourneysmith-language"); } catch (_) {}
      }
      var preferred = Object.hasOwn(localePrefixes, selected)
        ? selected
        : localeFromLanguages(global.navigator.languages || [global.navigator.language]);
      if (preferred !== "en") {
        global.location.replace(localizedPageUrl(currentUrl, preferred));
        return;
      }
    }

    if (pageType === "player") {
      var player = playerCode(currentUrl);
      if (!player || !player.valid) {
        document.getElementById("player").classList.add("hidden");
        document.getElementById("player-invalid").classList.remove("hidden");
        return;
      }
      document.querySelector("[data-player-code]").textContent = "#" + player.code;
      document.querySelector("[data-player-code-row]").classList.remove("hidden");
      document.querySelector("[data-player-note]").classList.remove("hidden");
      // Opens on load like invites, so links work where the app's web link isn't verified.
      // The page stays put without the app, and the app still adds no one until its own Add.
      function launchPlayer() {
        global.location.href = "tourneysmith://player/" + player.code;
      }
      var openPlayer = document.getElementById("open-app");
      openPlayer.classList.remove("hidden");
      openPlayer.addEventListener("click", launchPlayer);
      launchPlayer();
      return;
    }

    if (pageType === "invite") {
      body.dataset.page = "invite";
      var landing = document.getElementById("landing");
      var invite = document.getElementById("invite");
      if (landing) landing.classList.add("hidden");
      if (invite) invite.classList.remove("hidden");

      function launchInvite() {
        global.location.href = "tourneysmith://invite/" + encodeURIComponent(token);
      }

      var openButton = document.getElementById("open-app");
      if (openButton) openButton.addEventListener("click", launchInvite);
      launchInvite();
    }
  });
})(typeof window === "undefined" ? this : window);
