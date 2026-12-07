// Reprodukovatelný import vzorku dat ze státního závěrečného účtu za rok 2025.
//
// Rozsah: tabulky 1 (saldo), 7 (výdaje kapitol), 10 (počty zaměstnanců), 11 (platy a OPPP)
// a 12 (programové financování) pro kapitoly a programy vybrané v scripts/sample.ts.
// Nejde o import celého MONITORu MF; viz README a METHODOLOGY.md.
//
// Použití:  node scripts/import-szu.ts [cesta-k-PDF]
// Bez argumentu stáhne PDF z mf.gov.cz do .cache/. Vyžaduje nástroj `pdftotext` (poppler-utils).
// Výstup: data/official/*.json a data/import-manifest.json.

import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SAMPLE_CHAPTERS, SAMPLE_ORG_UNITS, SAMPLE_PROGRAMMES, SZU_DOCUMENT, SZU_PDF_URL } from './sample.ts'

const IMPORTER_VERSION = '1.0.0'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const COL = 'Skutečnost 2025'

function fail(msg: string): never {
  console.error(`CHYBA IMPORTU: ${msg}`)
  process.exit(1)
}

async function getPdf(): Promise<string> {
  const arg = process.argv[2]
  if (arg) return arg
  const cache = join(root, '.cache')
  mkdirSync(cache, { recursive: true })
  const path = join(cache, 'szu-2025-tabulkova-cast.pdf')
  if (!existsSync(path)) {
    console.log(`Stahuji ${SZU_PDF_URL}`)
    const res = await fetch(SZU_PDF_URL)
    if (!res.ok) fail(`Stažení selhalo: HTTP ${res.status}`)
    writeFileSync(path, Buffer.from(await res.arrayBuffer()))
  }
  return path
}

function pageText(pdf: string, page: number): string {
  return execFileSync('pdftotext', ['-layout', '-f', String(page), '-l', String(page), pdf, '-'], {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  })
}

/** "31 550 353,61" (tis. Kč) → 31 550 353 610 Kč, celočíselně. */
function thousandsWithDecimalsToKc(s: string): number {
  const m = /^(-?)([\d ]+),(\d{2})$/.exec(s.trim())
  if (!m) fail(`Neočekávaný formát čísla: "${s}"`)
  const sign = m[1] === '-' ? -1 : 1
  return sign * (Number(m[2]!.replace(/ /g, '')) * 1000 + Number(m[3]) * 10)
}

/**
 * Rozdělí posloupnost číslic oddělených mezerami na `count` celých čísel.
 * Více mezer = jistá hranice sloupců. Jednotlivé mezery jsou nejednoznačné, proto
 * se zkoušejí všechna rozdělení a vybere se to, které projde kontrolou `check`.
 */
function splitIntegers(text: string, count: number, check: (nums: number[]) => boolean): number[] {
  const chunks = text.trim().split(/\s{2,}/).map((c) => c.trim().split(' '))
  const results: number[][] = []
  const recurse = (ci: number, ti: number, acc: number[], cur: string[]) => {
    if (acc.length > count) return
    const chunk = chunks[ci]
    if (!chunk) {
      if (cur.length === 0 && acc.length === count && check(acc)) results.push(acc)
      return
    }
    if (ti === chunk.length) {
      // konec bloku → číslo musí skončit
      if (cur.length === 0) return recurse(ci + 1, 0, acc, [])
      return recurse(ci + 1, 0, [...acc, Number(cur.join(''))], [])
    }
    const tok = chunk[ti]!
    if (!/^-?\d{1,3}$/.test(tok)) return
    if (cur.length === 0) {
      recurse(ci, ti + 1, acc, [tok])
    } else {
      if (tok.length === 3 && !tok.startsWith('-')) recurse(ci, ti + 1, acc, [...cur, tok]) // pokračování
      recurse(ci, ti + 1, [...acc, Number(cur.join(''))], [tok]) // nové číslo
    }
  }
  recurse(0, 0, [], [])
  if (results.length !== 1) fail(`Nejednoznačné rozdělení čísel (${results.length} variant): "${text}"`)
  return results[0]!
}

const pct = (s: string) => Number(s.replace(',', '.'))
const near = (a: number, b: number, tol = 0.011) => Math.abs(a - b) <= tol

