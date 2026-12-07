# Česká motorová pila

**Méně byrokracie. Lepší služby. Každá koruna dohledatelná.**

Neoficiální interaktivní simulátor reformy českého státu podle konceptu Víta Jedličky. Umožňuje zkoumat, kde stát vynakládá prostředky, modelovat sloučení, zrušení či automatizaci institucí a ukončení dotačních programů, náklady transformace, prodej nepotřebného majetku a funkční demonstraci digitálního stavebního archivu.

> Politicky odvážný, účetně konzervativní. Nejde o generátor fiktivních úspor, ale o transparentní model nad skutečnými daty státního závěrečného účtu 2025. Nejde o aplikaci vlády ČR ani Ministerstva financí.

- Online: **https://liberlandlimited.com/saw/** (po sloučení do `master` ji nasadí workflow GitHub Pages tohoto repozitáře)
- Offline záloha: [`offline/ceska-motorova-pila.html`](offline/) — jediný soubor, funguje bez internetu

## Co aplikace umí

| Sekce | Funkce |
|---|---|
| **Úřady a výdaje** | 27 kapitol se skutečnými výdaji, platy a počty zaměstnanců 2025 (zdroj u každého čísla), 6 dotačních programů, akce Ponechat / Automatizovat / Sloučit / Zrušit, editor předpokladů pro nízký/střední/vysoký scénář, hodnocení priorit (profil *Štíhlý stát* a *Neutrální*, editovatelné váhy i hodnocení, intervaly pro neznámá kritéria), vyhledávání, filtr, řazení, právní případ DESÚ, přehled reforem, konflikty, neznámé hodnoty, porovnání scénářů |
| **AI a automatizace** | Hodiny, kapacita, zrychlení služby a *oddělená* rozpočtová úspora; tři vzájemně vylučující se varianty (zrychlení / omezení budoucího náboru / skutečné snížení výdajů) |
| **Nemovitosti státu** | Syntetické budovy, jednorázový výnos oddělený od roční úspory, ochrana proti dvojímu prodeji |
| **Stavební archiv** | Spis DEMO-2026-001: fulltext (MiniSearch, čeština bez diakritiky, synonyma, deterministická pravidla), zvýraznění pasáží, prohlížeč dokumentu, kontrola úplnosti podle § 184 SZ (modelový případ), doplnění chybějícího podkladu, seznam toho, co musí ověřit člověk |
| **Data a metodika** | Typy údajů, pravidla výpočtu a deduplikace, manifest importu, tabulka všech oficiálních údajů s odkazy na stranu PDF |

Dále: export CSV (UTF-8 BOM, středník, české sloupce, ochrana proti formula injection), export/import JSON se schématem a validací, localStorage, prezentační režim (klávesa **P**), klávesy **1–5** pro sekce, responzivní rozložení.

## Stack

React 19 · TypeScript (strict) · Vite 8 · Tailwind CSS 4 · Lucide · Zod 4 · MiniSearch · Vitest · Playwright · písmo Inter (lokálně). Bez backendu a bez placených API — výpočetní jádro běží v prohlížeči.

## Instalace a spuštění

Vyžaduje Node.js ≥ 22.18 (skripty v `scripts/` jsou TypeScript spouštěný přímo Node.js).

```bash
cd ceska-motorova-pila
npm ci
npm run dev            # vývojový server
npm run build          # produkční build → dist/
npm run build:offline  # jednosouborová offline verze → offline/ceska-motorova-pila.html
npm run preview        # náhled produkčního buildu
```

## Testy a kontroly

```bash
npm run validate:data  # schémata, SHA-256 dle manifestu, křížová kontrola se zadáním, konzistence
npm run typecheck
npm run lint
npm test               # Vitest — výpočetní jádro, deduplikace, DESÚ, import/export, archiv
npm run test:e2e       # Playwright — desktop, mobil, offline soubor bez sítě (vyžaduje build)
npm run check          # vše výše + oba buildy
```

## Aktualizace dat

