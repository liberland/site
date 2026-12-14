# LibertyMap v0.1

Static, sourced country explorer: pick **Czechia** or **Serbia**, switch between five data layers, open the source behind every value, and try one reform ("Chainsaw" card: Czech building permits) with your own inputs. Includes a Davos countdown (18 Jan 2027) and a mailing-list sign-up.

No backend, no runtime API calls, no API keys, no geolocation and no IP storage. Data and map geometry are bundled into the build. Hash routing (`#/CZE/rule-of-law`) makes deep links work from any sub-path after a refresh.

> Independent prototype. Institutions are named only as data sources; nothing implies endorsement or cooperation.

## Run it

Requires Node.js ≥ 22.18 (the scripts in `scripts/` are TypeScript run directly by Node).

```bash
cd libertymap
npm ci
npm run build && npm run serve      # production build served at http://localhost:4173/libertymap/
npm run dev                         # dev server
```

## Checks

```bash
npm run validate:data   # schema + integrity of the bundled snapshot
npm run typecheck
npm test                # Vitest: data schema, calculator, countdown, routing, colour scale
npm run test:e2e        # Playwright on the production build under /libertymap/ (desktop + Pixel 7); run `npm run build` first
npm run check           # all of the above incl. build
```

## What works

| Requirement | Where |
|---|---|
| World map, CZE/SRB selectable by click **and** keyboard (Tab + Enter on the country, or the pilot buttons); any other country via an accessible `<select>` → "No verified data" | `src/components/WorldMap.tsx`, `src/App.tsx` |
| Mobile: map can be hidden, full flow works without it | `Hide map` toggle, e2e `mobile` project |
| Five layers: Economic Freedom · Rule of Law & Integrity · Personal Freedoms · AI & Blockchain Governance · Liberland Global Footprint | `src/data/layers.json` |
| Every value shows name, unit, year, source link (exact API query), dataset, methodology, licence, comparability note and 90 % CI where published; latest IMF year flagged as possible staff estimate; missing ≠ 0 | `src/components/CountryPanel.tsx` |
| Diplomatic records split into state recognition / official contact / event participation / representative office; empty until a record passes source review | `src/data/footprint.json` |
| Reform card with primary-law citations (Act 283/2021 Coll. §§ 172, 178, 184, 185, 196), problem, proposal, assumptions, human checks, and calculator: annual gross effect + year-1 net effect; verified vs illustrative inputs labelled | `src/data/reforms/cze-building-permit.json`, `src/engine/reformCalc.ts` |
| English UI, Czech translation ready (`Čeština` toggle, `?lang=cs`) | `src/i18n.ts` |

### Pilot coverage

| Layer | CZE | SRB | Indicators |
|---|---|---|---|
| Economic Freedom | ✓ | ✓ | IMF FM expenditure & revenue % GDP, IMF WEO balance & gross debt % GDP, WGI Regulatory Quality |
| Rule of Law & Integrity | ✓ | ✓ | WGI Rule of Law, Control of Corruption, Government Effectiveness |
| Personal Freedoms | proxy | proxy | WGI Voice and Accountability only (stated as a proxy) |
| AI & Blockchain Governance | — | — | No dataset has passed methodology/licence review: shown as "No verified data" |
| Liberland Global Footprint | — | — | Register empty until records are sourced and reviewed |

## Data

Geometry, indicator definitions and observations are separate files; ISO 3166-1 alpha-3 is the stable key everywhere.

```
src/data/sources.json            source registry: publisher, version/vintage, licence, methodology, comparability
src/data/indicators.json         definitions: layer, upstream code, unit, scale, direction, CI codes
src/data/observations.json       values (generated): iso3, indicator, year, value|null, ci90|null, status, sourceUrl
src/data/layers.json             layer → primary map indicator + status note
src/data/footprint.json          diplomatic record categories + reviewed records
src/data/reforms/*.json          reform cards (cited steps, calculator inputs with provenance)
src/data/world-110m.topo.json    Natural Earth 1:110m, ISO3 ids only (generated)
src/data/snapshot-manifest.json  URLs, retrieval time, SHA-256 of each upstream response, IMF vintages (generated)
data/raw/upstream-filtered.json  the pilot-country slice of each upstream response, for audit
src/schema.ts, src/validate.ts   Zod schemas and cross-file checks (used by app, validator and tests)
```

Snapshot (retrieved 2026-12-14): World Bank WGI 2025 edition (API last updated 2026-09-25, CC BY 4.0), IMF WEO and Fiscal Monitor October 2026 (IMF terms, attribution), ČSÚ building permits 2025 (published 2026-06-08), Building Act version 15 (valid 2026-12-01 to 2026-12-31).

### Refreshing the snapshot

```bash
export NODE_USE_ENV_PROXY=1   # only if you are behind an HTTP(S) proxy
npm run import:data           # needs api.worldbank.org and www.imf.org
npm run import:geo            # needs raw.githubusercontent.com
npm run validate:data && npm test
git diff src/data             # review every changed value before committing
```

The importer pulls only the years 2019–2025 (projections after 2025 are not imported) and fails loudly if an upstream payload changes shape. Reform-card facts (law text, ČSÚ count) are maintained by hand with a `lastReviewed` date; re-check them against e-Sbírka and ČSÚ when you refresh.

### Methodology notes

- **WGI** scores (0–100) are model estimates over perception sources; compare only within one release, and treat overlapping 90 % intervals as "no meaningful difference".
- **IMF** DataMapper does not mark where actuals end per country, so the vintage's latest year (2025) is flagged as a possible staff estimate.
- **Personal Freedoms** uses Voice and Accountability only as a stated proxy.
- **Map**: Natural Earth gives Kosovo (`KOS`), Northern Cyprus (`CYN`) and Somaliland (`SOL`) non-ISO codes; they are shown only as "No verified data". Boundaries imply no position on the status of any territory.
- **Calculator** = valued time, not a budget saving and not a GDP forecast. Only the permit count is verified; every other input is labelled illustrative.

## Mailing list

The form never sends anything by itself. Configure one of these at build time:

```bash
VITE_SIGNUP_ENDPOINT=https://… npm run build   # endpoint that accepts a form POST with field "email" (newsletter provider)
VITE_SIGNUP_EMAIL=list@example.org npm run build  # fallback: opens the visitor's mail app with a pre-filled message
```

Without either, the form is shown disabled with "Sign-up is not connected in this build yet."

## Publishing

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Next steps: [ROADMAP.md](ROADMAP.md).
