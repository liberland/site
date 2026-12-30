// Tests of the whole page: src/app.jsx, the sections and the HTML files.
// Run: npm run test:unit
//
// Both language versions are drawn once in Node. That is enough to check links,
// ids and order. Whether they look right is up to the browser tests in tests/.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { loadSite, draw, readHtml, scriptsOf } = require("./load-site");

/* ── Both versions ───────────────────────────────────────── */

for (const lang of ["en", "zh"]) {
  const tags = draw(loadSite({ lang }).page);
  const ids = tags.map(tag => tag.props.id).filter(Boolean);

  test(`the ${lang} page has all sections in the agreed order`, () => {
    const sections = tags.filter(tag => tag.tag === "section").map(tag => tag.props.id);

    assert.deepEqual(sections, ["hero", "about", "membership", "events", "visit", "company", "contact", "faq"]);
  });

  test(`every #section that the ${lang} page links to exists once`, () => {
    // A wrong link gives no error: it just does nothing.
    const targets = tags.filter(tag => tag.props.href?.startsWith("#")).map(tag => tag.props.href.slice(1));

    for (const id of targets) assert.equal(ids.filter(other => other === id).length, 1, `#${id}`);
  });

  test(`the ${lang} page shows no leftover of a missing value`, () => {
    // What a typo in a name turns into on the page.
    assert.doesNotMatch(tags.map(tag => tag.text).join(" "), /undefined|NaN|\[object Object\]/);
  });

  test(`photos on the ${lang} page are found from its folder`, () => {
    // The Chinese page is one folder deeper than the English one.
    const start = lang === "en" ? "assets/" : "../assets/";

    for (const image of tags.filter(tag => tag.tag === "img")) {
      assert.ok(image.props.src.startsWith(start), image.props.src);
    }
  });
}

test("both pages load the same scripts, each with its own language", () => {
  // Order matters, because a file can use only what was loaded before it. A new
  // file is easily added to one page only.
  assert.deepEqual(scriptsOf("zh"), scriptsOf("en").map(file => file.replace("i18n/en", "i18n/zh")));
});

/* ── Events ──────────────────────────────────────────────── */

const eventsSection = today => {
  const tags = draw(loadSite({ today }).page);
  const start = tags.findIndex(tag => tag.props.id === "events");
  const end = tags.findIndex(tag => tag.props.id === "visit");
  return tags.slice(start, end);
};

test("events are shown while they are ahead, with a link to the organiser", () => {
  const links = eventsSection("2026-10-25").filter(tag => tag.tag === "a").map(tag => tag.props.href);

  assert.deepEqual(links, [
    "https://ark.ll.land/events/longevity-retreat",
    "https://ark.ll.land/events/winter-alchemy-retreat",
    "https://ark.ll.land/events",
  ]);
});

test("with no events ahead the section says so and keeps the calendar", () => {
  // An empty space under the heading would look like a broken page.
  const section = eventsSection("2026-12-14");

  assert.match(section[0].text, /No upcoming events are listed/);
  assert.deepEqual(section.filter(tag => tag.tag === "a").map(tag => tag.props.href), ["https://ark.ll.land/events"]);
});

/* ── Links to a section ──────────────────────────────────── */

// Opens the page at the given #hash. Returns the ids it scrolled to; goTo()
// changes the hash afterwards, as a click on a link does.
function openAt(hash) {
  const scrolledTo = [];
  const listeners = {};
  const site = loadSite({
    fakes: {
      location: { hash },
      addEventListener: (name, listener) => { listeners[name] = listener; },
      innerHeight: 900,
      document: {
        documentElement: { dataset: {} },
        getElementById: id => (["visit", "contact", "events"].includes(id)
          ? { scrollIntoView: () => scrolledTo.push(id) }
          : null),
        querySelectorAll: () => [],
      },
      IntersectionObserver: class {},
    },
  });
  site.useSectionLinks();
  site.effects.forEach(effect => effect());
  const goTo = newHash => { site.location.hash = newHash; listeners.hashchange(); };
  return { scrolledTo, goTo };
}

test("a link to a section scrolls to it when the page opens", () => {
  // The browser tries this before anything is drawn and gives up.
  assert.deepEqual(openAt("#contact").scrolledTo, ["contact"]);
});

