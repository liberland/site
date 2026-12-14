// Reproducible importer for the LibertyMap snapshot.
// Fetches only the pilot countries' series from official APIs, writes
//   src/data/observations.json   (values, CI, year, per-value source URL)
//   data/raw/*.json              (filtered upstream payloads, for audit)
//   src/data/snapshot-manifest.json (URLs, retrieval time, SHA-256 of full upstream bodies, vintages)
// Run: npm run import:data   (needs network access to api.worldbank.org and www.imf.org)
import { createHash } from 'node:crypto'
import { writeFileSync, readFileSync } from 'node:fs'

const IMPORTER_VERSION = '0.1.0'
const PILOT = ['CZE', 'SRB'] as const
const YEARS = { from: 2019, to: 2025 } // annual series; years after `to` are WEO/FM projections and are not imported

type Def = { id: string; source: 'wb-wgi' | 'imf-weo' | 'imf-fm'; code: string; ciCodes?: [string, string] }
const defs: Def[] = JSON.parse(readFileSync(new URL('../src/data/indicators.json', import.meta.url), 'utf8')).indicators

const sha = (s: string) => createHash('sha256').update(s).digest('hex')
async function get(url: string): Promise<{ body: string; json: unknown }> {
  const r = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'libertymap-importer/0.1 (+static snapshot)' } })
  if (!r.ok) throw new Error(`${r.status} for ${url}`)
  const body = await r.text()
  return { body, json: JSON.parse(body) }
}

const manifest: { importerVersion: string; retrievedAt: string; requests: { url: string; sha256: string; bytes: number; meta?: unknown }[] } = {
  importerVersion: IMPORTER_VERSION,
  retrievedAt: new Date().toISOString(),
  requests: [],
}
const observations: unknown[] = []
const raw: Record<string, unknown> = {}

// --- World Bank WGI (source 3) ---
async function wb(code: string) {
  const url = `https://api.worldbank.org/v2/country/${PILOT.join(';')}/indicator/${code}?format=json&source=3&date=${YEARS.from}:${YEARS.to}&per_page=500`
  const { body, json } = await get(url)
  const [meta, rows] = json as [{ lastupdated: string }, { countryiso3code: string; date: string; value: number | null }[]]
  if (!Array.isArray(rows)) throw new Error(`Unexpected WB payload for ${code}: ${body.slice(0, 200)}`)
  manifest.requests.push({ url, sha256: sha(body), bytes: body.length, meta: { lastupdated: meta.lastupdated } })
  raw[code] = rows
  const out = new Map<string, number | null>()
  for (const r of rows) out.set(`${r.countryiso3code}:${r.date}`, r.value)
  return out
}

// --- IMF DataMapper (WEO / Fiscal Monitor) ---
async function imf(code: string) {
  const url = `https://www.imf.org/external/datamapper/api/v1/${code}/${PILOT.join('/')}`
  const { body, json } = await get(url)
  const values = (json as { values?: Record<string, Record<string, Record<string, number>>> }).values?.[code]
  if (!values) throw new Error(`Unexpected IMF payload for ${code}`)
  manifest.requests.push({ url, sha256: sha(body), bytes: body.length })
  const out = new Map<string, number | null>()
  for (const iso of PILOT) {
    raw[`${code}:${iso}`] = values[iso] ?? null
    for (const [y, v] of Object.entries(values[iso] ?? {})) out.set(`${iso}:${y}`, v)
  }
  return out
}

const imfMeta = await get('https://www.imf.org/external/datamapper/api/v1/indicators')
const imfIndicators = (imfMeta.json as { indicators: Record<string, { source: string; unit: string; 'last-modified': string }> }).indicators
manifest.requests.push({ url: 'https://www.imf.org/external/datamapper/api/v1/indicators', sha256: sha(imfMeta.body), bytes: imfMeta.body.length })
const vintages: Record<string, string> = {}

for (const d of defs) {
  if (d.source === 'wb-wgi') {
    const est = await wb(d.code)
    const [loC, hiC] = d.ciCodes ?? []
    const lo = loC ? await wb(loC) : undefined
    const hi = hiC ? await wb(hiC) : undefined
    for (const iso of PILOT) for (let y = YEARS.from; y <= YEARS.to; y++) {
      const k = `${iso}:${y}`
      const v = est.get(k)
      observations.push({
        iso3: iso, indicatorId: d.id, year: y,
        value: v == null ? null : round(v),
        ci90: lo?.get(k) != null && hi?.get(k) != null ? { lower: round(lo!.get(k)!), upper: round(hi!.get(k)!) } : null,
        status: v == null ? 'missing' : 'observed',
        sourceUrl: `https://api.worldbank.org/v2/country/${iso}/indicator/${d.code}?source=3&date=${y}&format=json`,
      })
    }
  } else {
    const m = imfIndicators[d.code]
    if (!m) throw new Error(`IMF indicator ${d.code} missing from catalogue`)
    vintages[d.code] = `${m.source} (last modified ${m['last-modified']})`
    const s = await imf(d.code)
    for (const iso of PILOT) for (let y = YEARS.from; y <= YEARS.to; y++) {
      const v = s.get(`${iso}:${y}`)
      observations.push({
        iso3: iso, indicatorId: d.id, year: y,
        value: v == null ? null : round(v),
        ci90: null,
        // The DataMapper API does not flag where actuals end per country; the most recent year of a vintage
        // is often a staff estimate, so it is flagged rather than presented as an observation.
        status: v == null ? 'missing' : y >= YEARS.to ? 'estimate' : 'observed',
        sourceUrl: `https://www.imf.org/external/datamapper/${d.code}@${d.source === 'imf-weo' ? 'WEO' : 'FM'}/${iso}`,
      })
    }
  }
}

function round(v: number) { return Math.round(v * 100) / 100 }

writeFileSync(new URL('../src/data/observations.json', import.meta.url), JSON.stringify({ observations }, null, 1) + '\n')
writeFileSync(new URL('../data/raw/upstream-filtered.json', import.meta.url), JSON.stringify(raw, null, 1) + '\n')
writeFileSync(new URL('../src/data/snapshot-manifest.json', import.meta.url), JSON.stringify({ ...manifest, imfVintages: vintages }, null, 2) + '\n')
console.log(`Wrote ${observations.length} observations from ${manifest.requests.length} requests.`)
