# LiberCom — Liberland mobile data, in partnership with Atli

One page, three numbered parts, big buttons:

1. **Global plan** for everyone: a **30 GB ($52.00, was $64.99)** and a **50 GB ($80.00, was $99.99)** button, each
   valid 365 days in 113 countries and territories. Each opens Atli's checkout with that plan and the code
   `LIBERLANDGLOBAL` (20% off).
2. **1 GB free, worldwide** for Liberland citizens and e-residents. They sign in to Atli with the same email
   address they use on liberland.org.
3. **The panel**: Atli's embedded plan finder, for local and regional plans. A link to heyatli.com replaces it if
   it does not load.

A side note under the options says we provide Starlink Wi‑Fi on Liberty Island for €30 a month, with a monthly
utility bill (text only, no Starlink logo), beside a photo of people on a treehouse on Liberty Island. Photos live
in `assets/starlink/` and are listed in `starlink.photos`. The footer shows the registered office, Liberty Island 1.

LiberCom is a gateway, not a network operator: sign-in, checkout, eSIM delivery and support are Atli's. The page
collects nothing.

- Preview: `https://liberlandlimited.com/mobile/`
- Future home: `https://libercom.ll.land/`

Plain static files, no build step: `index.html`, `styles.css`, `app.js` and **`config.js`**. Every path is
relative, so the same files work at `/mobile/` and at the root of a domain.

## Configuration — `config.js`

All codes, links and plan ids live in `config.js`. A test fails if one is copied into `index.html` or `app.js`.