test("links to the old names of sections still work", () => {
  // They are out there in e-mails and on other sites.
  assert.deepEqual(openAt("#residences").scrolledTo, ["visit"]);
  assert.deepEqual(openAt("#gatherings").scrolledTo, ["events"]);
  assert.deepEqual(openAt("#correspondence").scrolledTo, ["contact"]);
});

test("an unknown or missing section leaves the page at the top", () => {
  assert.deepEqual(openAt("#gone").scrolledTo, []);
  assert.deepEqual(openAt("").scrolledTo, []);
});

test("later on, only the old names need our help", () => {
  // The browser scrolls to the current ones itself. Doing it twice would break
  // its smooth movement.
  const page = openAt("");

  page.goTo("#contact");
  assert.deepEqual(page.scrolledTo, []);

  page.goTo("#residences");
  assert.deepEqual(page.scrolledTo, ["visit"]);
});

/* ── Fading in ───────────────────────────────────────────── */

test("only what is below the screen fades in, and only once", () => {
  // An element already on the screen must not be hidden, or somebody coming
  // through a link to a section would land on an empty place.
  const element = top => {
    const classes = [];
    return { classes, classList: { add: name => classes.push(name) }, getBoundingClientRect: () => ({ top }) };
  };
  const onScreen = element(100);
  const below = element(2000);
  const watched = new Set();
  let onScroll;
  const site = loadSite({
    fakes: {
      innerHeight: 900,
      document: { getElementById: () => null, documentElement: { dataset: {} }, querySelectorAll: () => [onScreen, below] },
      IntersectionObserver: class {
        constructor(callback) { onScroll = callback; }
        observe(watchedElement) { watched.add(watchedElement); }
        unobserve(watchedElement) { watched.delete(watchedElement); }
      },
    },
  });
  site.useRevealOnScroll();
  site.effects.forEach(effect => effect());
  assert.deepEqual(onScreen.classes, []);
  assert.deepEqual(below.classes, ["reveal"]);

  onScroll([{ target: below, isIntersecting: false }]);
  assert.deepEqual(below.classes, ["reveal"]); // not on the screen yet

  onScroll([{ target: below, isIntersecting: true }]);
  assert.deepEqual(below.classes, ["reveal", "in"]);
  assert.equal(watched.size, 0);
});

/* ── Which language the home page opens in ───────────────── */

// Runs the script from the <head> of index.html for one visitor. Returns the
// address it goes to, or null if it stays on the English page.
function openHomePage({ language, timeZone = "Europe/Prague", remembered = null, blocked = false }) {
  const script = readHtml("en").match(/<script>\s*(\(function \(\) \{[\s\S]*?\}\)\(\);)/)[1];
  let wentTo = null;
  vm.runInNewContext(script, {
    localStorage: { getItem: () => { if (blocked) throw new Error("blocked"); return remembered; } },
    navigator: { language, languages: [language] },
    Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone }) }) },
    location: { search: "?a=1", hash: "#events", replace: address => { wentTo = address; } },
  });
  return wentTo;
}

test("Simplified Chinese browsers get the Chinese page, at the same section", () => {
  for (const language of ["zh", "zh-CN", "zh-SG", "zh-Hans", "zh-Hans-HK"]) {
    assert.equal(openHomePage({ language }), "zh/?a=1#events", language);
  }
});

test("Traditional Chinese and other languages stay on the English page", () => {
  // The site has only Simplified Chinese, which readers of Traditional Chinese
  // may not want.
  for (const language of ["zh-TW", "zh-HK", "zh-Hant", "en-US", "cs"]) {
    assert.equal(openHomePage({ language }), null, language);
  }
});

test("a mainland China time zone is enough, Hong Kong is not", () => {
  assert.equal(openHomePage({ language: "en-US", timeZone: "Asia/Shanghai" }), "zh/?a=1#events");
  assert.equal(openHomePage({ language: "en-US", timeZone: "Asia/Hong_Kong" }), null);
});

test("a language chosen earlier always wins", () => {
  assert.equal(openHomePage({ language: "zh-CN", timeZone: "Asia/Shanghai", remembered: "en" }), null);
  assert.equal(openHomePage({ language: "en-US", remembered: "zh" }), "zh/?a=1#events");
});

test("the language is still guessed when nothing can be remembered", () => {
  assert.equal(openHomePage({ language: "zh-CN", blocked: true }), "zh/?a=1#events");
});
