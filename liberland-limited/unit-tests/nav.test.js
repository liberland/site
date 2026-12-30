// Tests of src/nav.jsx and src/hero.jsx: language, light and dark, headline.
// Run: npm run test:unit

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { React, loadSite, draw, fakeStorage } = require("./load-site");

const h = React.createElement;

// What localStorage does when the visitor has blocked it.
const BLOCKED_STORAGE = {
  getItem() { throw new Error("blocked"); },
  setItem() { throw new Error("blocked"); },
};

/* ── Language switch ─────────────────────────────────────── */

const languageLinks = site => draw(h(site.LangSwitch)).filter(tag => tag.tag === "a");

test("the language switch leads from each version to the other", () => {
  const hrefs = lang => languageLinks(loadSite({ lang })).map(link => link.props.href);

  // An empty address would be no link at all, hence "./".
  assert.deepEqual(hrefs("en"), ["./", "zh/"]);
  assert.deepEqual(hrefs("zh"), ["../", "../zh/"]);
});

test("the language switch marks the current language", () => {
  for (const lang of ["en", "zh"]) {
    const current = languageLinks(loadSite({ lang })).filter(link => link.props["aria-current"]);
    assert.deepEqual(current.map(link => link.props.hrefLang), [lang === "en" ? "en" : "zh-Hans"]);
  }
});

test("choosing a language is remembered and keeps the section", () => {
  // Remembering matters most for a visitor in China who wants English: the
  // home page would send them back to Chinese every time.
  const localStorage = fakeStorage();
  const site = loadSite({ lang: "zh", fakes: { localStorage, location: { hash: "#events" } } });
  const link = { href: "../" };

  languageLinks(site)[0].props.onClick({ currentTarget: link });

  assert.equal(localStorage.stored["ll-lang"], "en");
  assert.equal(link.href, "../#events");
});

test("the language switch works even if nothing can be remembered", () => {
  const site = loadSite({ fakes: { localStorage: BLOCKED_STORAGE, location: { hash: "" } } });
  const link = { href: "zh/" };

  languageLinks(site)[1].props.onClick({ currentTarget: link });

  assert.equal(link.href, "zh/");
});

/* ── Light and dark ──────────────────────────────────────── */

// Opens the site with the given storage. click() presses the switch.
function openWithTheme(localStorage) {
  const site = loadSite({ fakes: { localStorage } });
  const [button] = draw(h(site.ThemeToggle));
  site.effects.forEach(effect => effect());
  return { theme: () => site.document.documentElement.dataset.theme, click: button.props.onClick };
}

test("dark colours chosen earlier come back", () => {
  assert.equal(openWithTheme(fakeStorage({ "ll-theme": "dark" })).theme(), "dark");
});

test("the site is light unless dark was chosen", () => {
  assert.equal(openWithTheme(fakeStorage()).theme(), undefined);
  assert.equal(openWithTheme(fakeStorage({ "ll-theme": "light" })).theme(), undefined);
});

test("the switch changes the colours and remembers the choice", () => {
  const localStorage = fakeStorage();
  const site = openWithTheme(localStorage);

  site.click();

  assert.equal(site.theme(), "dark");
  assert.equal(localStorage.stored["ll-theme"], "dark");
});

test("the switch works even if nothing can be remembered", () => {
  const site = openWithTheme(BLOCKED_STORAGE);

  site.click();

  assert.equal(site.theme(), "dark");
});

/* ── Headline ────────────────────────────────────────────── */

// The pieces that rise one after another, and the headline as it reads.
function headline(phrases) {
  const [title, ...inside] = draw(h(loadSite().HeroTitle, { phrases }));
  return { text: title.text, pieces: inside.filter(tag => tag.props.className === "word").map(tag => tag.text) };
}

test("an English headline rises word by word", () => {
  const { text, pieces } = headline([{ text: "Meet the" }, { text: "people.", em: true }]);

  assert.deepEqual(pieces, ["Meet", "the", "people."]);
  assert.equal(text, "Meet the people. ");
});

test("a Chinese headline rises phrase by phrase, without spaces", () => {
  // Chinese does not put spaces between words. An added one would show as a gap.
  const { text, pieces } = headline([{ text: "探访多瑙河。" }, { text: "了解会员资格。", em: true }]);

  assert.deepEqual(pieces, ["探访多瑙河。", "了解会员资格。"]);
  assert.equal(text, "探访多瑙河。了解会员资格。");
});