/** Řádek tabulky 10/11: 2024 | schválený | po změnách | skutečnost 2025 | plnění % | rozdíl | index %. */
function parsePlanRow(rest: string, rounded = false): { actual2025: number; actual2024: number; amended: number } {
  const m = /^(.*?)\s+(\d{1,3},\d{2})\s+(-?[\d ]+?)\s+(\d{1,3},\d{2})\s*$/.exec(rest)
  if (!m) fail(`Řádek neodpovídá formátu tabulky: "${rest}"`)
  const fulfil = pct(m[2]!)
  const index = pct(m[4]!)
  const nums = splitIntegers(m[1]!, 4, ([a, , c, d]) => {
    if (c === 0 || a === undefined || c === undefined || d === undefined) return false
    // Počty zaměstnanců jsou ve zdroji zaokrouhlené průměry → tolerance odpovídá zaokrouhlení ±0,5 osoby.
    const tolF = rounded ? 100 * (0.5 / c + (0.5 * d) / (c * c)) + 0.02 : 0.011
    const tolI = rounded && a > 0 ? 100 * (0.5 / a + (0.5 * d) / (a * a)) + 0.02 : 0.011
    const okF = near((d / c) * 100, fulfil, tolF)
    const okI = a === 0 ? index === 0 : near((d / a) * 100, index, tolI)
    return okF && okI
  })
  return { actual2024: nums[0]!, amended: nums[2]!, actual2025: nums[3]! }
}

function rowFor(text: string, code: number): string {
  const line = text.split('\n').find((l) => new RegExp(`^\\s*${code}\\s`).test(l))
  if (!line) fail(`Kapitola ${code} nenalezena`)
  return line
}

/** Odstraní z řádku kód a název (název končí před prvním číslem oddělěným ≥2 mezerami). */
function afterName(line: string): { name: string; rest: string } {
  const m = /^\s*(?:\d{3}\s+)?(.+?)\s{2,}(-?\d[\d ,%-]*\d%?)\s*$/.exec(line)
  if (!m) fail(`Nelze oddělit název: "${line}"`)
  return { name: m[1]!.trim(), rest: m[2]! }
}

const sha256 = (buf: Buffer | string) => createHash('sha256').update(buf).digest('hex')

