# Sites

Monorepo containing independent static sites, each deployed as its own Netlify site.

- `liberland-limited/` — Liberland Limited, https://liberlandlimited.com, in English and Chinese. See `liberland-limited/README.md`.
- `new-site/` — placeholder for a second site (rename when its purpose is decided).
- Votula, Fasto, the Christmas Gala and the 12th Anniversary moved to their own repositories, with their history: [liberland/votula](https://github.com/liberland/votula) → https://votula.ll.land, [liberland/fasto](https://github.com/liberland/fasto) → https://fasto.ll.land, [liberland/christmas](https://github.com/liberland/christmas) → https://christmas.ll.land, [liberland/anniversary](https://github.com/liberland/anniversary) → https://anniversary.ll.land. Each builds and deploys itself on push to `main`. Fasto news (issues labelled `novinka`) are filed in liberland/fasto. Only redirects remain here, at `/votula`, `/fasto`, `/christmas` and `/anniversary`.
- `reformy-cz/` — not a site deployed from here: an install package (WordPress plugin + page content) for the new `/o-spolku/` page on the separate WordPress site reformy.cz, plus a security finding. See `reformy-cz/README.md`.
- LiberCom moved to its own repository, [liberland/Libercom](https://github.com/liberland/Libercom), and is live at https://libercom.ll.land; `/mobile` redirects there.
- `liberland-sign/` — Liberland eSignature for xNotary, served at `/form`: proposal plus a working in-browser demo (KYC identity → non-extractable P-256 key → certificate from a demo Liberland CA → document fingerprint + QR → approval on a simulated phone → PAdES signature with optional RFC 3161 timestamp) and a verifier. Static, no build step at deploy time; see `liberland-sign/README.md`.
- `ceska-motorova-pila/` — Česká motorová pila: interactive Czech state-reform simulator (React + Vite, real 2025 state closing-account data, construction archive demo). Built in the Pages workflow and served at `/saw`; offline single-file backup in `ceska-motorova-pila/offline/`. See `ceska-motorova-pila/README.md`.
- `libertymap/` — LibertyMap v0.1: sourced country explorer (Czechia, Serbia; five layers; Czech building-permit reform calculator; Davos countdown). Vite + React + TS, static. Built in the Pages workflow and served at `/libertymap` (later its own repo `liberlandlimited/libertymap`). See `libertymap/README.md` and `libertymap/docs/DEPLOYMENT.md`.
- `build-what-was-removed/` — the Gornja Siga Settlement Campaign. See its own `README.md` before touching content; it makes attributed allegations against named public authorities under strict editorial and evidence-publication rules.

Each subdirectory is self-contained with its own `netlify.toml`. In Netlify, configure each site with **Base directory** set to the matching subfolder.

The GitHub Pages workflow at `.github/workflows/deploy-pages.yml` deploys `liberland-limited/` at the root, with `new-site/` at `/candidate`, `build-what-was-removed/` at `/fund`, `liberland-sign/` at `/form` the built `ceska-motorova-pila/` at `/saw` and the built `libertymap/` at `/libertymap`; `/votula`, `/fasto`, `/christmas`, `/anniversary` and `/mobile` are redirects to votula.ll.land, fasto.ll.land, christmas.ll.land, anniversary.ll.land and libercom.ll.land. The /fund page is served noindex while its legal checklist is open — see `build-what-was-removed/DEPLOYMENT.md`.