```bash
npm run import:szu                 # stáhne PDF z mf.gov.cz do .cache/ (vyžaduje pdftotext / poppler-utils)
npm run import:szu -- cesta/k.pdf  # nebo použije lokální PDF
npm run validate:data
```

Importér (`scripts/import-szu.ts`) čte tabulky 1, 7, 10, 11 a 12 státního závěrečného účtu 2025, pouze sloupec „Skutečnost 2025“, převádí tis. Kč na celé Kč, ověřuje vnitřní součty (běžné + kapitálové = celkem; plnění % a index odpovídají vypočteným poměrům) a zapisuje `data/official/*.json` a `data/import-manifest.json` (URL, datum, období, SHA-256 zdroje, počty záznamů, kontrolní součty, verze importéru, omezení). Při změně rozložení PDF selže místo tichého chybného výsledku.

**Rozsah importéru:** jen vybraný vzorek (27 kapitol, 6 programů, DESÚ) z PDF. Import otevřených dat MONITOR zatím **není implementován** — další krok je napojit CSV exporty MONITORu (https://data.mf.gov.cz/topics/monitor) na stejná schémata.

## Struktura

```
src/engine/      výpočetní jádro (čisté funkce, bez Reactu): calculate, deduplicate, ranking, automation, desu, scenarios, io
src/archive/     search (MiniSearch + rozhraní pro budoucí RAG), completeness
src/schemas/     Zod schémata dat a scénáře
src/data/        načtení a validace dat
src/pages/       Budget, Automation, Properties, Archive, Methodology
data/official/   oficiální data (generuje importér)
data/assumptions/ politický profil, redakční popisy institucí, scénáře
data/synthetic/  stavební spis (dokumenty v construction-case.json), nemovitosti
scripts/         import-szu.ts, validate-data.ts
tests/           *.test.ts (Vitest), *.spec.ts (Playwright)
offline/         jednosouborová záloha + serve.mjs
```

## Nasazení

Workflow `.github/workflows/deploy-pages.yml` (push do `master`) spustí `npm ci`, validaci dat, jednotkové testy a build a výsledek `dist/` publikuje na `liberlandlimited.com/saw/`. Build používá relativní cesty a hash routing, takže funguje v libovolné podsložce bez přepisovacích pravidel. Stránka nese `noindex` až do veřejného spuštění. Workflow `saw-ci.yml` spouští `npm run check` (včetně e2e) u pull requestů.

GitHub Pages je **veřejný hosting bez přístupové kontroly**. Pokud by bylo potřeba neveřejné stagingové prostředí, doporučené řešení je Cloudflare Pages + Cloudflare Access (pozor: ochrana preview nasazení nechrání hlavní adresu `*.pages.dev`; je nutné chránit i aliasy větví a vlastní doménu). Nevkládejte tajné klíče do frontendu.

## Offline prezentace

Otevřete `offline/ceska-motorova-pila.html` dvojklikem (Chrome/Edge/Firefox). Pokud prohlížeč soubory z disku blokuje: `node offline/serve.mjs` → http://localhost:8080. Funkčnost bez sítě ověřuje e2e test (všechny požadavky mimo `file:` jsou zablokovány).

## Známá omezení

- Vzorek 27 kapitol (31,3 % výdajů SR 2025), nikoliv úplný rozpočet.
- Reformní parametry demonstračního scénáře jsou hypotetické; syntetický model je čistě testovací.
- Redakční popisy agend a politická hodnocení jsou předpoklady, nikoliv audit.
- Nemovitosti a stavební spis jsou syntetické; skutečné nemovitosti ÚZSVM nejsou importovány.
- Vyhledávání v archivu je lokální fulltext s pravidly, nikoliv generativní AI.
- Bez predikcí HDP, mezd a dopadů vystoupení z EU (chybí schválená metodika).

Viz též [METHODOLOGY.md](METHODOLOGY.md) a [VIDEO-SCRIPT.md](VIDEO-SCRIPT.md).
