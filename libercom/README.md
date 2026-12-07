# LiberCom — Liberland mobile data, in partnership with Atli

One page, two options, big buttons:

1. **1 GB free, worldwide** for Liberland citizens and e-residents. They sign in to Atli with the same email
   address they use on liberland.org.
2. **Global plan** for everyone: a **30 GB** and a **50 GB** button, each valid 365 days in 113 countries and
   territories. Each opens Atli's checkout with that plan selected.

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
| `globalPlan.plans` | 30 GB and 50 GB, 365 days | One big button each: `purchaseUrl?destination=<id>&referral=<code>` |
| `globalPlan.destinations` | `113` | "One eSIM for 113 countries and territories" |
| `brand.*` | LiberCom, Atli, footer URLs | Wordmark and footer links |
| `site.canonicalUrl` | `null` | Set when libercom.ll.land serves this site |

To add a plan (Atli also sells 15 GB and 200 GB for 365 days), copy its id from the "Buy" link on
heyatli.com/esim-global-plus (`/my/purchase?destination=<id>`) into `globalPlan.plans`.

## What was checked (7 Dec 2026)

- **Plan buttons:** both links answer 200. In a browser they open Atli's checkout with "Global Plus 30 GB · 365d"
  or "50 GB · 365d" selected and the `LIBERLANDGLOBAL` code attached. No purchase was made.
- **Discount:** the checkout showed the full list price before an email was entered, and heyatli.com now records
  `LIBERLANDGLOBAL` as a *referral*. On 25 Nov it recorded it as a *voucher*. So the page no longer promises a
  discount or shows a price.
- **Free 1 GB:** `https://heyatli.com/my/esims?referral=LIBERLAND` answers 200 and shows Atli's sign-in. Whether
  the 1 GB appears after signing in with a liberland.org email could not be tested: that needs a real citizen or
  e-resident account. Atli has no Liberland-specific page (`/liberland`, `/redeem`, `/claim` and similar are 404).

## Assets

| File | Source |
| --- | --- |
| `assets/shield-64.webp`, `shield-160.webp`, `favicon-32.png`, `apple-touch-icon.png` | Rasterised from the official [Liberland_Shield.svg](https://raw.githubusercontent.com/liberland/docs/master/media/Liberland_Shield.svg) (via the former `anniversary-2027/`) |
| `assets/atli-logo-on-dark.svg` | Atli media kit (atlitravel.notion.site), "Atli Horizontal - Light.svg", unmodified |
| `assets/fonts/*` | Playfair Display and Archivo (SIL OFL 1.1) |

The page makes no third-party requests.

## Run and test

```bash
cd libercom
npm start                 # http://localhost:3747/mobile/ (also served at /)
npm install && npm test   # Playwright, desktop + Pixel 7
```

`tests/server.js` behaves like GitHub Pages: `/mobile` redirects to `/mobile/`, and missing files return 404. The
tests check the exact URLs of all three buttons, the "Coming soon" states, both base paths, the button sizes,
keyboard order, overflow, and an axe accessibility audit.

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
2. Does `LIBERLANDGLOBAL` still give a discount? If it does, the page can say so again.
