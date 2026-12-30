// Tests of src/i18n/en.jsx and zh.jsx: the texts in both languages.
// Run: npm run test:unit
//
// The quality of the translation is up to a person. These tests find what is
// easily missed: a text added to one language only, or a link that differs.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadSite } = require("./load-site");

const en = loadSite({ lang: "en" });
const zh = loadSite({ lang: "zh" });

/* ── Dates of events ─────────────────────────────────────── */

test("English dates name the month and the year only once if they can", () => {
  const { formatRange } = en.LL_T;

  assert.equal(formatRange("2026-11-21", "2026-11-22"), "21–22 November 2026");
  assert.equal(formatRange("2026-11-30", "2026-12-01"), "30 November – 1 December 2026");
  // The same month in two years must not be taken for one month.
  assert.equal(formatRange("2026-12-31", "2027-12-01"), "31 December 2026 – 1 December 2027");
});

test("Chinese dates name the month and the year only once if they can", () => {
  const { formatRange } = zh.LL_T;

  assert.equal(formatRange("2026-11-21", "2026-11-22"), "2026年11月21日至22日");
  assert.equal(formatRange("2026-11-30", "2026-12-01"), "2026年11月30日至12月1日");
  assert.equal(formatRange("2026-12-31", "2027-12-01"), "2026年12月31日至2027年12月1日");
});

/* ── Both languages say the same ─────────────────────────── */

// The path of every value in the texts, such as "faq.items.3.q". Rich text and
// lists of address lines are taken as one value: a sentence may be split into
// parts differently in another language.
function pathsOf(value, path = "") {
  const isRich = Array.isArray(value) && value.some(part => typeof part === "string");
  if (isRich || typeof value !== "object" || value.href && value.text && !value.title) return [path];
  return Object.entries(value).flatMap(([key, inner]) => pathsOf(inner, path ? `${path}.${key}` : key));
}

test("no text is missing in either language", () => {
  // A missing one would leave an empty place or stop the page from being drawn.
  assert.deepEqual(pathsOf(zh.LL_T).sort(), pathsOf(en.LL_T).sort());
});

test("every event has its wording in both languages", () => {
  // An event without it would stop the whole page from being drawn.
  for (const { id } of en.EVENTS) {
    for (const site of [en, zh]) {
      const wording = site.LL_T.events.items[id];
      for (const key of ["title", "alt", "where", "text"]) {
        assert.ok(wording?.[key], `${site.LL_LANG} ${id} ${key}`);
      }
    }
  }
});

// All links in the texts, in order.
function linksIn(value) {
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, inner]) => (key === "href" ? [inner] : linksIn(inner)));
}

test("both languages lead to the same places", () => {
  // The one difference on purpose: the Companies Registry has a Chinese page.
  const inEnglishTerms = linksIn(zh.LL_T).map(href => (href === zh.LL_T.registry ? en.LL_T.registry : href));

  assert.deepEqual(inEnglishTerms, linksIn(en.LL_T));
});
