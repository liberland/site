# LibertyMap roadmap

v0.1 is static: bundled snapshot, no backend, no outbound actions. Everything below is **not built**. Items marked **backend** need a server, a database or authenticated users and cannot be done honestly as a static site.

## Next (static, no backend)

- **More countries.** Extend `PILOT` in `scripts/import-data.ts` (Slovakia, Estonia, Switzerland, Argentina, El Salvador, UAE first). WGI and IMF already cover them; the validator and UI need no change.
- **More verified indicators per layer**, each after methodology and licence review: e.g. tax-revenue composition, judicial-efficiency statistics, civil-liberty datasets with redistributable licences. AI & Blockchain Governance stays empty until a dataset passes review.
- **Liberland Global Footprint records**: add only entries with a primary source and a named reviewer; keep recognition, contact and event participation separate.
- **More reform cards**, one at a time, each with primary-law citations and labelled inputs. No generated "Top 10".
- Full Czech data texts (indicator descriptions, reform card) alongside the existing Czech UI.
- Signed snapshot releases (hash of `snapshot-manifest.json` in the release notes).

## Later

| Feature | Needs | Notes |
|---|---|---|
| Verified parliamentary records (votes, bills, speeches) | **backend** (scheduled ingestion, storage, provenance per record) | Start with official open-data feeds of the parliament; no scraping at page load. |
| Internal briefs with human approval | **backend** + auth + audit log | AI drafts, a named human approves and sends. The app itself never contacts politicians or third parties. |
| GovTech catalogue | static at first; **backend** for vendor self-service | Listing ≠ endorsement; vendors verified by a person. |
| Policy archive (RAG over sources) | **backend** (vector store, model API, keys server-side) | Answers must cite retrievable sources. |
| Merits / task board | **backend** + identity | Manual verification first. No promises of citizenship or e-residency from the app. |
| Elections | **backend**; chain choice deferred | No blockchain stack is chosen until the V2 architecture is confirmed. No on-chain writes from v0.x. |
| Media / explainer generation | **backend** (rendering jobs) | Human review before publication. |
| Mailing list storage | provider or **backend** | v0.1 hands off to a configured provider or the visitor's mail app. |

## Guardrails that stay

No IP storage or geolocation by default (country choice first); no automated outreach; no messages sent on anyone's behalf; annual data never labelled real-time; missing data never shown as zero; institutions named only as sources.
