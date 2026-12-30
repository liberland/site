// Facts shared by every language version: company, addresses of links, events, photos.
// Wording lives in src/i18n/<lang>.jsx. Loaded first; the other files read it from
// window.LL_DATA.
//
// The company particulars below were supplied by the owner. 64816138 is the Hong Kong
// Business Registration Number; it is not a Companies Registry incorporation number, and
// it must not be confused with UK company 15671292 (a separate LIBERLAND LIMITED).
//
// The earlier membership tiers, prices and invented event programme were removed from the
// public site on 25 October 2026. They remain in git history (commit 394b88c) for
// reconciliation; do not republish them without signed terms and real fulfilment.

const COMPANY = {
  name: "Liberland Limited",
  brn: "64816138",
  brc: "64816138-000",
  office: ["Room 1601, 16th Floor", "Wing On Centre", "111 Connaught Road Central", "Hong Kong"],
  email: "info@liberland.org",
};

// Links that open an email with the subject filled in, so that the recipient can tell
// membership enquiries from the rest. The noscript text of both index.html files repeats
// the first one.
const MAIL = {
  membership: `mailto:${COMPANY.email}?subject=Liberland%20Limited%20membership%20enquiry`,
  general: `mailto:${COMPANY.email}?subject=Liberland%20Limited%20enquiry`,
};

// Other websites we point to. The Chinese page has its own link to the Companies
// Registry, in src/i18n/zh.jsx.
const LINKS = {
  registryInfo: "https://www.cr.gov.hk/en/electronic/e-servicesportal/e-search.htm",
  registrySearch: "https://www.e-services.cr.gov.hk/",
  liberland: "https://liberland.org/",
  application: "https://liberland.org/application",
  liberlandFaq: "https://liberland.org/faq",
  docs: "https://docs.liberland.org/",
  ark: "https://ark.ll.land/",
  arkExperience: "https://ark.ll.land/experiences/experience-liberland",
  arkContact: "https://ark.ll.land/contact",
  arkEvents: "https://ark.ll.land/events",
  arkMap: "https://www.openstreetmap.org/search?query=Mirni%20Dunav%203%2C%20Apatin%2C%20Serbia",
};

// Events published by Ark Village, checked against ark.ll.land/events on 25 October 2026.
// Ark Village organises and sells these; Liberland Limited does not. Each one disappears
// from the page the day after it ends; when none are left, only the calendar link remains.
//
// id must match a key of events.items in every src/i18n file, where the wording is.
const EVENTS = [
  { id: "longevity", start: "2026-11-21", end: "2026-11-22", url: "https://ark.ll.land/events/longevity-retreat", image: "assets/photos/longevity-ark-retreat.webp" },
  { id: "winterAlchemy", start: "2026-12-12", end: "2026-12-13", url: "https://ark.ll.land/events/winter-alchemy-retreat", image: "assets/photos/winter-alchemy-retreat.webp" },
];

// Stored here so they cannot break when another site changes. The hero is an aerial view
// of the Danube supplied by the owner; the rest are Ark Village photos and event artwork
// published on ark.ll.land (October 2026), credited as "Photo: Ark Village".
const PHOTOS = {
  hero: "assets/photos/danube-aerial.webp",
  arkAerial: "assets/photos/ark-village-aerial.webp",
  experience: "assets/photos/danube-beach.webp",
  contact: "assets/photos/ark-village-paddleboard.webp",
};

// "2026-11-22", by the visitor's own calendar. toISOString() would give the date in
// Greenwich, which around midnight is a different day.
function isoDate(date) {
  const twoDigits = number => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}

// Events that have not ended yet; one that ends today still counts. Dates written as
// year-month-day sort the same as text, so they can be compared directly.
function upcomingEvents(now) {
  const today = isoDate(now);
  return EVENTS.filter(event => event.end >= today);
}

window.LL_DATA = { COMPANY, MAIL, LINKS, PHOTOS, upcomingEvents };
