import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {access, readFile} from "node:fs/promises";
import {runInNewContext} from "node:vm";
import test from "node:test";

const root = new URL("../", import.meta.url);
const locales = {
  en: {prefix: "", lang: "en", title: "TourneySmith | Run racket-sport tournaments"},
  es: {prefix: "es/", lang: "es", title: "TourneySmith | Organiza torneos de deportes de raqueta"},
  "es-ES": {prefix: "es-ES/", lang: "es-ES", title: "TourneySmith | Organiza torneos de deportes de raqueta"},
  "pt-BR": {prefix: "pt/", lang: "pt-BR", title: "TourneySmith | Organize torneios de esportes de raquete"},
  fr: {prefix: "fr/", lang: "fr", title: "TourneySmith | Organisez vos tournois de sports de raquette"},
  it: {prefix: "it/", lang: "it", title: "TourneySmith | Organizza tornei di sport con racchetta"},
};
const pages = ["index.html", "privacy.html", "terms.html", "delete-account.html"];
const routeFor = (locale, page) => {
  const suffix = page === "index.html" ? "" : page.replace(/\.html$/, "");
  return `https://tourneysmith.com/${locales[locale].prefix}${suffix}`;
};
const fileFor = (locale, page) => new URL(`${locales[locale].prefix}${page}`, root);
const read = (path) => readFile(new URL(path, root), "utf8");

test("every locale has the complete public page set", async () => {
  for (const locale of Object.keys(locales)) {
    for (const page of pages) await access(fileFor(locale, page));
  }
});

test("each document declares the exact locale language", async () => {
  for (const [locale, config] of Object.entries(locales)) {
    for (const page of pages) {
      const html = await readFile(fileFor(locale, page), "utf8");
      assert.match(html, new RegExp(`<html lang="${config.lang}">`), `${locale}/${page}`);
    }
  }
});

test("canonical and reciprocal hreflang links cover every locale", async () => {
  for (const locale of Object.keys(locales)) {
    for (const page of pages) {
      const html = await readFile(fileFor(locale, page), "utf8");
      assert.ok(html.includes(`<link rel="canonical" href="${routeFor(locale, page)}">`));
      for (const alternate of Object.keys(locales)) {
        assert.ok(html.includes(`hreflang="${alternate}" href="${routeFor(alternate, page)}"`));
      }
      assert.ok(html.includes(`hreflang="x-default" href="${routeFor("en", page)}"`));
    }
  }
});

test("landing metadata is translated", async () => {
  for (const [locale, config] of Object.entries(locales)) {
    const html = await readFile(fileFor(locale, "index.html"), "utf8");
    assert.ok(html.includes(`<title>${config.title}</title>`), locale);
    assert.match(html, /<meta name="description" content="[^\"]{80,}">/);
    assert.ok(html.includes(`<meta property="og:title" content="${config.title}">`));
  }
});

