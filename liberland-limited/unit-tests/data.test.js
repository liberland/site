// Tests of src/data.jsx: company facts and the choice of upcoming events.
// Run: npm run test:unit
//
// Whether the facts are true cannot be tested here. What can be is that the
// places where a fact is written down twice still agree.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { ROOT, loadSite, readHtml } = require("./load-site");

const site = loadSite();
const { COMPANY, MAIL, LINKS, PHOTOS, upcomingEvents } = site.LL_DATA;

// What visitors see at noon on the given day.
// Array.from, because assert does not take a list made in the site's own context as
// equal to one made here.
const eventsOn = day => Array.from(upcomingEvents(new Date(`${day}T12:00:00`)), event => event.id);

/* ── Upcoming events ─────────────────────────────────────── */

test("events are listed until the day they end", () => {
  assert.deepEqual(eventsOn("2026-10-25"), ["longevity", "winterAlchemy"]);
  // Limit case: on its last day the event is still going on.
  assert.deepEqual(eventsOn("2026-11-22"), ["longevity", "winterAlchemy"]);
});

test("an event disappears the day after it ends", () => {
  // Nobody has to remember to remove it.
  assert.deepEqual(eventsOn("2026-11-23"), ["winterAlchemy"]);
  assert.deepEqual(eventsOn("2026-12-14"), []);
});

test("the comparison of dates works across months and years", () => {
  // Dates are compared as text. "2027-01-02" must not count as earlier than
  // "2026-12-13" just because January comes before December.
  assert.deepEqual(eventsOn("2026-09-30"), ["longevity", "winterAlchemy"]);
  assert.deepEqual(eventsOn("2027-01-02"), []);
});

test("a date is written with two digits for the month and the day", () => {
  // Without the zeros "2026-9-5" would sort after "2026-11-21".
  assert.equal(site.isoDate(new Date(2026, 8, 5)), "2026-09-05");
});

test("the day is the visitor's own, even just around midnight", () => {
  // Built from local time on purpose. In Greenwich it may already be, or still
  // be, another day.
  assert.equal(site.isoDate(new Date(2026, 10, 22, 0, 1)), "2026-11-22");
  assert.equal(site.isoDate(new Date(2026, 10, 22, 23, 59)), "2026-11-22");
});

test("no event ends before it starts", () => {
  for (const event of site.EVENTS) assert.ok(event.start <= event.end, event.id);
});

/* ── Files and links ─────────────────────────────────────── */

test("every photo is stored in the repository", () => {
  for (const file of [...Object.values(PHOTOS), ...site.EVENTS.map(event => event.image)]) {
    assert.ok(fs.existsSync(path.join(ROOT, file)), file);
  }
});

test("links to other sites are https", () => {
  for (const url of [...Object.values(LINKS), ...site.EVENTS.map(event => event.url)]) {
    assert.match(url, /^https:\/\//);
  }
});

test("enquiry e-mails go to the company with a readable subject", () => {
  // Written out by hand. Spaces have to be %20, or some mail programs cut the
  // subject after the first word.
  assert.equal(MAIL.membership, "mailto:info@liberland.org?subject=Liberland%20Limited%20membership%20enquiry");
  assert.equal(MAIL.general, "mailto:info@liberland.org?subject=Liberland%20Limited%20enquiry");
});

/* ── The same facts in the HTML files ────────────────────── */

test("the certificate number starts with the registration number", () => {
  assert.ok(COMPANY.brc.startsWith(`${COMPANY.brn}-`));
});

for (const lang of ["en", "zh"]) {
  test(`the ${lang} page tells visitors without JavaScript the same facts`, () => {
    // They see only the <noscript> part, which is typed by hand and easily
    // forgotten when something changes.
    const noscript = readHtml(lang).match(/<noscript>([\s\S]*)<\/noscript>/)[1];

    for (const fact of [COMPANY.name, COMPANY.brn, COMPANY.office.join(", "), MAIL.membership]) {
      assert.ok(noscript.includes(fact), fact);
    }
  });

  test(`the ${lang} page tells search engines the same facts`, () => {
    const json = readHtml(lang).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];

    const company = JSON.parse(json);

    assert.equal(company.legalName, COMPANY.name);
    assert.equal(company.email, COMPANY.email);
    assert.equal(company.identifier.value, COMPANY.brn);
    assert.equal(`${company.address.streetAddress}, ${company.address.addressLocality}`, COMPANY.office.join(", "));
  });
}
