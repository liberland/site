# liberlandlimited.com

Website of Liberland Limited, a company registered in Hong Kong. Live at <https://liberlandlimited.com>, in
English and Simplified Chinese. One long page per language, plus a privacy notice and terms. Static, with no
build step.

The site is in `liberland-limited/`, and **all paths below are inside that folder**. A few other projects are
still in this repository, see [the end of this page](#other-projects-in-this-repository).

## How the site works

The HTML file says which language it is. Shared code then draws the same page with the texts of that
language. The browser turns the JSX into JavaScript itself.

**In:** the address of the page, today's date, the visitor's language, time zone and earlier choices
**Out:** the finished page; the site sends nothing anywhere and remembers only the chosen language and
light or dark colours, in the visitor's own browser

```
OPEN A PAGE
|
+-- 1. Choose the language                                [script in index.html]
|      (only on the English page; a choice made earlier wins)
|      IF the visitor picked English before?
|         yes -> stay
|      IF they picked Chinese before, or the browser is set to Simplified
|         Chinese, or its time zone is in mainland China?
|         yes -> go to zh/
|         no  -> stay
|
+-- 2. Say which page this is                             [LL_LANG, LL_ROOT]
|
+-- 3. Load the facts                                     [src/data.jsx -> LL_DATA]
|      company, links, events, photos
|
+-- 4. Load the texts of this language only               [src/i18n/en.jsx or zh.jsx -> LL_I18N]
|
+-- 5. Load the shared pieces                             [src/ui.jsx -> LL_UI, LL_T]
|      Link, Rich (text with links), SectionHead
|
+-- 6. Load the sections                                  [src/*.jsx -> LL_<Name>]
|
+-- 7. Draw the page                                      [src/app.jsx, App]
    |
    +-- 7.1 Nav                                           [nav.jsx]
    |       logo, links, language, light or dark, menu for small screens
    +-- 7.2 Hero                                          [hero.jsx]
    +-- 7.3 Marquee                                       [app.jsx]
    +-- 7.4 About                                         [about.jsx]
    +-- 7.5 Membership                                    [membership.jsx]
    +-- 7.6 Events                                        [events.jsx]
    |       IF any event ends today or later?             [upcomingEvents]
    |          yes -> a card for each of them
    |          no  -> a sentence saying there are none
    |       always -> link to the organiser's calendar
    +-- 7.7 Visit                                         [visit.jsx]
    +-- 7.8 Company, Contact                              [contact.jsx]
    +-- 7.9 FAQ                                           [faq.jsx]
    +-- 7.10 Footer                                       [footer.jsx]
    |
    +-- 7.11 IF the address ends with #something?         [useSectionLinks]
    |        old name     -> scroll to the section that replaced it
    |        current name -> scroll to it
    |        unknown      -> stay at the top
    |
    +-- 7.12 Fade in what is still below the screen       [useRevealOnScroll]
```

`privacy/`, `terms/` and the same two under `zh/` are finished HTML pages. They share the styles, the logo
and the remembered choices, but none of `src/`.

**Decisions**

- **Facts and wording are separate.** `data.jsx` holds what is the same in every language, `i18n/` holds the
  sentences. Both language files must have the same structure. Some facts are also written inside sentences
  and in the HTML files (search engines, visitors without JavaScript), so search for the old value when one
  changes.
- **We say who provides what.** Events, accommodation and citizenship are not our services. Every card names
  the provider and leads to the provider's own page.
- **Membership has no price list.** Nothing is advertised until it has written terms.
- **No request leaves the site.** Fonts, photos and libraries are stored here. The language is guessed from
  what the browser already knows.
- **No modules.** Babel runs each file as an ordinary script, so all files share one global scope and hand
  things over through `window.LL_...`. The order of the `<script>` tags matters, and two files must not use
  the same name for different things.

## Common changes

| What | Where |
|---|---|
| Add an event | `EVENTS` in `src/data.jsx`, a photo in `assets/photos/`, and the wording under `events.items` in both `src/i18n/` files, with the same id |
| Change a text | `src/i18n/en.jsx` and `src/i18n/zh.jsx` |
| Change the address, e-mail or registration number | `COMPANY` in `src/data.jsx`, then search `liberland-limited/` for the old value |

## Tests

```
cd liberland-limited
npm run test:unit         # unit tests: about a second, needs only Node 22, nothing to install
npm install && npm test   # browser tests (Playwright): about half a minute
```

GitHub runs the unit tests on every pull request and every push to `master`
(`.github/workflows/test.yml` in the root of the repository). A failed test does not stop the deployment.

| File | What it checks |
|---|---|
| `unit-tests/data.test.js` | When an event disappears, photos exist, and the HTML files give the same company facts as `data.jsx`. |
| `unit-tests/texts.test.js` | Dates in both languages, no text missing in either, both lead to the same places. |
| `unit-tests/ui.test.js` | Links out of the site, text with links in it, lists of company details. |
| `unit-tests/nav.test.js` | Language switch, light and dark, blocked storage, headline in both languages. |
| `unit-tests/page.test.js` | Order of the sections, links to them including the old names, fading in, no events, and which language the home page opens in. |
| `unit-tests/files.test.js` | The sitemap lists exactly the pages that exist, in both languages, and `robots.txt` lets search engines in. |
| `tests/*.spec.js` | The same site in a real browser, on a desktop and on a phone. |

`unit-tests/load-site.js` is the helper that runs the browser files in Node. Its header says what is faked.

**Not covered:** whether the facts and the translation are right, how the page looks, and the privacy and
terms pages (only the browser tests open those).

## Development

```
cd liberland-limited
npx serve .               # any static server; do not use -s, it would hide missing pages
```

## Deployment

A push to `master` publishes the site on GitHub Pages through `.github/workflows/deploy-pages.yml`: the
contents of `liberland-limited/` become the root of the domain. The other projects below are published by the
same workflow, so when the build of one of them fails, the company site is not updated either.

Old addresses of sites that have moved away only redirect: `/votula`, `/fasto`, `/christmas`, `/anniversary`
and `/mobile` (to libercom.ll.land). The redirects are written in the same workflow.

## Other projects in this repository

They have nothing to do with the company site and share no code with it. Each is documented in its own README.

| Folder | What it is | Address |
|---|---|---|
| `build-what-was-removed/` | Gornja Siga Settlement Campaign. Read its README before changing anything: it makes allegations against named authorities under strict rules. Its legal checklist is open. | `/fund` |
| `ceska-motorova-pila/` | Česká motorová pila, a simulator of a Czech state reform | `/saw` |
| `liberland-sign/` | Liberland eSignature for xNotary, a proposal with a demo | `/form` |
| `libertymap/` | LibertyMap, a country explorer | `/libertymap` |
| `new-site/` | "Stand for Congress", a design sample with no README | `/candidate` |
| `reformy-cz/` | Package for the WordPress site reformy.cz, with a test page | `/reformy` |

To remove one: delete its folder, its lines in `deploy-pages.yml`, its own workflow if it has one
(`saw-ci.yml`, `libertymap-ci.yml`), and its row here.
