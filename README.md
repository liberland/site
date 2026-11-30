# Sites

Monorepo containing independent static sites, each deployed as its own Netlify site.

- `liberland-limited/` — Liberland Limited landing page and pitch deck.
- `new-site/` — placeholder for a second site (rename when its purpose is decided).
- `votula/` — Votula, Ltd., Liberland's blockchain and crypto branch. Eight pages plus a brand-language reference.
- Fasto, the Christmas Gala and the 12th Anniversary moved to their own repositories, with their history: [liberland/fasto](https://github.com/liberland/fasto) → https://fasto.ll.land, [liberland/christmas](https://github.com/liberland/christmas) → https://christmas.ll.land, [liberland/anniversary](https://github.com/liberland/anniversary) → https://anniversary.ll.land. Each builds and deploys itself on push to `main`. Fasto news (issues labelled `novinka`) are filed in liberland/fasto. Only redirects remain here, at `/fasto`, `/christmas` and `/anniversary`.
- `reformy-cz/` — not a site deployed from here: an install package (WordPress plugin + page content) for the new `/o-spolku/` page on the separate WordPress site reformy.cz, plus a security finding. See `reformy-cz/README.md`.
- `libercom/` — LiberCom, Liberland's mobile connectivity landing page in partnership with Atli (static, no build step). Served at `/mobile` until https://libercom.ll.land is live. Every code, link and launch state lives in `libercom/config.js`; see `libercom/README.md`.
- `liberland-sign/` — Liberland eSignature for xNotary, served at `/form`: proposal plus a working in-browser demo (KYC identity → non-extractable P-256 key → certificate from a demo Liberland CA → document fingerprint + QR → approval on a simulated phone → PAdES signature with optional RFC 3161 timestamp) and a verifier. Static, no build step at deploy time; see `liberland-sign/README.md`.
- `build-what-was-removed/` — the Gornja Siga Settlement Campaign. See its own `README.md` before touching content; it makes attributed allegations against named public authorities under strict editorial and evidence-publication rules.

Each subdirectory is self-contained with its own `netlify.toml`. In Netlify, configure each site with **Base directory** set to the matching subfolder.

The GitHub Pages workflow at `.github/workflows/deploy-pages.yml` deploys `liberland-limited/` at the root, with `new-site/` at `/candidate`, `votula/` at `/votula`, `build-what-was-removed/` at `/fund`, `libercom/` at `/mobile` and `liberland-sign/` at `/form`; `/fasto`, `/christmas` and `/anniversary` are redirects to fasto.ll.land, christmas.ll.land and anniversary.ll.land. The /fund page is served noindex while its legal checklist is open — see `build-what-was-removed/DEPLOYMENT.md`.

## Votula

No build step: vendored React 18 plus in-browser Babel, the same pattern as `liberland-limited/`. Pages are plain HTML shells that load shared `src/*.jsx` components; `styles.css` holds the design tokens.

```
cd votula
npx serve .        # any static server; do not use -s, this is a multi-page site
npm install && npm test   # Playwright: mount, chrome, links, mobile overflow
```

The design system is documented at `votula/brand.html`.

`votula/src/data.jsx` holds two separate blocks of facts, and the distinction matters:

- `CHAIN` — the protocol Votula operates. Every value is transcribed from the
  [`audit-freeze-2026-08-03`](https://github.com/Balazs091/Liberland-blockchain/releases/tag/audit-freeze-2026-08-03)
  release of the Liberland EVM repository (`docs/Protocol-Parameters.md`, `docs/Architecture.md`,
  `docs/Internal-Audit-Report.md`, `docs/Audit-Scope.md`). When the repository moves, re-transcribe here and
  nowhere else; `tests/site.spec.js` pins the tag so a silent drift fails the suite.
- `PLACEHOLDER` — illustrative property and grant-programme figures. Replace with audited values before launch.

The site states the protocol's real status throughout: frozen for external audit, internally evidenced, and not
approved for Ethereum mainnet launch. Do not soften that copy without a release that changes it.
