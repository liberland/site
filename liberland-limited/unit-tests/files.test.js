// Tests of the files made for search engines: sitemap.xml and robots.txt.
// Run: npm run test:unit
//
// Visitors never open them, so nobody would notice a page that is missing there.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { ROOT } = require("./load-site");

const read = file => fs.readFileSync(path.join(ROOT, file), "utf8");
const DOMAIN = `https://${read("CNAME").trim()}`;

// Folders that hold no pages, or somebody else's.
const NOT_PAGES = ["assets", "src", "tests", "unit-tests", "vendor", "node_modules", "test-results", "playwright-report"];

// Every folder with an index.html, as its address: "/", "/zh/", "/privacy/", …
function pagesIn(folder = "") {
  const inside = fs.readdirSync(path.join(ROOT, folder), { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !NOT_PAGES.includes(entry.name))
    .flatMap(entry => pagesIn(`${folder}${entry.name}/`));
  return fs.existsSync(path.join(ROOT, folder, "index.html")) ? [`/${folder}`, ...inside] : inside;
}

// Each <url> of the sitemap: its address, and the address of each language version.
const entries = read("sitemap.xml").split("<url>").slice(1).map(part => ({
  page: part.match(/<loc>(.*?)<\/loc>/)[1],
  versions: Object.fromEntries([...part.matchAll(/hreflang="(.*?)" href="(.*?)"/g)].map(match => [match[1], match[2]])),
}));

test("the sitemap lists exactly the pages that exist", () => {
  assert.deepEqual(entries.map(entry => entry.page).sort(), pagesIn().map(page => DOMAIN + page).sort());
});

test("the sitemap pairs each page with its other language", () => {
  // The pair must be the same from both sides, otherwise search engines ignore it.
  for (const { page, versions } of entries) {
    const english = page.replace(`${DOMAIN}/zh/`, `${DOMAIN}/`);
    assert.deepEqual(versions, {
      "en": english,
      "zh-Hans": english.replace(`${DOMAIN}/`, `${DOMAIN}/zh/`),
      "x-default": english, // for all other languages
    }, page);
  }
});

test("search engines may read the whole site and are told about the sitemap", () => {
  const lines = read("robots.txt").split("\n").filter(Boolean);
  assert.deepEqual(lines, ["User-agent: *", "Allow: /", `Sitemap: ${DOMAIN}/sitemap.xml`]);
});
