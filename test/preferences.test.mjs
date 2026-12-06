import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";
import {runInNewContext} from "node:vm";

test("footer remembers only language and preserves the selected locale", async () => {
  const source = await readFile(new URL("../site.js", import.meta.url), "utf8");
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /<footer[\s\S]*data-language-select/);
  assert.doesNotMatch(html, /data-theme-select/);
  let cookie = "tourneysmith-preferences=theme=dark&language=fr";
  const redirects = [];

  function visit(path, locale, page) {
    const controls = {};
    const document = {
      body: {dataset: {locale, page}},
      get cookie() { return cookie.split(";")[0]; },
      set cookie(value) { cookie = value; },
      addEventListener(type, listener) { if (type === "DOMContentLoaded") this.ready = listener; },
      querySelectorAll() { return []; },
      querySelector(selector) {
        return controls[selector] = {addEventListener(type, listener) { this.change = listener; }};
      },
    };
    const window = {
      document,
      location: {
        href: "https://tourneysmith.com" + path,
        assign: url => redirects.push(url),
        replace: url => redirects.push(url),
      },
      navigator: {languages: ["en"]},
    };
    runInNewContext(source, {window, URL, URLSearchParams});
    document.ready();
    return controls;
  }

  visit("/", "en", "marketing");
  assert.deepEqual(redirects, ["/fr/"]);

  const controls = visit("/privacy", "en", "privacy");
  const language = controls["[data-language-select]"];
  assert.equal(language.value, "en");
  assert.deepEqual(redirects, ["/fr/"]);
  language.value = "it";
  language.change();
  assert.equal(cookie, "tourneysmith-preferences=language=it; Path=/; Max-Age=31536000; SameSite=Lax; Secure");
  assert.deepEqual(redirects, ["/fr/", "/it/privacy"]);

  visit("/", "en", "marketing");
  assert.deepEqual(redirects, ["/fr/", "/it/privacy", "/it/"]);
});