async function main() {
  const pdf = await getPdf()
  const pdfBuf = readFileSync(pdf)
  const src = (table: string, page: number) => ({
    url: `${SZU_PDF_URL}#page=${page}`,
    document: SZU_DOCUMENT,
    table,
    page,
    column: COL,
  })

  // --- Tabulka 1: saldo (str. 3, tis. Kč) ---
  const p3 = pageText(pdf, 3)
  const t1 = (label: string) => {
    const line = p3.split('\n').find((l) => l.trimStart().startsWith(label))
    if (!line) fail(`Tabulka 1: ${label} nenalezeno`)
    const nums = [...line.matchAll(/-?\d{1,3}(?: \d{3})*,\d{2}/g)].map((x) => x[0])
    if (nums.length < 4) fail(`Tabulka 1: málo hodnot u ${label}`)
    return thousandsWithDecimalsToKc(nums[3]!) // 4. sloupec = Skutečnost 31.12.2025
  }
  const context = [
    { id: 'ctx-prijmy-2025', name: 'Příjmy státního rozpočtu celkem', amount: t1('Příjmy státního rozpočtu celkem') },
    { id: 'ctx-vydaje-2025', name: 'Výdaje státního rozpočtu celkem', amount: t1('Výdaje státního rozpočtu celkem') },
    { id: 'ctx-saldo-2025', name: 'Saldo státního rozpočtu', amount: t1('Saldo státního rozpočtu') },
  ].map((r) => ({
    ...r,
    referenceYear: 2025,
    unit: 'CZK',
    kind: 'official',
    expenditureType: 'kontext-bilance',
    isAggregate: true,
    source: { ...src('Tabulka č. 1: Úhrnná bilance příjmů a výdajů státního rozpočtu', 3), column: 'Skutečnost 31.12.2025' },
    verification: 'overeno-importem',
    precision: 'Zdroj v tis. Kč se 2 desetinnými místy, převedeno na celé Kč (přesnost 10 Kč).',
    limitations: ['Historický údaj, nikoliv prognóza.'],
  }))

  // --- Tabulka 7: výdaje kapitol (str. 32, tis. Kč) ---
  const p32 = pageText(pdf, 32)
  const budget = SAMPLE_CHAPTERS.map((code) => {
    const line = rowFor(p32, code)
    const { name } = afterName(line)
    const decs = [...line.matchAll(/-?\d{1,3}(?: \d{3})*,\d{2}(?!\d|%)/g)].map((x) => x[0])
    if (decs.length !== 3) fail(`Tabulka 7, kapitola ${code}: očekávány 3 hodnoty skutečnosti, nalezeno ${decs.length}`)
    const [current, capital, total] = decs.map(thousandsWithDecimalsToKc) as [number, number, number]
    // Zdroj zaokrouhluje každý sloupec zvlášť → tolerance jedné setiny tis. Kč.
    if (Math.abs(current + capital - total) > 10) fail(`Tabulka 7, kapitola ${code}: běžné + kapitálové ≠ celkem`)
    return {
      id: `kap-${code}`,
      referenceYear: 2025,
      chapterCode: code,
      name,
      amount: total,
      currentExpenditure: current,
      capitalExpenditure: capital,
      unit: 'CZK',
      kind: 'official',
      expenditureType: 'vydaje-kapitoly-celkem',
      parentId: null,
      isAggregate: true,
      source: src('Tabulka č. 7: Celkové výdaje státního rozpočtu podle kapitol', 32),
      verification: 'overeno-importem',
      precision: 'Zdroj v tis. Kč se 2 desetinnými místy, převedeno na celé Kč (přesnost 10 Kč).',
      limitations: [
        'Výdaje celé rozpočtové kapitoly, nikoliv vlastní administrativní výdaje úřadu.',
        'Zahrnuje transfery, investice, dotace a další kategorie.',
      ],
    }
  })
  const totalLine = p32.split('\n').find((l) => /^\s+Celkem\s/.test(l))
  if (!totalLine) fail('Tabulka 7: řádek Celkem nenalezen')
  const totalDecs = [...totalLine.matchAll(/-?\d{1,3}(?: \d{3})*,\d{2}(?!\d|%)/g)].map((x) => x[0])
  const stateTotal = thousandsWithDecimalsToKc(totalDecs[2]!)

  // --- Tabulka 11: platy a OPPP (str. 48 kapitoly, str. 44 DESÚ; Kč) ---
  const p48 = pageText(pdf, 48)
  const payroll = SAMPLE_CHAPTERS.map((code) => {
    const { rest } = afterName(rowFor(p48, code))
    const r = parsePlanRow(rest)
    return {
      id: `plat-${code}`,
      referenceYear: 2025,
      chapterCode: code,
      name: `Platy a OPPP v OSS — kapitola ${code}`,
      amount: r.actual2025,
      unit: 'CZK',
      kind: 'official',
      expenditureType: 'platy-oppp-oss',
      parentId: `kap-${code}`,
      isAggregate: true,
      source: src('Tabulka č. 11: Platy a ostatní platby za provedenou práci v OSS celkem', 48),
      verification: 'overeno-importem',
      precision: 'Celé Kč.',
      limitations: [
        'Pouze platy a ostatní platby za provedenou práci v organizačních složkách státu.',
        'Nezahrnuje povinné pojistné placené zaměstnavatelem ani zaměstnance příspěvkových organizací.',
      ],
    }
  })
  const p44 = pageText(pdf, 44)
  const orgUnits = SAMPLE_ORG_UNITS.map((u) => {
    const line = p44.split('\n').find((l) => l.includes(u.match))
    if (!line) fail(`Organizační složka ${u.name} nenalezena`)
    const { rest } = afterName(line)
    const r = parsePlanRow(rest)
    return {
      id: u.id,
      referenceYear: 2025,
      chapterCode: u.chapter,
      name: u.name,
      amount: r.actual2025,
      unit: 'CZK',
      kind: 'official',
      expenditureType: 'platy-oppp-oss',
      parentId: `plat-${u.chapter}`,
      isAggregate: false,
      source: src('Tabulka č. 11: Platy a OPPP v jednotlivých organizačních složkách státu', u.page),
      verification: 'overeno-importem',
      precision: 'Celé Kč.',
      limitations: [`Součást platů kapitoly ${u.chapter}; nepřičítat k nim podruhé.`],
    }
  })

  // --- Tabulka 10: počty zaměstnanců (str. 40) ---
  const p40 = pageText(pdf, 40)
  const employees = SAMPLE_CHAPTERS.map((code) => {
    const { rest } = afterName(rowFor(p40, code))
    const r = parsePlanRow(rest, true)
    return {
      id: `zam-${code}`,
      referenceYear: 2025,
      chapterCode: code,
      name: `Počet zaměstnanců OSS — kapitola ${code}`,
      amount: r.actual2025,
      unit: 'osoby',
      kind: 'official',
      expenditureType: 'pocet-zamestnancu-oss',
      parentId: `kap-${code}`,
      isAggregate: true,
      source: src('Tabulka č. 10: Počet zaměstnanců v organizačních složkách státu celkem', 40),
      verification: 'overeno-importem',
      precision: 'Počet zaměstnanců tak, jak je uveden v tabulce (zaokrouhleno na celé osoby).',
      limitations: ['Pouze organizační složky státu; nezahrnuje příspěvkové organizace.'],
    }
  })

  // --- Tabulka 12: programy (tis. Kč) ---
  const programmes = SAMPLE_PROGRAMMES.map((p) => {
    const lines = pageText(pdf, p.page)
      .split('\n')
      .filter((l) => new RegExp(`\\s${p.code}\\s`).test(l))
    let best: number[] | null = null
    let officialName = ''
    for (const line of lines) {
      const m = new RegExp(`${p.code}\\s+(.+?)\\s{2,}([\\d ]+?)(?:\\s+(\\d{1,3},\\d) %)?\\s*$`).exec(line)
      if (!m) continue
      const fulfil = m[3] ? pct(m[3]) : null
      let nums: number[]
      try {
        nums = splitIntegers(m[2]!, 4, ([, b, , d]) =>
          fulfil === null ? true : b !== undefined && d !== undefined && b > 0 && Math.abs((d / b) * 100 - fulfil) < 0.06,
        )
      } catch {
        continue
      }
      best = nums
      officialName = m[1]!.trim()
    }
    if (!best) fail(`Program ${p.code}: úplný řádek se 4 hodnotami nenalezen`)
    return {
      id: `prog-${p.code}`,
      referenceYear: 2025,
      chapterCode: p.chapter,
      programmeCode: p.code,
      name: p.name,
      officialName,
      amount: best[3]! * 1000,
      unit: 'CZK',
      kind: 'official',
      expenditureType: 'program-dotace',
      parentId: `kap-${p.chapter}`,
      isAggregate: false,
      source: src('Tabulka č. 12: Výdaje kapitol státního rozpočtu na programové financování', p.page),
      verification: 'overeno-importem',
      precision: 'Zdroj v celých tis. Kč (přesnost 1 000 Kč).',
      limitations: [
        'Již zahrnuto ve výdajích kapitoly — nepřičítat podruhé.',
        'Historické čerpání neznamená pokračování programu ve stejné výši.',
      ],
    }
  })

  const out = (name: string, data: unknown) => {
    const path = join(root, 'data', 'official', name)
    const json = JSON.stringify(data, null, 2) + '\n'
    writeFileSync(path, json)
    return { file: `data/official/${name}`, sha256: sha256(json) }
  }
  const sum = (xs: { amount: number }[]) => xs.reduce((a, b) => a + b.amount, 0)

  const files = [
    out('budget-2025.json', { stateTotalExpenditure: stateTotal, context, chapters: budget }),
    out('payroll-2025.json', { chapters: payroll, orgUnits, employees }),
    out('programmes-2025.json', { programmes }),
  ]

  const manifest = {
    importerVersion: IMPORTER_VERSION,
    importedAt: new Date().toISOString().slice(0, 10),
    referencePeriod: '2025 (sloupec „Skutečnost 2025“)',
    source: { url: SZU_PDF_URL, document: SZU_DOCUMENT, sha256: sha256(pdfBuf), bytes: pdfBuf.length },
    recordCounts: {
      chapters: budget.length,
      payroll: payroll.length,
      orgUnits: orgUnits.length,
      employees: employees.length,
      programmes: programmes.length,
      context: context.length,
    },
    valueChecksums: {
      chaptersTotalKc: sum(budget),
      payrollTotalKc: sum(payroll),
      employeesTotal: sum(employees),
      programmesTotalKc: sum(programmes),
      stateTotalExpenditureKc: stateTotal,
    },
    outputFiles: files,
    knownLimitations: [
      'Importér zpracovává pouze vybraný vzorek 27 kapitol, 6 programů a 1 organizační složku z PDF státního závěrečného účtu.',
      'Nejde o import otevřených dat MONITOR; ten je navržen jako další krok (viz README).',
      'Parsování závisí na rozložení PDF; při změně dokumentu importér selže místo tichého chybného výsledku.',
    ],
  }
  writeFileSync(join(root, 'data', 'import-manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  console.log('Import dokončen:', manifest.recordCounts, manifest.valueChecksums)
}

await main()
