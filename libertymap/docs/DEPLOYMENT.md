# Publishing LibertyMap

## Status (2026-12-14)

- Source lives in `liberland/site/libertymap/` (house convention: build in this monorepo first, move to its own repo and hosting later).
- Intended target: `liberlandlimited/libertymap` on GitHub Pages at `https://liberlandlimited.github.io/libertymap/` (or a custom domain + `/libertymap/`).
- That repository could **not** be verified from the build session (no access / may not exist). Nothing was created, pushed or deployed; DNS, CNAME and the existing `liberland/site` Pages deployment are untouched.
- Verified locally: `npm run build && npm run serve` serves the production build under `/libertymap/`, and the Playwright suite runs against exactly that.

## Why it works under /libertymap/

- `vite.config.ts` uses `base: './'`, so every asset URL is relative to `index.html`.
- Routing is in the URL hash (`/libertymap/#/CZE/rule-of-law`), so a refresh always requests `/libertymap/` and GitHub Pages needs no 404 rewrite.

## Option A — own repository (intended)

1. Create `liberlandlimited/libertymap` (someone with org rights).
2. Copy this folder's contents to the repo root (history optional: `git subtree split --prefix=libertymap`).
3. Add `.github/workflows/pages.yml` from [`pages-workflow.yml`](pages-workflow.yml) in this folder.
4. Repo **Settings → Pages → Source: GitHub Actions**.
5. Push to `main`. The site appears at `https://liberlandlimited.github.io/libertymap/`.

## Option B — this monorepo's Pages site

Add to `.github/workflows/deploy-pages.yml` (build step + `cp -r libertymap/dist _site/libertymap`). That publishes it at `liberlandlimited.com/libertymap/` on the next merge to `master`, so it needs a separate go-ahead.

## Mailing list

Set repository variable `VITE_SIGNUP_ENDPOINT` (or `VITE_SIGNUP_EMAIL`) and pass it to the build step; see README.
