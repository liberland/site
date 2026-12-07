# Metodika — Česká motorová pila

Zásada: **politicky odvážný, účetně konzervativní.** Model nikdy nezapočítá úsporu, kterou nelze doložit nebo kterou uživatel výslovně nezadal jako předpoklad.

## 1. Datové zdroje

| Údaj | Zdroj | Tabulka / strana | Jednotka ve zdroji |
|---|---|---|---|
| Výdaje kapitol 2025 | MF ČR, Tabulková část k návrhu SZÚ 2025 (https://mf.gov.cz/assets/attachments/2026-04-30_G-Tabulkova-cast.pdf) | Tab. 7, s. 32 | tis. Kč (2 des. místa) |
| Platy a OPPP v OSS | tamtéž | Tab. 11, s. 48 (kapitoly), s. 44 (DESÚ) | Kč |
| Počty zaměstnanců OSS | tamtéž | Tab. 10, s. 40 | osoby |
| Programové financování | tamtéž | Tab. 12, s. 54, 58, 59 | tis. Kč |
| Příjmy, výdaje, saldo SR | tamtéž | Tab. 1, s. 3 | tis. Kč (2 des. místa) |
| Případ DESÚ | Zákon č. 215/2026 Sb., čl. II (https://e-sbirka.gov.cz/sb/2026/215) | body 1–3 | — |
| Stavební archiv | Zákon č. 283/2021 Sb., § 184; zákon č. 500/2004 Sb. | — | — |
| Majetek státu | ÚZSVM dislokace; zákon č. 219/2000 Sb., § 14, 19b, 22 | — | — |

Používá se výhradně sloupec **„Skutečnost 2025“** (nikoliv schválený či konečný rozpočet). Všechny hodnoty byly importérem ověřeny proti PDF (SHA-256 `45b3587a…cb7f`, viz `data/import-manifest.json`) a křížově proti hodnotám ze zadání; shoda je 100 %.

## 2. Definice údajů

- **Výdaje kapitoly** — skutečné výdaje celé rozpočtové kapitoly (běžné + kapitálové). Nejsou to administrativní výdaje úřadu: zahrnují transfery, investice, dotace a další kategorie. Rozdíl mezi výdaji kapitoly a platy **není** „provoz úřadu“.
- **Platy a OPPP** — platy a ostatní platby za provedenou práci v organizačních složkách státu. Nezahrnují povinné pojistné zaměstnavatele ani zaměstnance příspěvkových organizací.
- **Program** — výdaje programu EDS/SMVS; jsou již součástí výdajů kapitoly a nepřičítají se. Historické čerpání neznamená pokračování programu ve stejné výši.
- **Organizační složka (DESÚ)** — její platy jsou součástí platů kapitoly 327.
- Vzorek 27 kapitol = 741,27 mld. Kč = 31,3 % výdajů státního rozpočtu 2025. Není to úplný rozpočet.

## 3. Oddělení typů údajů

| Typ | Kde | Příklad |
|---|---|---|
| Oficiální historická data | `data/official/` | výdaje kapitoly 362 = 7 947 859 070 Kč |
| Odvozené výpočty | výpočetní jádro | čistá roční úspora, skóre |
| Politické hodnoticí předpoklady | `data/assumptions/political-profile.json` | profil Štíhlý stát |
| Ekonomické scénářové předpoklady | `data/assumptions/scenarios.json`, uživatelský scénář | zanikne 35 % platů NSA |
| Syntetická data | `data/synthetic/` | spis DEMO-2026-001, budova SYN-BUD-01 |
| Neznámé hodnoty | `null` všude | náklady ukončení smluv |

Oficiální data se uživatelským scénářem nikdy nepřepisují. Každý oficiální záznam má ID, referenční rok, kód kapitoly/programu, název, částku a jednotku, typ výdaje, nadřazenou položku, příznak agregace, URL se stranou, název dokumentu a tabulky, stav ověření, přesnost a omezení.

## 4. Pravidla výpočtu

Všechny částky jsou **celé Kč**. Násobení podílem se zaokrouhluje na celou korunu, polovina od nuly (`roundKc`). Vstupy v rozhraní jsou v mil. Kč a převádějí se na celé Kč.

Každá reforma eviduje odděleně pro nízký, střední a vysoký scénář:

- **Roční výdaje, které zaniknou:** platy, ostatní personální výdaje, odvody zaměstnavatele, provoz, opakované dotace, další odstranitelné výdaje.
- **Nové a zachované roční výdaje:** výkon agendy nástupcem, noví zaměstnanci, zachovaní/převedení zaměstnanci, nová infrastruktura, provoz AI, hosting a licence, kybernetická bezpečnost, lidská kontrola.
- **Výpadky příjmů (ročně):** související příjmy, evropské či externí financování.
- **Jednorázové náklady:** odstupné, vývoj, migrace dat, integrace, školení, reorganizace, stěhování, právní náklady, sankce a ukončení smluv, existující závazky.

```
Čistá roční úspora = odstraněné opakované výdaje − nové opakované výdaje − výpadky příjmů
Přínos v 1. roce   = roundKc(čistá roční úspora × podíl realizace v 1. roce)
                     − roundKc(jednorázové náklady × podíl vzniklý v 1. roce)
                     + čistý výnos z prodeje majetku realizovaného v 1. roce
Ustálený roční přínos = čistá roční úspora
```

- Převod agendy se modeluje hrubě: výdaje „odcházejí“ z původní instituce a „pokračují“ jako zachovaní/převedení zaměstnanci. Zachované výdaje se tak neodečítají dvakrát a pouhý převod dává přesně 0 Kč.
- Každý náklad se zadává právě jednou (vývoj, provoz AI a lidská kontrola jsou samostatné položky).
- Záporná čistá úspora se zobrazuje bez ořezání.
- Odstraněné platy nesmí převýšit doložené platy položky; nepersonální výdaje nesmí převýšit její výdaje (jinak se ořežou a zobrazí upozornění).
- Výchozí stav ponechává všechny výdaje — nulová změna. Volba akce (např. „Zrušit“) sama úsporu nevytváří.

## 5. Zákaz dvojího započtení

Kapitola je agregace; programy a organizační složky jsou její atomické, vzájemně nepřekrývající se jednotky. Programové a druhové členění jsou různé pohledy na tytéž výdaje a spolehlivou mapu jejich překryvu nemáme. Proto:

- **D1** Nárok na úsporu se eviduje ve dvou fondech kapitoly: *personální* (platy + ostatní personální + odvody − zachovaní zaměstnanci) a *nepersonální* (provoz + dotace + další).
- **D2** Nároky různých atomických jednotek se sčítají; více reforem téže jednotky se nesčítá (započte se nejvyšší).
- **D3** Nárok na úrovni kapitoly se se svými podřízenými ani s jinými nároky na úrovni kapitoly nesčítá: v každém fondu se započte `max(součet atomických, největší agregovaný)`. Je to dolní mez sjednocení — konzervativní. Rozdíl se zobrazí jako konflikt a v CSV jako řádek „Vyloučení překryvu“. V prvním roce se vyloučená částka odečte s nejvyšším podílem realizace dotčených reforem.
- **D4** Syntetické položky mimo strom rozpočtu se nededuplikují.
- Příklad ze zadání: ministerstvo 100 mil. (z toho program A 40 mil.) + zrušení programu A → započte se 100 mil., nikoliv 140 mil.
- Zrušení instituce automaticky neruší její programy a naopak.
- Nedostatečně klasifikovaný zbytek kapitoly do úspor nevstupuje — vstupuje jen to, co uživatel výslovně zadá.
- Stejná nemovitost se prodá nejvýše jednou, i když ji obsahuje více návrhů.

## 6. Nejistota

- Neznámé hodnoty jsou `null` a nikdy se nenahrazují nulou. Výsledek s neznámými hodnotami se označí jako **„Vyčíslená část výsledku“** a vypíše se seznam neznámých.
- Uživatel může neznámou hodnotu výslovně označit jako nerelevantní (0) — je to jeho rozhodnutí, ne automatika.
- Nízký/střední/vysoký scénář jsou **alternativní modelové předpoklady**, nikoliv statistické intervaly.
- Hodnocení priorit: kritéria 0–5 nebo neznámé, váhy se normalizují aktuálním součtem (součet 0 → skóre nedefinováno). Pro neznámá kritéria se počítá interval (dolní mez s 0, horní s 5) a pokrytí kritérií.

## 7. Právní omezení

- U zákonných agend musí návrh uvést způsob zachování, převodu nebo potřebnou legislativní změnu; jinak se zobrazí upozornění. U chráněných funkcí (soudnictví, Ústavní soud, jaderná bezpečnost, kybernetická bezpečnost, krizové zásoby) se zobrazí závažné upozornění.
- Ústavní orgány (Ústavní soud, NKÚ) nelze zrušit bez změny Ústavy; nezávislé regulátory vyžaduje právo EU.
- **DESÚ:** podle čl. II zákona č. 215/2026 Sb. DESÚ a Ústav územního rozvoje zanikají 31. 12. 2026 a jejich působnost, majetek, závazky a zaměstnanci přecházejí na Úřad rozvoje území ČR (vzniká 1. 1. 2027). Pouhý převod = 0 Kč úspory; náklady přechodu zůstávají neznámé; další úspora jen při explicitní změně kapacity.
- **Stavební archiv:** kontrolní seznam vychází z § 184 odst. 1 a 2 stavebního zákona (znění k 7. 12. 2026) pro jeden modelový případ (novostavba RD, běžné řízení, stavebník = vlastník, bez EIA a výjimek). Není univerzální. Výsledkem je příprava podkladů pro úředníka; rozhodnutí vydává úřední osoba. Nic se nepodává správním orgánům.
- **Majetek:** prodej je jednorázový příjem; zrušení úřadu automaticky neznamená nepotřebnost budovy (zákon č. 219/2000 Sb.).

## 8. Politické preference vs. empirické závěry

Profil **Štíhlý stát** je politická orientace (vysoká priorita: dotační programy, NSA, sloučení administrativy grantových agentur, reorganizace ministerstev; střední: digitalizace, sdílení infrastruktury, menší instituce; opatrná: nezávislé regulátory a orgány se zákonnými povinnostmi; chráněné: soudnictví, bezpečnost, jaderná bezpečnost, krizová připravenost, základní veřejné služby). Nejde o audit hospodárnosti. Kritéria „doložená duplicita“ a „doložené nedostatečné výsledky“ jsou bez doložení **neznámá** — aplikace netvrdí, že konkrétní úřad neplní účel nebo je duplicitní. Režim **Neutrální** nemá předvyplněná hodnocení.

## 9. Mimo rozsah

Predikce HDP, mzdy roku 2047, ekonomické důsledky vystoupení z EU — chybí schválená metodika. Historické údaje nejsou odhadem výdajů roku 2027 a výsledky vzorku nejsou prognózou salda.