| Field | Now | What it controls |
| --- | --- | --- |
| `freeData.enabled` | `true` | `false` replaces the button with "Coming soon" |
| `freeData.url` | `https://heyatli.com/my/esims` | Where "Claim 1 GB free" goes: Atli's sign-in ("My eSIMs") page. Must be https |
| `freeData.referral` | `LIBERLAND` | Added to that link as `?referral=` |
| `freeData.dataGb` | `1` | "1 GB" in the heading and button |
| `globalPlan.purchaseUrl` | `https://heyatli.com/my/purchase` | Atli's checkout |
| `globalPlan.code` | `LIBERLANDGLOBAL` | Added to each plan button as `&referral=` |
| `globalPlan.plans` | 30 GB $64.99 → $52.00, 50 GB $99.99 → $80.00, 365 days | One big button each, with its price: `purchaseUrl?destination=<id>&referral=<code>` |
| `plans[].discountedPrice`, `globalPlan.discountPercent` | `52.00`, `80.00`; `20` | Big price on the button, with the list price struck through, and the "20% off" note. Remove `discountedPrice` to show list prices |
| `globalPlan.currency`, `pricesCheckedOn` | `USD`, `2026-12-07` | Price format, and when the prices were last checked |
| `globalPlan.destinations` | `113` | "One eSIM for 113 countries and territories" |
| `widget.enabled` | `true` | `false` removes the panel (and never loads Atli's script) |
| `widget.scriptUrl`, `widget.cssUrl` | `embed.heyatli.com/embed.js`, `/themes/liberty.css` | The panel's loader and Atli's "Liberty" theme |
| `widget.referral` | `LIBERLAND` | The panel's referral code, also used on its fallback link |
| `widget.fallbackAfterMs` | `15000` | How long the panel may stay silent on screen before the fallback link shows |
| `brand.*` | LiberCom, Atli, footer URLs | Wordmark and footer links |
| `starlink.pricePerMonth`, `currency` | `30`, `EUR` | "€30 a month" in the Starlink note |
| `starlink.photos` | treehouse photo | Up to 3 photos beside the note (`{ src, alt }`, files in this folder only) |
| `brand.registeredOffice` | `LiberCom, Liberty Island 1, 1100 Liberland` | "Registered office:" line in the footer |
| `site.canonicalUrl` | `null` | Set when libercom.ll.land serves this site |

To add a plan (Atli also sells 15 GB for $54.99 and 200 GB for $259.99, both 365 days), copy its id from the
"Buy" link on heyatli.com/esim-global-plus (`/my/purchase?destination=<id>`) into `globalPlan.plans`.

### Prices

The prices are typed into `config.js`, so they go stale if Atli changes them. `npm test` includes a live check
that compares every configured plan's id, size, validity, price and currency with the JSON-LD on
heyatli.com/esim-global-plus. Run it before editing prices, and after Atli announces a change.

## What was checked (7 Dec 2026)

- **Prices:** heyatli.com lists Global Plus 30 GB · 365 days at **$64.99** and 50 GB · 365 days at **$99.99**. The
  page labels them "as listed by Atli" and says checkout shows the final price.
- **Panel:** the real `embed.js` loads once and mounts one iframe with `referral=LIBERLAND` and the Liberty theme.
  It renders Atli's plan list with the `LIBERLAND` banner and fits phone widths.

- **Plan buttons:** both links answer 200. In a browser they open Atli's checkout with "Global Plus 30 GB · 365d"
  or "50 GB · 365d" selected and the `LIBERLANDGLOBAL` code attached. No purchase was made.
- **Discount:** on 11 Dec 2026 Atli's checkout, signed in, showed Global Plus 30 GB · 365d at **$52.00** instead of
  $64.99 with `LIBERLANDGLOBAL` applied (screenshot of a real checkout). That is 20% off. The 50 GB price of **$80.00**
  is worked out the same way and has not been seen in checkout yet. Signed out, checkout shows the list price.
- **Free 1 GB:** `https://heyatli.com/my/esims?referral=LIBERLAND` answers 200 and shows Atli's sign-in. Whether
  the 1 GB appears after signing in with a liberland.org email could not be tested: that needs a real citizen or
  e-resident account. Atli has no Liberland-specific page (`/liberland`, `/redeem`, `/claim` and similar are 404).

## Assets

| File | Source |
| --- | --- |
| `assets/shield-64.webp`, `shield-160.webp`, `favicon-32.png`, `apple-touch-icon.png` | Rasterised from the official [Liberland_Shield.svg](https://raw.githubusercontent.com/liberland/docs/master/media/Liberland_Shield.svg) (via the former `anniversary-2027/`) |
| `assets/atli-logo-on-dark.svg` | Atli media kit (atlitravel.notion.site), "Atli Horizontal - Light.svg", unmodified |
| `assets/starlink/treehouse.webp` | Liberland Christmas Introduction 2026 (slide "Physical presence on Liberty Island"), resized |
| `assets/fonts/*` | Playfair Display and Archivo (SIL OFL 1.1) |

Apart from the panel (Atli's script and iframe), the page makes no third-party requests.

## Run and test

```bash
cd libercom
npm start                 # http://localhost:3747/mobile/ (also served at /)
npm install && npm test   # Playwright, desktop + Pixel 7
```

`tests/server.js` behaves like GitHub Pages: `/mobile` redirects to `/mobile/`, and missing files return 404. The
tests check the order of the three parts, the exact URLs and prices of all three buttons, the "Coming soon"
states, the panel (real, blocked, silent, switched off), both base paths, the button sizes, keyboard order,
overflow, an axe accessibility audit, and the live price check. `OFFLINE=1 npm test` skips the two networked
tests.

## Deployment

`.github/workflows/deploy-pages.yml` copies this folder to `/mobile`. Merging to `master` publishes it.

## Launch checklist (moving to libercom.ll.land)

1. Point `libercom.ll.land` at a host serving this folder. DNS is not touched here.
2. In `config.js`, set `site.canonicalUrl: 'https://libercom.ll.land/'`.
3. In `index.html`, remove `<meta name="robots" content="noindex, follow">`.
4. Turn `/mobile` into a redirect, as the workflow does for the other moved sites.
5. Update the visa.liberland.org link (see `VISA-INTEGRATION.md`).

## Still to confirm with Atli

1. Signing in at heyatli.com with a liberland.org email gives citizens and e-residents the 1 GB. Is
   `/my/esims` the right page to send them to, or do they have a better link?
2. Confirm that 50 GB with `LIBERLANDGLOBAL` costs $80.00 at checkout.