test("the header links home and footer navigation stays in the selected locale", async () => {
  for (const [locale, config] of Object.entries(locales)) {
    const expectedPrefix = `/${config.prefix}`;
    for (const page of pages) {
      const html = await readFile(fileFor(locale, page), "utf8");
      const links = [...html.matchAll(/data-local-link href="([^\"]+)"/g)].map((match) => match[1]);
      const header = html.match(/<header[\s\S]*?<\/header>/)?.[0];
      const footer = html.match(/<footer[\s\S]*?<\/footer>/)?.[0];
      assert.ok(header && footer, `${locale}/${page}`);
      assert.deepEqual([...header.matchAll(/href="([^"]+)"/g)].map(match => match[1]), [expectedPrefix]);
      assert.ok(footer.includes(`href="${expectedPrefix}privacy"`));
      assert.ok(footer.includes(`href="${expectedPrefix}terms"`));
      assert.ok(links.length >= 4, `${locale}/${page} has too few local links`);
      for (const link of links) assert.ok(link.startsWith(expectedPrefix), `${locale}: ${link}`);
    }
  }
});

test("translated pages do not leak common English interface copy", async () => {
  const forbidden = [
    "Home", "Features", "Privacy Policy", "Terms of Service", "Delete account",
    "Open in app", "Contact us", "All rights reserved", "Last updated",
  ];
  for (const locale of Object.keys(locales).filter((value) => value !== "en")) {
    for (const page of pages) {
      const html = await readFile(fileFor(locale, page), "utf8");
      for (const phrase of forbidden) assert.ok(!html.includes(`>${phrase}<`), `${locale}/${page}: ${phrase}`);
    }
  }
});

test("public copy contains no em dashes or prohibited filler", async () => {
  const prohibited = ["\u2014", "seamlessly", "game-changing", "revolutionary", "elevate your"];
  for (const locale of Object.keys(locales)) {
    for (const page of pages) {
      const html = (await readFile(fileFor(locale, page), "utf8")).toLowerCase();
      for (const phrase of prohibited) assert.ok(!html.includes(phrase), `${locale}/${page}: ${phrase}`);
    }
  }
});

test("legal translations share versions and section contracts", async () => {
  const contracts = {
    "privacy.html": {version: "2026-10-26", sections: ["scope", "controller", "collection", "purposes", "providers", "advertising", "sharing", "transfers", "retention", "choices", "rights", "children", "security", "united-states", "brazil", "mexico", "canada-quebec", "eea-uk", "changes", "contact"]},
    "terms.html": {version: "2026-09-16", sections: ["acceptance", "eligibility", "accounts", "service", "conduct", "user-content", "invitations", "billing", "advertising", "store-terms", "apple-license", "deletion", "suspension", "intellectual-property", "disclaimers", "liability", "governing-law", "regional-rights", "availability", "changes", "contact"]},
    "delete-account.html": {version: "2026-10-26", sections: ["before-delete", "in-app", "web-request", "immediate-effects", "retention", "subscriptions", "shared-records", "regional-rights", "help"]},
  };
  for (const [page, contract] of Object.entries(contracts)) {
    for (const locale of Object.keys(locales)) {
      const html = await readFile(fileFor(locale, page), "utf8");
      assert.ok(html.includes(`data-document-version="${contract.version}"`), `${locale}/${page}`);
      assert.deepEqual([...html.matchAll(/data-section="([^\"]+)"/g)].map((match) => match[1]), contract.sections);
    }
  }
});

test("only marketing, invite and player surfaces can auto-select a language", async () => {
  const siteJs = await read("site.js");
  const sandbox = {window: {}, URL};
  runInNewContext(siteJs, sandbox);
  const {shouldAutoLocalize} = sandbox.window.TourneySite;
  assert.equal(shouldAutoLocalize("marketing"), true);
  assert.equal(shouldAutoLocalize("invite"), true);
  assert.equal(shouldAutoLocalize("player"), true);
  for (const page of ["privacy", "terms", "delete-account"]) assert.equal(shouldAutoLocalize(page), false);
  for (const locale of Object.keys(locales)) {
    for (const page of pages.filter((value) => value !== "index.html")) {
      const html = await readFile(fileFor(locale, page), "utf8");
      assert.ok(!html.includes("data-page=\"marketing\""));
      assert.ok(!html.includes("data-page=\"invite\""));
    }
  }
});

test("localized invite routing preserves tokens, queries, and fragments", async () => {
  const siteJs = await read("site.js");
  const sandbox = {window: {}, URL};
  runInNewContext(siteJs, sandbox);
  const {inviteToken, localizedPageUrl} = sandbox.window.TourneySite;
  assert.equal(
    localizedPageUrl("https://tourneysmith.com/invite/A_b-9?utm_source=club&invite=A_b-9#open", "es-ES"),
    "/es-ES/invite/A_b-9?utm_source=club&invite=A_b-9#open",
  );
  assert.equal(
    localizedPageUrl("https://tourneysmith.com/?invite=token-7&campaign=fall", "pt-BR"),
    "/pt/?invite=token-7&campaign=fall",
  );
  assert.equal(localizedPageUrl("https://tourneysmith.com/es//other.example", "en"), "/other.example");
  assert.equal(inviteToken("https://tourneysmith.com/invite/%E0%A4"), null);
  const redirects = await read("_redirects");
  for (const prefix of ["", "es/", "es-ES/", "pt/", "fr/", "it/"]) {
    assert.match(redirects, new RegExp(`^/${prefix}invite/\\*\\s+/${prefix}\\s+200$`, "m"));
  }
});

test("landing copy matches shipped product behavior without purchase claims", async () => {
  const html = await read("index.html");
  for (const value of [
    "Padel", "tennis", "pickleball", "badminton", "squash", "racquetball", "table tennis",
    "single elimination", "double elimination", "round robin", "ladder", "King of the Court",
    "rotating partners", "consolation", "points rankings", "saved players", "placeholder players",
    "player groups", "co-organizers", "live brackets", "venues", "notifications", "Android", "iOS",
  ]) assert.ok(html.toLowerCase().includes(value.toLowerCase()), value);
  for (const claim of ["Buy Pro", "8 tournaments", "unlimited tournaments", "report abuse in the app"]) {
    assert.ok(!html.includes(claim), claim);
  }
});

test("account deletion pages offer partial data deletion without closing the account", async () => {
  const prompts = {
    en: "Want us to delete some of your data but keep your account?",
    es: "¿Quieres que eliminemos algunos de tus datos y conservemos tu cuenta?",
    "es-ES": "¿Quieres que eliminemos algunos de tus datos y conservemos tu cuenta?",
    "pt-BR": "Quer que excluamos alguns dos seus dados, mas mantenhamos sua conta?",
    fr: "Vous voulez que nous supprimions certaines de vos données tout en conservant votre compte ?",
    it: "Vuoi che eliminiamo alcuni dei tuoi dati ma manteniamo il tuo account?",
  };
  for (const [locale, prompt] of Object.entries(prompts)) {
    const html = await readFile(fileFor(locale, "delete-account.html"), "utf8");
    assert.ok(html.includes(prompt), locale);
    assert.match(html, /data-partial-deletion[\s\S]*mailto:privacy@jamdailytools\.com/);
  }
});

test("legal scope records launch regions and the standard Apple EULA decision", async () => {
  const privacy = await read("privacy.html");
  const terms = await read("terms.html");
  const publicLegal = `${privacy}${terms}`;
  for (const region of ["United States", "Brazil", "Mexico", "Canada", "Québec"]) {
    assert.ok(publicLegal.includes(region), region);
  }
  assert.ok(terms.includes("Apple’s Standard Licensed Application End User License Agreement"));
  assert.ok(terms.includes("not currently offered in the EEA or the United Kingdom"));
  assert.ok(!privacy.includes("we signed a separate Firebase data processing agreement"));
  for (const internalNote of [
    "require qualified Brazilian legal review before launch",
    "translations are preparatory",
    "support review and future expansion",
    "plans to appoint EEA and UK Article 27 representatives",
  ]) assert.ok(!publicLegal.includes(internalNote), internalNote);
});

test("verification assets remain unchanged and are not localized", async () => {
  const expected = new Map([
    ["app-ads.txt", "1c79e66b160cac101850929eadd5f0c02c1d8250f5f2e8c967e6a127aa26bf5c"],
    [".well-known/assetlinks.json", "1d1679a91bfd8a18a2f8183e320ebf6964bf930a079ce041a20991db04b30eee"],
  ]);
  for (const [path, digest] of expected) {
    const value = await readFile(new URL(path, root));
    assert.equal(createHash("sha256").update(value).digest("hex"), digest);
  }
  for (const locale of Object.values(locales).filter((value) => value.prefix)) {
    await assert.rejects(access(new URL(`${locale.prefix}app-ads.txt`, root)));
    await assert.rejects(access(new URL(`${locale.prefix}.well-known/assetlinks.json`, root)));
  }
});

test("Android association covers the local release and every Play signing path", async () => {
  const [statement] = JSON.parse(await read(".well-known/assetlinks.json"));
  assert.equal(statement.target.package_name, "com.jamdailytools.tourneysmith");
  assert.deepEqual(statement.target.sha256_cert_fingerprints, [
    "B7:94:EE:15:7E:0D:09:30:E7:ED:17:B4:10:51:7A:B4:18:78:45:47:AF:4F:11:01:32:22:78:91:55:01:9F:17",
    "EA:EA:F8:3E:F4:08:3B:E5:16:CA:2D:0F:24:AC:8D:17:72:B8:64:13:81:4A:31:A5:81:16:70:D4:93:FF:63:CB",
    "E1:35:8C:40:22:C4:8D:5D:08:24:FE:85:27:EF:E1:3A:D1:2D:6F:D2:3D:6E:75:C8:FB:0B:B1:C4:B9:FB:20:60",
    "E3:E9:05:0B:33:13:E0:0F:86:89:A8:E2:86:5E:80:AC:19:92:B0:4F:C7:52:EA:95:7B:E7:86:7C:BE:3C:0F:01",
  ]);
});

test("Apple association file verifies the production iOS app for invite and player paths only", async () => {
  const association = JSON.parse(await read(".well-known/apple-app-site-association"));
  assert.deepEqual(association, {
    applinks: {
      apps: [],
      details: [{
        appID: "25ADYD99Q3.com.jamdailytools.tourneysmith",
        components: [
          {"/": "/invite/*", comment: "Matches TourneySmith invitation URLs."},
          {"/": "/player/*", comment: "Matches TourneySmith player links."},
        ],
      }],
    },
  });
  const headers = await read("_headers");
  assert.match(headers, /^\/\.well-known\/apple-app-site-association\s+Content-Type: application\/json$/m);
  for (const locale of Object.values(locales).filter((value) => value.prefix)) {
    await assert.rejects(access(new URL(`${locale.prefix}.well-known/apple-app-site-association`, root)));
  }
});

test("local links resolve and maintenance documentation matches the locale structure", async () => {
  for (const locale of Object.keys(locales)) {
    for (const page of pages) {
      const html = await readFile(fileFor(locale, page), "utf8");
      const links = [...html.matchAll(/href="(\/[^\"?#]+)"/g)].map((match) => match[1]);
      for (const link of links) {
        if (["/styles.css", "/site.js", "/og-image.png", "/favicon.png", "/apple-touch-icon.png", "/brand-mark.png"].includes(link)) continue;
        const relative = link === "/" ? "index.html" : `${link.replace(/^\//, "").replace(/\/$/, "")}.html`;
        const directoryIndex = `${link.replace(/^\//, "").replace(/\/$/, "")}/index.html`;
        await assert.doesNotReject(async () => {
          try { await access(new URL(relative, root)); } catch { await access(new URL(directoryIndex, root)); }
        }, `${locale}/${page}: ${link}`);
      }
    }
  }
  const readme = await read("README.md");
  for (const value of ["en", "es", "es-ES", "pt-BR", "fr", "it", "/pt/"]) assert.ok(readme.includes(value));
  const checklist = await read("docs/native-review-checklists.md");
  assert.match(checklist, /French[\s\S]*Awaiting native review/);
  assert.match(checklist, /Italian[\s\S]*Awaiting native review/);
  const assetsIgnore = await read(".assetsignore");
  for (const path of ["test", "tools", "docs"]) assert.match(assetsIgnore, new RegExp(`^${path}$`, "m"));
});

test("every landing includes release features in the main feature list", async () => {
  for (const locale of Object.keys(locales)) {
    const html = await readFile(fileFor(locale, "index.html"), "utf8");
    assert.doesNotMatch(html, /roadmap-title/);
    const features = html.match(/<section id="features"[\s\S]*?<\/section>/)?.[0];
    assert.ok(features, locale);
    const cards = [...features.matchAll(/<article class="card"><h3>(.*?)<\/h3><p>(.*?)<\/p><\/article>/g)];
    assert.match(cards[0][2], /Americano/);
    assert.match(cards[0][2], /Mexicano/);
    assert.match(features, /browser|navegador|navigateur/i);
    assert.doesNotMatch(features, /undo a completed round|deshaz el cierre de una ronda|revenez sur la clôture d’un tour|annulla la chiusura di un turno|desfaça o encerramento de uma rodada/i);
  }
});

const playerTitles = {
  en: "Add a player on TourneySmith",
  es: "Agrega a un jugador en TourneySmith",
  "es-ES": "Agrega a un jugador en TourneySmith",
  "pt-BR": "Adicione um jogador no TourneySmith",
  fr: "Ajoutez un joueur sur TourneySmith",
  it: "Aggiungi un giocatore su TourneySmith",
};

function loadSite(siteJs) {
  const sandbox = {window: {}, URL};
  runInNewContext(siteJs, sandbox);
  return sandbox.window.TourneySite;
}

test("each locale has a player page that is never indexed and names no one", async () => {
  const sitemap = await read("sitemap.xml");
  assert.doesNotMatch(sitemap, /player/);
  for (const [locale, config] of Object.entries(locales)) {
    const html = await readFile(fileFor(locale, "player.html"), "utf8");
    const route = `https://tourneysmith.com/${config.prefix}player`;
    assert.match(html, new RegExp(`<html lang="${config.lang}">`), locale);
    assert.ok(html.includes(`<title>${playerTitles[locale]}</title>`), locale);
    assert.ok(html.includes(`<meta property="og:title" content="${playerTitles[locale]}">`), locale);
    assert.match(html, /<meta property="og:description" content="[^"]{60,}">/, locale);
    assert.ok(html.includes(`<meta property="og:url" content="${route}">`), locale);
    assert.ok(html.includes(`<meta property="og:image" content="https://tourneysmith.com/og-image.png">`), locale);
    assert.ok(html.includes(`<meta name="robots" content="noindex, nofollow">`), locale);
    assert.doesNotMatch(html, /rel="canonical"|hreflang=/, locale);
    assert.ok(html.includes(`data-page="player"`), locale);
    // The code arrives only in the address; the page never carries one.
    const head = html.match(/<head>[\s\S]*?<\/head>/)[0];
    assert.doesNotMatch(head, /[23456789BCDFGHJKLMNPQRSTVWXZ]{6}(?![a-z])/, locale);
    assert.doesNotMatch(html.toLowerCase(), /\u2014|seamlessly|game-changing|revolutionary|elevate your/, locale);
    if (locale !== "en") assert.ok(!html.includes(">Open in app<"), locale);
    for (const id of ["player", "player-invalid", "open-app"]) assert.ok(html.includes(`id="${id}"`), `${locale}: ${id}`);
  }
});

test("the player reader keeps the app's link rules and stays apart from invites", async () => {
  const {playerCode, inviteToken, localizedPageUrl} = loadSite(await read("site.js"));
  const valid = (code) => ({valid: true, code});
  assert.deepEqual({...playerCode("https://tourneysmith.com/player/B7K2QX")}, valid("B7K2QX"));
  assert.deepEqual({...playerCode("https://tourneysmith.com/player/b7k2qx?ref=sms#top")}, valid("B7K2QX"));
  assert.deepEqual({...playerCode("https://tourneysmith.com/fr/player/B7K2QX")}, valid("B7K2QX"));
  assert.deepEqual({...playerCode("https://tourneysmith.com/es-ES/player/B7K2QX?invite=token-1")}, valid("B7K2QX"));
  for (const path of [
    "/player", "/player/", "/player/B7K2Q", "/player/B7K2QXZ", "/player/B7K2QO", "/player/B7K%32QX",
    "/player/B7K2QX%2Fextra", "/player/B7K2QX/extra", "/player//B7K2QX", "/player/%23B7K2QX", "/player/B7K%202QX",
  ]) {
    assert.deepEqual({...playerCode(`https://tourneysmith.com${path}`)}, {valid: false}, path);
  }
  for (const path of ["/", "/invite/B7K2QX", "/players/B7K2QX", "/privacy"]) {
    assert.equal(playerCode(`https://tourneysmith.com${path}`), null, path);
  }
  assert.equal(inviteToken("https://tourneysmith.com/player/B7K2QX"), null);
  assert.equal(inviteToken("https://tourneysmith.com/player/B7K2QX?invite=token-1"), "token-1");
  assert.equal(
    localizedPageUrl("https://tourneysmith.com/player/B7K2QX?ref=sms#top", "fr"),
    "/fr/player/B7K2QX?ref=sms#top",
  );
  assert.equal(localizedPageUrl("https://tourneysmith.com/it/player/B7K2QX", "en"), "/player/B7K2QX");
});

test("player links rewrite to their page and get the invite protections", async () => {
  const redirects = await read("_redirects");
  for (const prefix of ["", "es/", "es-ES/", "pt/", "fr/", "it/"]) {
    assert.match(redirects, new RegExp(`^/${prefix}player/\\*\\s+/${prefix}player\\s+200$`, "m"));
  }
  const headers = await read("_headers");
  for (const path of ["/player", "/player/*", "/:locale/player", "/:locale/player/*"]) {
    const escaped = path.replace(/[*]/g, "\\*");
    assert.match(
      headers,
      new RegExp(`^${escaped}\\n  ! Cache-Control\\n  Cache-Control: no-store\\n  X-Robots-Tag: noindex, nofollow$`, "m"),
      path,
    );
  }
  assert.match(headers, /^\/\*\n  Referrer-Policy: no-referrer$/m);
});

function visitPlayerPage(siteJs, path) {
  const nodes = {};
  const node = (name) => nodes[name] ??= {
    name,
    textContent: "",
    hiddenClass: name !== "player",
    listeners: {},
    classList: {
      add() { nodes[name].hiddenClass = true; },
      remove() { nodes[name].hiddenClass = false; },
    },
    addEventListener(type, listener) { this.listeners[type] = listener; },
  };
  node("player");
  node("player-invalid").hiddenClass = true;
  const navigations = [];
  const document = {
    body: {dataset: {locale: "en", page: "player"}},
    cookie: "tourneysmith-preferences=language=en",
    addEventListener(type, listener) { if (type === "DOMContentLoaded") this.ready = listener; },
    querySelectorAll() { return []; },
    querySelector(selector) {
      if (selector === "[data-language-select]") return {addEventListener() {}};
      return node(selector);
    },
    getElementById: (id) => node(id),
  };
  const location = {
    href: `https://tourneysmith.com${path}`,
    assign: (url) => navigations.push(url),
    replace: (url) => navigations.push(url),
  };
  const window = {document, location, navigator: {languages: ["en"]}};
  runInNewContext(siteJs, {window, URL, URLSearchParams});
  document.ready();
  return {nodes, navigations, location};
}

test("a player page shows the code, opens the app on load and again when tapped", async () => {
  const siteJs = await read("site.js");
  const page = visitPlayerPage(siteJs, "/player/b7k2qx?ref=sms");
  assert.equal(page.location.href, "tourneysmith://player/B7K2QX");
  assert.deepEqual(page.navigations, []);
  assert.equal(page.nodes["[data-player-code]"].textContent, "#B7K2QX");
  assert.equal(page.nodes["[data-player-code-row]"].hiddenClass, false);
  assert.equal(page.nodes["open-app"].hiddenClass, false);
  assert.equal(page.nodes["player-invalid"].hiddenClass, true);

  page.location.href = "https://tourneysmith.com/player/b7k2qx?ref=sms";
  page.nodes["open-app"].listeners.click();
  assert.equal(page.location.href, "tourneysmith://player/B7K2QX");
});

test("a broken player link says so and never offers to open the app", async () => {
  const siteJs = await read("site.js");
  for (const path of ["/player/B7K2Q", "/player/", "/player/B7K2QX/extra"]) {
    const page = visitPlayerPage(siteJs, path);
    assert.equal(page.nodes.player.hiddenClass, true, path);
    assert.equal(page.nodes["player-invalid"].hiddenClass, false, path);
    assert.equal(page.nodes["open-app"]?.hiddenClass ?? true, true, path);
    assert.ok(!page.nodes["open-app"]?.listeners?.click, path);
    assert.deepEqual(page.navigations, [], path);
  }
});
